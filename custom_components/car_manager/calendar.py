"""Calendar platform for House Manager.

Exposes a single ``calendar.house_manager`` entity whose events are every
upcoming deadline the integration tracks: house reminders (readings, filters,
services, bills) and the car legal terms (RCA / ITP / rovinietă / CASCO /
mandatory equipment). This lets the reminders show up natively in Home
Assistant's calendar dashboard and anywhere a calendar entity can be used.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from homeassistant.components.calendar import CalendarEntity, CalendarEvent
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity
import homeassistant.util.dt as dt_util

from .const import DOMAIN, LEGAL_LABELS


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    coordinator = hass.data[DOMAIN]["coordinator"]
    async_add_entities([HouseManagerCalendar(coordinator, entry)])


def _parse(value: Any) -> date | None:
    if not value:
        return None
    try:
        return datetime.strptime(str(value)[:10], "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return None


class HouseManagerCalendar(CoordinatorEntity, CalendarEntity):
    """All House Manager deadlines as calendar events."""

    _attr_has_entity_name = True
    _attr_name = "House Manager"
    _attr_icon = "mdi:home-clock"

    def __init__(self, coordinator, entry: ConfigEntry) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{DOMAIN}_calendar"

    def _all_events(self) -> list[CalendarEvent]:
        view = self.coordinator.data or {}
        events: list[CalendarEvent] = []

        house = view.get("house") or {}
        for rv in house.get("reminders", []):
            if not rv.get("enabled"):
                continue
            due = _parse(rv.get("next_due"))
            if due is None:
                continue
            events.append(
                CalendarEvent(
                    summary=f"{rv['pet_name']}: {rv.get('title')}"
                    if rv.get("pet_name")
                    else f"{rv.get('title')}",
                    start=due,
                    end=due + timedelta(days=1),
                    description=rv.get("category_label", ""),
                )
            )

        for car in view.get("cars", []):
            for field, info in (car.get("legal") or {}).items():
                due = _parse(info.get("expira"))
                if due is None:
                    continue
                events.append(
                    CalendarEvent(
                        summary=f"{car.get('name')}: {LEGAL_LABELS.get(field, field)}",
                        start=due,
                        end=due + timedelta(days=1),
                        description="Termen legal auto",
                    )
                )
            for info in (car.get("equipment") or {}).values():
                due = _parse(info.get("expira"))
                if due is None:
                    continue
                events.append(
                    CalendarEvent(
                        summary=f"{car.get('name')}: {info.get('label')}",
                        start=due,
                        end=due + timedelta(days=1),
                        description="Dotare auto",
                    )
                )

            for info in (car.get("service") or {}).values():
                due = _parse(info.get("due_date"))
                if due is None:
                    continue
                events.append(
                    CalendarEvent(
                        summary=f"{car.get('name')}: {info.get('label')}",
                        start=due,
                        end=due + timedelta(days=1),
                        description="Întreținere auto",
                    )
                )

        events.sort(key=lambda e: e.start)
        return events

    @property
    def event(self) -> CalendarEvent | None:
        """The next upcoming event (today or later)."""
        today = dt_util.now().date()
        for ev in self._all_events():
            if ev.start >= today:
                return ev
        return None

    async def async_get_events(
        self, hass: HomeAssistant, start_date: datetime, end_date: datetime
    ) -> list[CalendarEvent]:
        start = start_date.date()
        end = end_date.date()
        return [ev for ev in self._all_events() if start <= ev.start < end]
