"""Just enough of Home Assistant to run the integration's own code locally.

Used by the preview server and the tests. Not part of the integration.
"""

from __future__ import annotations

import asyncio
import json
import sys
import types
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class _Anything:
    """Accepts any call or attribute; hashable, so it works as a schema key."""

    def __init__(self, *args, **kwargs):
        self.args = args

    def __call__(self, *args, **kwargs):
        return args[0] if len(args) == 1 and callable(args[0]) else _Anything(*args)

    def __getattr__(self, name):
        if name.startswith("__"):
            raise AttributeError(name)
        return _Anything()


class _Module(types.ModuleType):
    __path__: list[str] = []

    def __getattr__(self, name):
        if name.startswith("__"):
            raise AttributeError(name)
        return type(name, (_Anything,), {"__class_getitem__": classmethod(lambda cls, _: cls)})


class MemoryStore:
    """Store that keeps its data in memory (JSON round trip, like the real one)."""

    initial: dict | None = None

    def __init__(self, *_):
        self.saved = None

    async def async_load(self):
        return json.loads(json.dumps(self.initial)) if self.initial else None

    async def async_save(self, data):
        self.saved = json.dumps(data)


class Coordinator:
    def __class_getitem__(cls, _):
        return cls

    def __init__(self, hass, *_, **__):
        self.hass, self.data = hass, None

    async def async_refresh(self):
        self.data = await self._async_update_data()


class Hass:
    def __init__(self, config_dir: Path):
        self.data: dict = {}
        self.calls: list = []
        self.config = types.SimpleNamespace(path=lambda *p: str(config_dir.joinpath(*p)))
        self.config_entries = types.SimpleNamespace(async_entries=lambda *_: [])

        async def async_call(domain, service, data=None, **_):
            self.calls.append((domain, service, data))

        self.services = types.SimpleNamespace(async_call=async_call)

    async def async_add_executor_job(self, func, *args):
        return await asyncio.to_thread(func, *args)


def install() -> None:
    for name in (
        "voluptuous", "aiohttp", "homeassistant", "homeassistant.core", "homeassistant.config_entries",
        "homeassistant.loader", "homeassistant.components", "homeassistant.components.frontend",
        "homeassistant.components.panel_custom", "homeassistant.components.http",
        "homeassistant.components.websocket_api", "homeassistant.components.calendar",
        "homeassistant.helpers", "homeassistant.helpers.aiohttp_client",
        "homeassistant.helpers.config_validation", "homeassistant.helpers.dispatcher",
        "homeassistant.helpers.entity_platform", "homeassistant.helpers.event",
        "homeassistant.helpers.storage", "homeassistant.helpers.update_coordinator",
        "homeassistant.util", "homeassistant.util.dt",
    ):
        sys.modules[name] = _Module(name)
    for name, module in list(sys.modules.items()):
        parent, _, child = name.rpartition(".")
        if name.startswith("homeassistant.") and parent in sys.modules:
            setattr(sys.modules[parent], child, module)

    sys.modules["homeassistant.core"].callback = lambda func: func
    sys.modules["homeassistant.helpers.storage"].Store = MemoryStore
    sys.modules["homeassistant.helpers.update_coordinator"].DataUpdateCoordinator = Coordinator
    sys.modules["homeassistant.helpers.dispatcher"].async_dispatcher_send = lambda *_: None
    sys.modules["homeassistant.util.dt"].now = lambda: datetime.now().astimezone()

    api = sys.modules["homeassistant.components.websocket_api"]
    api.async_response = lambda func: func

    def websocket_command(schema):
        def decorate(func):
            func.command = next(
                v for k, v in schema.items() if getattr(k, "args", None) == ("type",)
            )
            return func

        return decorate

    api.websocket_command = websocket_command
    api.async_register_command = lambda hass, func: hass.data.setdefault("ws", {}).__setitem__(
        func.command, func
    )
    sys.path.insert(0, str(ROOT))


async def start(config_dir: Path, initial: dict | None = None) -> Hass:
    """Load the integration's store, coordinator and websocket commands."""
    from custom_components.car_manager.coordinator import CarManagerCoordinator
    from custom_components.car_manager.store import CarManagerStore
    from custom_components.car_manager.websocket import async_register_websocket

    MemoryStore.initial = initial
    hass = Hass(config_dir)
    store = CarManagerStore(hass)
    await store.async_load()
    coordinator = CarManagerCoordinator(hass, store)
    await coordinator.async_refresh()
    hass.data["car_manager"] = {"coordinator": coordinator, "store": store}
    async_register_websocket(hass)
    return hass


async def call(hass: Hass, command: str, /, **payload):
    """Send one websocket command and return its result."""
    out: dict = {}
    connection = types.SimpleNamespace(
        send_result=lambda _id, result=None: out.update(result=result),
        send_error=lambda _id, code, message: out.update(error=f"{code}: {message}"),
    )
    await hass.data["ws"][f"car_manager/{command}"](hass, connection, {"id": 1, **payload})
    if "error" in out:
        raise RuntimeError(out["error"])
    return out["result"]
