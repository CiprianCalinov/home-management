"""Constants for the Car Manager integration."""

from __future__ import annotations

DOMAIN = "car_manager"
PLATFORMS = ["sensor", "binary_sensor", "calendar"]

# Storage
STORAGE_KEY = "car_manager_data"
STORAGE_VERSION = 1

# Frontend panel. The domain stays car_manager internally (services, storage,
# URLs) but the product is presented as "House Manager": the garage is one
# module next to the house module.
PANEL_URL_PATH = "car-manager"
PANEL_TITLE = "House Manager"
PANEL_ICON = "mdi:home-city"
PANEL_FILES_URL = "/car_manager_files"
PANEL_JS_FILE = "car-manager-panel.js"

# Dispatcher signals
SIGNAL_DATA_UPDATED = f"{DOMAIN}_data_updated"
SIGNAL_CARS_CHANGED = f"{DOMAIN}_cars_changed"

# Legal-obligation keys (data + sensor suffixes)
LEGAL_FIELDS = ["rca", "itp", "rovinieta", "casco"]
LEGAL_LABELS = {
    "rca": "RCA",
    "itp": "ITP",
    "rovinieta": "Rovinietă",
    "casco": "CASCO",
}

# Service / maintenance items with default intervals (km, days).
# 0 / None means "not interval based" -> only date or only km used as configured.
SERVICE_ITEMS = {
    "revizie": {"label": "Revizie", "interval_km": 15000, "interval_days": 365},
    "ulei": {"label": "Ulei motor", "interval_km": 15000, "interval_days": 365},
    "distributie": {"label": "Distribuție", "interval_km": 90000, "interval_days": 1825},
    "lichid_frana": {"label": "Lichid frână", "interval_km": 0, "interval_days": 730},
    "antigel": {"label": "Antigel", "interval_km": 0, "interval_days": 1460},
    "filtru_polen": {"label": "Filtru polen", "interval_km": 15000, "interval_days": 365},
}

# Equipment items (expiry-date based or simple boolean presence)
EQUIPMENT_DATE_ITEMS = {
    "trusa_medicala": "Trusă medicală",
    "stingator": "Stingător",
}
EQUIPMENT_BOOL_ITEMS = {
    "vesta": "Vestă reflectorizantă",
    "triunghi": "Triunghi reflectorizant",
}

# Cost categories
COST_CATEGORIES = {
    "service": "Service / Intervenție",
    "interventie": "Intervenție (piese)",
    "combustibil": "Combustibil",
    "asigurare": "Asigurare",
    "taxe": "Taxe",
    "anvelope": "Anvelope",
    "altele": "Altele",
}

# Alert thresholds (days) for "needs attention"
ALERT_DAYS = 30
ALERT_KM = 1000

# Default notify thresholds (days before expiry)
DEFAULT_NOTIFY_DAYS = [30, 7, 1]


# ===========================================================================
# HOUSE module — reminders, utility meter readings, recurring tasks/bills.
# ===========================================================================

# Utility meters the user tracks readings for.
UTILITIES = {
    "gaz": {"label": "Gaz", "unit": "m³"},
    "apa": {"label": "Apă", "unit": "m³"},
    "curent": {"label": "Curent", "unit": "kWh"},
}

# Reminder categories in the house module. Each is a recurring (or one-time)
# task with a next due date, a recurrence rule and notify lead times.
HOUSE_CATEGORIES = {
    "citire": "Citire contor",
    "filtru": "Filtru / consumabil",
    "revizie": "Revizie obligatorie",
    "abonament": "Abonament / factură",
    "garantie": "Garanție",
    # pet care (reminders that carry a pet_id)
    "vaccin": "Vaccin",
    "deparazitare": "Deparazitare internă",
    "antiparazitar": "Zgardă / antiparazitar extern",
    "control": "Control veterinar",
    "tuns": "Tuns / igienă",
    "tratament": "Tratament",
    "altele": "Altele",
}

# Bills and meter readings happen on a fixed calendar day, so the next one is
# counted from the due date. Everything else (filters, collars, vaccines)
# restarts from the day it was actually done.
FIXED_DAY_CATEGORIES = ("citire", "abonament")

# Recurrence unit -> (label, days-per-unit heuristic used only for sorting).
RECURRENCE_UNITS = {
    "days": "zile",
    "weeks": "săptămâni",
    "months": "luni",
}

# How many days before a due date to fire notifications, by default.
HOUSE_DEFAULT_LEAD_DAYS = [7, 1, 0]

# Alert window (days) for a house reminder to count as "needs attention".
HOUSE_ALERT_DAYS = 14

# Default time of day the internal notifier runs (local time).
DEFAULT_NOTIFY_HOUR = 9
DEFAULT_NOTIFY_MINUTE = 0
