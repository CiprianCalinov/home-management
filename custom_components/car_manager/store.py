"""Persistent storage layer for Car Manager.

All vehicle data, fuel logs and cost entries live in a single
Home Assistant Store (``.storage/car_manager_data``). The frontend panel and
the websocket API read/write through :class:`CarManagerStore`.
"""

from __future__ import annotations

import uuid
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import FIXED_DAY_CATEGORIES, STORAGE_KEY, STORAGE_VERSION


HISTORY_LIMIT = 1000


def _new_id() -> str:
    return uuid.uuid4().hex[:12]


def _empty_data() -> dict[str, Any]:
    return {
        "cars": {},
        "fuel": [],
        "costs": [],
        # Shopping receipts: {id, date, store, total, note, items[{name, amount, group}]}
        "purchases": [],
        # Pets (v1.0). Their due dates are house reminders with a ``pet_id``, so
        # notifications, calendar and recurrence work the same way.
        "pets": {},
        "settings": {
            "notify_enabled": True,
            "notify_days": [30, 7, 1],
            "notify_service": "",
            "gemini_model": "",
        },
        # House module (added v0.11). Kept as its own top-level block so the
        # garage data above is never touched by house features.
        "house": _empty_house(),
    }


def _empty_house() -> dict[str, Any]:
    return {
        "reminders": [],   # recurring / one-time tasks with a next due date
        "readings": [],    # meter reading history (index values over time)
        "history": [],     # what was completed, when, and how to undo it
        "settings": {
            "notify_service": "",       # e.g. notify.mobile_app_phone; "" -> inherit garage
            "notify_time": "09:00",     # local time the daily notifier runs
            "budget_month": None,       # monthly house budget (utilities + subs)
            "prices": {                 # price per unit, for consumption cost estimates
                "gaz": None,
                "apa": None,
                "curent": None,
            },
            # Home Assistant entities the panel shows; it reads them live.
            "devices": {
                "calendars": [],        # calendar.* entities merged in the list
                "energy": "",           # total energy meter (kWh)
                "watch": [],            # [{"entity": ..., "label": ...}]
            },
        },
    }


class CarManagerStore:
    """Thin async wrapper around the HA Store with domain helpers."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._hass = hass
        self._store: Store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self._data: dict[str, Any] = _empty_data()

    # ------------------------------------------------------------------ load
    async def async_load(self) -> None:
        loaded = await self._store.async_load()
        if loaded:
            data = _empty_data()
            data.update(loaded)
            # make sure nested defaults exist
            data.setdefault("cars", {})
            data.setdefault("fuel", [])
            data.setdefault("costs", [])
            data["purchases"] = data.get("purchases") or []
            data["pets"] = data.get("pets") or {}
            settings = _empty_data()["settings"]
            settings.update(data.get("settings") or {})
            data["settings"] = settings
            # merge house block defaults (older stores won't have it)
            house = _empty_house()
            loaded_house = data.get("house") or {}
            house["reminders"] = loaded_house.get("reminders") or []
            house["readings"] = loaded_house.get("readings") or []
            house["history"] = loaded_house.get("history") or []
            house_settings = _empty_house()["settings"]
            _deep_update(house_settings, loaded_house.get("settings") or {})
            house["settings"] = house_settings
            data["house"] = house
            self._data = data

    async def _async_save(self) -> None:
        await self._store.async_save(self._data)

    # ------------------------------------------------------------------ raw
    @property
    def data(self) -> dict[str, Any]:
        return self._data

    @property
    def cars(self) -> dict[str, Any]:
        return self._data["cars"]

    @property
    def pets(self) -> dict[str, Any]:
        return self._data.setdefault("pets", {})

    @property
    def settings(self) -> dict[str, Any]:
        return self._data["settings"]

    def owner(self, owner_id: str) -> dict[str, Any] | None:
        """The car or pet a document belongs to."""
        return self.cars.get(owner_id) or self.pets.get(owner_id)

    # ------------------------------------------------------------------ cars
    async def async_add_car(self, payload: dict[str, Any]) -> dict[str, Any]:
        car_id = payload.get("id") or _new_id()
        car = _default_car()
        _deep_update(car, payload)
        car["id"] = car_id
        _ensure_intervention_ids(car)
        self._data["cars"][car_id] = car
        await self._async_save()
        return car

    async def async_update_car(self, car_id: str, payload: dict[str, Any]) -> dict[str, Any] | None:
        car = self._data["cars"].get(car_id)
        if car is None:
            return None
        _deep_update(car, payload)
        car["id"] = car_id
        _ensure_intervention_ids(car)
        await self._async_save()
        return car

    # ------------------------------------------------------------ interventions
    async def async_add_intervention(self, car_id: str, item: dict[str, Any]) -> dict[str, Any] | None:
        car = self._data["cars"].get(car_id)
        if car is None:
            return None
        entry = {
            "id": _new_id(),
            "name": item.get("name", ""),
            "description": item.get("description", ""),
            "amount": _to_float(item.get("amount")),
            "date": item.get("date"),
            "km": _to_int(item.get("km")),
        }
        car.setdefault("interventions", []).append(entry)
        await self._async_save()
        return entry

    async def async_delete_intervention(self, car_id: str, item_id: str) -> bool:
        car = self._data["cars"].get(car_id)
        if car is None:
            return False
        items = car.get("interventions") or []
        remaining = [i for i in items if i.get("id") != item_id]
        if len(remaining) == len(items):
            return False
        car["interventions"] = remaining
        await self._async_save()
        return True

    # ------------------------------------------------------------ documents
    async def async_add_document_meta(self, car_id: str, entry: dict[str, Any]) -> dict[str, Any] | None:
        car = self.owner(car_id)
        if car is None:
            return None
        doc = {
            "id": _new_id(),
            "kind": entry.get("kind", "altele"),
            "label": entry.get("label", ""),
            "thumb": entry.get("thumb"),
            "added": entry.get("added"),
        }
        car.setdefault("documents", []).append(doc)
        await self._async_save()
        return doc

    async def async_delete_document_meta(self, car_id: str, doc_id: str) -> bool:
        car = self.owner(car_id)
        if car is None:
            return False
        docs = car.get("documents") or []
        remaining = [d for d in docs if d.get("id") != doc_id]
        if len(remaining) == len(docs):
            return False
        car["documents"] = remaining
        await self._async_save()
        return True

    async def async_delete_car(self, car_id: str) -> bool:
        if car_id not in self._data["cars"]:
            return False
        del self._data["cars"][car_id]
        # cascade delete logs
        self._data["fuel"] = [f for f in self._data["fuel"] if f.get("car_id") != car_id]
        self._data["costs"] = [c for c in self._data["costs"] if c.get("car_id") != car_id]
        await self._async_save()
        return True

    # ------------------------------------------------------------------ fuel
    async def async_add_fuel(self, payload: dict[str, Any]) -> dict[str, Any]:
        entry = {
            "id": _new_id(),
            "car_id": payload.get("car_id"),
            "date": payload.get("date"),
            "liters": _to_float(payload.get("liters")),
            "price_total": _to_float(payload.get("price_total")),
            "price_per_liter": _to_float(payload.get("price_per_liter"), 3),
            "fuel_type": payload.get("fuel_type") or None,
            "station": payload.get("station") or None,
            "odometer": _to_int(payload.get("odometer")),
            "full": bool(payload.get("full", True)),
            "note": payload.get("note", ""),
        }
        self._data["fuel"].append(entry)
        # keep the car's current mileage in sync if this reading is newer
        if entry["odometer"] and entry["car_id"] in self._data["cars"]:
            car = self._data["cars"][entry["car_id"]]
            if entry["odometer"] > (car.get("mileage") or 0):
                car["mileage"] = entry["odometer"]
                car["mileage_date"] = entry["date"]
        await self._async_save()
        return entry

    async def async_delete_fuel(self, entry_id: str) -> bool:
        before = len(self._data["fuel"])
        self._data["fuel"] = [f for f in self._data["fuel"] if f.get("id") != entry_id]
        changed = len(self._data["fuel"]) != before
        if changed:
            await self._async_save()
        return changed

    # ------------------------------------------------------------------ costs
    async def async_add_cost(self, payload: dict[str, Any]) -> dict[str, Any]:
        entry = {
            "id": _new_id(),
            "car_id": payload.get("car_id"),
            "date": payload.get("date"),
            "category": payload.get("category", "altele"),
            "amount": _to_float(payload.get("amount")),
            "note": payload.get("note", ""),
        }
        self._data["costs"].append(entry)
        await self._async_save()
        return entry

    async def async_delete_cost(self, entry_id: str) -> bool:
        before = len(self._data["costs"])
        self._data["costs"] = [c for c in self._data["costs"] if c.get("id") != entry_id]
        changed = len(self._data["costs"]) != before
        if changed:
            await self._async_save()
        return changed

    # ------------------------------------------------------------------ settings
    async def async_update_settings(self, payload: dict[str, Any]) -> dict[str, Any]:
        self._data["settings"].update(payload)
        await self._async_save()
        return self._data["settings"]

    # ------------------------------------------------------------------ house
    @property
    def house(self) -> dict[str, Any]:
        return self._data.setdefault("house", _empty_house())

    async def async_add_reminder(self, payload: dict[str, Any]) -> dict[str, Any]:
        entry = _normalize_reminder(payload)
        entry["id"] = payload.get("id") or _new_id()
        self.house["reminders"].append(entry)
        await self._async_save()
        return entry

    async def async_update_reminder(
        self, reminder_id: str, payload: dict[str, Any]
    ) -> dict[str, Any] | None:
        for rem in self.house["reminders"]:
            if rem.get("id") == reminder_id:
                rem.update(_normalize_reminder({**rem, **payload}))
                rem["id"] = reminder_id
                await self._async_save()
                return rem
        return None

    async def async_delete_reminder(self, reminder_id: str) -> bool:
        rems = self.house["reminders"]
        remaining = [r for r in rems if r.get("id") != reminder_id]
        if len(remaining) == len(rems):
            return False
        self.house["reminders"] = remaining
        # The meter history stays: it belongs to the meter, not to the reminder.
        await self._async_save()
        return True

    async def async_complete_reminder(
        self,
        reminder_id: str,
        *,
        done_date: str,
        reading: dict[str, Any] | None = None,
        amount: Any = None,
        note: str = "",
    ) -> dict[str, Any] | None:
        """Mark a reminder done: advance its next due date (or close a one-time
        task), log it in the history and optionally log a meter reading."""
        rem = next((r for r in self.house["reminders"] if r.get("id") == reminder_id), None)
        if rem is None:
            return None

        reading_id = None
        before = {k: rem.get(k) for k in ("next_due", "done", "enabled", "last_notified")}

        if reading and reading.get("index") is not None:
            reading_id = _new_id()
            self.house["readings"].append(
                {
                    "id": reading_id,
                    "reminder_id": reminder_id,
                    "utility": rem.get("utility"),
                    "date": done_date,
                    "index": _to_float(reading.get("index")),
                    "note": reading.get("note", ""),
                }
            )

        rec = rem.get("recurrence")
        if rec and rec.get("every"):
            rem["next_due"] = _next_due(rem, done_date)
            rem["enabled"] = True
        else:
            # one-time task: keep it but mark completed so the UI can retire it
            rem["done"] = True
            rem["enabled"] = False
        rem["last_notified"] = None
        history = self.house.setdefault("history", [])
        history.append(
            {
                "id": _new_id(),
                "reminder_id": reminder_id,
                "pet_id": rem.get("pet_id"),
                "category": rem.get("category"),
                "title": rem.get("title"),
                "date": done_date,
                "amount": _to_float(amount),
                "note": note or "",
                "reading_id": reading_id,
                "before": before,
            }
        )
        del history[:-HISTORY_LIMIT]
        await self._async_save()
        return rem

    async def async_add_history(self, payload: dict[str, Any]) -> dict[str, Any]:
        """Log something done that has no reminder, such as a vet visit."""
        entry = {
            "id": _new_id(),
            "reminder_id": None,
            "pet_id": payload.get("pet_id") or None,
            "category": payload.get("category") or "altele",
            "title": str(payload.get("title") or "").strip() or "Făcut",
            "date": payload.get("date"),
            "amount": _to_float(payload.get("amount")),
            "note": payload.get("note") or "",
        }
        self.house.setdefault("history", []).append(entry)
        await self._async_save()
        return entry

    async def async_undo_complete(self, history_id: str) -> bool:
        """Take back a completion: old due date, no history line, no reading."""
        history = self.house.setdefault("history", [])
        entry = next((h for h in history if h.get("id") == history_id), None)
        if entry is None:
            return False
        rem = next(
            (r for r in self.house["reminders"] if r.get("id") == entry.get("reminder_id")), None
        )
        # Only the latest completion may move the due date back.
        newer = any(
            h.get("reminder_id") == entry.get("reminder_id")
            for h in history[history.index(entry) + 1 :]
        )
        if rem is not None and not newer:
            rem.update(entry.get("before") or {})
        history.remove(entry)
        if entry.get("reading_id"):
            self.house["readings"] = [
                r for r in self.house["readings"] if r.get("id") != entry["reading_id"]
            ]
        await self._async_save()
        return True

    # ------------------------------------------------------------- purchases
    async def async_save_purchase(self, payload: dict[str, Any]) -> dict[str, Any]:
        """Add a shopping receipt, or replace the one with the same id."""
        items = []
        for item in payload.get("items") or []:
            if not isinstance(item, dict) or not str(item.get("name") or "").strip():
                continue
            items.append(
                {
                    "name": str(item["name"]).strip(),
                    "amount": _to_float(item.get("amount")),
                    "group": item.get("group") or "altele",
                }
            )
        entry = {
            "id": payload.get("id") or _new_id(),
            "date": payload.get("date"),
            "store": str(payload.get("store") or "").strip() or "Magazin",
            "total": _to_float(payload.get("total")) or 0,
            "note": str(payload.get("note") or "").strip(),
            "items": items,
        }
        kept = [p for p in self._data["purchases"] if p.get("id") != entry["id"]]
        self._data["purchases"] = [*kept, entry]
        await self._async_save()
        return entry

    async def async_delete_purchase(self, entry_id: str) -> None:
        self._data["purchases"] = [
            p for p in self._data["purchases"] if p.get("id") != entry_id
        ]
        await self._async_save()

    # ------------------------------------------------------------------ pets
    async def async_save_pet(self, payload: dict[str, Any]) -> dict[str, Any]:
        """Create a pet, or update the one with the same id."""
        pet = self.pets.get(payload.get("id") or "")
        if pet is None:
            pet = {"id": _new_id(), "weights": [], "documents": []}
            self.pets[pet["id"]] = pet
        for key in ("name", "breed", "sex", "birth", "chip", "vet", "vet_phone", "note"):
            if key in payload:
                pet[key] = str(payload[key] or "").strip()
        if not pet.get("name"):
            pet["name"] = "Cățeluș"
        await self._async_save()
        return pet

    async def async_delete_pet(self, pet_id: str) -> list[str] | None:
        """Remove a pet and all it owns. Returns its document ids."""
        pet = self.pets.pop(pet_id, None)
        if pet is None:
            return None
        for key in ("reminders", "history"):
            self.house[key] = [x for x in self.house.get(key) or [] if x.get("pet_id") != pet_id]
        await self._async_save()
        return [d["id"] for d in pet.get("documents") or [] if d.get("id")]

    async def async_add_weight(self, pet_id: str, day: str, kg: Any) -> bool:
        pet = self.pets.get(pet_id)
        value = _to_float(kg)
        if pet is None or not value or value <= 0:
            return False
        pet.setdefault("weights", []).append({"id": _new_id(), "date": day, "kg": value})
        pet["weights"].sort(key=lambda w: str(w.get("date") or ""))
        await self._async_save()
        return True

    async def async_delete_weight(self, pet_id: str, entry_id: str) -> bool:
        pet = self.pets.get(pet_id)
        if pet is None:
            return False
        pet["weights"] = [w for w in pet.get("weights") or [] if w.get("id") != entry_id]
        await self._async_save()
        return True

    async def async_add_reading(self, payload: dict[str, Any]) -> dict[str, Any]:
        entry = {
            "id": _new_id(),
            "reminder_id": payload.get("reminder_id"),
            "utility": payload.get("utility"),
            "date": payload.get("date"),
            "index": _to_float(payload.get("index")),
            "note": payload.get("note", ""),
        }
        self.house["readings"].append(entry)
        await self._async_save()
        return entry

    async def async_delete_reading(self, entry_id: str) -> bool:
        readings = self.house["readings"]
        remaining = [r for r in readings if r.get("id") != entry_id]
        if len(remaining) == len(readings):
            return False
        self.house["readings"] = remaining
        await self._async_save()
        return True

    async def async_update_house_settings(self, payload: dict[str, Any]) -> dict[str, Any]:
        _deep_update(self.house["settings"], payload)
        await self._async_save()
        return self.house["settings"]

    async def async_mark_notified(self, reminder_id: str, when: str) -> None:
        for rem in self.house["reminders"]:
            if rem.get("id") == reminder_id:
                rem["last_notified"] = when
                await self._async_save()
                return

    # ------------------------------------------------------------------ merge import
    async def async_import_merge(self, incoming: dict[str, Any]) -> None:
        for car_id, car in (incoming.get("cars") or {}).items():
            existing = self._data["cars"].get(car_id, _default_car())
            _deep_update(existing, car)
            existing["id"] = car_id
            self._data["cars"][car_id] = existing
        existing_fuel_ids = {f.get("id") for f in self._data["fuel"]}
        for f in incoming.get("fuel") or []:
            if f.get("id") not in existing_fuel_ids:
                self._data["fuel"].append(f)
        existing_cost_ids = {c.get("id") for c in self._data["costs"]}
        for c in incoming.get("costs") or []:
            if c.get("id") not in existing_cost_ids:
                self._data["costs"].append(c)
        existing_purchase_ids = {p.get("id") for p in self._data["purchases"]}
        self._data["purchases"].extend(
            p
            for p in incoming.get("purchases") or []
            if p.get("id") not in existing_purchase_ids
        )
        for pet_id, pet in (incoming.get("pets") or {}).items():
            if isinstance(pet, dict):
                self.pets[pet_id] = {**self.pets.get(pet_id, {}), **pet, "id": pet_id}
        incoming_house = incoming.get("house") or {}
        for key in ("reminders", "readings", "history"):
            existing_ids = {x.get("id") for x in self.house.setdefault(key, [])}
            self.house[key].extend(
                x for x in incoming_house.get(key) or [] if x.get("id") not in existing_ids
            )
        await self._async_save()


def _default_car() -> dict[str, Any]:
    return {
        "id": None,
        "name": "Mașina mea",
        "make": "",
        "model": "",
        "plate": "",
        "vin": "",
        "year": None,
        "mileage": 0,
        "mileage_date": None,
        "budget_month": None,
        "legal": {
            "rca": None,
            "itp": None,
            "rovinieta": None,
            "casco": None,
        },
        "service": {},
        "equipment": {
            "trusa_medicala": {"has": False, "expira": None},
            "stingator": {"has": False, "expira": None},
            "vesta": False,
            "triunghi": False,
        },
        "battery": {
            "has": False,
            "install_date": None,
            "warranty_months": 48,
        },
        "tires": {
            "season": "",
            "front_mm": None,
            "rear_mm": None,
            "change_date": None,
            "note": "",
        },
        "interventions": [],
        "documents": [],
    }


def _ensure_intervention_ids(car: dict[str, Any]) -> None:
    for item in car.get("interventions") or []:
        if not item.get("id"):
            item["id"] = _new_id()


def _deep_update(target: dict[str, Any], source: dict[str, Any]) -> dict[str, Any]:
    for key, value in source.items():
        if isinstance(value, dict) and isinstance(target.get(key), dict):
            _deep_update(target[key], value)
        else:
            target[key] = value
    return target


def _normalize_reminder(payload: dict[str, Any]) -> dict[str, Any]:
    """Coerce a reminder payload from the panel into the stored shape."""
    rec = payload.get("recurrence") or None
    if rec and rec.get("unit") in ("days", "weeks", "months") and _to_int(rec.get("every")):
        rec = {"unit": rec["unit"], "every": _to_int(rec["every"])}
    else:
        rec = None  # one-time
    lead = payload.get("lead_days")
    if not isinstance(lead, list):
        lead = [7, 1, 0]
    lead = sorted({_to_int(x) for x in lead if _to_int(x) is not None}, reverse=True)
    return {
        "id": payload.get("id"),
        "pet_id": payload.get("pet_id") or None,
        "category": payload.get("category", "altele"),
        "title": (payload.get("title") or "").strip(),
        "utility": payload.get("utility") or None,
        "unit": payload.get("unit") or None,
        "track_reading": bool(payload.get("track_reading")),
        "next_due": payload.get("next_due"),
        "recurrence": rec,
        "lead_days": lead,
        "amount": _to_float(payload.get("amount")),
        "note": payload.get("note", ""),
        "enabled": bool(payload.get("enabled", True)),
        "done": bool(payload.get("done", False)),
        "last_notified": payload.get("last_notified"),
    }


def _next_due(rem: dict[str, Any], done_date: str) -> str | None:
    """Next due date after ``done_date`` for a recurring reminder."""
    rec = rem["recurrence"]
    due = str(rem.get("next_due") or "")[:10]
    if rem.get("category") not in FIXED_DAY_CATEGORIES or not due:
        return _advance_date(done_date, rec)
    # Keep the calendar day, but never land on a day that already passed.
    step = 1
    candidate = _advance_date(due, rec)
    while candidate and candidate <= done_date and step < 1000:
        step += 1
        candidate = _advance_date(due, {**rec, "every": rec["every"] * step})
    return candidate


def _advance_date(from_date: str, recurrence: dict[str, Any]) -> str | None:
    """Return ``from_date`` + one recurrence interval as an ISO date string."""
    from calendar import monthrange
    from datetime import date, datetime, timedelta

    try:
        base = datetime.strptime(str(from_date)[:10], "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return None
    unit = recurrence.get("unit")
    every = _to_int(recurrence.get("every")) or 1
    if unit == "days":
        return (base + timedelta(days=every)).isoformat()
    if unit == "weeks":
        return (base + timedelta(weeks=every)).isoformat()
    if unit == "months":
        month0 = base.month - 1 + every
        year = base.year + month0 // 12
        month = month0 % 12 + 1
        # clamp the day so e.g. Jan 31 + 1 month -> Feb 28/29
        return date(year, month, min(base.day, monthrange(year, month)[1])).isoformat()
    return None


def _to_float(value: Any, digits: int = 2) -> float | None:
    try:
        return round(float(value), digits)
    except (TypeError, ValueError):
        return None


def _to_int(value: Any) -> int | None:
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return None
