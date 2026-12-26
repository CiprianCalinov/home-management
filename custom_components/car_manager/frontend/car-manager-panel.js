/**
 * House Manager — Home Assistant sidebar panel (v1, „Lista").
 *
 * One list with everything that has a date (house, cars, dogs, calendars), a
 * small calendar next to it, and one page per area. Self-contained web
 * component, no build step. Data comes from the car_manager/* websocket
 * commands; every write returns the fresh snapshot the page is drawn from.
 * Values from the house (energy, calendars, watched entities) are read live
 * from Home Assistant.
 */

const TABS = [
  ["acasa", "Acasă", "home"],
  ["casa", "Casă", "wrench"],
  ["cumparaturi", "Cumpărături", "cart"],
  ["masini", "Mașini", "car"],
  ["caini", "Cățeluși", "paw"],
];

const LEGAL = {
  rca: { label: "RCA", hasStart: true, cost: "asigurare" },
  itp: { label: "ITP", cost: "taxe" },
  rovinieta: { label: "Rovinietă", cost: "taxe" },
  casco: { label: "CASCO", hasStart: true, cost: "asigurare" },
};
const SERVICE = {
  revizie: { label: "Revizie", km: 15000, days: 365 },
  ulei: { label: "Ulei motor", km: 15000, days: 365 },
  distributie: { label: "Distribuție", km: 90000, days: 1825 },
  filtru_polen: { label: "Filtru polen", km: 15000, days: 365 },
  lichid_frana: { label: "Lichid frână", km: 0, days: 730 },
  antigel: { label: "Antigel", km: 0, days: 1460 },
};
const EQUIPMENT = { trusa_medicala: "Trusă medicală", stingator: "Stingător" };

const COST_CATS = {
  service: "Service, reparații",
  asigurare: "Asigurare",
  taxe: "Taxe, rovinietă, ITP",
  anvelope: "Anvelope",
  altele: "Altele",
};
const COST_LABEL = { ...COST_CATS, combustibil: "Combustibil", interventie: "Service, reparații" };

const CAR_DOCS = {
  talon: "Talon", rca: "RCA", itp: "ITP", rovinieta: "Rovinietă", casco: "CASCO",
  asigurare: "Altă asigurare", altele: "Alt document",
};
const PET_DOCS = {
  poza: "Poză cu el", carnet: "Carnet de sănătate", reteta: "Rețetă", analize: "Analize", altele: "Alt document",
};

const UTIL = {
  gaz: { label: "Gaz", unit: "m³", icon: "flame", color: "casa" },
  apa: { label: "Apă", unit: "m³", icon: "drop", color: "albastru" },
  curent: { label: "Curent", unit: "kWh", icon: "bolt", color: "curent" },
};

const GROUPS = {
  mancare: "Mâncare", bauturi: "Băuturi", curatenie: "Curățenie", ingrijire: "Îngrijire", animale: "Animale", altele: "Altele",
};

const HOUSE_CATS = {
  filtru: ["Filtru, consumabil", "drop"],
  abonament: ["Factură, abonament", "receipt"],
  citire: ["Citire contor", "gauge"],
  revizie: ["Revizie, verificare", "wrench"],
  garantie: ["Garanție", "shield"],
  altele: ["Altceva", "bell"],
};
const PET_CATS = {
  vaccin: ["Vaccin", "shield"],
  deparazitare: ["Deparazitare internă", "pill"],
  antiparazitar: ["Zgardă, antiparazitar extern", "collar"],
  control: ["Control veterinar", "heart"],
  tuns: ["Tuns, igienă", "scissors"],
  tratament: ["Tratament", "pill"],
  altele: ["Altceva", "paw"],
};
// Starting points only; every one can be changed in the form.
const PET_PRESETS = [
  ["Zgardă Foresto", "antiparazitar", "months:8"],
  ["Deparazitare internă", "deparazitare", "months:3"],
  ["Vaccin anual", "vaccin", "months:12"],
  ["Vaccin antirabic", "vaccin", "months:12"],
  ["Control veterinar", "control", "months:12"],
  ["Tuns", "tuns", "months:2"],
];

const REPEATS = [
  ["once", "O singură dată"],
  ["weeks:1", "În fiecare săptămână"],
  ["months:1", "În fiecare lună"],
  ["months:2", "La 2 luni"],
  ["months:3", "La 3 luni"],
  ["months:6", "La 6 luni"],
  ["months:8", "La 8 luni"],
  ["months:12", "În fiecare an"],
  ["custom", "Alt interval"],
];
const LEADS = [[30, "30 de zile"], [14, "14 zile"], [7, "7 zile"], [3, "3 zile"], [1, "1 zi"], [0, "în aceeași zi"]];

const MONTHS = ["Ianuarie", "Februarie", "Martie", "Aprilie", "Mai", "Iunie", "Iulie", "August", "Septembrie", "Octombrie", "Noiembrie", "Decembrie"];
const MON = ["ian", "feb", "mar", "apr", "mai", "iun", "iul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["duminică", "luni", "marți", "miercuri", "joi", "vineri", "sâmbătă"];

const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  cart: '<path d="M3 4h2.5l2 11h10l2.5-8H6.5"/><circle cx="9" cy="19.5" r="1.2"/><circle cx="16.5" cy="19.5" r="1.2"/>',
  car: '<path d="M5 11l1.6-4.600A2 2 0 0 1 8.5 5h7a2 2 0 0 1 1.9 1.400L19 11"/><path d="M3 17v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4z"/><path d="M6 17v2M18 17v2M7 14h.01M17 14h.01"/>',
  paw: '<ellipse cx="6" cy="11" rx="1.7" ry="2.3"/><ellipse cx="10" cy="6.5" rx="1.7" ry="2.3"/><ellipse cx="14.5" cy="6.5" rx="1.7" ry="2.3"/><ellipse cx="18.3" cy="11" rx="1.7" ry="2.3"/><path d="M12.2 12c-2.7 0-5 3-5 5.2 0 1.5 1.1 2.3 2.4 2.3 1 0 1.6-.5 2.6-.5s1.6.5 2.6.5c1.3 0 2.4-.8 2.4-2.3 0-2.2-2.3-5.2-5-5.200z"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  wrench: '<path d="M14.7 6.300a4 4 0 0 0-5.2 5.200L4 17l3 3 5.5-5.5a4 4 0 0 0 5.2-5.200L15 12l-3-3z"/>',
  bin: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.5 2-4.5.5 1.5 1.5 2 2 2 .5-3 0-5.5 2-8.5z"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  pill: '<rect x="2.5" y="8" width="19" height="8" rx="4" transform="rotate(-40 12 12)"/><path d="M9.4 9.200l5 6"/>',
  collar: '<ellipse cx="12" cy="10" rx="9" ry="5"/><circle cx="12" cy="18" r="3"/>',
  heart: '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 8L20 18M8.5 16L20 6"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  fuel: '<path d="M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M3 21h13M8 8h3M14 11h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  prev: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  calendar: '<path d="M4 6h16v15H4zM4 11h16M8 3v5M16 3v5"/>',
  doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6"/>',
  scale: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9a6 6 0 0 1 8 0l-2.5 3h-3z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  wallet: '<path d="M4 6h14v3M4 6v13h16V9H6a2 2 0 0 1-2-2"/><path d="M16 14h.01"/>',
  edit: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
  phone: '<path d="M6 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z"/>',
  battery: '<path d="M3 8h15v8H3zM21 11v2M6 11v2M9 11v2"/>',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ICONS.bell}</svg>`;
const tile = (n, color) => `<span class="tile ${color}">${icon(n)}</span>`;

// Listă curată de mărci → modele (focus piața RO). „Altă marcă" / „Alt model"
// permit scriere liberă pentru ce nu e în listă.
const CAR_MAKES = {
  Dacia: ["Logan", "Sandero", "Duster", "Spring", "Jogger", "Lodgy", "Dokker", "Logan MCV"],
  Volkswagen: ["Golf", "Passat", "Polo", "Tiguan", "Touran", "T-Roc", "T-Cross", "Arteon", "Up", "Caddy", "Sharan", "Jetta"],
  Skoda: ["Octavia", "Fabia", "Superb", "Kodiaq", "Karoq", "Rapid", "Scala", "Kamiq", "Roomster", "Yeti"],
  Renault: ["Clio", "Megane", "Captur", "Kadjar", "Scenic", "Laguna", "Talisman", "Koleos", "Twingo", "Espace"],
  Ford: ["Focus", "Fiesta", "Mondeo", "Kuga", "Puma", "EcoSport", "C-Max", "S-Max", "Galaxy", "Transit"],
  Opel: ["Astra", "Corsa", "Insignia", "Mokka", "Zafira", "Vectra", "Meriva", "Crossland", "Grandland"],
  BMW: ["Seria 1", "Seria 2", "Seria 3", "Seria 4", "Seria 5", "Seria 6", "Seria 7", "X1", "X3", "X5", "X6"],
  "Mercedes-Benz": ["Clasa A", "Clasa B", "Clasa C", "Clasa E", "Clasa S", "GLA", "GLC", "GLE", "CLA", "Vito", "Sprinter"],
  Audi: ["A1", "A3", "A4", "A5", "A6", "A7", "A8", "Q2", "Q3", "Q5", "Q7", "Q8"],
  Toyota: ["Aygo", "Yaris", "Corolla", "Auris", "C-HR", "RAV4", "Avensis", "Camry", "Hilux", "Proace"],
  Hyundai: ["i10", "i20", "i30", "Tucson", "Kona", "Santa Fe", "ix35", "Accent", "Bayon"],
  Kia: ["Picanto", "Rio", "Ceed", "Sportage", "Sorento", "Stonic", "Niro", "XCeed"],
  Peugeot: ["208", "308", "508", "2008", "3008", "5008", "207", "307", "Partner", "Rifter"],
  "Citroën": ["C1", "C3", "C4", "C5", "Berlingo", "C3 Aircross", "C4 Cactus", "C-Elysée"],
  Fiat: ["500", "Panda", "Punto", "Tipo", "Doblo", "500X", "500L"],
  Nissan: ["Micra", "Qashqai", "Juke", "X-Trail", "Note", "Leaf", "Navara"],
  Honda: ["Civic", "Accord", "CR-V", "Jazz", "HR-V"],
  Mazda: ["2", "3", "6", "CX-3", "CX-30", "CX-5"],
  Volvo: ["V40", "V60", "V90", "XC40", "XC60", "XC90", "S60", "S90"],
  Seat: ["Ibiza", "Leon", "Ateca", "Arona", "Toledo", "Alhambra"],
  Suzuki: ["Swift", "Vitara", "SX4", "Ignis", "Jimny", "Baleno"],
  Mitsubishi: ["ASX", "Outlander", "Lancer", "Space Star", "L200"],
  Chevrolet: ["Spark", "Aveo", "Cruze", "Captiva", "Orlando"],
  Tesla: ["Model 3", "Model Y", "Model S", "Model X"],
};

// WMI (primele 3 caractere din VIN) → marcă. Acoperire pentru mărci uzuale în RO.
const WMI_MAKE = {
  UU1: "Dacia", UU5: "Dacia", UU6: "Dacia",
  VF1: "Renault", VF2: "Renault", VF6: "Renault",
  WVW: "Volkswagen", WV1: "Volkswagen", WV2: "Volkswagen", WVG: "Volkswagen", "1VW": "Volkswagen", "3VW": "Volkswagen",
  TMB: "Skoda", TMP: "Skoda",
  WF0: "Ford", "1FA": "Ford", "2FA": "Ford",
  W0L: "Opel", W0V: "Opel",
  WBA: "BMW", WBS: "BMW", WBY: "BMW", "4US": "BMW", "5UX": "BMW",
  WDB: "Mercedes-Benz", WDD: "Mercedes-Benz", WDC: "Mercedes-Benz", WDF: "Mercedes-Benz", W1K: "Mercedes-Benz", W1V: "Mercedes-Benz",
  WAU: "Audi", WA1: "Audi", TRU: "Audi",
  VF3: "Peugeot",
  VF7: "Citroën",
  ZFA: "Fiat", ZFF: "Fiat",
  SJN: "Nissan", VSK: "Nissan", JN1: "Nissan",
  JHM: "Honda", SHH: "Honda", SHS: "Honda", JHL: "Honda",
  JMZ: "Mazda", JM1: "Mazda",
  YV1: "Volvo", YV4: "Volvo",
  VSS: "Seat",
  TSM: "Suzuki", JSA: "Suzuki",
  JMB: "Mitsubishi", JMY: "Mitsubishi",
  TMA: "Hyundai", KMH: "Hyundai", NLH: "Hyundai",
  KNA: "Kia", KNB: "Kia", KNE: "Kia", U5Y: "Kia", U6Y: "Kia",
  JTD: "Toyota", JTM: "Toyota", SB1: "Toyota", VNK: "Toyota", NMT: "Toyota",
  "5YJ": "Tesla", "7SA": "Tesla", LRW: "Tesla",
};

// Caracterul 10 din VIN = anul modelului (ciclu de 30 ani, fără I,O,Q,U,Z,0).
const VIN_YEAR_CODES = "ABCDEFGHJKLMNPRSTVWXY123456789";
function vinModelYear(ch) {
  if (!ch) return null;
  const i = VIN_YEAR_CODES.indexOf(String(ch).toUpperCase());
  if (i < 0) return null;
  const now = new Date().getFullYear();
  let y = 1980 + i;
  while (y + 30 <= now + 1) y += 30;
  return y;
}

// ------------------------------------------------------------------ helpers
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nr = (v, digits = 0) =>
  Number(v || 0).toLocaleString("ro-RO", { minimumFractionDigits: 0, maximumFractionDigits: digits });
const lei = (v) => `${nr(v, Math.abs(v || 0) < 100 && v % 1 ? 2 : 0)} lei`;
// Accepts what people type here: 42,30 or 42.30 or 1.316,83
const num = (v) => {
  let t = String(v ?? "").replace(/[^\d.,-]/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : null;
};
const inp = (v) => (v == null ? "" : String(v).replace(".", ","));
const day = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00`);
const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const diffDays = (a, b) => Math.round((day(a) - day(b)) / 86400000);
const addDays = (iso, n) => {
  const d = day(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
};
const addMonths = (iso, n) => {
  const d = day(iso);
  const want = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(want, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return isoOf(d);
};
const addRepeat = (iso, r) =>
  r.unit === "months" ? addMonths(iso, r.every) : addDays(iso, r.every * (r.unit === "weeks" ? 7 : 1));
const units = (n, one, many) => {
  const a = Math.abs(n);
  return a === 1 ? one : `${nr(a)}${a % 100 > 19 || (a > 99 && a % 100 === 0) ? " de" : ""} ${many}`;
};
const zile = (n) => units(n, "o zi", "zile");
const plain = (s) => String(s || "").replace(/[\p{Extended_Pictographic}\uFE0F]/gu, "").trim();
const isImg = (s) => /^data:image\/(?:jpeg|jpg|png|webp);base64,/.test(s || "");
const opts = (pairs, selected) =>
  pairs.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(selected ?? "") ? " selected" : ""}>${esc(l)}</option>`).join("");
const field = (label, control, hint = "") =>
  `<label class="f"><span>${label}</span>${control}${hint ? `<small>${hint}</small>` : ""}</label>`;
const input = (name, value = "", attrs = "") => `<input name="${name}" value="${esc(value)}" ${attrs}>`;
const decimal = (name, value, attrs = "") => input(name, inp(value), `inputmode="decimal" autocomplete="off" ${attrs}`);
const dateIn = (name, value, attrs = "") => input(name, value || "", `type="date" ${attrs}`);
const check = (name, label, on) =>
  `<label class="ck"><input type="checkbox" name="${name}"${on ? " checked" : ""}><span>${label}</span></label>`;

class CarManagerPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tab = "acasa";
    this._carId = null;
    this._petId = null;
    this._month = null; // {y, m} shown in the calendar
    this._day = null; // day opened in the calendar
    this._all = false; // the whole list, not only its first rows
    this._events = []; // from the chosen Home Assistant calendars
    this._energy = null; // [{y, m, kwh}] for the last 12 months
    this._data = null;
  }

  // ---------------------------------------------------------------- hass
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    this.toggleAttribute("dark", !!(hass.themes && hass.themes.darkMode));
    if (first) {
      this._start();
      return;
    }
    const sig = this._watchSig();
    if (sig !== this._sig) {
      this._sig = sig;
      if (this._data && this._tab === "acasa") this._render();
    }
  }
  get hass() {
    return this._hass;
  }
  set narrow(v) {
    this._narrow = v;
    this.toggleAttribute("narrow", !!v);
  }
  set panel(p) {
    this._panel = p;
  }

  connectedCallback() {
    this._timer = setInterval(() => this._refresh(), 10 * 60 * 1000);
    this._onShow = () => document.visibilityState === "visible" && Date.now() - (this._readAt || 0) > 60000 && this._refresh();
    document.addEventListener("visibilitychange", this._onShow);
  }
  disconnectedCallback() {
    clearInterval(this._timer);
    document.removeEventListener("visibilitychange", this._onShow);
  }

  async _start() {
    this.shadowRoot.innerHTML = `<style>${CSS_TEXT}</style><header></header><main></main><nav aria-label="Secțiuni"></nav>
      <dialog></dialog><div class="toasts" aria-live="polite"></div>`;
    const root = this.shadowRoot;
    root.addEventListener("click", (e) => this._click(e));
    root.addEventListener("change", (e) => this._change(e));
    root.addEventListener("input", (e) => this._input(e));
    root.addEventListener("submit", (e) => this._submit(e));
    root.querySelector("dialog").addEventListener("close", (e) => !e.target.open && (this._sheet = null));
    root.querySelector("main").innerHTML = `<p class="wait">Se încarcă…</p>`;
    await this._refresh();
  }

  async _refresh() {
    try {
      this._data = await this._call("get_data");
      this._error = null;
    } catch (err) {
      this._error = this._errText(err);
    }
    this._readAt = Date.now();
    if (this._drawn !== "setari" || this._tab !== "setari") this._render();
    if (this._data) await this._readHouse();
  }

  _call(type, payload = {}) {
    return this._hass.connection.sendMessagePromise({ type: `car_manager/${type}`, ...payload });
  }
  _errText(err) {
    return (err && (err.message || err.code)) || String(err);
  }

  /** Send a change and redraw. Returns the snapshot, or null when it failed. */
  async _save(type, payload, message) {
    try {
      this._data = await this._call(type, payload);
    } catch (err) {
      this._toast(`Nu s-a salvat: ${this._errText(err)}`);
      return null;
    }
    this._render();
    if (message) this._toast(message);
    return this._data;
  }

  // ------------------------------------------------- live data from the house
  get _devices() {
    const d = (this._data && this._data.raw.house.settings.devices) || {};
    return { calendars: d.calendars || [], energy: d.energy || "", watch: d.watch || [] };
  }
  _watchSig() {
    return this._data ? this._devices.watch.map((w) => (this._hass.states[w.entity] || {}).state).join("|") : "";
  }

  async _readHouse() {
    const { calendars, energy } = this._devices;
    const today = this._today;
    const start = encodeURIComponent(`${addDays(today, -31)}T00:00:00Z`);
    const end = encodeURIComponent(`${addDays(today, 400)}T00:00:00Z`);
    const lists = await Promise.all(
      calendars.map((id) =>
        this._hass
          .callApi("GET", `calendars/${id}?start=${start}&end=${end}`)
          .then((list) =>
            list.map((e) => ({ cal: id, title: plain(e.summary), date: String((e.start || {}).date || (e.start || {}).dateTime || "").slice(0, 10) }))
          )
          .catch(() => [])
      )
    );
    this._events = lists.flat().filter((e) => e.date);
    this._energy = null;
    if (energy) {
      const from = day(today);
      from.setDate(1);
      from.setMonth(from.getMonth() - 11);
      from.setHours(0, 0, 0, 0);
      try {
        const res = await this._hass.callWS({
          type: "recorder/statistics_during_period",
          start_time: from.toISOString(),
          period: "month",
          statistic_ids: [energy],
          types: ["change"],
          units: { energy: "kWh" },
        });
        this._energy = (res[energy] || [])
          .filter((p) => p.change != null)
          .map((p) => {
            const d = new Date(p.start);
            return { y: d.getFullYear(), m: d.getMonth(), kwh: p.change };
          });
      } catch (err) {
        this._energy = null;
      }
    }
    this._sig = this._watchSig();
    if (this._tab !== "setari") this._render();
  }

  // ---------------------------------------------------------------- dates
  get _today() {
    return isoOf(new Date());
  }
  _when(iso) {
    const n = diffDays(iso, this._today);
    if (n === 0) return "azi";
    if (n === 1) return "mâine";
    return this._date(iso, n > 0 && n < 7);
  }
  _date(iso, weekday) {
    const d = day(iso);
    const far = Math.abs(diffDays(iso, this._today)) > 330;
    return `${weekday ? `${DAYS[d.getDay()]}, ` : ""}${d.getDate()} ${MON[d.getMonth()]}${far ? ` ${d.getFullYear()}` : ""}`;
  }

  // ---------------------------------------------- everything that has a date
  _reminderItem(r) {
    const util = r.category === "citire" && UTIL[r.utility];
    const cats = r.pet_id ? PET_CATS : HOUSE_CATS;
    return {
      key: `r:${r.id}`, area: r.pet_id ? "caini" : "casa", owner: r.pet_id, date: r.next_due,
      icon: util ? util.icon : (cats[r.category] || cats.altele)[1],
      color: r.pet_id ? "caini" : util ? util.color : r.category === "abonament" ? "curent" : "casa",
      title: r.title,
      sub: [r.pet_name, this._repeatText(r.recurrence), r.amount ? lei(r.amount) : ""].filter(Boolean).join(", "),
      tick: "tick",
    };
  }
  _repeatText(rec) {
    if (!rec || !rec.every) return "o singură dată";
    const known = REPEATS.find(([k]) => k === `${rec.unit}:${rec.every}`);
    return (known ? known[1] : `La ${units(rec.every, "o", { days: "zile", weeks: "săptămâni", months: "luni" }[rec.unit])}`).toLowerCase();
  }
  _carItems(car) {
    const out = [];
    const base = { area: "masini", owner: car.id, color: "auto" };
    for (const [k, v] of Object.entries(car.legal))
      if (v.expira) out.push({ ...base, key: `l:${car.id}:${k}`, icon: "shield", title: v.label, sub: car.name, date: v.expira, tick: "renew" });
    for (const [k, v] of Object.entries(car.service)) {
      const km = v.km_remaining;
      const kmText = km == null ? "" : km < 0 ? `depășit cu ${units(km, "1 km", "km")}` : `sau peste ${units(km, "1 km", "km")}`;
      // By distance it can be due before its date; then it belongs to today.
      const soon = km != null && km <= 0;
      out.push({ ...base, key: `s:${car.id}:${k}`, icon: "wrench", title: v.label, sub: [car.name, kmText].filter(Boolean).join(", "),
        date: soon ? this._today : v.due_date, late: soon, km, tick: "renew" });
    }
    for (const [k, v] of Object.entries(car.equipment))
      if (v.expira) out.push({ ...base, key: `e:${car.id}:${k}`, icon: "heart", title: v.label, sub: car.name, date: v.expira, tick: "renew" });
    return out;
  }
  _eventItem(e) {
    const base = { area: "cal", date: e.date, title: e.title, sub: "din calendar" };
    if (/gunoi/i.test(e.title)) {
      const color = (e.title.match(/negru|albastru|galben/i) || ["negru"])[0].toLowerCase();
      return { ...base, key: "g", group: "gunoi", icon: "bin", color, title: `Gunoi ${color}` };
    }
    const m = /citire/i.test(e.title) && e.title.match(/gaz|curent|ap[aă]/i);
    if (m) {
      const util = m[0].toLowerCase().replace("ă", "a");
      return { ...base, key: `u:${util}`, group: `citire:${util}`, util, icon: UTIL[util].icon, color: UTIL[util].color, title: `Citire ${UTIL[util].label.toLowerCase()}`, tick: "reading" };
    }
    return { ...base, key: "c", group: e.title, icon: "calendar", color: "albastru" };
  }

  /** Every dated item. `all` keeps each occurrence of a repeating event. */
  _items(all = false) {
    const { view, raw } = this._data;
    const open = view.house.reminders.filter((r) => r.enabled && r.status !== "done" && r.next_due);
    const out = open.map((r) => this._reminderItem(r));
    view.cars.forEach((c) => out.push(...this._carItems(c)));
    const ownReadings = new Set(open.filter((r) => r.category === "citire").map((r) => r.utility));
    const seen = new Set();
    [...this._events]
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((e) => {
        const it = this._eventItem(e);
        if (it.util) {
          if (ownReadings.has(it.util)) return;
          // A reading saved around that day means it is done.
          const done = raw.house.readings.some((r) => r.utility === it.util && r.date >= addDays(e.date, -7) && r.date <= addDays(e.date, 20));
          if (!all && (done || e.date < addDays(this._today, -7))) return;
          if (done) it.tick = null;
        } else if (!all && e.date < this._today) return;
        if (!all && seen.has(it.group)) return;
        seen.add(it.group);
        out.push(it);
      });
    // Due by distance only: no date, so it shows up once it is close.
    out.forEach((i) => (i.sort = i.date || (i.km <= 1000 ? addDays(this._today, 14) : null)));
    return out.filter((i) => i.sort).sort((a, b) => a.sort.localeCompare(b.sort) || a.title.localeCompare(b.title));
  }

  _row(it, sub = it.sub) {
    const n = diffDays(it.date || this._today, this._today);
    const late = it.late || n < 0;
    const when = !it.date ? `peste ${nr(it.km)} km` : it.late ? "acum" : n < 0 ? `întârziat ${zile(n)}` : this._when(it.date);
    const act = it.area === "cal" ? (it.util ? "reading" : "") : "open";
    const body = `${tile(it.icon, it.color)}<span class="n"><strong>${esc(it.title)}</strong>${sub ? `<small>${esc(sub)}</small>` : ""}</span><span class="d${late ? " late" : n <= 7 && it.date ? " soon" : ""}">${when}</span>`;
    return `<div class="row">${act ? `<button class="go" data-a="${act}" data-k="${it.key}">${body}</button>` : `<div class="go">${body}</div>`}${
      it.tick ? `<button class="tick" data-a="${it.tick}" data-k="${it.key}" aria-label="Gata: ${esc(it.title)}">${icon("check")}</button>` : `<span class="tick none"></span>`
    }</div>`;
  }

  // ---------------------------------------------------------------- render
  _render() {
    const root = this.shadowRoot;
    const main = root.querySelector("main");
    if (!main) return;
    root.querySelector("header").innerHTML = `
      <button class="icon menu" data-a="menu" aria-label="Meniul Home Assistant">${icon("menu")}</button>
      <div class="tabs">${this._tabs()}</div><span class="grow"></span>
      ${this._data && this._data.view.cars.length ? `<button class="btn soft" data-a="fuel">${icon("camera")}Am alimentat</button>` : ""}
      <button class="btn dark" data-a="add">${icon("plus")}Adaugă</button>
      <button class="icon gear" data-a="tab" data-k="setari" aria-label="Setări"${this._tab === "setari" ? ' aria-current="page"' : ""}>${icon("settings")}</button>`;
    root.querySelector("nav").innerHTML = this._tabs();
    if (!this._data) {
      main.innerHTML = `<section class="card empty"><h2>Nu pot citi datele</h2><p>${esc(this._error || "")}</p><button class="btn dark" data-a="retry">Încearcă din nou</button></section>`;
      return;
    }
    const focus = root.activeElement && root.activeElement.id;
    const top = this._drawn === this._tab ? main.scrollTop : 0;
    main.innerHTML = { acasa: () => this._home(), casa: () => this._house(), cumparaturi: () => this._shopping(), masini: () => this._cars(), caini: () => this._pets(), setari: () => this._settings() }[this._tab]();
    this._drawn = this._tab;
    main.scrollTop = top;
    if (focus) {
      const el = root.getElementById(focus);
      if (el) el.focus();
    }
  }
  _tabs() {
    return TABS.map(([id, label, ic]) => `<button data-a="tab" data-k="${id}"${this._tab === id ? ' aria-current="page"' : ""}>${icon(ic)}<span>${label}</span></button>`).join("");
  }

  // ---------------------------------------------------------------- Acasă
  _home() {
    const items = this._items();
    const limit = this._all ? Infinity : 8;
    const groups = [
      ["De făcut acum", (n, i) => n < 0 || i.late],
      ["Următoarele 7 zile", (n) => n < 7],
      ["În următoarea lună", (n) => n < 31],
      ["Mai târziu", () => true],
    ];
    let left = items.slice(0, limit);
    const html = groups
      .map(([title, test]) => {
        const mine = left.filter((i) => test(diffDays(i.sort, this._today), i));
        left = left.filter((i) => !mine.includes(i));
        return mine.length ? `<h2>${title}</h2>${mine.map((i) => this._row(i)).join("")}` : "";
      })
      .join("");
    const more = items.length - Math.min(items.length, limit);
    return `<div class="two"><section class="card list">
      ${items.length ? html : `<div class="empty"><h2>Nimic de făcut</h2><p>Adaugă o factură, un filtru, RCA-ul mașinii sau vaccinul cățelușului și apar aici, în ordine.</p><button class="btn dark" data-a="add">${icon("plus")}Adaugă</button></div>`}
      ${more > 0 ? `<button class="more" data-a="all">Încă ${units(more, "unul", "termene")}</button>` : this._all && items.length > 8 ? `<button class="more" data-a="all">Arată mai puțin</button>` : ""}
      </section><div class="side">${this._calendar()}${this._live()}</div></div>`;
  }

  _calendar() {
    const now = day(this._today);
    const { y, m } = this._month || { y: now.getFullYear(), m: now.getMonth() };
    const by = {};
    this._items(true).forEach((i) => (by[i.date] = by[i.date] || []).push(i));
    const first = new Date(y, m, 1, 12);
    first.setDate(1 - ((first.getDay() + 6) % 7));
    const weeks = Math.ceil((((new Date(y, m, 1).getDay() + 6) % 7) + new Date(y, m + 1, 0).getDate()) / 7);
    let cells = "LMMJVSD".split("").map((w) => `<span class="w">${w}</span>`).join("");
    for (let i = 0; i < weeks * 7; i++) {
      const d = new Date(first);
      d.setDate(first.getDate() + i);
      const iso = isoOf(d);
      const its = by[iso] || [];
      const colors = [...new Set(its.map((x) => x.color))].slice(0, 3);
      const cls = `${d.getMonth() === m ? "" : "out"}${iso === this._today ? " now" : ""}${iso === this._day ? " sel" : ""}`.trim();
      cells += `<button class="${cls}" data-a="day" data-k="${iso}" aria-label="${d.getDate()} ${MONTHS[d.getMonth()].toLowerCase()}${its.length ? `, ${esc(its.map((x) => x.title).join(", "))}` : ""}">${d.getDate()}<span class="dots">${colors.map((c) => `<i class="${c}"></i>`).join("")}</span></button>`;
    }
    const open = this._day
      ? `<div class="dayinfo"><strong>${this._date(this._day, true)}</strong>${(by[this._day] || [])
          .map((i) => `<div class="mini"><i class="${i.color}"></i>${esc(i.title)}${i.area !== "cal" && i.sub ? `<small>${esc(i.sub)}</small>` : ""}</div>`)
          .join("")}<button class="link" data-a="newon" data-k="${this._day}">Adaugă pe ziua asta</button></div>`
      : "";
    return `<section class="card cal"><div class="head"><h3>${MONTHS[m]} ${y}</h3><button class="icon" data-a="month" data-k="-1" aria-label="Luna trecută">${icon("prev")}</button><button class="icon" data-a="month" data-k="1" aria-label="Luna viitoare">${icon("next")}</button></div>
      <div class="grid">${cells}</div>${open}</section>`;
  }

  _energyNow() {
    const d = day(this._today);
    return (this._energy || []).find((p) => p.y === d.getFullYear() && p.m === d.getMonth());
  }
  _live() {
    const rows = [];
    const now = this._energyNow();
    const price = this._data.raw.house.settings.prices.curent;
    if (now)
      rows.push(`<button class="line" data-a="tab" data-k="casa">${tile("bolt", "curent")}<span class="n"><strong>Curent, luna asta</strong><small>${price ? `cam ${lei(Math.round(now.kwh * price))}` : "citit singur din contor"}</small></span><span class="d">${nr(now.kwh)} kWh</span></button>`);
    this._devices.watch.forEach((w) => {
      const st = this._hass.states[w.entity];
      const bad = st && w.entity.startsWith("binary_sensor.") && st.state === "on";
      const gone = !st || ["unavailable", "unknown"].includes(st.state);
      const text = gone ? "fără semnal" : this._stateText(st);
      const name = w.label || (st && st.attributes.friendly_name) || w.entity;
      const ic = /bater/i.test(name) ? "battery" : /semineu|șemineu|centrala/i.test(name) ? "flame" : "eye";
      rows.push(`<div class="line">${tile(ic, bad ? "rosu" : "casa")}<span class="n"><strong>${esc(name)}</strong></span><span class="d${bad || gone ? " late" : ""}">${esc(text)}</span></div>`);
    });
    const c = this._data.view.costs;
    if (c.grand_month) rows.push(`<button class="line" data-a="tab" data-k="masini">${tile("wallet", "auto")}<span class="n"><strong>Mașină, luna asta</strong></span><span class="d">${lei(c.grand_month)}</span></button>`);
    const shop = this._purchases.filter((p) => String(p.date).startsWith(this._today.slice(0, 7))).reduce((s, p) => s + p.total, 0);
    if (shop) rows.push(`<button class="line" data-a="tab" data-k="cumparaturi">${tile("cart", "cump")}<span class="n"><strong>Cumpărături, luna asta</strong></span><span class="d">${lei(Math.round(shop))}</span></button>`);
    if (!rows.length) return "";
    return `<section class="card lines">${rows.join("")}</section>`;
  }
  _stateText(st) {
    if (st.entity_id.startsWith("binary_sensor.") && ["problem", undefined].includes(st.attributes.device_class))
      return st.state === "on" ? "Are o problemă" : "În regulă";
    return this._hass.formatEntityState ? this._hass.formatEntityState(st) : `${st.state} ${st.attributes.unit_of_measurement || ""}`.trim();
  }

  // ---------------------------------------------------------------- Casă
  _house() {
    const { view, raw } = this._data;
    const open = this._items().filter((i) => i.area === "casa" || i.util);
    const meters = Object.entries(UTIL).map(([k, u]) => {
      const v = view.house.utilities[k];
      const sub = v.latest_index == null ? "nicio citire" : `${nr(v.latest_index, 2)} ${u.unit}, ${this._date(v.latest_date)}`;
      const used = v.last_consum != null ? `${nr(v.last_consum, 1)} ${u.unit}` : "";
      return `<button class="line" data-a="reading" data-k="u:${k}">${tile(u.icon, u.color)}<span class="n"><strong>${u.label}</strong><small>${sub}</small></span><span class="d">${used}</span><span class="pill">Citește</span></button>`;
    });
    const cost = view.house.cost;
    const now = this._energyNow();
    const price = raw.house.settings.prices.curent;
    const costs = [
      ["Facturi și abonamente", cost.subscriptions_month],
      ["Contoare, ultima citire", cost.utilities_month],
      ["Curent, luna asta până azi", now && price && !view.house.utilities.curent.last_cost ? now.kwh * price : 0],
    ].filter(([, v]) => v);
    const spent = costs.reduce((s, c) => s + c[1], 0);
    const budget = raw.house.settings.budget_month;
    return `<div class="two"><section class="card list"><div class="head"><h3>Termenele casei</h3><button class="btn soft" data-a="new">${icon("plus")}Termen nou</button></div>
      ${open.map((i) => this._row(i)).join("") || `<p class="note">Filtre, facturi, garanții, revizia centralei. Pune-le o dată și îți amintesc eu.</p>`}
      ${this._historyHtml((raw.house.history || []).filter((h) => !h.pet_id), "Ce s-a făcut")}</section>
      <div class="side"><section class="card lines"><h3>Contoare</h3>${meters.join("")}</section>
      ${this._energy && this._energy.length ? `<section class="card"><h3>Curent pe luni</h3>${this._bars()}</section>` : ""}
      ${costs.length ? `<section class="card"><h3>Cât costă casa pe lună</h3>${costs.map(([l, v]) => `<div class="kv"><span>${l}</span><b>${lei(Math.round(v))}</b></div>`).join("")}${costs.length > 1 || budget ? `<div class="kv sum"><span>Total${budget ? `, din ${lei(budget)}` : ""}</span><b class="${budget && spent > budget ? "late" : ""}">${lei(Math.round(spent))}</b></div>` : ""}</section>` : ""}</div></div>`;
  }
  _bars() {
    return this._barChart(this._energy.map((p) => ({ label: MON[p.m], value: p.kwh })), "kWh", "curent");
  }
  _barChart(list, unit, color) {
    const max = Math.max(...list.map((p) => p.value), 1);
    return `<div class="bars ${color}" role="img" aria-label="${esc(list.map((p) => `${p.label} ${nr(p.value)} ${unit}`).join(", "))}">${list
      .map((p, i) => `<div class="${i === list.length - 1 ? "last" : ""}"><b>${nr(p.value)}</b><i style="height:${Math.max(3, (p.value / max) * 92)}px"></i><span>${p.label}</span></div>`)
      .join("")}</div><p class="note">${unit} pe lună. Luna asta e până azi.</p>`;
  }
  _historyHtml(list, title) {
    if (!list.length) return "";
    const last = [...list].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    return `<h2>${title}</h2>${last
      .map((h) => `<div class="hist"><span class="n"><strong>${esc(h.title)}</strong>${h.note ? `<small>${esc(h.note)}</small>` : ""}</span>${h.amount ? `<span>${lei(h.amount)}</span>` : ""}<span class="muted">${this._date(h.date)}</span><button class="icon small" data-a="unhist" data-k="${h.id}" aria-label="Șterge ${esc(h.title)}">${icon("x")}</button></div>`)
      .join("")}`;
  }

  // ---------------------------------------------------------------- Mașini
  get _car() {
    const { cars } = this._data.raw;
    return cars[this._carId] || Object.values(cars)[0] || null;
  }
  _switcher(list, current, action, addAction, addLabel) {
    if (list.length < 2) return "";
    return `<div class="chips switch">${list
      .map((x) => `<button class="chip" data-a="${action}" data-k="${x.id}" aria-pressed="${x.id === current}">${esc(x.name)}</button>`)
      .join("")}<button class="chip" data-a="${addAction}">${icon("plus")}${addLabel}</button></div>`;
  }
  _spending(car) {
    const { fuel, costs } = this._data.raw;
    return [
      ...fuel.filter((f) => f.car_id === car.id).map((f) => ({ id: f.id, kind: "fuel", date: f.date, cat: "combustibil", amount: f.price_total, title: f.station || "Combustibil", note: [f.liters ? `${nr(f.liters, 2)} l` : "", f.price_per_liter || (f.liters && f.price_total) ? `${nr(f.price_per_liter || f.price_total / f.liters, 3)} lei/l` : "", f.odometer ? `${nr(f.odometer)} km` : ""].filter(Boolean).join(", ") })),
      ...costs.filter((c) => c.car_id === car.id).map((c) => ({ id: c.id, kind: "cost", date: c.date, cat: c.category, amount: c.amount, title: c.note || COST_LABEL[c.category] || "Cheltuială", note: c.note ? COST_LABEL[c.category] : "" })),
      ...(car.interventions || []).map((i) => ({ id: i.id, kind: "work", date: i.date, cat: "interventie", amount: i.amount, title: i.name || i.description || "Intervenție", note: [i.name && i.description, i.km ? `la ${nr(i.km)} km` : ""].filter(Boolean).join(", ") })),
    ].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  }
  _cars() {
    const { view, raw } = this._data;
    const car = this._car;
    if (!car)
      return `<section class="card empty"><h2>Nicio mașină încă</h2><p>Fă o poză la talon și datele se completează singure, sau scrie-le tu.</p><button class="btn dark" data-a="newcar">${icon("plus")}Adaugă mașina</button></section>`;
    const v = view.cars.find((c) => c.id === car.id);
    const items = this._carItems(v).sort((a, b) => String(a.date || "9").localeCompare(String(b.date || "9")));
    const have = new Set(items.map((i) => i.key.split(":").slice(0, 3).join(":")));
    const missing = [
      ...Object.entries(LEGAL).map(([k, d]) => [`l:${car.id}:${k}`, d.label]),
      ...Object.entries(SERVICE).map(([k, d]) => [`s:${car.id}:${k}`, d.label]),
      ...Object.entries(EQUIPMENT).map(([k, l]) => [`e:${car.id}:${k}`, l]),
    ].filter(([k]) => !have.has(k));
    const all = this._spending(car);
    const years = [...new Set(all.map((e) => String(e.date || "").slice(0, 4)).filter(Boolean))].sort().reverse();
    const year = years.includes(this._year) ? this._year : years[0];
    const mine = all.filter((e) => String(e.date || "").startsWith(year || "?"));
    const cats = {};
    mine.forEach((e) => (cats[COST_LABEL[e.cat] || "Altele"] = (cats[COST_LABEL[e.cat] || "Altele"] || 0) + (e.amount || 0)));
    const total = Object.values(cats).reduce((s, x) => s + x, 0);
    const month = all.filter((e) => String(e.date || "").startsWith(this._today.slice(0, 7))).reduce((s, e) => s + (e.amount || 0), 0);
    const use = view.costs.consumption[car.id];
    const eq = car.equipment || {};
    const tires = car.tires || {};
    const bat = car.battery || {};
    const facts = [
      ["Anvelope", [tires.season, tires.front_mm ? `față ${nr(tires.front_mm, 1)} mm` : "", tires.rear_mm ? `spate ${nr(tires.rear_mm, 1)} mm` : ""].filter(Boolean).join(", ")],
      ["Schimbate pe", tires.change_date ? this._date(tires.change_date) : ""],
      ["Baterie în garanție", bat.install_date ? `până pe ${this._date(addMonths(bat.install_date, bat.warranty_months || 48))}` : ""],
      ["În mașină", [eq.vesta && "vestă", eq.triunghi && "triunghi"].filter(Boolean).join(", ")],
      ["An", car.year], ["VIN", car.vin],
    ].filter(([, x]) => x);
    const shown = this._allCosts ? mine : mine.slice(0, 5);
    return `${this._switcher(Object.values(raw.cars), car.id, "car", "newcar", "Altă mașină")}
      <div class="two"><section class="card list">
        <div class="who">${tile("car", "auto")}<span class="n"><strong>${esc(car.name)}</strong><small>${esc([[car.make, car.model].filter(Boolean).join(" "), car.plate].filter((x) => x && x !== car.name).join(", "))}</small></span>
          <button class="btn soft" data-a="km">${car.mileage ? `${nr(car.mileage)} km` : "Scrie km"}</button><button class="icon" data-a="editcar" aria-label="Datele mașinii">${icon("edit")}</button></div>
        ${items.map((i) => this._row(i, i.sub.split(", ").slice(1).join(", "))).join("")}
        ${missing.length ? `<h2>Mai poți urmări</h2><div class="chips">${missing.map(([k, l]) => `<button class="chip" data-a="open" data-k="${k}">${icon("plus")}${l}</button>`).join("")}</div>` : ""}
      </section>
      <div class="side">
        <section class="card"><div class="head"><h3>Cheltuieli${years.length > 1 ? "" : ` ${year || ""}`}</h3>${years.length > 1 ? `<select class="mini-sel" data-c="year" aria-label="Anul">${opts(years.map((y) => [y, y]), year)}</select>` : ""}<button class="btn soft" data-a="cost">${icon("plus")}Cheltuială</button></div>
          ${total ? Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([l, x]) => `<div class="kv"><span>${l}</span><b>${lei(Math.round(x))}</b></div>`).join("") + `<div class="kv sum"><span>Total ${year}</span><b>${lei(Math.round(total))}</b></div>` : `<p class="note">Nimic trecut încă. La alimentare, fă poză la bon și se completează singur.</p>`}
          ${car.budget_month ? `<div class="kv"><span>Luna asta, din ${lei(car.budget_month)}</span><b class="${month > car.budget_month ? "late" : ""}">${lei(Math.round(month))}</b></div>` : ""}
          ${use ? `<div class="kv"><span>Consum mediu</span><b>${nr(use, 1)} l/100 km</b></div>` : ""}
          ${shown.length ? `<h2>Ultimele</h2>${shown.map((e) => `<div class="hist"><span class="n"><strong>${esc(e.title)}</strong>${e.note ? `<small>${esc(e.note)}</small>` : ""}</span><span>${e.amount ? lei(e.amount) : ""}</span><span class="muted">${e.date ? this._date(e.date) : ""}</span><button class="icon small" data-a="delcost" data-k="${e.kind}:${e.id}" aria-label="Șterge ${esc(e.title)}">${icon("x")}</button></div>`).join("")}` : ""}
          ${mine.length > 5 ? `<button class="more" data-a="allcosts">${this._allCosts ? "Arată mai puțin" : `Toate cele ${mine.length}`}</button>` : ""}
          ${total ? `<button class="link" data-a="insight">Rezumat scris de Gemini</button>` : ""}</section>
        ${this._docs(car, CAR_DOCS)}
        ${facts.length ? `<section class="card"><h3>Date</h3>${facts.map(([l, x]) => `<div class="kv"><span>${l}</span><b>${esc(x)}</b></div>`).join("")}</section>` : ""}
      </div></div>`;
  }
  _docs(owner, kinds) {
    const docs = (owner.documents || []).filter((d) => d.kind !== "poza");
    return `<section class="card"><div class="head"><h3>Documente</h3><button class="btn soft" data-a="newdoc" data-k="${owner.id}">${icon("camera")}Poză</button></div>
      ${docs.length ? `<div class="docs">${docs.map((d) => `<button data-a="doc" data-k="${owner.id}:${d.id}">${isImg(d.thumb) ? `<img src="${esc(d.thumb)}" alt="">` : icon("doc")}<span>${esc(d.label || kinds[d.kind] || "Document")}</span></button>`).join("")}</div>` : `<p class="note">Ține aici poze cu ${kinds === CAR_DOCS ? "talonul, RCA-ul și ITP-ul" : "carnetul, rețetele și analizele"}. Rămân doar în casa ta.</p>`}</section>`;
  }

  // ---------------------------------------------------------------- Cățeluși
  get _pet() {
    const { pets } = this._data.raw;
    return pets[this._petId] || Object.values(pets)[0] || null;
  }
  _age(birth) {
    const now = day(this._today);
    const b = day(birth);
    const months = (now.getFullYear() - b.getFullYear()) * 12 + now.getMonth() - b.getMonth() - (now.getDate() < b.getDate() ? 1 : 0);
    return months < 0 ? "" : months < 12 ? units(months, "o lună", "luni") : units(Math.floor(months / 12), "un an", "ani");
  }
  _pets() {
    const { view, raw } = this._data;
    const pet = this._pet;
    if (!pet)
      return `<section class="card empty">${tile("paw", "caini")}<h2>Adaugă primul cățeluș</h2><p>Scrii când a fost pusă zgarda Foresto, ultimul vaccin și ultima deparazitare. Următoarea dată se calculează singură și primești mesaj înainte.</p><button class="btn dark" data-a="newpet">${icon("plus")}Adaugă cățeluș</button></section>`;
    const rems = view.house.reminders.filter((r) => r.pet_id === pet.id && r.enabled && r.status !== "done" && r.next_due).sort((a, b) => a.next_due.localeCompare(b.next_due));
    const titles = rems.map((r) => r.title.toLowerCase());
    const presets = PET_PRESETS.map((p, i) => [p, i]).filter(([p]) => !titles.includes(p[0].toLowerCase()));
    const weights = pet.weights || [];
    const last = weights[weights.length - 1];
    const photo = (pet.documents || []).filter((d) => d.kind === "poza" && isImg(d.thumb)).pop();
    const facts = [["Cip", esc(pet.chip)], ["Veterinar", esc(pet.vet)], ["Telefon", pet.vet_phone ? `<a href="tel:${esc(pet.vet_phone.replace(/[^\d+]/g, ""))}">${esc(pet.vet_phone)}</a>` : ""], ["De știut", esc(pet.note)]].filter(([, x]) => x);
    return `${this._switcher(Object.values(raw.pets), pet.id, "pet", "newpet", "Alt cățeluș")}
      <div class="two"><section class="card list">
        <div class="who">${photo ? `<button class="face" data-a="doc" data-k="${pet.id}:${photo.id}" aria-label="Poza lui ${esc(pet.name)}"><img src="${esc(photo.thumb)}" alt=""></button>` : tile("paw", "caini")}<span class="n"><strong>${esc(pet.name)}</strong><small>${esc([pet.breed, pet.birth && this._age(pet.birth), last && `${nr(last.kg, 1)} kg`].filter(Boolean).join(", "))}</small></span>
          <button class="btn soft" data-a="visit">${icon("heart")}Vizită</button><button class="icon" data-a="editpet" aria-label="Datele lui ${esc(pet.name)}">${icon("edit")}</button></div>
        ${rems.map((r) => this._row(this._reminderItem(r), this._repeatText(r.recurrence))).join("")}
        <h2>${rems.length ? "Mai poți urmări" : "Ce vrei să urmăresc?"}</h2><div class="chips">${presets.map(([p, i]) => `<button class="chip" data-a="preset" data-k="${i}">${icon("plus")}${p[0]}</button>`).join("")}<button class="chip" data-a="preset" data-k="x">${icon("plus")}Altceva</button></div>
        ${this._historyHtml((raw.house.history || []).filter((h) => h.pet_id === pet.id), "Ce s-a făcut")}
      </section><div class="side">
        <section class="card"><div class="head"><h3>Greutate</h3><button class="btn soft" data-a="weight">${icon("scale")}Cântărire</button></div>${this._weightChart(weights)}</section>
        ${this._docs(pet, PET_DOCS)}
        ${facts.length ? `<section class="card"><h3>Date</h3>${facts.map(([l, x]) => `<div class="kv"><span>${l}</span><b>${x}</b></div>`).join("")}</section>` : ""}
      </div></div>`;
  }
  _weightChart(list) {
    if (!list.length) return `<p class="note">Trece greutatea din când în când și vezi dacă se îngrașă.</p>`;
    const w = list.slice(-12);
    const list3 = [...w].reverse().slice(0, 3).map((x) => `<div class="hist"><span class="n"><strong>${nr(x.kg, 1)} kg</strong></span><span class="muted">${this._date(x.date)}</span><button class="icon small" data-a="delweight" data-k="${x.id}" aria-label="Șterge cântărirea">${icon("x")}</button></div>`).join("");
    if (w.length < 2) return list3;
    const kg = w.map((x) => x.kg);
    const lo = Math.min(...kg);
    const span = Math.max(...kg) - lo || 1;
    const t0 = day(w[0].date).getTime();
    const dt = day(w[w.length - 1].date).getTime() - t0 || 1;
    const pts = w.map((x) => [6 + ((day(x.date).getTime() - t0) / dt) * 288, 58 - ((x.kg - lo) / span) * 46]);
    return `<svg class="spark caini" viewBox="0 0 300 68" role="img" aria-label="Greutate de la ${nr(kg[0], 1)} la ${nr(kg[kg.length - 1], 1)} kg"><polyline points="${pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}"/>${pts.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5"/>`).join("")}</svg>${list3}`;
  }

  // ---------------------------------------------------------------- Setări
  _settings() {
    const { raw } = this._data;
    const hs = raw.house.settings;
    const s = raw.settings;
    const dev = this._devices;
    const st = this._hass.states;
    const name = (id) => (st[id] && st[id].attributes.friendly_name) || id;
    const service = hs.notify_service || s.notify_service || "";
    const phones = Object.keys(this._hass.services.notify || {})
      .filter((k) => k.startsWith("mobile_app_"))
      .map((k) => [`notify.${k}`, k.slice(11).replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())]);
    if (service && !phones.some(([k]) => k === service)) phones.push([service, service]);
    const cals = Object.keys(st).filter((id) => id.startsWith("calendar.") && id !== "calendar.house_manager");
    const energy = Object.keys(st)
      .filter((id) => id.startsWith("sensor.") && st[id].attributes.device_class === "energy" && /^total/.test(st[id].attributes.state_class || ""))
      .map((id) => [id, name(id)])
      .sort((a, b) => a[1].localeCompare(b[1]));
    if (dev.energy && !energy.some(([k]) => k === dev.energy)) energy.unshift([dev.energy, dev.energy]);
    const leads = s.notify_days || [30, 7, 1];
    return `<form class="two" data-form="settings"><div class="side">
      <section class="card"><h3>Mesaje pe telefon</h3>
        ${field("Trimite pe", `<select name="notify_service">${opts([["", "Doar în Home Assistant"], ...phones], service)}</select>`)}
        ${field("La ora", `<select name="notify_hour">${opts(Array.from({ length: 24 }, (_, h) => [h, `${String(h).padStart(2, "0")}:00`]), parseInt(hs.notify_time || "9", 10))}</select>`, "Un singur mesaj pe zi, doar când e ceva de făcut.")}
        ${check("notify_enabled", "Anunță și termenele mașinilor", s.notify_enabled !== false)}
        <fieldset><legend>Pentru mașini, cu cât timp înainte</legend><div class="chips">${LEADS.slice(0, 5).map(([d, l]) => `<label class="chip pickable"><input type="checkbox" name="lead" value="${d}"${leads.includes(d) ? " checked" : ""}>${l}</label>`).join("")}</div></fieldset></section>
      <section class="card"><h3>Prețuri și buget</h3><div class="cols">${field("Curent, lei/kWh", decimal("price_curent", hs.prices.curent))}${field("Gaz, lei/m³", decimal("price_gaz", hs.prices.gaz))}${field("Apă, lei/m³", decimal("price_apa", hs.prices.apa))}${field("Buget casă pe lună, lei", decimal("budget_month", hs.budget_month, 'placeholder="opțional"'))}</div></section>
      <section class="card"><h3>Copie de siguranță</h3><p class="note">Pozele cu documente nu intră în copie.</p><div class="btns"><button type="button" class="btn soft" data-a="export">Descarcă datele</button><label class="btn soft file">Pune înapoi<input type="file" accept="application/json,.json" data-file="import"></label></div></section>
      </div><div class="side"><section class="card"><h3>Din casă</h3>
        <fieldset><legend>Calendare arătate în listă</legend>${cals.map((id) => `<label class="ck"><input type="checkbox" name="calendar" value="${esc(id)}"${dev.calendars.includes(id) ? " checked" : ""}><span>${esc(name(id))}</span></label>`).join("") || `<p class="note">Nu există calendare în Home Assistant.</p>`}</fieldset>
        ${field("Contorul de curent", `<select name="energy">${opts([["", "Niciunul"], ...energy], dev.energy)}</select>`, "De aici se ia consumul pe luni.")}
        <fieldset><legend>Stări arătate pe prima pagină</legend><div class="watch">${[...dev.watch, { entity: "", label: "" }].map((w) => this._watchRow(w)).join("")}</div>
        <datalist id="ents">${Object.keys(st).filter((id) => /^(binary_)?sensor\./.test(id)).map((id) => `<option value="${esc(id)}">${esc(name(id))}</option>`).join("")}</datalist></fieldset></section>
      <section class="card"><h3>Citirea pozelor</h3>${field("Model Gemini", input("gemini_model", s.gemini_model || "", 'placeholder="ales automat" autocomplete="off"'), "Pozele cu bonuri și talon se trimit la Google ca să fie citite.")}</section>
      <div class="btns end"><span class="muted">House Manager ${esc((this._panel && this._panel.config && this._panel.config.version) || "")}</span><button class="btn dark">Salvează setările</button></div></div></form>`;
  }
  _watchRow(w) {
    return `<div class="wrow"><input name="w_entity" list="ents" value="${esc(w.entity)}" placeholder="caută un senzor" autocomplete="off" aria-label="Senzor"><input name="w_label" value="${esc(w.label || "")}" placeholder="nume" autocomplete="off" aria-label="Nume afișat"></div>`;
  }

  // -------------------------------------------------------------- Cumpărături
  get _purchases() {
    return this._data.raw.purchases || [];
  }
  get _stores() {
    return [...new Set(["Lidl", "Kaufland", "Penny", "Profi", "Mega Image", "Carrefour", "Auchan", "Dedeman", ...this._purchases.map((p) => p.store)])];
  }
  _shopping() {
    const now = this._today.slice(0, 7);
    const month = this._shopMonth || now;
    const label = `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
    const mine = this._purchases.filter((p) => String(p.date).startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
    const total = mine.reduce((s, p) => s + p.total, 0);
    const sum = (pairs) => {
      const out = {};
      pairs.forEach(([k, v]) => (out[k] = (out[k] || 0) + (v || 0)));
      return Object.entries(out).filter(([, v]) => Math.abs(v) >= 0.5).sort((a, b) => b[1] - a[1]);
    };
    const stores = sum(mine.map((p) => [p.store, p.total]));
    const groups = sum(mine.flatMap((p) => p.items.map((i) => [GROUPS[i.group] || GROUPS.altele, i.amount])));
    const kv = (rows) => rows.map(([l, v]) => `<div class="kv"><span>${esc(l)}</span><b>${lei(Math.round(v))}</b></div>`).join("");
    const months = Array.from({ length: 6 }, (_, i) => addMonths(`${now}-01`, i - 5).slice(0, 7)).map((m) => ({ label: MON[Number(m.slice(5)) - 1], value: this._purchases.filter((p) => String(p.date).startsWith(m)).reduce((s, p) => s + p.total, 0) }));
    const first = months.findIndex((m) => m.value);
    if (!this._purchases.length)
      return `<section class="card empty">${tile("cart", "cump")}<h2>Fă poză la primul bon</h2><p>Lidl, Kaufland, orice magazin. Aplicația trece singură magazinul, data, totalul și produsele, iar aici vezi cât se duce pe lună.</p><button class="btn dark" data-a="purchase">${icon("camera")}Adaugă un bon</button></section>`;
    return `<div class="two"><section class="card list"><div class="head"><h3>${label}</h3><button class="icon" data-a="shopmonth" data-k="-1" aria-label="Luna trecută">${icon("prev")}</button><button class="icon" data-a="shopmonth" data-k="1" aria-label="Luna viitoare"${month >= now ? " disabled" : ""}>${icon("next")}</button><button class="btn soft" data-a="purchase">${icon("camera")}Bon</button></div>
      ${mine.map((p) => `<div class="row"><button class="go" data-a="purchase" data-k="${p.id}">${tile("cart", "cump")}<span class="n"><strong>${esc(p.store)}</strong><small>${esc([this._date(p.date), p.items.length ? units(p.items.length, "un produs", "produse") : "", p.note].filter(Boolean).join(", "))}</small></span><span class="d">${nr(p.total, 2)} lei</span></button></div>`).join("") || `<p class="note">Niciun bon în luna asta.</p>`}
      </section><div class="side">
      ${mine.length ? `<section class="card"><h3>Pe magazine</h3>${kv(stores)}<div class="kv sum"><span>Total</span><b>${lei(Math.round(total))}</b></div></section>` : ""}
      ${groups.length ? `<section class="card"><h3>Pe ce s-au dus</h3>${kv(groups)}</section>` : ""}
      ${first >= 0 && first < 5 ? `<section class="card"><h3>Pe luni</h3>${this._barChart(months.slice(first), "lei", "cump")}</section>` : ""}</div></div>`;
  }
  _on_shopmonth(k) {
    const next = addMonths(`${this._shopMonth || this._today.slice(0, 7)}-01`, Number(k)).slice(0, 7);
    if (next <= this._today.slice(0, 7)) this._shopMonth = next;
    this._render();
  }
  _itemRow(i) {
    return `<div class="irow"><input name="i_name" value="${esc(i.name)}" placeholder="produs" autocomplete="off" aria-label="Produs"><select name="i_group" aria-label="Fel">${opts(Object.entries(GROUPS), i.group || "mancare")}</select><input name="i_amount" value="${inp(i.amount)}" inputmode="text" placeholder="lei" autocomplete="off" aria-label="Preț"><button type="button" class="icon small" data-a="delitem" aria-label="Scoate produsul">${icon("x")}</button></div>`;
  }
  _on_purchase(id) {
    const p = this._purchases.find((x) => x.id === id) || { items: [] };
    this._open(p.id ? p.store : "Bon de cumpărături", `${p.id ? "" : this._shot("purchase", "Poză la bon", "Bon lung? Fă mai multe poze, de sus în jos", true)}
      <div class="cols three">${field("Magazin", input("store", p.store, 'autocomplete="off" list="stores"'))}${field("Data", dateIn("date", p.date || this._today, `max="${this._today}"`))}${field("Total, lei", decimal("total", p.total))}</div>
      <datalist id="stores">${this._stores.map((s) => `<option value="${esc(s)}">`).join("")}</datalist>
      <fieldset><legend>Produse</legend><div class="items">${p.items.map((i) => this._itemRow(i)).join("")}</div><button type="button" class="link" data-a="additem">Adaugă un produs</button></fieldset>
      <p class="scan sumline" hidden></p>${field("Notă", input("note", p.note, 'placeholder="opțional"'))}`, {
      shots: [],
      extra: p.id ? `<button type="button" class="btn bad" data-a="delpurchase" data-k="${p.id}">Șterge</button>` : "",
      ready: (f) => this._sumLine(f),
      input: (t, f) => this._sumLine(f),
      submit: async (v, f) => {
        const total = num(v.total);
        if (!total || !v.date) return this._sheetErr("Trebuie totalul și data.");
        const typed = v.store.trim() || "Magazin";
        const store = this._stores.find((s) => s.toLowerCase() === typed.toLowerCase()) || typed;
        const twin = this._purchases.find((x) => x.id !== p.id && x.date === v.date && x.total === total && x.store.toLowerCase() === store.toLowerCase());
        if (twin && !this._sheet.twice) {
          this._sheet.twice = true;
          return this._sheetErr("Bonul ăsta pare deja trecut: același magazin, zi și total. Apasă din nou Salvează dacă sunt două bonuri diferite.");
        }
        const purchase = { id: p.id || null, date: v.date, store, total, note: v.note, items: this._itemsOf(f) };
        if (!(await this._save("purchase_save", { purchase }, `${store}: ${nr(total, 2)} lei`))) return false;
        if (!p.id) {
          this._shopMonth = v.date.slice(0, 7);
          this._on_tab("cumparaturi");
        }
        return true;
      },
    });
  }
  _itemsOf(f) {
    return [...f.querySelectorAll(".irow")].map((r) => ({ name: r.querySelector('[name="i_name"]').value.trim(), group: r.querySelector('[name="i_group"]').value, amount: num(r.querySelector('[name="i_amount"]').value) })).filter((i) => i.name);
  }
  _sumLine(f) {
    const items = this._itemsOf(f);
    const el = f.querySelector(".sumline");
    const total = num(f.total.value);
    el.hidden = !items.length || !total;
    if (el.hidden) return;
    const sum = items.reduce((s, i) => s + (i.amount || 0), 0);
    const ok = Math.abs(sum - total) < 0.02;
    const blank = items.filter((i) => i.amount == null).length;
    el.className = `scan sumline ${ok ? "good" : "warn"}`;
    el.textContent = ok ? "Produsele adunate dau exact totalul." : `Produsele adunate dau ${nr(sum, 2)} lei, totalul e ${nr(total, 2)}.${blank ? ` ${blank === 1 ? "Un produs nu are" : `${units(blank, "", "produse")} nu au`} preț.` : " Un produs lipsește sau e citit greșit."} Poți salva și așa, contează totalul.`;
  }
  _on_additem() {
    const box = this.shadowRoot.querySelector("dialog .items");
    box.insertAdjacentHTML("beforeend", this._itemRow({ name: "", group: "mancare" }));
    box.lastElementChild.querySelector("input").focus();
  }
  _on_delitem(k, el) {
    const f = el.closest("form");
    el.closest(".irow").remove();
    this._sumLine(f);
  }
  async _on_delpurchase(k) {
    if (await this._ask("Ștergi bonul?", "Dispare și din totaluri.", "Șterge")) this._save("purchase_delete", { purchase_id: k }, "Șters");
  }
  async _file_purchase(files) {
    const sheet = this._sheet;
    if (sheet.reading) return;
    // Phones hand over one camera shot at a time, so each new one is added.
    sheet.shots = [...sheet.shots, ...files].slice(0, 5);
    sheet.reading = true;
    const d = await this._scan("shopping", sheet.shots);
    sheet.reading = false;
    if (this._sheet !== sheet) return;
    if (!d) {
      sheet.shots = sheet.shots.slice(0, -files.length);
      return;
    }
    const f = this.shadowRoot.querySelector("dialog form");
    this._fill(f, d, ["store", "date", "total"]);
    f.querySelector(".items").innerHTML = d.items.map((i) => this._itemRow(i)).join("");
    this._sumLine(f);
    const n = sheet.shots.length;
    d.say(`Citit din ${units(n, "o poză", "poze")}: ${units(d.items.length, "un produs", "produse")}.${d.date ? "" : " Data nu se vede, am pus-o pe cea de azi."}${n < 5 ? " Dacă bonul continuă, mai fă o poză și le citesc împreună." : ""}`, "good");
  }

  // ---------------------------------------------------------------- sheets
  /** Open a form over the page. `submit` gets the values and closes on true. */
  _open(title, body, sheet = {}) {
    const dlg = this.shadowRoot.querySelector("dialog");
    this._sheet = sheet;
    dlg.innerHTML = `<form data-form="sheet" novalidate><div class="head"><h2>${esc(title)}</h2><button type="button" class="icon" data-a="close" aria-label="Închide">${icon("x")}</button></div>${body}
      <p class="err" role="alert" hidden></p>
      ${sheet.submit ? `<div class="btns end">${sheet.extra || ""}<button class="btn dark">${sheet.label || "Salvează"}</button></div>` : ""}</form>`;
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    if (sheet.ready) sheet.ready(dlg.querySelector("form"));
    return sheet;
  }
  _close() {
    const dlg = this.shadowRoot.querySelector("dialog");
    if (dlg.open) dlg.close();
  }
  _sheetErr(text) {
    const el = this.shadowRoot.querySelector("dialog .err");
    if (el) {
      el.textContent = text || "";
      el.hidden = !text;
    }
    return false;
  }
  _values(form) {
    const out = Object.fromEntries(new FormData(form));
    form.querySelectorAll('input[type="checkbox"]:not([value])').forEach((c) => (out[c.name] = c.checked));
    return out;
  }
  _ask(title, text, label) {
    return new Promise((resolve) => {
      let yes = false;
      this._open(title, `<p class="note">${esc(text)}</p>`, { label, submit: async () => (yes = true) });
      this.shadowRoot.querySelector("dialog").addEventListener("close", () => resolve(yes), { once: true });
    });
  }
  _toast(text, undo) {
    const host = this.shadowRoot.querySelector(".toasts");
    const el = document.createElement("div");
    el.className = "toast";
    el.append(text);
    if (undo) {
      const b = document.createElement("button");
      b.textContent = "Anulează";
      b.onclick = () => {
        el.remove();
        undo();
      };
      el.append(b);
    }
    host.replaceChildren(el);
    setTimeout(() => el.remove(), undo ? 8000 : 4000);
  }

  // ---------------------------------------------------------------- events
  _click(e) {
    const el = e.target.closest("[data-a]");
    if (!el) {
      // Its padding counts as the dialog too, so check the click fell outside.
      const box = e.target.nodeName === "DIALOG" && e.target.getBoundingClientRect();
      if (box && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)) this._close();
      return;
    }
    const k = el.dataset.k;
    const fn = this[`_on_${el.dataset.a}`];
    if (fn) fn.call(this, k, el);
  }
  _input(e) {
    if (this._sheet && this._sheet.input && e.target.form) this._sheet.input(e.target, e.target.form);
    if (e.target.name === "w_entity") {
      const rows = [...this.shadowRoot.querySelectorAll('[name="w_entity"]')];
      if (rows.every((r) => r.value)) this.shadowRoot.querySelector(".watch").insertAdjacentHTML("beforeend", this._watchRow({ entity: "", label: "" }));
    }
  }
  _change(e) {
    const t = e.target;
    if (t.dataset.file) {
      const files = [...t.files];
      t.value = "";
      if (files.length) this[`_file_${t.dataset.file}`](t.multiple ? files : files[0]);
    } else if (t.dataset.c === "year") {
      this._year = t.value;
      this._render();
    } else if (this._sheet && this._sheet.change && t.form) this._sheet.change(t, t.form);
  }
  async _submit(e) {
    e.preventDefault();
    const form = e.target;
    if (form.dataset.form === "settings") return this._saveSettings(form);
    const sheet = this._sheet;
    if (!sheet || !sheet.submit || sheet.busy) return;
    sheet.busy = true;
    this._sheetErr("");
    try {
      if ((await sheet.submit(this._values(form), form)) && this._sheet === sheet) this._close();
    } finally {
      sheet.busy = false;
    }
  }

  _on_menu() {
    this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
  }
  _on_tab(k) {
    this._tab = k;
    this._render();
  }
  _on_retry() {
    this._refresh();
  }
  _on_close() {
    this._close();
  }
  _on_all() {
    this._all = !this._all;
    this._render();
  }
  _on_allcosts() {
    this._allCosts = !this._allCosts;
    this._render();
  }
  _on_month(k) {
    const now = day(this._today);
    const { y, m } = this._month || { y: now.getFullYear(), m: now.getMonth() };
    const d = new Date(y, m + Number(k), 1);
    this._month = { y: d.getFullYear(), m: d.getMonth() };
    this._day = null;
    this._render();
  }
  _on_day(k) {
    this._day = this._day === k ? null : k;
    this._render();
  }
  _on_newon(k) {
    this._reminderSheet({ next_due: k });
  }
  _on_new() {
    this._reminderSheet({});
  }
  _on_car(k) {
    this._carId = k;
    this._render();
  }
  _on_pet(k) {
    this._petId = k;
    this._render();
  }
  _on_add() {
    const { cars, pets } = this._data.raw;
    const line = (a, ic, color, title, sub) => `<button type="button" class="line" data-a="${a}">${tile(ic, color)}<span class="n"><strong>${title}</strong><small>${sub}</small></span></button>`;
    this._open("Ce adaugi?", `<div class="lines">
      ${Object.keys(cars).length ? line("fuel", "fuel", "auto", "Am alimentat", "Poză la bon și se completează singur") + line("cost", "wallet", "auto", "Cheltuială cu mașina", "Service, asigurare, anvelope") : line("newcar", "car", "auto", "Mașină", "Cu poză la talon sau scrisă de tine")}
      ${line("purchase", "cart", "cump", "Bon de cumpărături", "Lidl, Kaufland, orice magazin, din poză")}
      ${line("reading", "gauge", "curent", "Citire contor", "Gaz, apă sau curent")}
      ${Object.keys(pets).length ? line("visit", "heart", "caini", "Vizită la veterinar", "Ce s-a făcut și cât a costat") : line("newpet", "paw", "caini", "Cățeluș", "Vaccinuri, zgardă, deparazitare")}
      ${line("new", "bell", "casa", "Termen nou", "Factură, filtru, garanție, orice are o dată")}</div>`);
  }

  _find(key) {
    return this._items(true).find((i) => i.key === key);
  }
  _on_open(k) {
    if (k[0] === "r") this._reminderSheet(this._data.raw.house.reminders.find((r) => r.id === k.slice(2)));
    else this._itemSheet(k, false);
  }
  _on_renew(k) {
    this._itemSheet(k, true);
  }

  // ----------------------------------------------------- done, and take it back
  async _on_tick(k) {
    const rem = this._data.raw.house.reminders.find((r) => r.id === k.slice(2));
    if (!rem) return;
    if (rem.category === "citire" && UTIL[rem.utility]) this._readingSheet(rem.utility, rem);
    else await this._complete(rem, { date: this._today });
  }
  async _complete(rem, payload) {
    const data = await this._save("house_complete_reminder", { reminder_id: rem.id, ...payload });
    if (!data) return false;
    const now = data.raw.house.reminders.find((r) => r.id === rem.id);
    const entry = [...data.raw.house.history].reverse().find((h) => h.reminder_id === rem.id);
    this._toast(now && !now.done && now.next_due ? `${rem.title}: gata. Data viitoare, ${this._date(now.next_due)}` : `${rem.title}: gata`, entry && (() => this._save("house_undo_complete", { history_id: entry.id })));
    return true;
  }
  _on_unhist(k) {
    this._ask("Ștergi din istoric?", "Dacă a fost ultima bifare, termenul se întoarce la data de dinainte.", "Șterge").then((yes) => yes && this._save("house_undo_complete", { history_id: k }));
  }
  _on_doneon() {
    const rem = this._sheet && this._sheet.rem;
    if (!rem) return;
    this._open(`${rem.title}: făcut`, `<div class="cols">${field("Când", dateIn("date", this._today, `max="${this._today}"`))}${field("Cât a costat, lei", decimal("amount", null, 'placeholder="opțional"'))}</div>${field("Notă", input("note", "", 'placeholder="opțional"'))}`, {
      label: "Gata",
      submit: (v) => (v.date ? this._complete(rem, { date: v.date, amount: num(v.amount), note: v.note }) : this._sheetErr("Alege data.")),
    });
  }

  // ----------------------------------------------------------- term (reminder)
  _reminderSheet(rem, from = {}) {
    const isNew = !rem.id;
    const petId = rem.pet_id || from.pet_id || "";
    const cats = petId ? PET_CATS : HOUSE_CATS;
    const rec = rem.recurrence;
    const recKey = rec && rec.every ? `${rec.unit}:${rec.every}` : "once";
    const repeat = REPEATS.some(([k]) => k === recKey) ? recKey : "custom";
    const leads = rem.lead_days || [7, 1, 0];
    const petName = petId && (this._data.raw.pets[petId] || {}).name;
    this._open(isNew ? (petName ? `Termen pentru ${petName}` : "Termen nou") : rem.title, `
      ${field("Ce ai de făcut", input("title", rem.title, `placeholder="${petId ? "Zgardă Foresto" : "Factura la internet"}" autocomplete="off"`))}
      <div class="cols">${field("Fel", `<select name="category">${opts(Object.entries(cats).map(([k, v]) => [k, v[0]]), rem.category || (petId ? "control" : "altele"))}</select>`)}
        <span class="util">${field("Contor", `<select name="utility">${opts(Object.entries(UTIL).map(([k, u]) => [k, u.label]), rem.utility || "gaz")}</select>`)}</span>
        ${field("Se repetă", `<select name="repeat">${opts(REPEATS, repeat)}</select>`)}</div>
      <div class="cols custom">${field("La fiecare", input("every", (rec && rec.every) || 4, 'inputmode="numeric"'))}${field("Interval", `<select name="unit">${opts([["days", "zile"], ["weeks", "săptămâni"], ["months", "luni"]], (rec && rec.unit) || "months")}</select>`)}</div>
      <div class="cols">${isNew ? `<span class="last">${field("Făcut ultima dată", dateIn("last", "", `max="${this._today}"`), "Calculez eu data următoare.")}</span>` : ""}${field("Data următoare", dateIn("next_due", rem.next_due))}</div>
      <fieldset><legend>Mesaj pe telefon, înainte cu</legend><div class="chips">${LEADS.map(([d, l]) => `<label class="chip pickable"><input type="checkbox" name="lead" value="${d}"${leads.includes(d) ? " checked" : ""}>${l}</label>`).join("")}</div></fieldset>
      <div class="cols">${field("Sumă, lei", decimal("amount", rem.amount, 'placeholder="opțional"'))}${field("Notă", input("note", rem.note || "", 'placeholder="opțional"'))}</div>
      ${isNew ? "" : `<button type="button" class="link" data-a="doneon">L-am făcut în altă zi sau vreau să trec suma</button>`}`, {
      rem,
      extra: isNew ? "" : `<button type="button" class="btn bad" data-a="delrem">Șterge</button>`,
      ready: (f) => this._reminderShow(f),
      change: (t, f) => {
        this._reminderShow(f);
        const r = this._repeatOf(this._values(f));
        if (f.last && f.last.value && r && t.name !== "next_due") f.next_due.value = addRepeat(f.last.value, r);
      },
      submit: async (v, f) => {
        if (!v.title.trim()) return this._sheetErr("Scrie ce ai de făcut.");
        if (!v.next_due) return this._sheetErr("Alege data următoare.");
        const r = v.repeat === "once" ? null : this._repeatOf(v);
        if (v.repeat !== "once" && !r) return this._sheetErr("Scrie la cât timp se repetă.");
        const util = v.category === "citire" ? v.utility : null;
        const reminder = {
          title: v.title.trim(), category: v.category, pet_id: petId || null, utility: util, unit: util ? UTIL[util].unit : null, track_reading: !!util,
          next_due: v.next_due, recurrence: r, amount: num(v.amount), note: v.note, enabled: true, done: false,
          lead_days: [...f.querySelectorAll('[name="lead"]:checked')].map((c) => Number(c.value)),
        };
        return !!(await (isNew ? this._save("house_add_reminder", { reminder }, "Adăugat") : this._save("house_update_reminder", { reminder_id: rem.id, reminder }, "Salvat")));
      },
    });
  }
  _repeatOf(v) {
    if (v.repeat === "once") return null;
    const [unit, every] = v.repeat === "custom" ? [v.unit, Math.round(num(v.every) || 0)] : v.repeat.split(":");
    return Number(every) > 0 ? { unit, every: Number(every) } : null;
  }
  _reminderShow(f) {
    f.querySelector(".custom").hidden = f.repeat.value !== "custom";
    f.querySelector(".util").hidden = f.category.value !== "citire";
    const last = f.querySelector(".last");
    if (last) last.hidden = f.repeat.value === "once";
  }
  async _on_delrem() {
    const rem = this._sheet && this._sheet.rem;
    if (rem && (await this._ask(`Ștergi „${rem.title}”?`, "Nu te mai anunț despre el. Ce s-a făcut până acum rămâne în istoric.", "Șterge"))) await this._save("house_delete_reminder", { reminder_id: rem.id }, "Șters");
  }

  // ------------------------------------------------------------------ meters
  _on_reading(k) {
    const util = k && k.startsWith("u:") ? k.slice(2) : "gaz";
    const soon = addDays(this._today, 10);
    this._readingSheet(util, null, soon);
  }
  _readingSheet(util, rem) {
    const { raw } = this._data;
    const lastOf = (u) => raw.house.readings.filter((r) => r.utility === u && r.index != null).sort((a, b) => b.date.localeCompare(a.date));
    const info = (f) => {
      const u = UTIL[f.utility.value];
      const list = lastOf(f.utility.value);
      const now = num(f.index.value);
      f.querySelector(".hint").textContent = !list.length ? "Prima citire. Consumul apare de la a doua." : now == null ? `Ultima: ${nr(list[0].index, 2)} ${u.unit}, ${this._date(list[0].date)}` : now < list[0].index ? `Mai mic decât ultima citire (${nr(list[0].index, 2)}). Verifică cifrele.` : `Consum de la ultima citire: ${nr(now - list[0].index, 2)} ${u.unit}`;
      f.querySelector(".old").innerHTML = list.slice(0, 4).map((r) => `<div class="hist"><span class="n"><strong>${nr(r.index, 2)} ${u.unit}</strong></span><span class="muted">${this._date(r.date)}</span><button type="button" class="icon small" data-a="delreading" data-k="${r.id}" aria-label="Șterge citirea">${icon("x")}</button></div>`).join("");
    };
    this._open("Citire contor", `<div class="cols">${field("Contor", `<select name="utility">${opts(Object.entries(UTIL).map(([k, u]) => [k, u.label]), util)}</select>`)}${field("Data", dateIn("date", this._today, `max="${this._today}"`))}</div>
      ${field("Ce arată contorul", decimal("index", null, 'class="big"'))}<p class="note hint"></p><div class="old"></div>`, {
      ready: info,
      input: (t, f) => info(f),
      change: (t, f) => info(f),
      submit: async (v) => {
        const index = num(v.index);
        if (index == null || !v.date) return this._sheetErr("Scrie cifrele de pe contor și data.");
        const due = rem && rem.utility === v.utility ? rem : raw.house.reminders.find((r) => r.category === "citire" && r.utility === v.utility && r.enabled && !r.done && r.next_due && r.next_due <= addDays(v.date, 10));
        if (due) return this._complete(due, { date: v.date, reading: { index, utility: v.utility } });
        return !!(await this._save("house_add_reading", { reading: { utility: v.utility, date: v.date, index } }, "Citire salvată"));
      },
    });
  }
  async _on_delreading(k) {
    if (await this._ask("Ștergi citirea?", "Consumul se recalculează fără ea.", "Șterge")) await this._save("house_delete_reading", { reading_id: k }, "Șters");
  }

  // --------------------------------------------------- one dated thing on a car
  _itemSheet(key, renew) {
    const [type, carId, k] = key.split(":");
    const car = this._data.raw.cars[carId];
    if (!car) return;
    const cost = field("Cât a costat, lei", decimal("amount", null, 'placeholder="opțional"'));
    const stop = (on) => (on ? `<button type="button" class="btn bad" data-a="untrack" data-k="${key}">Nu mai urmări</button>` : "");
    const addCost = async (amount, category, note, date) => !amount || !!(await this._save("add_cost", { entry: { car_id: carId, date, category, amount, note } }));
    if (type === "s") {
      const d = SERVICE[k];
      const s = (car.service || {})[k];
      const base = s || {};
      const kmEvery = base.interval_km ?? d.km;
      this._open(renew ? `${d.label}: făcut` : d.label, `<div class="cols">${field(renew ? "Când" : "Făcut ultima dată", dateIn("date", renew ? this._today : base.last_date, `max="${this._today}"`))}${field("La câți km", input("km", renew ? car.mileage || "" : base.last_km ?? "", 'inputmode="numeric"'))}</div>
        <div class="cols">${field("Se face la fiecare, km", input("interval_km", kmEvery || "", 'inputmode="numeric" placeholder="doar după timp"'))}${field("sau la fiecare, luni", input("months", Math.round((base.interval_days ?? d.days) / 30.4) || "", 'inputmode="numeric"'))}</div>
        ${renew ? `<div class="cols">${cost}${field("Ce s-a făcut", input("note", "", 'placeholder="opțional"'))}</div>` : ""}`, {
        label: renew ? "Gata" : "Salvează",
        extra: renew ? "" : stop(!!s),
        submit: async (v) => {
          const km = num(v.km);
          if (!v.date && km == null) return this._sheetErr("Scrie măcar data sau kilometrii.");
          const months = num(v.months) || 0;
          const before = base.interval_days ?? d.days;
          const patch = { service: { [k]: { interval_km: num(v.interval_km) || 0, interval_days: months === Math.round(before / 30.4) ? before : Math.round(months * 30.4), last_km: km, last_date: v.date || null } } };
          if (km && km > (car.mileage || 0)) Object.assign(patch, { mileage: km, mileage_date: v.date || this._today });
          if (!(await this._save("update_car", { car_id: carId, car: patch }, "Salvat"))) return false;
          const amount = num(v.amount);
          if (!renew || (!amount && !v.note)) return true;
          return !!(await this._save("add_intervention", { car_id: carId, item: { name: d.label, description: v.note || "", amount, date: v.date || this._today, km } }));
        },
      });
      return;
    }
    const legal = type === "l";
    const label = legal ? LEGAL[k].label : EQUIPMENT[k];
    const eq = (car.equipment || {})[k];
    const cur = legal ? (car.legal || {})[k] : eq && typeof eq === "object" ? eq.expira : typeof eq === "string" ? eq : null;
    const hasStart = legal && LEGAL[k].hasStart;
    const from = cur && cur > this._today ? cur : this._today;
    this._open(renew ? `${label}: reînnoit` : label, `<div class="cols">${hasStart ? field("Începe pe", dateIn("start", renew ? "" : (car.legal || {})[`${k}_start`])) : ""}${field("Valabil până pe", dateIn("date", renew ? addMonths(from, legal ? 12 : 24) : cur))}</div>
      ${renew ? `<p class="note">Am pus ${legal ? "un an" : "doi ani"} în plus. Schimbă data dacă pe act scrie altceva.</p>` : ""}${renew || !cur ? cost : ""}
      ${k === "rca" ? `<button type="button" class="link" data-a="aida" data-k="${carId}">Verifică polița pe aida.info.ro</button>` : ""}`, {
      label: renew ? "Gata" : "Salvează",
      extra: renew ? "" : stop(!!cur),
      submit: async (v) => {
        if (!v.date) return this._sheetErr("Alege până când e valabil.");
        const patch = legal ? { legal: { [k]: v.date, ...(hasStart ? { [`${k}_start`]: v.start || null } : {}) } } : { equipment: { [k]: { has: true, expira: v.date } } };
        if (!(await this._save("update_car", { car_id: carId, car: patch }, "Salvat"))) return false;
        return addCost(num(v.amount), legal ? LEGAL[k].cost : "altele", label, this._today);
      },
    });
  }
  async _on_untrack(key) {
    const [type, carId, k] = key.split(":");
    const patch = type === "l" ? { legal: { [k]: null, ...(LEGAL[k].hasStart ? { [`${k}_start`]: null } : {}) } } : type === "s" ? { service: { [k]: null } } : { equipment: { [k]: { has: false, expira: null } } };
    if (await this._save("update_car", { car_id: carId, car: patch }, "Nu mai urmăresc")) this._close();
  }
  _on_aida(carId) {
    const car = this._data.raw.cars[carId];
    const q = car.plate || car.vin || "";
    if (q && navigator.clipboard) navigator.clipboard.writeText(q).catch(() => {});
    window.open("https://www.aida.info.ro/polite-rca", "_blank", "noopener");
  }

  // -------------------------------------------------------------------- fuel
  _carSelect(id) {
    const cars = Object.values(this._data.raw.cars);
    return cars.length > 1 ? field("Mașina", `<select name="car_id">${opts(cars.map((c) => [c.id, c.name]), id)}</select>`) : `<input type="hidden" name="car_id" value="${esc(cars[0].id)}">`;
  }
  _shot(kind, text, hint = "Fă poza acum sau alege una din telefon", many = false) {
    return `<label class="shot file">${icon("camera")}<span class="n"><strong>${text}</strong><small>${hint}</small></span><input type="file" accept="image/*" data-file="${kind}"${many ? " multiple" : ""}></label><p class="scan" role="status" hidden></p>`;
  }
  _on_fuel() {
    const car = this._car;
    if (!car) return;
    this._open("Am alimentat", `${this._shot("fuel", "Poză la bon")}${this._carSelect(car.id)}
      <div class="cols three">${field("Litri", decimal("liters"))}${field("Preț pe litru", decimal("price_per_liter"))}${field("Total, lei", decimal("price_total"))}</div>
      <div class="cols">${field("Data", dateIn("date", this._today, `max="${this._today}"`))}${field("Kilometri la bord", input("odometer", "", 'inputmode="numeric" autocomplete="off"'), `<span class="kmhint"></span>`)}</div>
      ${field("Benzinăria", input("station", "", 'placeholder="opțional"'))}${check("full", "Am făcut plinul", true)}`, {
      touched: [],
      ready: (f) => this._kmHint(f),
      change: (t, f) => t.name === "car_id" && this._kmHint(f),
      input: (t, f) => {
        if (t.name === "odometer") this._kmHint(f);
        const names = ["liters", "price_per_liter", "price_total"];
        if (!names.includes(t.name)) return;
        // The last two numbers typed decide the third.
        const s = this._sheet;
        s.touched = [t.name, ...s.touched.filter((n) => n !== t.name)].slice(0, 2);
        const third = names.find((n) => !s.touched.includes(n));
        const [l, p, tot] = names.map((n) => num(f[n].value));
        if (s.touched.length < 2) return;
        const value = third === "price_total" ? l && p && (l * p).toFixed(2) : third === "price_per_liter" ? l && tot && (tot / l).toFixed(3) : p && tot && (tot / p).toFixed(2);
        if (value) f[third].value = inp(value);
      },
      submit: async (v, f) => {
        const liters = num(v.liters);
        const total = num(v.price_total);
        if (!liters || !total) return this._sheetErr("Trebuie litrii și totalul.");
        if (!v.date) return this._sheetErr("Alege data.");
        const entry = { car_id: v.car_id, date: v.date, liters, price_per_liter: num(v.price_per_liter) || total / liters, price_total: total, odometer: Math.round(num(String(v.odometer).replace(/\D/g, "")) || 0) || null, station: v.station.trim(), fuel_type: this._sheet.fuelType || null, full: v.full, note: "" };
        return !!(await this._save("add_fuel", { entry }, `Salvat: ${nr(liters, 2)} l, ${lei(total)}`));
      },
    });
  }
  _kmHint(f) {
    const car = this._data.raw.cars[f.car_id.value];
    const el = f.querySelector(".kmhint");
    const km = Number(f.odometer.value.replace(/\D/g, "")) || 0;
    el.textContent = !car.mileage ? "" : km && km < car.mileage ? `Mai puțin decât ultima dată (${nr(car.mileage)})` : `Ultima dată: ${nr(car.mileage)}`;
  }
  /** Read one or more photos with Gemini. Returns the data, or null with the reason shown. */
  async _scan(kind, file) {
    const sheet = this._sheet;
    const say = (text, cls = "") => {
      const el = this.shadowRoot.querySelector("dialog .scan");
      if (el && this._sheet === sheet) {
        el.textContent = text;
        el.className = `scan ${cls}`;
        el.hidden = !text;
      }
    };
    say("Citesc poza…", "busy");
    try {
      const files = [file].flat();
      const shrink = (max, quality) => Promise.all(files.map((f) => this._scale(f, max, quality)));
      let images = await shrink(files.length > 1 || kind === "shopping" ? 2000 : 1600, 0.78);
      // Home Assistant refuses messages over 4 MB.
      if (images.join("").length > 3500000) images = await shrink(1500, 0.65);
      const res = await this._call("scan", { kind, images, model: this._data.raw.settings.gemini_model || "" });
      if (this._sheet !== sheet) return null;
      if (!res || !res.ok) {
        say(`${(res && res.error) || "Nu am putut citi poza."} Poți completa și cu mâna.`, "bad");
        return null;
      }
      say("");
      return { ...res.data, say };
    } catch (err) {
      say(`Nu am putut citi poza (${this._errText(err)}). Poți completa cu mâna.`, "bad");
      return null;
    }
  }
  _fill(form, data, names) {
    names.forEach((n) => {
      if (data[n] != null && data[n] !== "" && form[n]) form[n].value = form[n].type === "date" ? data[n] : inp(data[n]);
    });
  }
  async _file_fuel(file) {
    const d = await this._scan("fuel", file);
    if (!d) return;
    const f = this.shadowRoot.querySelector("dialog form");
    this._sheet.fuelType = d.fuel_type;
    this._sheet.touched = [];
    this._fill(f, d, ["liters", "price_per_liter", "price_total", "date", "odometer", "station"]);
    this._kmHint(f);
    const names = { liters: "Litrii", price_per_liter: "Prețul pe litru", price_total: "Totalul" };
    const missing = d.date ? "" : " Data nu se vede, am pus-o pe cea de azi.";
    if (d.check === "ok" && d.computed) d.say(`${names[d.computed]} nu se vede pe bon, l-am calculat. Verifică.${missing}`, "warn");
    else if (d.check === "ok") d.say(`Citit de pe bon. Litri × preț dă exact totalul.${missing} Mai scrie kilometrii.`, "good");
    else if (d.check === "mismatch") d.say(`Atenție: litri × preț nu dă totalul de pe bon. Poate e o reducere sau o cifră citită greșit.${missing}`, "warn");
    else d.say(`Nu am putut citi tot. Completează ce lipsește.${missing}`, "warn");
    if (!f.odometer.value) f.odometer.focus();
  }

  // ------------------------------------------------------------- other costs
  _on_cost() {
    const car = this._car;
    if (!car) return;
    this._open("Cheltuială cu mașina", `${this._shot("cost", "Poză la factură sau bon")}${this._carSelect(car.id)}
      ${field("Pentru ce", input("note", "", 'placeholder="Schimbat plăcuțe de frână" autocomplete="off"'))}
      <div class="cols three">${field("Sumă, lei", decimal("amount"))}${field("Fel", `<select name="category">${opts(Object.entries(COST_CATS), "service")}</select>`)}${field("Data", dateIn("date", this._today, `max="${this._today}"`))}</div>
      ${field("La câți km", input("km", "", 'inputmode="numeric" placeholder="opțional"'))}`, {
      submit: async (v) => {
        const amount = num(v.amount);
        if (!amount || !v.date) return this._sheetErr("Trebuie suma și data.");
        const km = Number(String(v.km).replace(/\D/g, "")) || null;
        // Workshop jobs live on the car, with their mileage.
        const saved = v.category === "service" ? this._save("add_intervention", { car_id: v.car_id, item: { name: v.note.trim() || "Service", description: "", amount, date: v.date, km } }, "Salvat") : this._save("add_cost", { entry: { car_id: v.car_id, date: v.date, category: v.category, amount, note: v.note.trim() } }, "Salvat");
        return !!(await saved);
      },
    });
  }
  async _file_cost(file) {
    const d = await this._scan("cost", file);
    if (!d) return;
    const f = this.shadowRoot.querySelector("dialog form");
    this._fill(f, d, ["amount", "date", "note"]);
    if (COST_CATS[d.category]) f.category.value = d.category;
    d.say("Citit din poză. Verifică înainte să salvezi.", "good");
  }
  async _on_delcost(k) {
    const [kind, id] = k.split(":");
    if (!(await this._ask("Ștergi cheltuiala?", "Dispare și din totaluri.", "Șterge"))) return;
    if (kind === "fuel") this._save("delete_fuel", { entry_id: id }, "Șters");
    else if (kind === "cost") this._save("delete_cost", { entry_id: id }, "Șters");
    else this._save("delete_intervention", { car_id: this._car.id, item_id: id }, "Șters");
  }
  async _on_insight() {
    this._open("Rezumatul cheltuielilor", `<p class="insight">Se scrie…</p>`);
    let text;
    try {
      const r = await this._call("insight");
      text = r.ok ? r.text : r.error;
    } catch (err) {
      text = this._errText(err);
    }
    const el = this.shadowRoot.querySelector("dialog .insight");
    if (el) el.textContent = text;
  }

  // --------------------------------------------------------------------- car
  _on_km() {
    const car = this._car;
    this._open("Kilometri la bord", field(esc(car.name), input("km", "", `inputmode="numeric" autocomplete="off" class="big" placeholder="${car.mileage || ""}"`)), {
      submit: async (v) => {
        const km = Number(v.km.replace(/\D/g, ""));
        if (!km) return this._sheetErr("Scrie kilometrii de la bord.");
        return !!(await this._save("update_car", { car_id: car.id, car: { mileage: km, mileage_date: this._today } }, "Salvat"));
      },
    });
  }
  _on_newcar() {
    this._carSheet(null);
  }
  _on_editcar() {
    this._carSheet(this._car);
  }
  _carSheet(car) {
    const c = car || {};
    const t = c.tires || {};
    const b = c.battery || {};
    const e = c.equipment || {};
    const models = (make) => (CAR_MAKES[make] || []).map((m) => `<option value="${esc(m)}">`).join("");
    this._open(car ? car.name : "Mașină nouă", `${this._shot("talon", "Poză la talon")}
      <div class="cols">${field("Nume", input("name", c.name, 'placeholder="Honda" autocomplete="off"'))}${field("Număr", input("plate", c.plate, 'autocomplete="off" autocapitalize="characters"'))}</div>
      <div class="cols">${field("Marca", input("make", c.make, 'list="makes" autocomplete="off"'))}${field("Model", input("model", c.model, 'list="models" autocomplete="off"'))}</div>
      <datalist id="makes">${Object.keys(CAR_MAKES).map((m) => `<option value="${esc(m)}">`).join("")}</datalist><datalist id="models">${models(c.make)}</datalist>
      ${field("Serie șasiu (VIN)", `<span class="join">${input("vin", c.vin, 'maxlength="17" autocomplete="off" autocapitalize="characters"')}<button type="button" class="btn soft" data-a="vin">Completează din VIN</button></span>`)}
      <div class="cols three">${field("An", input("year", c.year, 'inputmode="numeric"'))}${field("Kilometri", input("mileage", c.mileage || "", 'inputmode="numeric"'))}${field("Buget pe lună, lei", input("budget_month", c.budget_month, 'inputmode="numeric" placeholder="opțional"'))}</div>
      <details${car && (t.season || b.install_date) ? " open" : ""}><summary>Anvelope, baterie, dotări</summary>
      <div class="cols three">${field("Anvelope", `<select name="season">${opts([["", "Nu știu"], ["vară", "Vară"], ["iarnă", "Iarnă"], ["all-season", "All-season"]], t.season)}</select>`)}${field("Profil față, mm", decimal("front_mm", t.front_mm))}${field("Profil spate, mm", decimal("rear_mm", t.rear_mm))}</div>
      <div class="cols three">${field("Schimbate pe", dateIn("change_date", t.change_date))}${field("Baterie montată pe", dateIn("install_date", b.install_date))}${field("Garanție, luni", input("warranty_months", b.warranty_months ?? 48, 'inputmode="numeric"'))}</div>
      ${check("vesta", "Vestă reflectorizantă", e.vesta)}${check("triunghi", "Triunghi", e.triunghi)}</details>`, {
      extra: car ? `<button type="button" class="btn bad" data-a="delcar">Șterge mașina</button>` : "",
      change: (el, f) => el.name === "make" && (f.querySelector("#models").innerHTML = models(el.value)),
      submit: async (v) => {
        const name = v.name.trim() || [v.make, v.model].filter(Boolean).join(" ").trim();
        if (!name) return this._sheetErr("Dă-i un nume mașinii.");
        const int = (x) => Number(String(x || "").replace(/\D/g, "")) || null;
        const data = {
          name, plate: v.plate.trim().toUpperCase(), make: v.make.trim(), model: v.model.trim(), vin: v.vin.trim().toUpperCase(), year: int(v.year), mileage: int(v.mileage) || 0, budget_month: int(v.budget_month),
          tires: { season: v.season, front_mm: num(v.front_mm), rear_mm: num(v.rear_mm), change_date: v.change_date || null },
          battery: { has: !!v.install_date, install_date: v.install_date || null, warranty_months: int(v.warranty_months) || 48 },
          equipment: { vesta: v.vesta, triunghi: v.triunghi },
        };
        if (!car || data.mileage !== car.mileage) data.mileage_date = this._today;
        const before = new Set(Object.keys(this._data.raw.cars));
        const res = await (car ? this._save("update_car", { car_id: car.id, car: data }, "Salvat") : this._save("add_car", { car: data }, "Mașină adăugată"));
        if (!res) return false;
        if (!car) {
          this._carId = Object.keys(res.raw.cars).find((id) => !before.has(id)) || null;
          this._on_tab("masini");
        }
        return true;
      },
    });
  }
  async _file_talon(file) {
    const d = await this._scan("talon", file);
    if (!d) return;
    const f = this.shadowRoot.querySelector("dialog form");
    this._fill(f, d, ["plate", "make", "model", "vin", "year"]);
    if (!f.name.value) f.name.value = [d.make, d.model].filter(Boolean).join(" ");
    d.say("Citit de pe talon. Verifică seria de șasiu, are multe cifre asemănătoare.", "good");
  }
  async _on_vin() {
    const f = this.shadowRoot.querySelector("dialog form");
    const vin = f.vin.value.trim().toUpperCase();
    if (vin.length !== 17) return this._sheetErr("Seria de șasiu are 17 caractere.");
    this._sheetErr("");
    const r = await this._call("decode_vin", { vin }).catch(() => null);
    if (!f.isConnected) return;
    const make = (r && r.make) || WMI_MAKE[vin.slice(0, 3)];
    const known = Object.keys(CAR_MAKES).find((m) => m.toLowerCase() === String(make || "").toLowerCase());
    this._fill(f, { make: known || make, model: r && r.model, year: (r && r.year) || vinModelYear(vin[9]) }, ["make", "model", "year"]);
    if (!make) this._sheetErr("Nu recunosc seria. Completează marca și modelul cu mâna.");
  }
  async _on_delcar() {
    const car = this._car;
    if (await this._ask(`Ștergi ${car.name}?`, "Se șterg termenele, cheltuielile și documentele ei. Nu se poate da înapoi.", "Șterge mașina")) {
      this._carId = null;
      await this._save("delete_car", { car_id: car.id }, "Ștearsă");
    }
  }

  // -------------------------------------------------------------------- pets
  _on_newpet() {
    this._petSheet(null);
  }
  _on_editpet() {
    this._petSheet(this._pet);
  }
  _petSheet(pet) {
    const p = pet || {};
    this._open(pet ? pet.name : "Cățeluș nou", `<div class="cols">${field("Nume", input("name", p.name, 'autocomplete="off"'))}${field("Rasa", input("breed", p.breed, 'autocomplete="off" placeholder="opțional"'))}</div>
      <div class="cols">${field("Născut pe", dateIn("birth", p.birth, `max="${this._today}"`), "Dacă nu știi exact, pune aproximativ.")}${field("Sex", `<select name="sex">${opts([["", "Nu spun"], ["mascul", "Mascul"], ["femelă", "Femelă"]], p.sex)}</select>`)}</div>
      ${field("Număr cip", input("chip", p.chip, 'inputmode="numeric" autocomplete="off" placeholder="opțional"'))}
      <div class="cols">${field("Veterinar", input("vet", p.vet, 'placeholder="opțional"'))}${field("Telefon veterinar", input("vet_phone", p.vet_phone, 'type="tel" placeholder="opțional"'))}</div>
      ${field("De știut", input("note", p.note, 'placeholder="alergii, mâncare, tratamente"'))}`, {
      extra: pet ? `<button type="button" class="btn bad" data-a="delpet">Șterge</button>` : "",
      submit: async (v) => {
        if (!v.name.trim()) return this._sheetErr("Cum îl cheamă?");
        const res = await this._save("pet_save", { pet: { ...v, ...(pet ? { id: pet.id } : {}) } }, pet ? "Salvat" : `${v.name.trim()} a fost adăugat`);
        if (!res) return false;
        if (!pet) {
          this._petId = res.saved_id;
          this._on_tab("caini");
        }
        return true;
      },
    });
  }
  async _on_delpet() {
    const pet = this._pet;
    if (await this._ask(`Ștergi datele lui ${pet.name}?`, "Se șterg termenele, istoricul, greutățile și pozele. Nu se poate da înapoi.", "Șterge")) {
      this._petId = null;
      await this._save("pet_delete", { pet_id: pet.id }, "Șters");
    }
  }
  _on_preset(k) {
    const p = PET_PRESETS[k];
    const [unit, every] = p ? p[2].split(":") : [];
    this._reminderSheet(p ? { title: p[0], category: p[1], recurrence: { unit, every: Number(every) }, lead_days: [14, 3, 0] } : { lead_days: [14, 3, 0] }, { pet_id: this._pet.id });
  }
  _on_visit() {
    const pets = Object.values(this._data.raw.pets);
    const first = this._pet;
    const todo = (id) => {
      const rems = this._data.raw.house.reminders.filter((r) => r.pet_id === id && r.enabled && !r.done && r.next_due);
      return rems.length ? `<fieldset><legend>S-a făcut și</legend>${rems.map((r) => `<label class="ck"><input type="checkbox" name="done" value="${r.id}"><span>${esc(r.title)}</span></label>`).join("")}</fieldset>` : "";
    };
    this._open("Vizită la veterinar", `${pets.length > 1 ? field("Cine", `<select name="pet_id">${opts(pets.map((p) => [p.id, p.name]), first.id)}</select>`) : `<input type="hidden" name="pet_id" value="${first.id}">`}
      ${field("De ce ați fost", input("title", "", 'placeholder="Control, urechi, analize" autocomplete="off"'))}
      <div class="cols three">${field("Când", dateIn("date", this._today, `max="${this._today}"`))}${field("Cost, lei", decimal("amount", null, 'placeholder="opțional"'))}${field("Greutate, kg", decimal("kg", null, 'placeholder="opțional"'))}</div>
      ${field("Ce a spus medicul", `<textarea name="note" rows="2" placeholder="opțional"></textarea>`)}<div class="todo">${todo(first.id)}</div>`, {
      change: (t, f) => t.name === "pet_id" && (f.querySelector(".todo").innerHTML = todo(t.value)),
      submit: async (v, f) => {
        if (!v.date) return this._sheetErr("Alege data.");
        const done = [...f.querySelectorAll('[name="done"]:checked')].map((c) => c.value);
        if (!(await this._save("house_add_history", { entry: { pet_id: v.pet_id, category: "control", title: v.title.trim() || "Vizită la veterinar", date: v.date, amount: num(v.amount), note: v.note.trim() } }, "Vizită salvată"))) return false;
        for (const id of done) if (!(await this._save("house_complete_reminder", { reminder_id: id, date: v.date }))) return true;
        if (num(v.kg)) await this._save("pet_add_weight", { pet_id: v.pet_id, date: v.date, kg: num(v.kg) });
        return true;
      },
    });
  }
  _on_weight() {
    const pet = this._pet;
    this._open(`Cât cântărește ${pet.name}?`, `<div class="cols">${field("Kilograme", decimal("kg", null, 'class="big"'))}${field("Data", dateIn("date", this._today, `max="${this._today}"`))}</div>`, {
      submit: async (v) => {
        const kg = num(v.kg);
        if (!kg || kg < 0 || !v.date) return this._sheetErr("Scrie greutatea și data.");
        return !!(await this._save("pet_add_weight", { pet_id: pet.id, date: v.date, kg }, "Salvat"));
      },
    });
  }
  async _on_delweight(k) {
    if (await this._ask("Ștergi cântărirea?", "Dispare din grafic.", "Șterge")) this._save("pet_delete_weight", { pet_id: this._pet.id, entry_id: k }, "Șters");
  }

  // --------------------------------------------------------------- documents
  _scale(file, max, quality) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const r = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * r);
        c.height = Math.round(img.height * r);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("fișierul nu e o poză"));
      };
      img.src = url;
    });
  }
  _on_newdoc(ownerId) {
    const kinds = this._data.raw.pets[ownerId] ? PET_DOCS : CAR_DOCS;
    this._open("Poză nouă", `${field("Ce este", `<select name="kind">${opts(Object.entries(kinds))}</select>`)}${this._shot("doc", "Alege poza")}`, { owner: ownerId, kinds });
  }
  async _file_doc(file) {
    const { owner, kinds } = this._sheet;
    const kind = this.shadowRoot.querySelector("dialog form").kind.value;
    const el = this.shadowRoot.querySelector("dialog .scan");
    el.hidden = false;
    el.textContent = "Se salvează…";
    let full, thumb;
    try {
      full = await this._scale(file, 1400, 0.78);
      thumb = await this._scale(file, 280, 0.6);
    } catch (err) {
      el.textContent = `Nu pot deschide poza: ${this._errText(err)}.`;
      return;
    }
    if (await this._save("upload_document", { car_id: owner, kind, label: kinds[kind], thumb, image: full }, "Poză salvată")) this._close();
    else el.hidden = true;
  }
  async _on_doc(k) {
    const [owner, id] = k.split(":");
    const o = this._data.raw.cars[owner] || this._data.raw.pets[owner];
    const doc = (o.documents || []).find((d) => d.id === id);
    if (!doc) return;
    const sheet = this._open(doc.label || "Document", `<div class="photo"><p class="note">Se încarcă…</p></div><div class="btns"><button type="button" class="btn bad" data-a="deldoc" data-k="${k}">Șterge poza</button></div>`);
    const res = await this._call("get_document", { car_id: owner, doc_id: id }).catch(() => null);
    if (this._sheet !== sheet) return;
    this.shadowRoot.querySelector("dialog .photo").innerHTML = res && isImg(res.image) ? `<img src="${esc(res.image)}" alt="${esc(doc.label || "Document")}">` : `<p class="note">Poza nu a putut fi încărcată.</p>`;
  }
  async _on_deldoc(k) {
    const [owner, id] = k.split(":");
    if (await this._ask("Ștergi poza?", "Nu se poate da înapoi.", "Șterge")) this._save("delete_document", { car_id: owner, doc_id: id }, "Ștearsă");
  }

  // ---------------------------------------------------------------- settings
  async _saveSettings(form) {
    const v = this._values(form);
    const all = (name) => [...form.querySelectorAll(`[name="${name}"]`)];
    const on = (name) => all(name).filter((c) => c.checked).map((c) => c.value);
    const labels = all("w_label");
    const watch = all("w_entity").map((el, i) => ({ entity: el.value.trim(), label: labels[i].value.trim() })).filter((w) => w.entity);
    const wrong = watch.find((w) => !this._hass.states[w.entity]);
    if (wrong) return this._toast(`Nu există senzorul „${wrong.entity}”. Alege unul din listă.`);
    const house = {
      notify_service: v.notify_service, notify_time: `${String(v.notify_hour).padStart(2, "0")}:00`,
      prices: { gaz: num(v.price_gaz), apa: num(v.price_apa), curent: num(v.price_curent) },
      budget_month: num(v.budget_month),
      devices: { calendars: on("calendar"), energy: v.energy, watch },
    };
    if (!(await this._save("house_update_settings", { settings: house }))) return;
    const general = { notify_enabled: v.notify_enabled, notify_days: on("lead").map(Number), notify_service: v.notify_service, gemini_model: v.gemini_model.trim() };
    if (await this._save("update_settings", { settings: general }, "Setări salvate")) this._readHouse();
  }
  _on_export() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(this._data.raw, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `house_manager_${this._today}.json` });
    a.click();
    URL.revokeObjectURL(url);
  }
  async _file_import(file) {
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch (err) {
      return this._toast("Fișierul nu e o copie House Manager.");
    }
    if (await this._ask("Pui datele înapoi?", "Ce e în fișier se adaugă peste ce ai acum. Mașinile și cățelușii cu același nume intern se suprascriu.", "Pune înapoi")) this._save("import_merge", { data }, "Date puse înapoi");
  }
}

const CSS_TEXT = `
:host{color-scheme:light;
  --page:#f5f7f9;--card:#fff;--ink:#151a21;--soft:#5d6773;--line:#e3e8ed;--hover:#eef2f5;--field:#f1f4f7;
  --casa:#0a7a6f;--casa-bg:#d9f3ef;--auto:#4656d8;--auto-bg:#e4e7fd;--caini:#b04f0c;--caini-bg:#fdeadb;
  --curent:#7d5a00;--curent-bg:#fdf1c8;--bar:#e3b21c;--negru:#39414b;--negru-bg:#e2e6ea;--albastru:#1668b8;--albastru-bg:#dcecfb;
  --galben:#806000;--galben-bg:#fff0a8;--rosu:#c02a2a;--rosu-bg:#fde3e1;--cump:#ad2c68;--cump-bg:#fbe2ec;
  display:flex;flex-direction:column;height:100vh;height:100dvh;position:relative;container-type:inline-size;overflow:hidden;
  background:var(--page);color:var(--ink);font:16px/1.4 ui-rounded,"SF Pro Rounded","Segoe UI Variable Display","Segoe UI",Roboto,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
:host([dark]){color-scheme:dark;
  --page:#101418;--card:#1a2027;--ink:#eef2f5;--soft:#a3afba;--line:#2a323b;--hover:#232b34;--field:#242c35;
  --casa:#5fd3c5;--casa-bg:#143b38;--auto:#a3aeff;--auto-bg:#262c56;--caini:#ffab70;--caini-bg:#45280f;
  --curent:#f3cd5a;--curent-bg:#3d3210;--bar:#f3cd5a;--negru:#cdd5dd;--negru-bg:#333c46;--albastru:#86c1f7;--albastru-bg:#17334d;
  --galben:#f2d24b;--galben-bg:#40360c;--rosu:#ff9d95;--rosu-bg:#4d2120;--cump:#ff9fc6;--cump-bg:#471c31}
*{box-sizing:border-box;margin:0}[hidden]{display:none!important}
button,input,select,textarea{font:inherit;color:inherit}
button{background:none;border:0;padding:0;cursor:pointer;text-align:left}
:focus-visible{outline:3px solid var(--auto);outline-offset:2px}
svg.i{width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;display:block;flex:none}
strong,b{font-weight:600}small{font-size:14px;color:var(--soft);display:block}a{color:var(--auto)}
.casa{--c:var(--casa);--b:var(--casa-bg)}.auto{--c:var(--auto);--b:var(--auto-bg)}.caini{--c:var(--caini);--b:var(--caini-bg)}.curent{--c:var(--curent);--b:var(--curent-bg)}
.negru{--c:var(--negru);--b:var(--negru-bg)}.albastru{--c:var(--albastru);--b:var(--albastru-bg)}.galben{--c:var(--galben);--b:var(--galben-bg)}.rosu{--c:var(--rosu);--b:var(--rosu-bg)}.cump{--c:var(--cump);--b:var(--cump-bg)}

header{display:flex;align-items:center;gap:10px;width:100%;max-width:1228px;margin:0 auto;padding:calc(14px + var(--safe-area-inset-top,0px)) 24px 12px}
.grow{flex:1}
.tabs{display:flex;gap:2px}
.tabs button{display:flex;align-items:center;gap:8px;padding:9px 13px;border-radius:12px;color:var(--soft);font-size:15px}
.tabs svg{font-size:19px}.tabs [aria-current]{color:var(--ink);background:var(--card);font-weight:600}
nav{display:none}
main{flex:1;min-height:0;overflow-y:auto;width:100%;padding:0 max(24px,calc((100% - 1180px)/2)) calc(20px + var(--safe-area-inset-bottom,0px))}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;padding:8px 16px;border-radius:13px;font-weight:600;font-size:15px;white-space:nowrap}
.btn svg{font-size:18px}.dark{background:var(--ink);color:var(--page)}.btn.soft{background:var(--hover)}header .btn.soft{background:var(--card)}.btn.bad{color:var(--rosu);background:var(--rosu-bg)}
.icon{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;font-size:20px;color:var(--soft);flex:none}.gear[aria-current]{background:var(--card);color:var(--ink)}.icon:disabled{opacity:.3}.icon.menu{display:none}:host([narrow]) .icon.menu{display:grid}.icon.small{width:32px;height:32px;font-size:15px}

.two{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(300px,1fr);gap:16px;align-items:start}
.side{display:grid;gap:14px;min-width:0}.side .card.lines{padding:8px 10px}
.card{background:var(--card);border-radius:22px;padding:14px 18px;min-width:0}.card.list{padding:12px 12px}
h2{font-size:15px;font-weight:600;color:var(--soft);margin:10px 8px 2px}.list h2:first-child{margin-top:0}.side h2{margin-left:0}
h3{font-size:17px;font-weight:650;margin-bottom:8px}.lines h3{margin:6px 8px 4px}
.head{display:flex;align-items:center;gap:8px;margin-bottom:6px}.head h2,.head h3{flex:1;margin-bottom:0}.list .head{padding:0 0 0 8px}
.tile{width:38px;height:38px;border-radius:12px;background:var(--b);color:var(--c);display:grid;place-items:center;font-size:20px;flex:none}
.n{flex:1;min-width:0}.n strong,.n small{display:block;overflow:hidden;text-overflow:ellipsis}.hist small{white-space:nowrap}
.row{display:flex;align-items:center;border-radius:14px}
.go,.line{display:flex;align-items:center;gap:12px;flex:1;min-width:0;width:100%;padding:6px 8px;border-radius:14px}
.d{white-space:nowrap;font-weight:600;font-variant-numeric:tabular-nums}.soon{color:var(--caini)}.late{color:var(--rosu)}
.tick{width:44px;height:44px;flex:none;display:grid;place-items:center}
.tick svg{width:28px;height:28px;padding:6px;border-radius:50%;border:2px solid var(--line);color:transparent;stroke-width:3}.tick.none{visibility:hidden}
@media(hover:hover){button.go:hover,button.line:hover,.icon:hover,.tabs button:hover{background:var(--hover)}.tick:hover svg{border-color:var(--casa);color:var(--casa)}}
.more,.link{display:block;padding:9px 8px;font-size:15px;font-weight:600;color:var(--auto)}
.side .link,.side .more{padding-left:0}
.note{color:var(--soft);font-size:15px}.muted{color:var(--soft);font-size:14px;white-space:nowrap}.list>.note{padding:4px 8px 8px}
.pill{background:var(--hover);border-radius:10px;padding:6px 11px;font-size:14px;font-weight:600}

.cal{padding:12px 14px}.cal .head{padding-left:6px;margin-bottom:2px}.cal .icon{width:36px;height:36px;font-size:17px}
.grid{display:grid;grid-template-columns:repeat(7,1fr);text-align:center;font-size:15px;row-gap:1px}
.w{font-size:13px;color:var(--soft);padding-bottom:3px}
.grid button{height:38px;padding-top:4px;border-radius:11px;text-align:center;font-variant-numeric:tabular-nums;line-height:1.35}
.grid .out{color:var(--soft);opacity:.6}.grid .sel{background:var(--hover)}.grid .now{background:var(--ink);color:var(--page);font-weight:600;opacity:1}
.dots{display:flex;gap:3px;justify-content:center;height:6px;margin-top:1px}.dots i,.mini i{width:6px;height:6px;border-radius:50%;background:var(--c);flex:none}
.dayinfo{border-top:1px solid var(--line);margin-top:8px;padding:10px 6px 0}.mini{display:flex;align-items:center;gap:8px;padding:3px 0;font-size:15px}.dayinfo .link{padding:6px 0 0}

.kv{display:flex;justify-content:space-between;gap:14px;padding:6px 0;font-size:15px}.kv span{color:var(--soft)}.kv b{text-align:right;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.sum{border-top:1px solid var(--line);margin-top:4px;padding-top:9px}.sum span{color:var(--ink)}
.hist{display:flex;align-items:center;gap:10px;padding:4px 0 4px 0;font-size:15px}.list .hist{padding-left:8px}.hist strong{font-weight:500}
.bars{display:flex;align-items:flex-end;gap:5px}.bars div{flex:1;min-width:0;text-align:center}.bars i{display:block;border-radius:6px 6px 3px 3px;background:var(--b)}
.bars .last i{background:var(--c)}.bars.curent .last i{background:var(--bar)}.bars b{font-size:12px;font-weight:500;color:var(--soft);font-variant-numeric:tabular-nums}.bars .last b{color:var(--ink);font-weight:650}.bars span{font-size:12px;color:var(--soft)}.bars+.note{font-size:14px;margin-top:4px}
.spark{width:100%;display:block;margin:4px 0}.spark polyline{fill:none;stroke:var(--c);stroke-width:2.5;stroke-linejoin:round}.spark circle{fill:var(--c)}
.who{display:flex;align-items:center;gap:12px;padding:2px 0 8px 8px}.who strong{font-size:21px;font-weight:650;line-height:1.2}.who .tile{width:48px;height:48px;font-size:26px;border-radius:15px}
.face img{width:56px;height:56px;border-radius:17px;object-fit:cover;display:block}
.chips{display:flex;flex-wrap:wrap;gap:7px;padding:4px 8px}.switch{padding:0 0 12px}
.chip{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:5px 13px;border-radius:12px;background:var(--hover);font-size:15px}.chip svg{font-size:14px;color:var(--soft)}
.switch .chip{background:var(--card)}.chip[aria-pressed=true],.pickable:has(:checked){background:var(--ink);color:var(--page)}
.pickable{position:relative;cursor:pointer}.pickable input{position:absolute;opacity:0;inset:0}.pickable:has(:focus-visible){outline:3px solid var(--auto);outline-offset:2px}
.docs{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:10px}.docs button{font-size:14px;text-align:center}.docs img,.docs svg{width:100%;height:78px;object-fit:cover;border-radius:12px;background:var(--hover);margin-bottom:4px}.docs svg{padding:22px}
.empty{text-align:center;padding:44px 24px;max-width:560px;margin:4vh auto 0}.list>.empty{margin:0 auto}.empty h2{font-size:22px;color:var(--ink);margin:12px 0 6px}.empty p{color:var(--soft);margin-bottom:18px}.empty .tile{margin:auto;width:56px;height:56px;font-size:30px}
.wait{padding:40px;text-align:center;color:var(--soft)}

dialog{border:0;border-radius:24px;padding:18px 20px 20px;width:min(560px,calc(100vw - 24px));max-height:calc(100dvh - 32px);overflow-y:auto;margin:auto;background:var(--card);color:var(--ink);font:inherit}
dialog::backdrop{background:rgb(10 14 18/.5)}dialog .head h2{font-size:21px;font-weight:650;color:var(--ink);margin:0}dialog .lines{margin:0 -8px}
.f{display:block;margin-bottom:12px;min-width:0}.f>span:first-child{display:block;font-size:14px;color:var(--soft);margin-bottom:4px}.f small{margin-top:4px}
input:not([type=checkbox],[type=file]),select,textarea{width:100%;min-height:46px;padding:10px 13px;border-radius:12px;border:1px solid transparent;background:var(--field);appearance:none;font-size:16px}
input:focus,select:focus,textarea:focus{outline:2px solid var(--auto);outline-offset:0}::placeholder{color:var(--soft);opacity:.8}
select{background-image:linear-gradient(45deg,transparent 50%,var(--soft) 50%),linear-gradient(-45deg,transparent 50%,var(--soft) 50%);background-size:6px 6px;background-position:right 19px center,right 13px center;background-repeat:no-repeat;padding-right:32px;text-overflow:ellipsis}
option{background:var(--card);color:var(--ink)}.big{font-size:26px!important;font-weight:650}.mini-sel{width:auto;min-height:42px}
.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:0 12px}.cols.three{grid-template-columns:repeat(3,minmax(0,1fr))}
.join{display:flex;gap:8px}.join .btn{flex:none}
.ck{display:flex;align-items:center;gap:10px;min-height:42px;cursor:pointer}.ck input{width:22px;height:22px;accent-color:var(--casa);flex:none}
fieldset{border:0;padding:0;margin-bottom:12px;min-width:0}legend{font-size:14px;color:var(--soft);padding:0;margin-bottom:4px}fieldset .chips{padding:2px 0}
.file{position:relative;cursor:pointer}.file input{position:absolute;inset:0;opacity:0;width:100%;cursor:pointer}.file:has(:focus-visible){outline:3px solid var(--auto)}
.shot{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:16px;background:var(--auto-bg);color:var(--auto);margin-bottom:12px}.shot svg{font-size:28px}.shot small{color:inherit;white-space:normal}
.scan{padding:10px 14px;border-radius:12px;background:var(--hover);font-size:15px;margin-bottom:12px}.scan.good{background:var(--casa-bg);color:var(--casa)}.scan.warn{background:var(--curent-bg);color:var(--curent)}.scan.bad,.err{background:var(--rosu-bg);color:var(--rosu)}
.err{padding:10px 14px;border-radius:12px;font-size:15px;margin-bottom:10px}.scan.busy{animation:b 1.2s ease-in-out infinite alternate}@keyframes b{to{opacity:.55}}
.btns{display:flex;flex-wrap:wrap;gap:10px;margin-top:8px;align-items:center}.end{justify-content:flex-end}.end .bad{margin-right:auto}.end .muted{margin-right:auto}
.irow{display:grid;grid-template-columns:minmax(0,1fr) 128px 92px 32px;gap:6px;margin-bottom:6px;align-items:center}.irow [name=i_amount]{text-align:right}
details{margin-bottom:12px}summary{padding:8px 0;font-weight:600;cursor:pointer}.wrow{display:grid;grid-template-columns:1.6fr 1fr;gap:8px;margin-bottom:8px}
.photo img{width:100%;border-radius:14px;display:block}.insight{white-space:pre-wrap}
.toasts{position:absolute;left:0;right:0;bottom:calc(22px + var(--safe-area-inset-bottom,0px));display:grid;place-items:center;pointer-events:none;padding:0 14px;z-index:9}
.toast{pointer-events:auto;display:flex;align-items:center;gap:16px;background:var(--ink);color:var(--page);padding:12px 18px;border-radius:14px;font-size:15px}.toast button{font-weight:650;text-decoration:underline}

@container (max-width:1000px){header .tabs button{padding:9px 10px}header .tabs svg{display:none}}
@container (max-width:760px){
  header{padding:calc(10px + var(--safe-area-inset-top,0px)) 14px 10px}header .tabs{display:none}header .btn{flex:1}.grow{display:none}
  main{padding:0 14px 16px}.two{grid-template-columns:minmax(0,1fr)}
  nav{display:flex;justify-content:space-around;background:var(--card);border-top:1px solid var(--line);padding:5px 4px calc(6px + var(--safe-area-inset-bottom,0px))}
  nav button{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:12px;padding:6px 2px;border-radius:12px;color:var(--soft)}nav svg{font-size:23px}nav [aria-current]{color:var(--casa);font-weight:650}
  .toasts{bottom:calc(84px + var(--safe-area-inset-bottom,0px))}.card{padding:14px}.card.list{padding:12px 6px}
  .cols:not(.three){grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.who .btn{padding:8px 11px}.who{gap:9px;padding-right:2px}
  .irow{grid-template-columns:minmax(0,1fr) 84px 32px;padding-bottom:6px;border-bottom:1px solid var(--line)}.irow select{grid-column:1;grid-row:2;min-height:38px;padding-block:5px}
  .three:has([type=date]){grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.three:has([type=date])>:first-child{grid-column:1/-1}
  .join{flex-wrap:wrap}.join .btn{width:100%}
  dialog{width:100vw;max-width:100vw;margin:auto 0 0;border-radius:24px 24px 0 0;max-height:92dvh;padding-bottom:calc(20px + var(--safe-area-inset-bottom,0px))}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;

customElements.define("car-manager-panel", CarManagerPanel);
