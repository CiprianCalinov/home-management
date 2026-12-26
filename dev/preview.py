"""Run the panel in a browser, on the integration's real code.

    python dev/preview.py [data.json] [port]

data.json (optional) holds {"store": ..., "hass": {"states", "calendars",
"energy"}}; what you change in the page is written back to it. Reading photos
needs Home Assistant's Gemini key, so here it answers with sample numbers.
"""

from __future__ import annotations

import asyncio
import json
import sys
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import ha_stubs

ha_stubs.install()

from custom_components.car_manager import vision

DATA = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8791
seed = json.loads(DATA.read_text(encoding="utf-8")) if DATA and DATA.exists() else {}

SAMPLES = {
    "cost": {"date": "2026-12-20", "amount": 350, "category": "service", "note": "Exemplu, nu poza ta"},
    "talon": {"plate": "B 00 TST", "make": "Dacia", "model": "Logan", "vin": "UU1LSD00000000000", "year": 2019},
}


async def sample_scan(hass, kind, images, model=""):
    await asyncio.sleep(1.2)
    if kind == "fuel":
        data = vision.clean_fuel(
            {"date": "2026-12-26", "liters": "42,30", "price_per_liter": 7.489, "price_total": 316.78, "station": "Exemplu, nu bonul tău"}
        )
        return {"ok": True, "data": data}
    if kind == "shopping":
        lines = [("Lapte 1,5%", 11.98, "mancare"), ("Pâine feliată", 6.49, "mancare"), ("Apă plată 6x2L", 15.99, "bauturi"),
                 ("Garanție SGR", 3, "bauturi"), ("Detergent rufe", 54.99, "curatenie"), ("Hrană câini 10 kg", 89.9, "animale"), ("Reducere", -5, "altele")]
        return {"ok": True, "data": vision.clean_shopping({"store": "Exemplu, nu bonul tău", "date": "2026-12-23", "total": 177.35,
                "items": [{"name": n, "amount": a, "group": g} for n, a, g in lines]})}
    return {"ok": True, "data": SAMPLES[kind]}


vision.async_scan = sample_scan


async def save(self, data):
    if DATA:
        seed["store"] = data
        DATA.write_text(json.dumps(seed, ensure_ascii=False, indent=1), encoding="utf-8")


ha_stubs.MemoryStore.async_save = save

loop = asyncio.new_event_loop()
threading.Thread(target=loop.run_forever, daemon=True).start()


def run(coro):
    return asyncio.run_coroutine_threadsafe(coro, loop).result(60)


config_dir = DATA.parent / "proba-poze" if DATA else Path(tempfile.mkdtemp())
hass = run(ha_stubs.start(config_dir, seed.get("store")))


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ha_stubs.ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def answer(self, code, body):
        raw = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path == "/house.json":
            return self.answer(200, seed.get("hass") or {})
        super().do_GET()

    def do_POST(self):
        msg = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        kind = msg.pop("type").removeprefix("car_manager/")
        try:
            self.answer(200, run(ha_stubs.call(hass, kind, **msg)))
        except Exception as err:  # noqa: BLE001
            self.answer(500, {"message": str(err)})

    def log_message(self, *args):
        pass


print(f"http://localhost:{PORT}/car-manager-preview.html", flush=True)
ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
