<p align="center">
  <img src="Logo-PNG.png" width="220" alt="WestGo logo">
</p>

<h1 align="center">WestGo</h1>

<p align="center">
  <strong>Your travel companion for western France: bus, tram, coach, train, ferry… and car.</strong><br>
  Brittany · Normandy · Pays de la Loire
</p>

<p align="center">
  <a href="README.md">🇫🇷 Français</a> · <a href="README.br.md">Brezhoneg</a> ·
  Normand : <a href="README.nrf-cotentin.md">Cotentinais</a> · <a href="README.nrf-guernesey.md">Dgèrnésiais</a> · <a href="README.nrf-jersey.md">Jèrriais</a> · <a href="README.nrf-caux.md">Cauchois</a> ·
  <a href="README.en.md">🇬🇧 English</a> · <a href="README.de.md">🇩🇪 Deutsch</a> · <a href="README.ja.md">🇯🇵 日本語</a>
</p>

<p align="center">
  <a href="https://spacer3154.github.io/WestGo/">Open the web app</a> ·
  <a href="https://github.com/spacer3154/westgo/releases/latest">Download the Android APK</a> ·
  <a href="DEVELOPPEMENT.md">Developer guide (French)</a>
</p>

---

**WestGo** brings timetables, real-time departures, journey planning and turn-by-turn GPS guidance for **70 public transport networks** in western France into a single app. It is **free, with no account, no ads and no server**: timetables are built every night from open data, and everything else (search, routing, favourites, statistics) runs on your phone.

> The app is available in French, Breton, Norman (Cotentinais, Guernésiais, Jèrriais, Cauchois), English, German and Japanese.

It comes in two versions built from the same code:

- **Web app (PWA)**: [spacer3154.github.io/WestGo](https://spacer3154.github.io/WestGo/), installable from your browser.
- **Android app** (Android 8.0 or later): download the APK from the [Releases](https://github.com/spacer3154/westgo/releases/latest) page. It adds screen-off guidance, Android Auto, the music player, Discord status and built-in updates.

---

## ✨ Features

### 🚏 Timetables, real time and service alerts
- **Every network at once**: no network picker, WestGo loads the networks around you and searches them all.
- **Stop and line pages**: next departures, full timetable, stop sequence, line map and network logo.
- **Real time** on 25 networks: live departures and vehicle positions on the map, with a clear difference between live and scheduled times.
- **Service alerts**: network disruptions, affected lines highlighted, and **skipped stops** struck through on the stop page and the line map.

### 🧭 Public transport journeys
- **From and to** a stop, your GPS position, a street address or a place (shops, town halls, hospitals, schools, landmarks…).
- **Routing runs on the phone**, even across several networks (city buses + regional coaches + trains), with walking transfers and real platform positions.
- **Service alerts are taken into account**: skipped stops avoided, cancelled trips removed.
- **CO₂ footprint** of each journey (ADEME emission factors) compared with driving, and an **estimated ticket price**.

### 📍 Turn-by-turn GPS guidance
- **"On the way" screen**: walk to the stop, wait, stops remaining, then **"Get off at the next stop"** with vibration, beep and voice.
- **Arrival times recalculated live**, delays or early running shown, and an earlier bus than planned is recognised.
- **In the APK**: guidance keeps running with the screen off, with a live notification and a floating window when you leave the app.

### 🚗 Driving
- **My car**: model and fuel type (petrol, diesel, hybrid, electric, LPG, E85…) to estimate the **cost** and CO₂ of each trip.
- **Up to 4 routes** on the map (Recommended, Fastest…), tap to choose, **long-press to add a stop**, **Avoid** options (tolls, motorways, ferries, tunnels) and **new-driver** speed limits.
- **Voice guidance** with a continuously updated arrival time, rerouting when you leave the route, and road names shown like road signs (N12, D650…).
- **Petrol stations** with official fuel prices, around you or along your route.
- **Speed-camera zones** (never the exact position of a camera) and **Bison Futé traffic** (accidents, jams, roadworks) announced as you approach.

### 🎵 Music player (new in 0.6.0)
- **Control your music app without leaving WestGo**: Spotify, Deezer, Poweramp, Harmonoid, Napster, Nyx… or radio with **Radio Garden**.
- Title, artist, cover art, play / pause, previous / next track, on the home screen and during guidance (transit and driving).
- Voice instructions lower the music volume while they are spoken.

### 📊 Statistics and WestGo Recap (new in 0.6.0)
- **My statistics**: guided trips counted on the device (transit and driving): distance, time, modes, favourite lines and stops, habits, CO₂ saved, by week, month or year.
- **WestGo Recap** ("Rétro WestGo"): your year as a story, then a **9:16 image ready to share** to Instagram Stories or save.

### ⛈️ Weather warnings
- **Météo-France warnings** for your département on the home screen (wind, rain and flooding, coastal flooding…), with a notification each time the level rises, even with the app closed on Android.

### 📱 Android Auto and Discord
- **Android Auto**: map and guidance on your car screen: turn-by-turn manoeuvres and arrival time, speed-camera zones and incidents ahead, or next stop and where to get off on a transit trip. As WestGo is not on the Play Store, it has to be allowed in Android Auto first (see [DEVELOPPEMENT.md](DEVELOPPEMENT.md#android-auto), in French).
- **Discord status** during guidance, with 4 levels to pick from in Settings:
  - *Off*: nothing is shown;
  - *Discreet*: `Utilise WestGo` ("Using WestGo");
  - *Network*: `En bus sur Bibus` ("On the bus with Bibus");
  - *Full*: line, direction, stop to get off at and a countdown to arrival.

### 🌍 Nine languages (new in 0.6.5)
- **French, Breton, Norman (Cotentinais, Guernésiais, Jèrriais, Cauchois), English, German and Japanese**: pick your language on the **very first launch**, then any time in **Settings › Language**.
- Notifications, Android Auto and voice announcements follow the chosen language (French voice for Breton and Norman, as Android has no dedicated voice).
- Any text not yet translated is shown in French. The **Breton** and especially the **Norman** translations are first drafts that **need review by native speakers**: **Cotentinais** is now fully translated (Fernand Lechanteur's spelling, based on the Magène dictionary); the other Norman varieties cover the main screens only. Corrections are welcome (`docs/i18n/*.json` files).

**Translation progress** (share of the app's texts translated, also shown in **Settings › Language**):

| Language | Translated |
| :--- | ---: |
| 🇫🇷 Français | 100 % |
| Brezhoneg | <!-- pct:br -->100 % |
| Cotentinais | <!-- pct:nrf-cotentin -->100 % |
| Dgèrnésiais | <!-- pct:nrf-guernesey -->18 % |
| Jèrriais | <!-- pct:nrf-jersey -->18 % |
| Cauchois | <!-- pct:nrf-caux -->18 % |
| 🇬🇧 English | <!-- pct:en -->100 % |
| 🇩🇪 Deutsch | <!-- pct:de -->100 % |
| 🇯🇵 日本語 | <!-- pct:ja -->100 % |

### ⭐ Favourites and comfort
- **Favourites** and recent searches stored on the device, with JSON **export / import**.
- **Light or dark theme** following your phone's setting.
- **Offline**: the app and the timetables you have already opened stay available, and journey planning works once the timetables are cached (only address search needs the internet).
- **Built-in updates** in the APK: WestGo offers the new version as soon as it is released.

---

## 🌐 Supported networks

70 networks, refreshed every night from [transport.data.gouv.fr](https://transport.data.gouv.fr) and the regional open data hubs (Korrigo in Brittany, Atoumod in Normandy, Destinéo in Pays de la Loire). Networks marked ⚡ have real-time data.

| Region | Networks |
| :--- | :--- |
| **Brittany** | **BreizhGo** (coaches, TER trains, ferries) · **Bibus** ⚡ (Brest) · **STAR** ⚡ (Rennes) · **QUB** ⚡ (Quimper) · **Kicéo** ⚡ (Vannes) · **Izilo** ⚡ (Lorient) · **MAT** ⚡ (Saint-Malo) · **TUB** (Saint-Brieuc) · **TILT** ⚡ (Lannion) · **SURF** ⚡ (Fougères) · **TBK** ⚡ (Quimperlé) · **Ar Bus** ⚡ (Landerneau) · **Glazgo** ⚡ (Auray-Quiberon) · **Dinamo** (Dinan) · **Linéotim** (Morlaix) · **Coralie** (Concarneau) · **Tud'Bus** (Douarnenez) · **Distribus** (Lamballe) · **Guingamp-Paimpol Mobilité** · **PondiBUS** (Pontivy) · **RIV** (Ploërmel) · **Finist'Air** (Brest – Ouessant) |
| **Normandy** | **Nomad** (trains, coaches) · **Twisto** ⚡ (Caen) · **Astuce** ⚡ (Rouen) · **LiA** ⚡ (Le Havre) · **Cap Cotentin** ⚡ (Cherbourg) · **Néva** ⚡ (Granville) · **Transurbain** ⚡ (Évreux) · **SN'go!** ⚡ (Vernon) · **Astrobus** ⚡ (Lisieux) · **Deep Mob** ⚡ (Dieppe) · **Vikibus** ⚡ (Yvetot) · **Altobus** (Alençon) · **SLAM** (Saint-Lô) · **Cosibus** (Coutances) · **Bybus** (Bayeux) · **Hobus** (Honfleur) · **Ficibus** (Fécamp) · **Rézo'Bus** (Caux Seine) · **MOCA** (Caux Austreberthe) · **Semo** (Louviers) · **Némus** (Flers) · **Tiva** (Vire) · **I'BUS** (Bernay) · **Le Bus** (Pont-Audemer) · **Terres d'Argentan Mobilités** · **Mont-Saint-Michel shuttle** · **Seine ferries** · **Brittany Ferries** · **Transmanche Ferries** |
| **Pays de la Loire** | **Aléop** ⚡ (coaches, TER trains, Île d'Yeu) · **Naolib** ⚡ (Nantes) · **Irigo** ⚡ (Angers) · **Setram** ⚡ (Le Mans) · **Choletbus** ⚡ (Cholet) · **Impulsyon** ⚡ (La Roche-sur-Yon) · **Ycéo** (Saint-Nazaire) · **Brévibus** (Saint-Brevin) · **Oléane** (Les Sables-d'Olonne) · **Lila Presqu'île** (Guérande / La Baule) · **May'Bus** (Mayenne) · **Réso** (Sablé-sur-Sarthe) · **Loire ferries** · and other networks from the Destinéo feed |
| **National** | **SNCF** (TGV, Intercités, TER), limited to western France |

The up-to-date list is published every night in [`networks.json`](https://spacer3154.github.io/WestGo/data/networks.json).

---

## 🏗️ How it works (€0)

| Part | Technology | Cost |
| :--- | :--- | :--- |
| **Web app (PWA)** | Plain HTML / JS with no build step, served by GitHub Pages (`docs/`) | **€0** |
| **Timetables** | Nightly Python pipeline on GitHub Actions (GTFS → JSON) | **€0** |
| **Service alerts, weather, speed cameras, road traffic** | GitHub Actions relays every ~10 min | **€0** |
| **Map** | MapLibre GL JS + OpenFreeMap (no API key) | **€0** |
| **Routing** | Transit: RAPTOR algorithm on the phone · Driving: Valhalla, OSRM, IGN Géoplateforme | **€0** |
| **Addresses and places** | IGN Géoplateforme, Photon / OpenStreetMap | **€0** |
| **Personal data** | IndexedDB + Service Worker, 100% on the device | **€0** |
| **Android app** | Capacitor + Java, APK published on GitHub Releases | **€0** |

Technical details (code layout, pipeline, Android Auto, APK signing) are in [DEVELOPPEMENT.md](DEVELOPPEMENT.md) (in French).

---

## 🔭 Planned

These ideas are part of WestGo's vision but are **not in the app yet**:

- the **Channel Islands** networks (LibertyBus in Jersey, buses.gg in Guernsey) and ferry links to the Breton and Channel islands;
- live **bike sharing** (VéloZef, STAR le vélo, Bicloo…), already listed by the pipeline;
- Breton and Norman translations **reviewed by native speakers**, complete Guernésiais, Jèrriais and Cauchois translations, and **Gallo**;
- the **exact vehicle model** (tram, bus…) from its fleet number;
- **downloading timetables by département** for fully offline use.

---

## 🔒 Privacy

- **No account, no data collection**: favourites, trips, statistics and GPS positions stay on your device.
- The only outgoing requests load timetables, real-time data and the map, and search for addresses.
- Discord status can be turned off at any time. See also the [privacy policy](https://spacer3154.github.io/WestGo/legal/confidentialite.html) (in French).

## 🤖 With help from Claude

WestGo's code is reviewed and corrected with the help of **Claude**, Anthropic's AI assistant (bug fixes, code reviews, translations).

## ⚖️ Disclaimer

WestGo is an independent, volunteer project and is **not affiliated** with any of the transport networks, operators or authorities mentioned. Timetables come from the open data these networks publish; if in doubt, the network's official information prevails.
