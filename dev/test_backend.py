"""Run with: python dev/test_backend.py"""

import asyncio
import sys
import tempfile
import unittest
from datetime import date, datetime
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).parent))
import ha_stubs

ha_stubs.install()

from custom_components.car_manager import vision
from custom_components.car_manager.compute import _fuel_consumption, build_full_view
from custom_components.car_manager.notifier import HouseNotifier, _is_notify_day
from custom_components.car_manager.vision import _number, clean_fuel, clean_shopping
from custom_components.car_manager.calendar import HouseManagerCalendar  # noqa: F401

PIXEL = "data:image/jpeg;base64,/9j/4AAQ"


class Backend(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.hass = await ha_stubs.start(self.dir)

    async def asyncTearDown(self):
        self.tmp.cleanup()

    async def ws(self, command, /, **payload):
        return await ha_stubs.call(self.hass, command, **payload)

    async def reminder(self, **kw):
        data = await self.ws("house_add_reminder", reminder={"title": "x", **kw})
        return data["raw"]["house"]["reminders"][-1]["id"]

    async def complete(self, rid, day, **kw):
        data = await self.ws("house_complete_reminder", reminder_id=rid, date=day, **kw)
        return next(r for r in data["raw"]["house"]["reminders"] if r["id"] == rid), data

    async def test_old_data_is_kept(self):
        old = {
            "cars": {"h": {"id": "h", "name": "Honda", "legal": {"rca": "2027-02-28"}}},
            "fuel": [{"id": "f", "car_id": "h", "liters": 40}],
            "costs": [{"id": "c", "car_id": "h", "amount": 10, "date": "2026-01-01"}],
            "settings": {"notify_days": [5]},
            "house": {"reminders": [{"id": "r", "title": "Filtru", "category": "filtru",
                                     "next_due": "2027-02-28"}],
                      "settings": {"prices": {"gaz": 3.1}}},
        }
        hass = await ha_stubs.start(self.dir, old)
        data = await ha_stubs.call(hass, "get_data")
        self.assertEqual(data["raw"]["cars"], old["cars"])
        self.assertEqual(data["raw"]["fuel"], old["fuel"])
        self.assertEqual(data["raw"]["costs"], old["costs"])
        self.assertEqual(data["raw"]["house"]["reminders"], old["house"]["reminders"])
        self.assertEqual(data["raw"]["house"]["settings"]["prices"]["gaz"], 3.1)
        self.assertEqual(data["raw"]["settings"]["notify_days"], [5])
        self.assertEqual(data["raw"]["pets"], {})
        self.assertEqual(data["raw"]["house"]["settings"]["devices"]["calendars"], [])

    async def test_bill_keeps_its_day_and_filter_restarts(self):
        month = {"unit": "months", "every": 1}
        bill = await self.reminder(category="abonament", next_due="2027-01-05", recurrence=month)
        self.assertEqual((await self.complete(bill, "2027-01-08"))[0]["next_due"], "2027-02-05")
        early = await self.reminder(category="citire", next_due="2027-01-01", recurrence=month)
        self.assertEqual((await self.complete(early, "2026-12-30"))[0]["next_due"], "2027-02-01")
        late = await self.reminder(category="citire", next_due="2027-01-31", recurrence=month)
        self.assertEqual((await self.complete(late, "2027-03-02"))[0]["next_due"], "2027-03-31")
        filt = await self.reminder(category="filtru", next_due="2027-01-05", recurrence=month)
        self.assertEqual((await self.complete(filt, "2027-01-08"))[0]["next_due"], "2027-02-08")

    async def test_undo(self):
        rid = await self.reminder(category="citire", utility="gaz", next_due="2027-01-01",
                                  recurrence={"unit": "months", "every": 1})
        rem, data = await self.complete(rid, "2027-01-01", reading={"index": 100})
        first = data["raw"]["house"]["history"][-1]["id"]
        self.assertEqual(rem["next_due"], "2027-02-01")
        self.assertEqual(len(data["raw"]["house"]["readings"]), 1)
        _, data = await self.complete(rid, "2027-02-01")
        second = data["raw"]["house"]["history"][-1]["id"]
        # an older line goes away without moving the date back
        data = await self.ws("house_undo_complete", history_id=first)
        self.assertEqual(data["raw"]["house"]["reminders"][0]["next_due"], "2027-03-01")
        self.assertEqual(data["raw"]["house"]["readings"], [])
        data = await self.ws("house_undo_complete", history_id=second)
        self.assertEqual(data["raw"]["house"]["reminders"][0]["next_due"], "2027-02-01")
        self.assertEqual(data["raw"]["house"]["history"], [])

    async def test_one_time_task_and_undo(self):
        rid = await self.reminder(category="garantie", next_due="2027-01-01")
        rem, data = await self.complete(rid, "2026-12-30")
        self.assertTrue(rem["done"])
        data = await self.ws("house_undo_complete", history_id=data["raw"]["house"]["history"][0]["id"])
        self.assertFalse(data["raw"]["house"]["reminders"][0]["done"])
        self.assertTrue(data["raw"]["house"]["reminders"][0]["enabled"])

    async def test_pets(self):
        data = await self.ws("pet_save", pet={"name": " Rex ", "birth": "2020-05-01"})
        pet = data["saved_id"]
        await self.ws("pet_save", pet={"id": pet, "breed": "Beagle"})
        await self.ws("pet_add_weight", pet_id=pet, date="2026-12-01", kg=12.44)
        await self.ws("pet_add_weight", pet_id=pet, date="2026-11-01", kg=12)
        rid = await self.reminder(pet_id=pet, category="antiparazitar", title="Foresto",
                                  next_due="2027-02-14", recurrence={"unit": "months", "every": 8})
        data = await self.ws("upload_document", car_id=pet, kind="carnet", thumb=PIXEL, image=PIXEL)
        saved = data["raw"]["pets"][pet]
        self.assertEqual((saved["name"], saved["breed"]), ("Rex", "Beagle"))
        self.assertEqual([w["kg"] for w in saved["weights"]], [12.0, 12.44])
        self.assertEqual(data["view"]["house"]["reminders"][0]["pet_name"], "Rex")
        doc = saved["documents"][0]["id"]
        self.assertTrue((await self.ws("get_document", car_id=pet, doc_id=doc))["image"])
        self.assertEqual((await self.complete(rid, "2027-02-20"))[0]["next_due"], "2027-10-20")
        data = await self.ws("pet_delete", pet_id=pet)
        self.assertEqual(data["raw"]["pets"], {})
        self.assertEqual(data["raw"]["house"]["reminders"], [])
        self.assertEqual(list(self.dir.rglob("*.jpg")), [])

    async def test_fuel_saves_price_and_moves_mileage(self):
        await self.ws("add_car", car={"id": "h", "name": "Honda", "mileage": 100})
        data = await self.ws("add_fuel", entry={"car_id": "h", "date": "2026-12-26", "liters": 42.3,
                                                "price_per_liter": 7.489, "price_total": 316.78,
                                                "odometer": 600})
        self.assertEqual(data["raw"]["fuel"][0]["price_per_liter"], 7.489)
        self.assertEqual(data["raw"]["cars"]["h"]["mileage"], 600)

    async def test_shopping_receipts(self):
        read = clean_shopping({"store": "Kaufland", "date": "2026-12-23", "total": "1.000,50", "items": [
            {"name": "Lapte", "amount": "12,30", "group": "mancare"}, {"name": "Reducere", "amount": -2, "group": "x"},
            {"name": "Neclar", "amount": None}, {"name": ""}, "rest"]})
        self.assertEqual(read["total"], 1000.5)
        self.assertEqual([(i["amount"], i["group"]) for i in read["items"]],
                         [(12.3, "mancare"), (-2, "altele"), (None, "altele")])
        data = await self.ws("purchase_save", purchase=read)
        saved = data["raw"]["purchases"][0]
        self.assertEqual((saved["store"], len(saved["items"])), ("Kaufland", 3))
        data = await self.ws("purchase_save", purchase={**saved, "total": 990})
        self.assertEqual([p["total"] for p in data["raw"]["purchases"]], [990])
        data = await self.ws("import_merge", data=data["raw"])
        self.assertEqual(len(data["raw"]["purchases"]), 1)
        data = await self.ws("purchase_delete", purchase_id=saved["id"])
        self.assertEqual(data["raw"]["purchases"], [])

    async def test_scan_sends_every_photo(self):
        seen = {}

        def fake(key, model, prompt, images):
            seen.update(count=len(images), mime=images[0][1])
            return '{"store": "Lidl", "total": 10, "items": [{"name": "Pâine", "amount": 10, "group": "mancare"}]}'

        real, vision._blocking_call = vision._blocking_call, fake
        self.hass.config_entries.async_entries = lambda *_: [SimpleNamespace(data={"api_key": "k"}, subentries={})]
        try:
            many = await self.ws("scan", kind="shopping", images=[PIXEL, PIXEL])
            self.assertEqual((many["ok"], many["data"]["store"], seen["count"]), (True, "Lidl", 2))
            await self.ws("scan", kind="cost", image=PIXEL)
            self.assertEqual((seen["count"], seen["mime"]), (1, "image/jpeg"))
        finally:
            vision._blocking_call = real

    async def test_import_is_idempotent(self):
        await self.ws("pet_save", pet={"name": "Rex"})
        await self.reminder(category="filtru")
        raw = (await self.ws("get_data"))["raw"]
        again = (await self.ws("import_merge", data=raw))["raw"]
        self.assertEqual(len(again["pets"]), 1)
        self.assertEqual(len(again["house"]["reminders"]), 1)

    async def test_notifications(self):
        coordinator = self.hass.data["car_manager"]["coordinator"]
        now = datetime(2026, 12, 26, 9)
        store = coordinator.store
        await store.async_add_car({"id": "h", "name": "Honda", "legal": {"rca": "2027-01-15"}})
        pet = await store.async_save_pet({"name": "Rex"})
        await store.async_add_reminder({"title": "Vaccin", "category": "vaccin", "pet_id": pet["id"],
                                        "next_due": "2026-12-27"})
        coordinator.data = build_full_view(store.data, now.date())
        await HouseNotifier(self.hass, coordinator).async_run_check(now)
        self.assertEqual(self.hass.calls[0][2]["message"], "🐾 Rex: Vaccin — mâine")
        self.assertTrue(_is_notify_day(0, [7, 0]) and _is_notify_day(-1, [7]) and _is_notify_day(-14, [7]))
        self.assertFalse(_is_notify_day(20, [30, 7]) or _is_notify_day(-3, [7]))


class Numbers(unittest.TestCase):
    def test_consumption_full_to_full(self):
        def f(odo, liters, full=True):
            return {"car_id": "h", "odometer": odo, "liters": liters, "full": full}

        self.assertEqual(_fuel_consumption([f(1000, 40), f(1500, 30)]), {"h": 6.0})
        self.assertEqual(_fuel_consumption([f(1000, 40), f(1300, 10, False), f(1500, 20)]), {"h": 6.0})
        self.assertEqual(_fuel_consumption([f(800, 9, False), f(1000, 40), f(1500, 30)]), {"h": 6.0})
        self.assertEqual(_fuel_consumption([f(1000, 40)]), {})

    def test_service_date(self):
        car = {"id": "h", "service": {"revizie": {"interval_days": 365, "last_date": "2026-06-06"}}}
        view = build_full_view({"cars": {"h": car}}, date(2026, 12, 26))
        self.assertEqual(view["cars"][0]["service"]["revizie"]["due_date"], "2027-06-06")
        self.assertEqual(view["cars"][0]["service"]["revizie"]["days_remaining"], 162)

    def test_receipt_numbers(self):
        for raw, want in (("42,30", 42.3), ("1.316,83 RON", 1316.83), ("7.489", 7.489), (0, None),
                          ("-", None), (None, None), (True, None)):
            self.assertEqual(_number(raw), want)

    def test_receipt_check(self):
        ok = clean_fuel({"liters": "42,30", "price_per_liter": 7.489, "price_total": 316.78, "date": "2026-12-26"})
        self.assertEqual((ok["check"], ok["computed"], ok["date"]), ("ok", None, "2026-12-26"))
        self.assertEqual(clean_fuel({"liters": 42.3, "price_per_liter": 7.489, "price_total": 350})["check"], "mismatch")
        part = clean_fuel({"liters": 40, "price_total": 300, "date": "26.12.2026"})
        self.assertEqual((part["price_per_liter"], part["computed"], part["date"]), (7.5, "price_per_liter", None))
        self.assertEqual(clean_fuel({"liters": 40})["check"], "incomplete")


if __name__ == "__main__":
    unittest.main()
