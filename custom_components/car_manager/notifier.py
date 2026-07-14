"""Daily notification engine for House Manager.

Fires once a day (at the configured local hour) and pushes a single digest of
everything due soon — house reminders on their lead days, plus car deadlines
within their notify window. This removes the need for a hand-written
automation calling the ``notify_due`` service.
"""

from __future__ import annotations

import logging

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.event import async_track_time_change

from .const import DEFAULT_NOTIFY_HOUR

_LOGGER = logging.getLogger(__name__)


class HouseNotifier:
    """Owns the daily time trigger and builds/sends the reminder digest."""

    def __init__(self, hass: HomeAssistant, coordinator) -> None:
        self.hass = hass
        self.coordinator = coordinator
        self._unsub = None

    @callback
    def async_start(self) -> None:
        # Tick every hour on the hour; we only act when the hour matches the
        # user's configured notify time, so the time can be changed from the
        # panel without reloading the integration.
        self._unsub = async_track_time_change(self.hass, self._async_tick, minute=0, second=0)

    @callback
    def async_stop(self) -> None:
        if self._unsub:
            self._unsub()
            self._unsub = None

    def _notify_hour(self) -> int:
        settings = self.coordinator.store.house.get("settings") or {}
        raw = str(settings.get("notify_time") or "")
        try:
            return int(raw.split(":")[0])
        except (ValueError, IndexError):
            return DEFAULT_NOTIFY_HOUR

    async def _async_tick(self, now) -> None:
        if now.hour != self._notify_hour():
            return
        await self.async_run_check(now)

    async def async_run_check(self, now) -> None:
        """Build the digest from the current snapshot and send it if non-empty."""
        store = self.coordinator.store
        view = self.coordinator.data or {}
        today_iso = now.date().isoformat()

        house_lines: list[str] = []
        to_mark: list[str] = []
        house = view.get("house") or {}
        for rv in house.get("reminders", []):
            if not rv.get("enabled") or rv.get("days") is None:
                continue
            days = rv["days"]
            lead = rv.get("lead_days") or [0]
            if days not in lead and days >= 0:
                continue  # not a lead day and not overdue
            rem = next(
                (r for r in store.house.get("reminders", []) if r.get("id") == rv["id"]),
                None,
            )
            if rem and rem.get("last_notified") == today_iso:
                continue
            house_lines.append(f"🏠 {rv['title']} — {_when(days)}")
            to_mark.append(rv["id"])

        car_lines: list[str] = []
        settings = store.settings
        if settings.get("notify_enabled", True):
            threshold = max(settings.get("notify_days") or [30])
            for car in view.get("cars", []):
                for alert in car.get("attention", []):
                    days = alert.get("days")
                    if days is None or days <= threshold:
                        car_lines.append(f"🚗 {car['name']}: {alert['label']} — {_when(days)}")

        if not house_lines and not car_lines:
            return

        message = "\n".join(house_lines + car_lines)
        await self._send("House Manager — de făcut", message)
        for rid in to_mark:
            await store.async_mark_notified(rid, today_iso)

    async def _send(self, title: str, message: str) -> None:
        store = self.coordinator.store
        service = (store.house.get("settings") or {}).get("notify_service") or store.settings.get(
            "notify_service"
        )
        if service and "." in service:
            domain, name = service.split(".", 1)
            await self.hass.services.async_call(
                domain, name, {"title": title, "message": message}, blocking=False
            )
        else:
            await self.hass.services.async_call(
                "persistent_notification",
                "create",
                {"title": title, "message": message, "notification_id": "house_manager_due"},
                blocking=False,
            )


def _when(days: int | None) -> str:
    if days is None:
        return "verifică"
    if days < 0:
        return f"expirat de {abs(days)} zile"
    if days == 0:
        return "azi"
    if days == 1:
        return "mâine"
    return f"în {days} zile"
