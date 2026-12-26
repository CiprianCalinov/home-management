# Changelog

Toate noutățile, pe versiuni.

## v1.0.0 — refăcut de la zero
- **Aspect nou, „Lista"**: tot ce are o dată (casă, mașini, căței, calendarele din Home
  Assistant) într-o singură listă, cu un calendar mic lângă. Temă deschisă sau închisă, după
  Home Assistant. Încape pe tabletă, telefon și PC.
- **Cățeluși**: vaccinuri, deparazitare, zgardă, vizite la veterinar, greutate, poze.
- **Cumpărături**: bonul din una sau mai multe poze → magazin, dată, total și produse;
  cheltuieli pe luni, pe magazine și pe feluri.
- **Bonul de benzină** se citește cu **preț pe litru** și se verifică litri × preț = total.
- **Date din casă**: consumul de curent pe luni și stările alese, citite direct din Home Assistant.
- **Istoric** cu ce s-a făcut, cu dată și cost; orice bifare se poate anula.
- **Notificări mai rare**: doar în zilele alese, apoi o dată pe săptămână dacă a trecut termenul.
- Reparat: termenele lunare săreau pe data de 28 după bifare. Facturile și citirile își
  păstrează acum ziua din lună.
- Reparat: consumul (l/100 km) ignora alimentările parțiale.
- Reparat: „Importă" nu punea înapoi datele casei.

## v0.12.1
- Re-release (repo făcut public) ca HACS să detecteze update-ul. Fără modificări
  funcționale față de v0.12.0.

## v0.12.0 — premium polish
- **Dashboard pe 2 coloane** (desktop): conținut 60% stânga, calendar 40% dreapta (sticky).
  Pe telefon se pliază pe o coloană.
- **Re-render fără „flash"** — acțiunile păstrează poziția de scroll și nu mai reanimează tot
  ecranul; tranziții fine doar la schimbarea de tab.
- **Card „cel mai urgent"** sus pe dashboard, cu buton de acțiune.
- **Modale & toast-uri stilizate** în locul pop-up-urilor de browser.
- **Adaugă din calendar** — apeși o zi → „+ reminder pe această zi" (data pre-completată).
- **Legendă calendar** (mașină / casă / curând / expirat), **skeleton** la încărcare și
  **animație count-up** pe cifrele KPI.

## v0.11.0 — House Manager
- **Redenumit House Manager**, cu **navigare simplă pe un singur nivel**:
  **Acasă · Garaj · Casă · Setări** (fără sub-taburi). Domeniul intern rămâne
  `car_manager`, deci update-ul se face normal prin HACS, fără reconfigurare.
- **Acasă = dashboard** cu rezumat din tot (costuri mașini + casă, alerte) și un
  **calendar interactiv** care adună toate termenele (mașină + casă) cu puncte pe zile,
  plus **agendă „ce urmează · 7 zile"**.
- **Garaj** — o singură pagină cu mașinile, costurile și statisticile.
- **Casă** — citiri contoare + sarcini + consum, într-o pagină.
- **Citiri contoare** (gaz / apă / curent) — marchezi citirea și salvezi indexul; ținem
  **istoric** și calculăm **consumul** și **costul estimat** (preț/unitate în Setări).
- **Remindere recurente** cu recurență flexibilă (o dată / săptămânal / lunar / la
  2·3·6·12 luni / interval personalizat) și **anunț înainte** (7·3·1·0 zile). Categorii:
  citire, filtru/consumabil, revizie obligatorie, abonament/factură, garanție, altele.
- **Notificare zilnică automată** — un motor intern trimite un digest o dată pe zi (casă
  + termenele mașinii) prin serviciul tău de notificare. Nu mai trebuie automatizare.
- **Calendar nativ HA** — entitatea `calendar` „House Manager" expune toate scadențele
  (casă + mașină) în calendarul Home Assistant.
- **Buget lunar casă** + rollup costuri (utilități estimate + abonamente).

## v0.10.0
- **Istoric tip calendar** — în pagina mașinii, evenimentele grupate pe lună, cu ziua.
- **Card Lovelace** — pune starea flotei pe dashboardul principal HA
  (`type: custom:car-manager-card`). Tap → deschide panoul.
- **Buget lunar pe mașină** — setezi o limită; vezi cât ai cheltuit vs buget,
  cu avertizare la depășire.
- **Reminder sezonier anvelope** — primăvara/toamna apare un memento de schimbare.

## v0.9.1
- Securitate: validare strictă a id-urilor de documente (anti path-traversal) și a
  pozelor (doar `data:image/...`), plus escapare la afișare (anti-XSS).

## v0.9.0
- **Poze documente per mașină** — atașezi poze (talon, RCA, ITP, rovinietă, CASCO)
  la fiecare mașină, le vezi în pagina ei și le deschizi mărite. Stocate **privat**
  (nu în folderul public `www`).
- **Planificator 90 de zile** — pe Acasă vezi tot ce urmează (RCA/ITP/rovinietă/revizii),
  sortat după dată, cu zile rămase.
- **Insight lunar cu Gemini** — în Statistici, un rezumat AI al cheltuielilor tale,
  folosind integrarea Google AI deja configurată.

## v0.8.0
- **Timeline / istoric per mașină** — în pagina mașinii, toate evenimentele
  (alimentări, intervenții, cheltuieli) într-un istoric cronologic, cu iconițe.
- **Cost pe km** — estimare automată (lei/km) din kilometrajul alimentărilor.

## v0.7.0
- **Fix alerte**: dotările expirate (trusă medicală, stingător) generează acum
  atenționări (critic dacă au expirat).
- **Navigație simplificată** — doar 5 taburi: Acasă, Mașini, Costuri, Statistici, Setări.
- **Pagină de mașină** — apeși pe o mașină și vezi tot: termene, revizii, combustibil,
  intervenții, dotări, baterie, anvelope și cheltuielile ei. Cu **adăugare rapidă** de
  combustibil și intervenții direct de aici (fără să editezi toată mașina).
- **Date unificate** — adaugi combustibil sau service/intervenție din Costuri SAU din
  pagina mașinii și apare peste tot (la mașină, în consum, în costuri).
- **Costuri pe mașină** — istoricul grupat pe fiecare mașină, cu dată.
- **Hero adaptiv** — pe Acasă vezi cheltuielile **lunii curente**; pe Mașini, lună + an.
- Badge de alertă pe fiecare card de mașină.

## v0.6.0
- Asigurare cu dată început + sfârșit (RCA/CASCO). Buton „Verifică pe aida.info.ro".
- Logo + pagină info pentru HACS + changelog.

## v0.5.0
- Redesign complet, stil Apple (light, elegant). Secțiune „Alte intervenții".

## v0.4.0
- Rework vizual + iconițe custom.

## v0.3.3
- Formular cu bife (progressive disclosure).

## v0.3.2
- Decodare VIN reală (NHTSA): marcă + model + an.

## v0.3.1
- Fix cache panou după update.

## v0.3.0
- Dropdown marcă/model, decodare VIN, scanare poze cu Gemini.

## v0.1.0
- Prima versiune.
