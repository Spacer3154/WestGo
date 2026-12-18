<p align="center">
  <img src="Logo-PNG.png" width="220" alt="WestGo-Logo">
</p>

<h1 align="center">WestGo</h1>

<p align="center">
  <strong>Dein Mobilitätsbegleiter für Westfrankreich: Bus, Tram, Überlandbus, Zug, Schiff… und Auto.</strong><br>
  Bretagne · Normandie · Pays de la Loire
</p>

<p align="center">
  <a href="README.md">🇫🇷 Français</a> · <a href="README.br.md">Brezhoneg</a> ·
  Normand : <a href="README.nrf-cotentin.md">Cotentinais</a> · <a href="README.nrf-guernesey.md">Dgèrnésiais</a> · <a href="README.nrf-jersey.md">Jèrriais</a> · <a href="README.nrf-caux.md">Cauchois</a> ·
  <a href="README.en.md">🇬🇧 English</a> · <a href="README.de.md">🇩🇪 Deutsch</a> · <a href="README.ja.md">🇯🇵 日本語</a>
</p>

<p align="center">
  <a href="https://spacer3154.github.io/WestGo/">Web-App öffnen</a> ·
  <a href="https://github.com/spacer3154/westgo/releases/latest">Android-APK herunterladen</a> ·
  <a href="DEVELOPPEMENT.md">Entwickeln (auf Französisch)</a>
</p>

---

**WestGo** vereint Fahrpläne, Echtzeitdaten, Verbindungssuche und GPS-Navigation von **70 Verkehrsnetzen** in Westfrankreich in einer einzigen App. Sie ist **kostenlos, ohne Konto, ohne Werbung und ohne Server**: Die Fahrpläne werden jede Nacht aus offenen Daten aufbereitet, alles andere (Suche, Routenberechnung, Favoriten, Statistik) läuft auf deinem Telefon.

Es gibt zwei Versionen mit demselben Code:

- **Web-App (PWA)**: [spacer3154.github.io/WestGo](https://spacer3154.github.io/WestGo/), direkt aus dem Browser installierbar.
- **Android-App** (ab Android 8.0): Die APK gibt es auf der Seite [Releases](https://github.com/spacer3154/westgo/releases/latest). Sie bietet zusätzlich Navigation bei ausgeschaltetem Bildschirm, Android Auto, den Musikplayer, den Discord-Status und integrierte Updates.

---

## ✨ Funktionen

### 🚏 Fahrpläne, Echtzeit und Verkehrsinfo
- **Alle Netze zugleich**: Du musst kein Netz auswählen, WestGo lädt die Netze in deiner Nähe und durchsucht sie alle.
- **Haltestellen- und Linienseiten**: nächste Abfahrten, Fahrplan, Haltestellenfolge, Linienverlauf und Logo des Netzes.
- **Echtzeit** in 25 Netzen: Live-Abfahrten und Fahrzeugpositionen auf der Karte, mit klarer Unterscheidung zwischen Echtzeit und Fahrplan.
- **Verkehrsinfo**: Störungen der Netze, betroffene Linien markiert, **nicht bediente Haltestellen** durchgestrichen.

### 🧭 Verbindungen mit öffentlichen Verkehrsmitteln
- **Start und Ziel** als Haltestelle, GPS-Standort, Adresse oder Ort (Geschäfte, Rathäuser, Krankenhäuser, Schulen, Sehenswürdigkeiten…).
- **Berechnung auf dem Telefon**, auch netzübergreifend (Stadtbus + Regionalbusse + TER), mit Fußwegen beim Umsteigen und echten Bahnsteigen.
- **Die Verkehrsinfo wird berücksichtigt**: nicht bediente Haltestellen umgangen, gestrichene Fahrten entfernt.
- **CO₂-Fußabdruck** jeder Fahrt (ADEME-Faktoren) im Vergleich zum Auto und **geschätzter Fahrpreis**.

### 📍 GPS-Navigation Schritt für Schritt
- **Bildschirm „Unterwegs“**: Fußweg zur Haltestelle, Warten, verbleibende Haltestellen, dann **„An der nächsten Haltestelle aussteigen“** mit Vibration, Piepton und Sprachansage.
- **Ankunftszeiten live neu berechnet**, Verspätung oder Verfrühung angezeigt.
- **In der APK**: Die Navigation läuft bei ausgeschaltetem Bildschirm weiter, mit Live-Benachrichtigung und schwebendem Fenster.

### 🚗 Auto
- **Mein Auto**: Modell und Kraftstoff (Benzin, Diesel, Hybrid, Elektro, LPG, E85…) für **Kosten** und CO₂ jeder Fahrt.
- **Bis zu 4 Routen** auf der Karte (Empfohlen, Am schnellsten…), **Zwischenziele** per langem Druck, Optionen **Vermeiden** (Maut, Autobahnen, Fähren, Tunnel) und Tempo für **Fahranfänger**.
- **Sprachnavigation** mit laufend aktualisierter Ankunftszeit, Neuberechnung beim Abweichen und Straßennamen wie auf den Schildern (N12, D650…).
- **Tankstellen** mit den offiziellen Spritpreisen, in der Nähe oder entlang der Route.
- **Kontrollzonen** (nie der genaue Standort eines Blitzers) und **Verkehr von Bison Futé** (Unfälle, Staus, Baustellen) bei Annäherung gemeldet.

### 🎵 Musikplayer (neu in 0.6.0)
- **Steuere deine Musik-App, ohne WestGo zu verlassen**: Spotify, Deezer, Poweramp, Harmonoid, Napster, Nyx… oder Radio mit **Radio Garden**.
- Titel, Interpret, Cover, Wiedergabe / Pause, vorheriger / nächster Titel, auf der Startseite und während der Navigation.

### 📊 Statistik und WestGo-Rückblick (neu in 0.6.0)
- **Meine Statistik**: geführte Fahrten, auf dem Gerät gezählt: Strecke, Zeit, Verkehrsmittel, Lieblingslinien und -haltestellen, Gewohnheiten, eingespartes CO₂.
- **WestGo-Rückblick**: dein Jahr als Story und ein **Bild im Format 9:16** zum Teilen auf Instagram.

### ⛈️ Wetterwarnungen
- **Warnungen von Météo-France** für dein Département auf der Startseite, mit Benachrichtigung bei jeder Erhöhung, unter Android auch bei geschlossener App.

### 📱 Android Auto und Discord
- **Android Auto**: Karte und Navigation auf dem Bildschirm des Autos. Da WestGo nicht im Play Store ist, muss die App in Android Auto freigeschaltet werden (siehe [DEVELOPPEMENT.md](DEVELOPPEMENT.md#android-auto), auf Französisch).
- **Discord-Status** während der Navigation, in 4 Stufen in den Einstellungen wählbar.

### 🌍 Neun Sprachen (neu in 0.6.5)
- **Französisch, Bretonisch, Normannisch (Cotentinais, Guernésiais, Jèrriais, Cauchois), Englisch, Deutsch und Japanisch**: Die Sprache wird **beim allerersten Start** gewählt und lässt sich jederzeit unter **Einstellungen › Sprache** ändern.
- Benachrichtigungen, Android Auto und Sprachansagen folgen der gewählten Sprache (französische Stimme für Bretonisch und Normannisch, da Android keine eigene Stimme dafür hat).
- Noch nicht übersetzte Texte erscheinen auf Französisch. Die Übersetzungen ins **Bretonische** und vor allem ins **Normannische** sind erste Entwürfe, die **von Muttersprachlern geprüft werden sollten**; Normannisch deckt bisher nur die wichtigsten Bildschirme ab. Korrekturen sind willkommen (Dateien `docs/i18n/*.json`).

**Stand der Übersetzungen** (Anteil der übersetzten App-Texte, auch unter **Einstellungen › Sprache** angezeigt):

| Sprache | Übersetzt |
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

### ⭐ Favoriten und Komfort
- **Favoriten** und letzte Suchen auf dem Gerät gespeichert, mit **Export / Import** als JSON.
- **Helles oder dunkles Design** je nach Einstellung des Telefons.
- **Offline**: App und bereits angesehene Fahrpläne bleiben verfügbar.
- **Integrierte Updates** in der APK.

---

## 🌐 Abgedeckte Netze

70 Netze, jede Nacht aktualisiert aus [transport.data.gouv.fr](https://transport.data.gouv.fr) und den regionalen Datenportalen (Korrigo in der Bretagne, Atoumod in der Normandie, Destinéo in Pays de la Loire). Mit ⚡ markierte Netze haben Echtzeitdaten.

| Region | Netze |
| :--- | :--- |
| **Bretagne** | **BreizhGo** (Busse, TER, Schiffe) · **Bibus** ⚡ (Brest) · **STAR** ⚡ (Rennes) · **QUB** ⚡ (Quimper) · **Kicéo** ⚡ (Vannes) · **Izilo** ⚡ (Lorient) · **MAT** ⚡ (Saint-Malo) · **TUB** (Saint-Brieuc) · **TILT** ⚡ (Lannion) · **SURF** ⚡ (Fougères) · **TBK** ⚡ (Quimperlé) · **Ar Bus** ⚡ (Landerneau) · **Glazgo** ⚡ (Auray-Quiberon) · **Dinamo** (Dinan) · **Linéotim** (Morlaix) · **Coralie** (Concarneau) · **Tud'Bus** (Douarnenez) · **Distribus** (Lamballe) · **Guingamp-Paimpol Mobilité** · **PondiBUS** (Pontivy) · **RIV** (Ploërmel) · **Finist'Air** (Brest – Ouessant) |
| **Normandie** | **Nomad** (Züge, Busse) · **Twisto** ⚡ (Caen) · **Astuce** ⚡ (Rouen) · **LiA** ⚡ (Le Havre) · **Cap Cotentin** ⚡ (Cherbourg) · **Néva** ⚡ (Granville) · **Transurbain** ⚡ (Évreux) · **SN'go!** ⚡ (Vernon) · **Astrobus** ⚡ (Lisieux) · **Deep Mob** ⚡ (Dieppe) · **Vikibus** ⚡ (Yvetot) · **Altobus** (Alençon) · **SLAM** (Saint-Lô) · **Cosibus** (Coutances) · **Bybus** (Bayeux) · **Hobus** (Honfleur) · **Ficibus** (Fécamp) · **Rézo'Bus** (Caux Seine) · **MOCA** (Caux Austreberthe) · **Semo** (Louviers) · **Némus** (Flers) · **Tiva** (Vire) · **I'BUS** (Bernay) · **Le Bus** (Pont-Audemer) · **Terres d'Argentan Mobilités** · **Shuttle Mont-Saint-Michel** · **Seinefähren** · **Brittany Ferries** · **Transmanche Ferries** |
| **Pays de la Loire** | **Aléop** ⚡ (Busse, TER, Île d'Yeu) · **Naolib** ⚡ (Nantes) · **Irigo** ⚡ (Angers) · **Setram** ⚡ (Le Mans) · **Choletbus** ⚡ (Cholet) · **Impulsyon** ⚡ (La Roche-sur-Yon) · **Ycéo** (Saint-Nazaire) · **Brévibus** (Saint-Brevin) · **Oléane** (Les Sables-d'Olonne) · **Lila Presqu'île** (Guérande / La Baule) · **May'Bus** (Mayenne) · **Réso** (Sablé-sur-Sarthe) · **Loirefähren** · und weitere Netze aus Destinéo |
| **Landesweit** | **SNCF** (TGV, Intercités, TER), auf Westfrankreich beschränkt |

Die aktuelle Liste wird jede Nacht in [`networks.json`](https://spacer3154.github.io/WestGo/data/networks.json) veröffentlicht.

---

## 🏗️ So funktioniert es (0 €)

| Baustein | Technik | Kosten |
| :--- | :--- | :--- |
| **Web-App (PWA)** | HTML / JS ohne Build, über GitHub Pages ausgeliefert (`docs/`) | **0 €** |
| **Fahrpläne** | Nächtliche Python-Pipeline auf GitHub Actions (GTFS → JSON) | **0 €** |
| **Verkehrsinfo, Wetter, Blitzer, Straßenverkehr** | GitHub-Actions-Relais etwa alle 10 Minuten | **0 €** |
| **Karte** | MapLibre GL JS + OpenFreeMap (ohne API-Schlüssel) | **0 €** |
| **Routen** | ÖPNV: RAPTOR-Algorithmus auf dem Telefon · Auto: Valhalla, OSRM, IGN Géoplateforme | **0 €** |
| **Persönliche Daten** | IndexedDB + Service Worker, 100 % auf dem Gerät | **0 €** |
| **Android-App** | Capacitor + Java, APK auf GitHub Releases | **0 €** |

---

## 🔭 Geplant

- die Netze der **Kanalinseln** (LibertyBus auf Jersey, buses.gg auf Guernsey) und Fährverbindungen zu den bretonischen Inseln und den Kanalinseln;
- **Leihfahrräder** in Echtzeit (VéloZef, STAR le vélo, Bicloo…);
- von **Muttersprachlern geprüfte** Übersetzungen ins Bretonische und Normannische, eine vollständige normannische Übersetzung und **Gallo**;
- das **genaue Fahrzeugmodell** anhand der Wagennummer;
- **Fahrpläne pro Département herunterladen** für die komplette Offline-Nutzung.

---

## 🔒 Datenschutz

- **Kein Konto, keine Datenerhebung**: Favoriten, Fahrten, Statistik und GPS-Positionen bleiben auf deinem Gerät.
- Anfragen nach außen dienen nur dazu, Fahrpläne, Echtzeitdaten und die Karte zu laden und Adressen zu suchen.
- Siehe auch die [Datenschutzerklärung](https://spacer3154.github.io/WestGo/legal/confidentialite.html) (auf Französisch).

## 🤖 Mit Hilfe von Claude

Der Code von WestGo wird mit Hilfe von **Claude**, dem KI-Assistenten von Anthropic, geprüft und korrigiert (Fehlerbehebung, Code-Reviews, Übersetzungen).

## ⚖️ Hinweise

Unabhängiges, ehrenamtliches Projekt, **nicht verbunden** mit den genannten Verkehrsnetzen, Betreibern und Aufgabenträgern. Die Fahrpläne stammen aus den offenen Daten dieser Netze; im Zweifel gilt die offizielle Information des Netzes.
