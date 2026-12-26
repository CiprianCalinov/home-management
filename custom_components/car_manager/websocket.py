"""WebSocket API for the Car Manager frontend panel.

The panel never touches storage directly; it sends these commands and gets
back the freshly computed snapshot. Every write goes through the coordinator
so sensors and other panel clients update immediately.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol
import homeassistant.util.dt as dt_util
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .compute import build_full_view
from .const import DOMAIN


def _coordinator(hass: HomeAssistant):
    return hass.data[DOMAIN]["coordinator"]


def _snapshot(hass: HomeAssistant) -> dict[str, Any]:
    """The full payload the panel renders from: raw data + computed view."""
    coordinator = _coordinator(hass)
    store = coordinator.store
    today = dt_util.now().date()
    return {
        "raw": {
            "cars": store.cars,
            "fuel": store.data.get("fuel", []),
            "costs": store.data.get("costs", []),
            "settings": store.settings,
            "house": store.house,
            "pets": store.pets,
            "purchases": store.data.get("purchases", []),
        },
        "view": build_full_view(store.data, today),
    }


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/get_data"})
@websocket_api.async_response
async def ws_get_data(hass, connection, msg):
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/add_car", vol.Required("car"): dict}
)
@websocket_api.async_response
async def ws_add_car(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_add_car(msg["car"])
    await coordinator.async_notify_changed(cars_changed=True)
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/update_car",
        vol.Required("car_id"): str,
        vol.Required("car"): dict,
    }
)
@websocket_api.async_response
async def ws_update_car(hass, connection, msg):
    coordinator = _coordinator(hass)
    result = await coordinator.store.async_update_car(msg["car_id"], msg["car"])
    if result is None:
        connection.send_error(msg["id"], "not_found", "Car not found")
        return
    await coordinator.async_notify_changed(cars_changed=True)
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/delete_car", vol.Required("car_id"): str}
)
@websocket_api.async_response
async def ws_delete_car(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_delete_car(msg["car_id"])
    await coordinator.async_notify_changed(cars_changed=True)
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/add_fuel", vol.Required("entry"): dict}
)
@websocket_api.async_response
async def ws_add_fuel(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_add_fuel(msg["entry"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/delete_fuel", vol.Required("entry_id"): str}
)
@websocket_api.async_response
async def ws_delete_fuel(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_delete_fuel(msg["entry_id"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/add_cost", vol.Required("entry"): dict}
)
@websocket_api.async_response
async def ws_add_cost(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_add_cost(msg["entry"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/delete_cost", vol.Required("entry_id"): str}
)
@websocket_api.async_response
async def ws_delete_cost(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_delete_cost(msg["entry_id"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/update_settings", vol.Required("settings"): dict}
)
@websocket_api.async_response
async def ws_update_settings(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_update_settings(msg["settings"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/import_merge", vol.Required("data"): dict}
)
@websocket_api.async_response
async def ws_import_merge(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_import_merge(msg["data"])
    await coordinator.async_notify_changed(cars_changed=True)
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/scan",
        vol.Required("kind"): str,
        vol.Optional("image"): str,
        vol.Optional("images"): [str],
        vol.Optional("model"): str,
    }
)
@websocket_api.async_response
async def ws_scan(hass, connection, msg):
    from .vision import async_scan

    images = msg.get("images") or [msg.get("image", "")]
    result = await async_scan(hass, msg["kind"], images, msg.get("model", ""))
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/add_intervention",
        vol.Required("car_id"): str,
        vol.Required("item"): dict,
    }
)
@websocket_api.async_response
async def ws_add_intervention(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_add_intervention(msg["car_id"], msg["item"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/delete_intervention",
        vol.Required("car_id"): str,
        vol.Required("item_id"): str,
    }
)
@websocket_api.async_response
async def ws_delete_intervention(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_delete_intervention(msg["car_id"], msg["item_id"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/decode_vin", vol.Required("vin"): str}
)
@websocket_api.async_response
async def ws_decode_vin(hass, connection, msg):
    from .vision import async_decode_vin

    connection.send_result(msg["id"], await async_decode_vin(hass, msg["vin"]))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/upload_document",
        vol.Required("car_id"): str,
        vol.Required("kind"): str,
        vol.Optional("label"): str,
        vol.Required("thumb"): str,
        vol.Required("image"): str,
    }
)
@websocket_api.async_response
async def ws_upload_document(hass, connection, msg):
    from .docs import async_save_document, is_data_image

    if not is_data_image(msg["thumb"]) or not is_data_image(msg["image"]):
        connection.send_error(msg["id"], "invalid_image", "Document invalid (nu e imagine).")
        return

    coordinator = _coordinator(hass)
    doc = await coordinator.store.async_add_document_meta(
        msg["car_id"],
        {
            "kind": msg["kind"],
            "label": msg.get("label", ""),
            "thumb": msg["thumb"],
            "added": dt_util.now().date().isoformat(),
        },
    )
    if doc is None:
        connection.send_error(msg["id"], "not_found", "Car not found")
        return
    await async_save_document(hass, msg["car_id"], doc["id"], msg["image"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/get_document",
        vol.Required("car_id"): str,
        vol.Required("doc_id"): str,
    }
)
@websocket_api.async_response
async def ws_get_document(hass, connection, msg):
    from .docs import async_read_document

    # Only read files that are actually registered for this car — blocks any
    # attempt to point the path at something the user never uploaded.
    store = _coordinator(hass).store
    owner = store.owner(msg["car_id"])
    known = owner and any(d.get("id") == msg["doc_id"] for d in (owner.get("documents") or []))
    image = await async_read_document(hass, msg["car_id"], msg["doc_id"]) if known else None
    connection.send_result(msg["id"], {"image": image})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/delete_document",
        vol.Required("car_id"): str,
        vol.Required("doc_id"): str,
    }
)
@websocket_api.async_response
async def ws_delete_document(hass, connection, msg):
    from .docs import async_delete_document

    coordinator = _coordinator(hass)
    # Remove the file only if its metadata existed (a real, registered doc id).
    removed = await coordinator.store.async_delete_document_meta(msg["car_id"], msg["doc_id"])
    if removed:
        await async_delete_document(hass, msg["car_id"], msg["doc_id"])
        await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


# ------------------------------------------------------------------ house
@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/house_add_reminder", vol.Required("reminder"): dict}
)
@websocket_api.async_response
async def ws_house_add_reminder(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_add_reminder(msg["reminder"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/house_update_reminder",
        vol.Required("reminder_id"): str,
        vol.Required("reminder"): dict,
    }
)
@websocket_api.async_response
async def ws_house_update_reminder(hass, connection, msg):
    coordinator = _coordinator(hass)
    result = await coordinator.store.async_update_reminder(msg["reminder_id"], msg["reminder"])
    if result is None:
        connection.send_error(msg["id"], "not_found", "Reminder not found")
        return
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/house_delete_reminder", vol.Required("reminder_id"): str}
)
@websocket_api.async_response
async def ws_house_delete_reminder(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_delete_reminder(msg["reminder_id"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/house_complete_reminder",
        vol.Required("reminder_id"): str,
        vol.Optional("date"): str,
        vol.Optional("reading"): dict,
        vol.Optional("amount"): vol.Any(int, float, None),
        vol.Optional("note"): str,
    }
)
@websocket_api.async_response
async def ws_house_complete_reminder(hass, connection, msg):
    coordinator = _coordinator(hass)
    done_date = msg.get("date") or dt_util.now().date().isoformat()
    result = await coordinator.store.async_complete_reminder(
        msg["reminder_id"],
        done_date=done_date,
        reading=msg.get("reading"),
        amount=msg.get("amount"),
        note=msg.get("note", ""),
    )
    if result is None:
        connection.send_error(msg["id"], "not_found", "Reminder not found")
        return
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/house_add_reading", vol.Required("reading"): dict}
)
@websocket_api.async_response
async def ws_house_add_reading(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_add_reading(msg["reading"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/house_delete_reading", vol.Required("reading_id"): str}
)
@websocket_api.async_response
async def ws_house_delete_reading(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_delete_reading(msg["reading_id"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/house_update_settings", vol.Required("settings"): dict}
)
@websocket_api.async_response
async def ws_house_update_settings(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_update_house_settings(msg["settings"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/house_add_history", vol.Required("entry"): dict}
)
@websocket_api.async_response
async def ws_house_add_history(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_add_history(msg["entry"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/house_undo_complete", vol.Required("history_id"): str}
)
@websocket_api.async_response
async def ws_house_undo_complete(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_undo_complete(msg["history_id"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


# ------------------------------------------------------------- purchases
@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/purchase_save", vol.Required("purchase"): dict}
)
@websocket_api.async_response
async def ws_purchase_save(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_save_purchase(msg["purchase"])
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/purchase_delete", vol.Required("purchase_id"): str}
)
@websocket_api.async_response
async def ws_purchase_delete(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_delete_purchase(msg["purchase_id"])
    connection.send_result(msg["id"], _snapshot(hass))


# ------------------------------------------------------------------ pets
@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/pet_save", vol.Required("pet"): dict}
)
@websocket_api.async_response
async def ws_pet_save(hass, connection, msg):
    coordinator = _coordinator(hass)
    pet = await coordinator.store.async_save_pet(msg["pet"])
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], {**_snapshot(hass), "saved_id": pet["id"]})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/pet_delete", vol.Required("pet_id"): str}
)
@websocket_api.async_response
async def ws_pet_delete(hass, connection, msg):
    from .docs import async_delete_document

    coordinator = _coordinator(hass)
    for doc_id in await coordinator.store.async_delete_pet(msg["pet_id"]) or []:
        await async_delete_document(hass, msg["pet_id"], doc_id)
    await coordinator.async_notify_changed()
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/pet_add_weight",
        vol.Required("pet_id"): str,
        vol.Required("date"): str,
        vol.Required("kg"): vol.Any(int, float),
    }
)
@websocket_api.async_response
async def ws_pet_add_weight(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_add_weight(msg["pet_id"], msg["date"], msg["kg"])
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/pet_delete_weight",
        vol.Required("pet_id"): str,
        vol.Required("entry_id"): str,
    }
)
@websocket_api.async_response
async def ws_pet_delete_weight(hass, connection, msg):
    coordinator = _coordinator(hass)
    await coordinator.store.async_delete_weight(msg["pet_id"], msg["entry_id"])
    connection.send_result(msg["id"], _snapshot(hass))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/insight"})
@websocket_api.async_response
async def ws_insight(hass, connection, msg):
    from .vision import async_insight

    coordinator = _coordinator(hass)
    costs = (coordinator.data or {}).get("costs", {})
    summary = {
        "total_luna_curenta": costs.get("grand_month"),
        "total_an": costs.get("grand_total_year"),
        "combustibil_an": costs.get("fuel_total_year"),
        "service_taxe_an": costs.get("total_year"),
        "pe_categorii": costs.get("by_category"),
        "consum_l_100km": costs.get("consumption"),
    }
    connection.send_result(msg["id"], await async_insight(hass, summary))


@callback
def async_register_websocket(hass: HomeAssistant) -> None:
    """Register all panel websocket commands once."""
    if hass.data[DOMAIN].get("ws_registered"):
        return
    for handler in (
        ws_get_data,
        ws_add_car,
        ws_update_car,
        ws_delete_car,
        ws_add_fuel,
        ws_delete_fuel,
        ws_add_cost,
        ws_delete_cost,
        ws_update_settings,
        ws_import_merge,
        ws_scan,
        ws_decode_vin,
        ws_add_intervention,
        ws_delete_intervention,
        ws_upload_document,
        ws_get_document,
        ws_delete_document,
        ws_house_add_reminder,
        ws_house_update_reminder,
        ws_house_delete_reminder,
        ws_house_complete_reminder,
        ws_house_add_history,
        ws_house_undo_complete,
        ws_purchase_save,
        ws_purchase_delete,
        ws_pet_save,
        ws_pet_delete,
        ws_pet_add_weight,
        ws_pet_delete_weight,
        ws_house_add_reading,
        ws_house_delete_reading,
        ws_house_update_settings,
        ws_insight,
    ):
        websocket_api.async_register_command(hass, handler)
    hass.data[DOMAIN]["ws_registered"] = True
