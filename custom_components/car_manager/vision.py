"""Photo → structured data for Car Manager, via the user's Google Gemini.

Reuses the API key already configured in the Google Generative AI Conversation
integration (no extra key/config needed). The image bytes are sent straight to
Gemini from memory — nothing is written to disk, no media-source, no
allowlist_external_dirs. Gemini is asked to return strict JSON, which we parse
and hand back to the panel for review before saving.
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import re
from typing import Any

import aiohttp
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession

_LOGGER = logging.getLogger(__name__)

GGAI_DOMAIN = "google_generative_ai_conversation"
# Alias kept current by Google, so it does not go stale with a retired model.
DEFAULT_MODEL = "gemini-flash-latest"
SCAN_TIMEOUT = 60
# A long supermarket receipt takes the model longer to write out.
SHOPPING_TIMEOUT = 120
MAX_IMAGES = 5
SHOPPING_GROUPS = ("mancare", "bauturi", "curatenie", "ingrijire", "animale", "altele")

PROMPTS: dict[str, str] = {
    "fuel": (
        "Ești un asistent care extrage date dintr-un BON FISCAL de la o "
        "benzinărie din România. Întoarce DOAR un obiect JSON cu cheile:\n"
        "- date: data bonului în format YYYY-MM-DD (pe bon e de obicei ZZ.LL.AAAA) (sau null)\n"
        "- liters: litrii de carburant alimentați, număr cu punct zecimal (sau null)\n"
        "- price_per_liter: prețul pe litru în RON, cu toate zecimalele (sau null)\n"
        "- price_total: suma plătită DOAR pentru carburant, în RON, după reducere (sau null)\n"
        "- odometer: kilometrajul, DOAR dacă e scris explicit pe bon, număr întreg (sau null)\n"
        "- fuel_type: 'motorină', 'benzină' sau 'GPL' (sau null)\n"
        "- station: numele benzinăriei (OMV, Petrom, Rompetrol, MOL, Lukoil...) (sau null)\n"
        "Linia de carburant arată de obicei ca 'cantitate x preț'. Dacă pe bon sunt și alte "
        "produse (cafea, apă, spălătorie), nu le pune la socoteală. Nu ghici: dacă o valoare "
        "nu se citește, pune null. Niciun text în afara JSON-ului."
    ),
    "cost": (
        "Extrage date dintr-o factură/bon/chitanță auto din România. "
        "Întoarce DOAR un obiect JSON cu cheile:\n"
        "- date: YYYY-MM-DD (sau null)\n"
        "- amount: suma totală în RON, ca număr (sau null)\n"
        "- category: una dintre 'service', 'combustibil', 'asigurare', 'taxe', "
        "'anvelope', 'altele' (alege cea mai potrivită)\n"
        "- note: descriere scurtă (furnizor / ce s-a plătit) (sau null)\n"
        "Punct ca separator zecimal. Niciun text în afara JSON-ului."
    ),
    "shopping": (
        "Pozele sunt un singur BON FISCAL de la un magazin din România (Lidl, Kaufland, "
        "Penny, Profi, Mega Image, Carrefour, Dedeman...). Dacă sunt mai multe poze, sunt "
        "bucăți ale aceluiași bon, de sus în jos, și se pot suprapune: nu trece de două ori "
        "aceleași rânduri. Întoarce DOAR un obiect JSON cu cheile:\n"
        "- store: numele scurt al magazinului, ex. 'Kaufland' (sau null)\n"
        "- date: data bonului în format YYYY-MM-DD (pe bon e de obicei ZZ.LL.AAAA) (sau null)\n"
        "- total: totalul de plată în RON (sau null)\n"
        "- items: lista produselor, în ordinea de pe bon, fiecare cu:\n"
        "  - name: numele produsului, scris citeț, fără coduri\n"
        "  - amount: cât a costat rândul (cantitate x preț), în RON\n"
        "  - group: una dintre 'mancare', 'bauturi', 'curatenie', 'ingrijire', 'animale', 'altele'\n"
        "Reducerile sunt rânduri separate, cu amount negativ. Garanția SGR e tot un rând. "
        "Nu trece TVA, subtotal, rest, card sau numerar ca produse. Nu inventa: dacă un preț "
        "nu se citește, pune null. Punct ca separator zecimal. Niciun text în afara JSON-ului."
    ),
    "talon": (
        "Extrage date din TALONUL (certificatul de înmatriculare) unei mașini din "
        "România. Câmpuri standard: A = nr. înmatriculare, B = data primei "
        "înmatriculări, D.1 = marca, D.3 = model/denumire comercială, "
        "E = numărul de identificare (VIN). Întoarce DOAR un obiect JSON cu cheile:\n"
        "- plate: numărul de înmatriculare (ex. 'B 123 ABC') (sau null)\n"
        "- make: marca (ex. 'Dacia') (sau null)\n"
        "- model: modelul (ex. 'Logan') (sau null)\n"
        "- vin: seria de șasiu / VIN, 17 caractere (sau null)\n"
        "- year: anul primei înmatriculări (câmpul B), număr de 4 cifre (sau null)\n"
        "Niciun text în afara JSON-ului."
    ),
}


def _find_credentials(hass: HomeAssistant, override_model: str) -> tuple[str | None, str]:
    """Pull API key + model from the existing Google Generative AI entry."""
    for entry in hass.config_entries.async_entries(GGAI_DOMAIN):
        key = entry.data.get("api_key")
        if not key:
            continue
        model = (override_model or "").strip()
        if not model:
            for sub in getattr(entry, "subentries", {}).values():
                candidate = (getattr(sub, "data", None) or {}).get("chat_model")
                if not candidate:
                    continue
                name = candidate.split("/")[-1]
                # Skip TTS / image-generation models — they can't read photos.
                if "tts" in name.lower() or "image" in name.lower():
                    continue
                model = name
                break
        return key, (model or DEFAULT_MODEL)
    return None, DEFAULT_MODEL


def _decode_data_url(data_url: str) -> tuple[bytes, str]:
    mime = "image/jpeg"
    payload = data_url
    if data_url.startswith("data:"):
        header, payload = data_url.split(",", 1)
        mime = header[5:].split(";", 1)[0] or mime
    elif "," in data_url:
        payload = data_url.split(",", 1)[1]
    return base64.b64decode(payload), mime


def _blocking_call(key: str, model: str, prompt: str, images: list[tuple[bytes, str]]) -> str:
    # Imported lazily: the google-genai package ships with the Google
    # Generative AI integration, so it's only present if that's installed.
    from google.genai import Client, types

    client = Client(api_key=key)
    response = client.models.generate_content(
        model=model,
        contents=[
            *(types.Part.from_bytes(data=data, mime_type=mime) for data, mime in images),
            prompt,
        ],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.0,
        ),
    )
    return response.text or ""


def _parse_json(text: str) -> dict[str, Any] | None:
    if not text:
        return None
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`")
        if cleaned[:4].lower() == "json":
            cleaned = cleaned[4:]
    try:
        return json.loads(cleaned)
    except (ValueError, TypeError):
        match = re.search(r"\{.*\}", cleaned, re.S)
        if match:
            try:
                return json.loads(match.group(0))
            except (ValueError, TypeError):
                return None
    return None


INSIGHT_PROMPT = (
    "Ești un asistent auto prietenos. Pe baza datelor de cheltuieli de mai jos "
    "(sume în RON, consum în L/100km), scrie un rezumat SCURT în limba română, "
    "3-4 fraze, cu 1-2 observații utile (ex. categoria pe care s-a cheltuit cel "
    "mai mult, dacă consumul pare mare, o sugestie). Nu inventa date care nu "
    "există. Răspunde DOAR cu textul rezumatului, fără markdown. Date:\n"
)


def _insight_call(key: str, model: str, prompt: str) -> str:
    from google.genai import Client

    client = Client(api_key=key)
    response = client.models.generate_content(model=model, contents=[prompt])
    return response.text or ""


async def async_insight(hass: HomeAssistant, summary: dict[str, Any]) -> dict[str, Any]:
    """Ask Gemini for a short human summary of the spending data."""
    key, model = _find_credentials(hass, "")
    if not key:
        return {"ok": False, "error": "Google Generative AI (Gemini) nu este configurat în HA."}
    prompt = INSIGHT_PROMPT + json.dumps(summary, ensure_ascii=False, indent=2)
    try:
        text = await hass.async_add_executor_job(_insight_call, key, model, prompt)
    except Exception as err:  # noqa: BLE001
        _LOGGER.exception("Car Manager: insight Gemini a eșuat")
        return {"ok": False, "error": f"Eroare Gemini: {err}"}
    return {"ok": True, "text": (text or "").strip(), "model": model}


async def async_decode_vin(hass: HomeAssistant, vin: str) -> dict[str, Any]:
    """Decode a VIN to make/model/year via the free NHTSA vPIC API."""
    code = (vin or "").strip().upper()
    if len(code) != 17:
        return {"ok": False, "error": "VIN invalid (trebuie să aibă 17 caractere)."}

    session = async_get_clientsession(hass)
    url = f"https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/{code}?format=json"
    try:
        async with session.get(url, timeout=aiohttp.ClientTimeout(total=12)) as resp:
            payload = await resp.json()
    except Exception as err:  # noqa: BLE001
        return {"ok": False, "error": f"Serviciul de decodare VIN nu a răspuns: {err}"}

    results = (payload.get("Results") or [{}])[0]
    make = (results.get("Make") or "").strip() or None
    model = (results.get("Model") or "").strip() or None
    year = (results.get("ModelYear") or "").strip() or None
    return {"ok": True, "make": make, "model": model, "year": year}


def _number(value: Any) -> float | None:
    """Read 42.3, "42,30" or "1.316,83 RON" as a positive number."""
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value) if value > 0 else None
    text = re.sub(r"[^0-9.,]", "", str(value))
    if "," in text:
        text = text.replace(".", "").replace(",", ".")
    try:
        number = float(text)
    except ValueError:
        return None
    return number if number > 0 else None


def clean_fuel(data: dict[str, Any]) -> dict[str, Any]:
    """Normalize a scanned fuel receipt and check liters x price = total.

    ``check`` is "ok", "mismatch" or "incomplete". When exactly one of the three
    numbers is missing it is worked out from the other two and named in
    ``computed``, so the panel can say it was not read from the receipt.
    """
    liters = _number(data.get("liters"))
    price = _number(data.get("price_per_liter"))
    total = _number(data.get("price_total"))
    computed = None
    if liters and price and not total:
        total, computed = round(liters * price, 2), "price_total"
    elif liters and total and not price:
        price, computed = round(total / liters, 3), "price_per_liter"
    elif price and total and not liters:
        liters, computed = round(total / price, 2), "liters"

    if not (liters and price and total):
        check = "incomplete"
    elif abs(liters * price - total) <= max(0.05, total * 0.005):
        check = "ok"
    else:
        check = "mismatch"

    day = str(data.get("date") or "")[:10]
    odometer = _number(data.get("odometer"))
    return {
        "date": day if re.fullmatch(r"\d{4}-\d{2}-\d{2}", day) else None,
        "liters": liters,
        "price_per_liter": price,
        "price_total": total,
        "odometer": int(odometer) if odometer else None,
        "fuel_type": data.get("fuel_type") or None,
        "station": data.get("station") or None,
        "computed": computed,
        "check": check,
    }


def clean_shopping(data: dict[str, Any]) -> dict[str, Any]:
    """Normalize a scanned shopping receipt and compare its lines to the total."""
    items = []
    for raw in data.get("items") or []:
        if not isinstance(raw, dict) or not str(raw.get("name") or "").strip():
            continue
        amount = _number(str(raw.get("amount")).replace("-", "")) if raw.get("amount") else None
        if amount and str(raw["amount"]).strip().startswith("-"):
            amount = -amount
        group = raw.get("group")
        items.append(
            {
                "name": str(raw["name"]).strip()[:120],
                "amount": round(amount, 2) if amount else None,
                "group": group if group in SHOPPING_GROUPS else "altele",
            }
        )
    day = str(data.get("date") or "")[:10]
    return {
        "store": str(data.get("store") or "").strip() or None,
        "date": day if re.fullmatch(r"\d{4}-\d{2}-\d{2}", day) else None,
        "total": _number(data.get("total")),
        "items": items,
    }


async def async_scan(
    hass: HomeAssistant, kind: str, data_urls: list[str], override_model: str = ""
) -> dict[str, Any]:
    """Scan photos of kind 'fuel' | 'cost' | 'talon' | 'shopping' → structured fields."""
    prompt = PROMPTS.get(kind)
    if not prompt:
        return {"ok": False, "error": f"Tip de scanare necunoscut: {kind}"}

    key, model = _find_credentials(hass, override_model)
    if not key:
        return {
            "ok": False,
            "error": "Google Generative AI (Gemini) nu este configurat în HA. "
            "Adaugă integrarea și apoi reîncearcă.",
        }

    try:
        images = [_decode_data_url(url) for url in data_urls[:MAX_IMAGES]]
    except Exception as err:  # noqa: BLE001
        return {"ok": False, "error": f"Imagine invalidă: {err}"}

    async def _ask(use_model: str) -> str:
        async with asyncio.timeout(SHOPPING_TIMEOUT if kind == "shopping" else SCAN_TIMEOUT):
            return await hass.async_add_executor_job(
                _blocking_call, key, use_model, prompt, images
            )

    try:
        try:
            text = await _ask(model)
        except TimeoutError:
            raise
        except Exception as err:  # noqa: BLE001
            if model == DEFAULT_MODEL:
                raise
            _LOGGER.warning("Modelul %s nu a mers (%s), încerc %s", model, err, DEFAULT_MODEL)
            model = DEFAULT_MODEL
            text = await _ask(model)
    except TimeoutError:
        return {"ok": False, "error": "Gemini nu a răspuns la timp. Mai încearcă o dată."}
    except Exception as err:  # noqa: BLE001
        _LOGGER.exception("House Manager: citirea pozei cu Gemini a eșuat")
        return {"ok": False, "error": f"Gemini nu a putut citi poza: {err}"}

    data = _parse_json(text)
    if not isinstance(data, dict):
        return {"ok": False, "error": "Nu am putut citi datele din poză. Încearcă una mai clară."}
    if kind == "fuel":
        data = clean_fuel(data)
        if data["check"] == "incomplete" and not (data["liters"] or data["price_total"]):
            return {"ok": False, "error": "Nu văd litrii sau suma pe bon. Încearcă o poză mai clară."}
    elif kind == "shopping":
        data = clean_shopping(data)
        if not data["total"] and not data["items"]:
            return {"ok": False, "error": "Nu pot citi bonul. Încearcă poze mai de aproape."}

    return {"ok": True, "kind": kind, "model": model, "data": data}
