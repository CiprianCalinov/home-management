"""Derived-value computation for Car Manager.

Pure functions that turn stored vehicle data into the numbers shown on the
dashboard and exposed as sensors: days remaining for legal obligations,
service intervals due, attention items, and cost rollups. Kept side-effect
free so both the coordinator and the websocket API can call them.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from .const import (
    ALERT_DAYS,
    ALERT_KM,
    HOUSE_ALERT_DAYS,
    HOUSE_CATEGORIES,
    LEGAL_FIELDS,
    LEGAL_LABELS,
    RECURRENCE_UNITS,
    SERVICE_ITEMS,
    UTILITIES,
)


def _parse_date(value: Any) -> date | None:
    if not value:
        return None
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    try:
        return datetime.strptime(str(value)[:10], "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return None


def _days_until(value: Any, today: date) -> int | None:
    target = _parse_date(value)
    if target is None:
        return None
    return (target - today).days


def compute_legal(car: dict[str, Any], today: date) -> dict[str, Any]:
    """Days remaining for RCA / ITP / rovinietă / CASCO."""
    legal = car.get("legal") or {}
    result: dict[str, Any] = {}
    for field in LEGAL_FIELDS:
        expira = legal.get(field)
        days = _days_until(expira, today)
        result[field] = {
            "label": LEGAL_LABELS[field],
            "expira": _parse_date(expira).isoformat() if _parse_date(expira) else None,
            "zile_ramase": days,
            "configured": expira is not None,
            "alert": days is not None and days <= ALERT_DAYS,
            "expired": days is not None and days < 0,
        }
    return result


def compute_service(car: dict[str, Any], today: date) -> dict[str, Any]:
    """For each maintenance item, how many km / days until it is due."""
    mileage = car.get("mileage") or 0
    service = car.get("service") or {}
    result: dict[str, Any] = {}
    for key, defaults in SERVICE_ITEMS.items():
        item = service.get(key)
        if not item:
            continue
        interval_km = item.get("interval_km", defaults["interval_km"]) or 0
        interval_days = item.get("interval_days", defaults["interval_days"]) or 0
        last_km = item.get("last_km")
        last_date = item.get("last_date")

        km_remaining = None
        if interval_km and last_km is not None:
            km_remaining = (last_km + interval_km) - mileage

        days_remaining = None
        last = _parse_date(last_date)
        if interval_days and last is not None:
            due = last.toordinal() + interval_days
            days_remaining = due - today.toordinal()

        alert = (km_remaining is not None and km_remaining <= ALERT_KM) or (
            days_remaining is not None and days_remaining <= ALERT_DAYS
        )
        result[key] = {
            "label": defaults["label"],
            "interval_km": interval_km,
            "interval_days": interval_days,
            "last_km": last_km,
            "last_date": last.isoformat() if last else None,
            "km_remaining": km_remaining,
            "days_remaining": days_remaining,
            "due_date": date.fromordinal(last.toordinal() + interval_days).isoformat()
            if days_remaining is not None
            else None,
            "alert": bool(alert),
            "overdue": (km_remaining is not None and km_remaining < 0)
            or (days_remaining is not None and days_remaining < 0),
        }
    return result


def compute_equipment(car: dict[str, Any], today: date) -> dict[str, Any]:
    """Expiry tracking for the date-based mandatory equipment (kit, extinguisher)."""
    eq = car.get("equipment") or {}
    result: dict[str, Any] = {}
    for key, label in (("trusa_medicala", "Trusă medicală"), ("stingator", "Stingător")):
        item = eq.get(key)
        if isinstance(item, dict):
            has = bool(item.get("has") or item.get("expira"))
            expira = item.get("expira")
        elif isinstance(item, str) and item:
            has, expira = True, item
        else:
            has, expira = False, None
        days = _days_until(expira, today)
        result[key] = {
            "label": label,
            "has": has,
            "expira": _parse_date(expira).isoformat() if _parse_date(expira) else None,
            "zile_ramase": days,
            "alert": days is not None and days <= ALERT_DAYS,
            "expired": days is not None and days < 0,
        }
    return result


def compute_attention(car_view: dict[str, Any]) -> list[dict[str, Any]]:
    """Flatten everything that needs attention into a sorted alert list."""
    alerts: list[dict[str, Any]] = []
    for field, info in car_view["legal"].items():
        if info["alert"]:
            alerts.append(
                {
                    "type": "legal",
                    "key": field,
                    "label": info["label"],
                    "days": info["zile_ramase"],
                    "severity": "critic" if info["expired"] else "atentie",
                }
            )
    for key, info in car_view["service"].items():
        if info["alert"]:
            alerts.append(
                {
                    "type": "service",
                    "key": key,
                    "label": info["label"],
                    "days": info["days_remaining"],
                    "km": info["km_remaining"],
                    "severity": "critic" if info["overdue"] else "atentie",
                }
            )
    for key, info in car_view.get("equipment", {}).items():
        if info.get("alert"):
            alerts.append(
                {
                    "type": "equipment",
                    "key": key,
                    "label": info["label"],
                    "days": info["zile_ramase"],
                    "severity": "critic" if info["expired"] else "atentie",
                }
            )
    alerts.sort(key=lambda a: (a["severity"] != "critic", a.get("days") if a.get("days") is not None else 9999))
    return alerts


def compute_car_view(car: dict[str, Any], today: date) -> dict[str, Any]:
    view = {
        "id": car.get("id"),
        "name": car.get("name"),
        "make": car.get("make"),
        "model": car.get("model"),
        "plate": car.get("plate"),
        "mileage": car.get("mileage") or 0,
        "legal": compute_legal(car, today),
        "service": compute_service(car, today),
        "equipment": compute_equipment(car, today),
    }
    view["attention"] = compute_attention(view)
    view["status_ok"] = len(view["attention"]) == 0
    return view


def compute_costs(data: dict[str, Any], today: date) -> dict[str, Any]:
    """Cost rollups: current-year totals, per category, per car, fuel stats."""
    year, month = today.year, today.month
    costs = data.get("costs") or []
    fuel = data.get("fuel") or []

    by_car: dict[str, dict[str, float]] = {}
    by_category: dict[str, float] = {}
    total_year = 0.0
    total_month = 0.0
    fuel_month = 0.0

    def _add(car_id: str, cat: str, amount: float, parsed: date | None) -> None:
        nonlocal total_year, total_month
        if not parsed or parsed.year != year:
            return
        total_year += amount
        by_category[cat] = by_category.get(cat, 0) + amount
        by_car.setdefault(car_id, {})
        by_car[car_id][cat] = by_car[car_id].get(cat, 0) + amount
        if parsed.month == month:
            total_month += amount

    for entry in costs:
        _add(
            entry.get("car_id"),
            entry.get("category", "altele"),
            entry.get("amount") or 0,
            _parse_date(entry.get("date")),
        )

    # per-vehicle "alte intervenții" count as costs in their year/month
    for car in (data.get("cars") or {}).values():
        for item in car.get("interventions") or []:
            _add(car.get("id"), "interventie", item.get("amount") or 0, _parse_date(item.get("date")))

    # fuel as its own cost stream + consumption stats
    fuel_total_year = 0.0
    for entry in fuel:
        parsed = _parse_date(entry.get("date"))
        if parsed and parsed.year == year:
            price = entry.get("price_total") or 0
            fuel_total_year += price
            if parsed.month == month:
                fuel_month += price

    consumption = _fuel_consumption(fuel)

    return {
        "year": year,
        "total_year": round(total_year, 2),
        "fuel_total_year": round(fuel_total_year, 2),
        "grand_total_year": round(total_year + fuel_total_year, 2),
        "total_month": round(total_month, 2),
        "fuel_month": round(fuel_month, 2),
        "grand_month": round(total_month + fuel_month, 2),
        "by_category": {k: round(v, 2) for k, v in by_category.items()},
        "by_car": {k: {c: round(v, 2) for c, v in cats.items()} for k, cats in by_car.items()},
        "consumption": consumption,
    }


def _fuel_consumption(fuel: list[dict[str, Any]]) -> dict[str, Any]:
    """Average L/100km per car, measured from one full tank to the next.

    Partial refuels in between are added to the next full one. Counting starts
    at the first full tank, because before it the level in the tank is unknown.
    """
    per_car: dict[str, list[dict[str, Any]]] = {}
    for entry in fuel:
        if entry.get("odometer") and entry.get("liters"):
            per_car.setdefault(entry.get("car_id"), []).append(entry)

    result: dict[str, Any] = {}
    for car_id, entries in per_car.items():
        entries = sorted(entries, key=lambda e: e["odometer"])
        total_liters = 0.0
        total_km = 0
        last_full = None
        pending = 0.0
        for entry in entries:
            if last_full is None:
                if entry.get("full"):
                    last_full = entry["odometer"]
                continue
            pending += entry["liters"]
            if entry.get("full"):
                total_km += entry["odometer"] - last_full
                total_liters += pending
                last_full = entry["odometer"]
                pending = 0.0
        if total_km > 0:
            result[car_id] = round(total_liters / total_km * 100, 2)
    return result


def compute_fleet(cars_view: list[dict[str, Any]], costs: dict[str, Any]) -> dict[str, Any]:
    total_alerts = sum(len(c["attention"]) for c in cars_view)
    critical = sum(1 for c in cars_view for a in c["attention"] if a["severity"] == "critic")
    return {
        "cars": len(cars_view),
        "alerts": total_alerts,
        "critical": critical,
        "status": "OK" if total_alerts == 0 else "Atenție",
        "cost_year": costs["grand_total_year"],
        "cost_month": costs["grand_month"],
    }


def _recurrence_label(rec: dict[str, Any] | None) -> str:
    if not rec or not rec.get("every"):
        return "o singură dată"
    every = rec.get("every") or 1
    unit = RECURRENCE_UNITS.get(rec.get("unit"), rec.get("unit") or "")
    if every == 1:
        singular = {"zile": "zilnic", "săptămâni": "săptămânal", "luni": "lunar"}
        return singular.get(unit, f"la fiecare {unit}")
    return f"la {every} {unit}"


def compute_reminder_view(rem: dict[str, Any], today: date) -> dict[str, Any]:
    """Derived view for one house reminder: days until due, status, labels."""
    due = _parse_date(rem.get("next_due"))
    days = (due - today).days if due else None
    if rem.get("done") and not (rem.get("recurrence") or {}).get("every"):
        status = "done"
    elif days is None:
        status = "unset"
    elif days < 0:
        status = "overdue"
    elif days <= HOUSE_ALERT_DAYS:
        status = "soon"
    else:
        status = "ok"
    return {
        "id": rem.get("id"),
        "pet_id": rem.get("pet_id"),
        "category": rem.get("category", "altele"),
        "category_label": HOUSE_CATEGORIES.get(rem.get("category"), "Altele"),
        "title": rem.get("title") or HOUSE_CATEGORIES.get(rem.get("category"), "Reminder"),
        "utility": rem.get("utility"),
        "unit": rem.get("unit"),
        "track_reading": bool(rem.get("track_reading")),
        "next_due": due.isoformat() if due else None,
        "days": days,
        "recurrence": rem.get("recurrence"),
        "recurrence_label": _recurrence_label(rem.get("recurrence")),
        "lead_days": rem.get("lead_days") or [],
        "amount": rem.get("amount"),
        "note": rem.get("note", ""),
        "enabled": bool(rem.get("enabled", True)),
        "status": status,
        "alert": status in ("soon", "overdue") and bool(rem.get("enabled", True)),
    }


def _monthly_amount(rem_view: dict[str, Any]) -> float:
    """Normalize a subscription/bill amount to an equivalent monthly cost."""
    amount = rem_view.get("amount") or 0
    rec = rem_view.get("recurrence")
    if not rec or not rec.get("every"):
        return 0.0
    every = rec.get("every") or 1
    unit = rec.get("unit")
    if unit == "months":
        return amount / every
    if unit == "weeks":
        return amount * (52 / 12) / every
    if unit == "days":
        return amount * (365 / 12) / every
    return 0.0


def compute_utility_series(readings: list[dict[str, Any]], utility: str) -> dict[str, Any]:
    """Turn a utility's reading history into consumption deltas + latest index."""
    items = sorted(
        (r for r in readings if r.get("utility") == utility and r.get("index") is not None),
        key=lambda r: str(r.get("date") or ""),
    )
    points: list[dict[str, Any]] = []
    prev = None
    for r in items:
        cons = None
        if prev is not None and r["index"] is not None and prev["index"] is not None:
            delta = round(r["index"] - prev["index"], 2)
            cons = delta if delta >= 0 else None
        points.append({"date": r.get("date"), "index": r["index"], "consum": cons})
        prev = r
    latest = items[-1] if items else None
    return {
        "latest_index": latest["index"] if latest else None,
        "latest_date": latest.get("date") if latest else None,
        "points": points,
    }


def compute_house(data: dict[str, Any], today: date) -> dict[str, Any]:
    """The full house view: reminders, utilities, cost rollups, attention."""
    house = data.get("house") or {}
    reminders = house.get("reminders") or []
    readings = house.get("readings") or []
    settings = house.get("settings") or {}
    prices = settings.get("prices") or {}

    pets = data.get("pets") or {}
    rem_views = [compute_reminder_view(r, today) for r in reminders]
    for rv in rem_views:
        rv["pet_name"] = (pets.get(rv["pet_id"]) or {}).get("name") if rv["pet_id"] else None

    # utilities: latest index + consumption + linked citire reminder + cost est.
    utilities: dict[str, Any] = {}
    for key, meta in UTILITIES.items():
        series = compute_utility_series(readings, key)
        linked = next(
            (rv for rv in rem_views if rv["category"] == "citire" and rv["utility"] == key),
            None,
        )
        last_consum = next(
            (p["consum"] for p in reversed(series["points"]) if p["consum"] is not None),
            None,
        )
        price = prices.get(key)
        utilities[key] = {
            "label": meta["label"],
            "unit": meta["unit"],
            "latest_index": series["latest_index"],
            "latest_date": series["latest_date"],
            "points": series["points"],
            "last_consum": last_consum,
            "price": price,
            "last_cost": round(last_consum * price, 2)
            if (last_consum is not None and price)
            else None,
            "next_due": linked["next_due"] if linked else None,
            "days": linked["days"] if linked else None,
            "reminder_id": linked["id"] if linked else None,
        }

    subscriptions_month = round(
        sum(_monthly_amount(rv) for rv in rem_views if rv["category"] == "abonament"), 2
    )
    utilities_month = round(
        sum(u["last_cost"] for u in utilities.values() if u["last_cost"]), 2
    )
    budget = settings.get("budget_month")
    attention = [rv for rv in rem_views if rv["alert"]]
    attention.sort(key=lambda a: (a["status"] != "overdue", a.get("days") if a.get("days") is not None else 9999))

    upcoming = sorted(
        (rv for rv in rem_views if rv["enabled"] and rv["days"] is not None),
        key=lambda a: a["days"],
    )

    return {
        "reminders": rem_views,
        "utilities": utilities,
        "attention": attention,
        "upcoming": upcoming,
        "cost": {
            "subscriptions_month": subscriptions_month,
            "utilities_month": utilities_month,
            "total_month": round(subscriptions_month + utilities_month, 2),
            "budget_month": budget,
        },
        "counts": {
            "reminders": len([rv for rv in rem_views if rv["enabled"]]),
            "alerts": len(attention),
            "overdue": len([a for a in attention if a["status"] == "overdue"]),
        },
    }


def build_full_view(data: dict[str, Any], today: date) -> dict[str, Any]:
    """The complete computed snapshot returned to the panel and sensors."""
    cars_view = [compute_car_view(car, today) for car in (data.get("cars") or {}).values()]
    costs = compute_costs(data, today)
    fleet = compute_fleet(cars_view, costs)
    return {
        "today": today.isoformat(),
        "fleet": fleet,
        "cars": cars_view,
        "costs": costs,
        "house": compute_house(data, today),
    }
