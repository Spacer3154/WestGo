# Développer WestGo

La PWA est servie telle quelle par GitHub Pages depuis le dossier `docs/` : pas de build, pas de dépendance npm.

## Lancer en local

```bash
cd docs
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Le Service Worker fonctionne sur `localhost`. Pour voir une modification de la coquille, rechargez deux fois ou cochez « Update on reload » dans les DevTools (onglet Application).

## Structure

| Chemin | Rôle |
| :--- | :--- |
| `docs/index.html` | Page unique de l'app |
| `docs/css/app.css` | Styles (clair/sombre automatique) |
| `docs/js/app.js` | Carte MapLibre, fiche arrêt, recherche, favoris |
| `docs/js/data.js` | Chargement des JSON du pipeline (`docs/data/`, repli sur `docs/sample-data/`) |
| `docs/js/schedule.js` | Calcul des prochains départs théoriques (gère les horaires après minuit) |
| `docs/js/itinerary.js` | Écran Itinéraire : départ/arrivée (arrêts, GPS, adresses), heure, trajets, tracé sur la carte |
| `docs/js/guidance.js` | Guidage GPS pas à pas pendant un trajet : suivi de position, arrêts restants, alerte de descente (vibration, bip, voix), repli sur les horaires sans GPS |
| `docs/js/background.js` | APK Android : pont vers le service de guidage en arrière-plan (GPS écran éteint, notification « Guidage », alertes vibration/bip/voix natives) ; envoie aussi le plan du trajet au suivi natif (`GuidanceTracker.java`), qui fait vivre la notification, les étapes et les alertes de descente quand Android gèle le JavaScript de l'app en arrière-plan |
| `docs/js/raptor.js` | Calcul d'itinéraire (algorithme RAPTOR) sur les `timetable.json`, multi-réseaux, correspondances à pied |
| `docs/js/disruptions.js` | Info trafic dans le calcul d'itinéraire : arrêts non desservis (le véhicule passe sans s'arrêter), courses supprimées, fins de service anticipées, alertes affichées par tronçon |
| `docs/js/geocode.js` | Recherche d'adresses postales et de lieux (entreprises, supermarchés, institutions, monuments), gratuite et sans clé : Géoplateforme IGN (adresses + index `poi`) et Photon / OpenStreetMap |
| `docs/js/co2.js` | Empreinte carbone des trajets avec les facteurs d'émission de l'ADEME (Impact CO2, périmètre complet), comparée à la voiture thermique ; valeurs embarquées (hors-ligne) |
| `docs/js/car.js` | « Ma voiture » : profil du véhicule (modèle avec consommations propres pour les petites citadines, catégorie, thermique / hybride / hybride rechargeable / bi-carburation Essence+GPL ou E85 / électrique), prix à la pompe (flux officiel data.economie.gouv.fr, moyenne à 25 km, repli sur des prix indicatifs), coût et CO2 d'un trajet en voiture, prix estimé des tickets de transport |
| `docs/js/stations.js` | Stations-service : prix du flux officiel data.economie.gouv.fr (autour d'un point, le long d'un trajet) ; nom de la station d'après OpenStreetMap, lu d'abord dans les tuiles vectorielles OpenFreeMap de la carte (couche `poi`, zoom 14, station OSM à moins de 200 m), puis Overpass en complément (enseigne, `ref:FR:prix-carburants`) ; gardé 30 jours (1 jour si introuvable) dans le `localStorage` |
| `docs/js/mvt.js` | Lecture minimale des tuiles vectorielles (MVT) : points d'une couche et leurs attributs |
| `docs/js/stationspage.js` | Écran « Stations-service » (`#/stations`) : carte, liste par prix, fiche avec nom, adresse complète, prix et services |
| `docs/js/mycar.js` | Écran « Ma voiture » (`#/ma-voiture`) |
| `docs/js/carroute.js` | Itinéraires voiture : options « Éviter » (péages, autoroutes, ferries, tunnels) et vitesses jeune permis ; jusqu’à 4 variantes (Valhalla / FOSSGIS : le plus rapide et ses variantes, avec péages, limitations de vitesse, tunnels et bacs tronçon par tronçon ; OSRM : le plus rapide et ses variantes, sans option « Éviter », péages et limitations empruntés au tracé Valhalla qui le recouvre ; Géoplateforme IGN : le plus rapide, sans autoroute, le plus court), durées des moteurs ramenées à l'échelle Valhalla, doublons fusionnés et variantes déraisonnables écartées (plus de 15 % + 4 min au-dessus du plus rapide, chemins empierrés), dénivelé (altimétrie IGN), trafic estimé selon l'heure, événements routiers, risque d'accident relatif, note et étiquettes (Recommandé, Le plus rapide…) |
| `docs/js/carguide.js` | Guidage voiture : consignes vocales, heure d'arrivée recalculée en continu (allure constatée), recalcul hors tracé, vérification toutes les 5 min (événements, itinéraire plus rapide) ; plan `mode: 'drive'` envoyé au natif (Android Auto) |
| `docs/js/roadnames.js` | Noms de routes lisibles : numéros normalisés (« N0012 » → « N12 », « RD 650 » → « D650 »), noms de voies BD TOPO remis en clair (« R XAVIER GRALL » → « Rue Xavier Grall », abréviations, casse, accents courants), cartouches colorés façon panneaux (A/N rouge, D jaune, E vert, M cyan, C blanc) |
| `docs/js/roadhooks.js` | Points d'accroche partagés : fournisseurs d'événements routiers (`registerRoadEventsProvider`) et accroches du guidage voiture (`registerDriveHook`, pour les radars / zones de contrôle) |
| `docs/js/radars.js` | Voiture : zones de contrôle radar (jamais l'emplacement d'un radar) le long d'un tracé (`zonesAlong`), bandeau et annonce vocale pendant le guidage voiture, couche de carte |
| `docs/js/roadtraffic.js` | Voiture : trafic routier Bison Futé (accidents, bouchons, travaux, fermetures) pour le calcul et le guidage voiture, couche de carte |
| `docs/js/roadgeo.js` | Géométrie le long d'un tracé routier (projection, distances, découpe) |
| `docs/js/music.js` | Lecteur de musique (`#/musique`, mini-lecteur de l'accueil et du guidage) : pilote l'app musicale installée choisie (Spotify, Deezer, Poweramp, Harmonoid, Napster, Nyx, Radio Garden pour la radio…) via le plugin natif `Music` (`MusicPlugin.java`, MediaSession Android ; `MusicListenerService.java` pour l'accès aux notifications qu'Android exige) |
| `docs/js/vigilance.js` | Vigilance Météo-France sur l'accueil (département de la position GPS), notifications à chaque hausse |
| `docs/js/regions.js` | Changement de région : département → région administrative, mot de bienvenue fantaisiste (notification) quand on passe d'une région à une autre ; côté Android, `RegionNotifier.java` garde la dernière région et vérifie aussi app fermée avec la vigilance |
| `docs/js/stats.js` | Statistiques : historique local des trajets guidés (`recordTrip`, résumés fournis par `guidance.js` / `carguide.js` à l'arrêt du guidage), chiffres par période (`aggregate`), profil de voyageur, trajets d'exemple |
| `docs/js/statspage.js` | Écran « Mes statistiques » (`#/statistiques`) : périodes, modes, lignes et arrêts, habitudes, historique, réglage et effacement |
| `docs/js/retro.js` | Rétro WestGo : diapositives plein écran de l'année, partage de l'image (plugin Android `StoryShare`, sinon Web Share / téléchargement) |
| `docs/js/story.js` | Image de story 1080 × 1920 dessinée sur un canvas (zones haute et basse laissées libres pour l'interface d'Instagram) |
| `docs/css/itinerary.css` | Styles de l'écran Itinéraire (chargés par `itinerary.js`) |
| `docs/js/i18n.js` | Traductions : `t('texte français', …)` renvoie la traduction de la langue choisie (dictionnaires `docs/i18n/<langue>.json`, clé = texte français, `{0}`, `{1}`… pour les valeurs), repli sur le français ; langue gardée dans `localStorage`, choisie au premier lancement puis dans Paramètres. Côté Android, `I18n.java` lit les mêmes fichiers (notifications, Android Auto, voix) |
| `docs/js/db.js` | IndexedDB : favoris, réglages, export/import JSON |
| `docs/sw.js` | Service Worker : coquille en cache, données en « réseau d'abord », tuiles en « cache d'abord » |
| `docs/manifest.webmanifest` | Manifest PWA (installable) |
| `docs/vendor/maplibre-gl/` | MapLibre GL JS 5.24.1 embarqué (fonctionne hors-ligne, licence BSD-3) |
| `docs/sample-data/` | Jeu d'exemple Bibus (approximatif) utilisé tant que `docs/data/networks.json` n'existe pas |

### Tests du calcul voiture

```bash
node --test tests/*.test.mjs
```

Tests hors-ligne de `carroute.js` (noms de voies IGN, tracés identiques, variantes écartées, « Recommandé »), de `roadnames.js` (numéros de route, abréviations, cartouches) et de `stats.js` (agrégation des trajets, périodes, année de la Rétro, preuve GPS qu'un véhicule a bien été pris).

## Données

Le pipeline GTFS nocturne écrit dans `docs/data/` (format décrit dans `docs/data/FORMAT.md`) :
`networks.json`, puis par réseau `stops.json`, `routes.json`, `calendar.json`, `departures/<stop_id>.json`,
`timetable.json` (courses, pour l'itinéraire et les fiches ligne) et `shapes.json` (tracés).

### Calcul d'itinéraire

Tout se passe sur l'appareil, sans serveur : `itinerary.js` charge les `timetable.json` des réseaux dont la zone
contient le départ ou l'arrivée (réseau urbain + cars régionaux + TER/SNCF), puis `raptor.js` cherche les trajets
(au plus 5 véhicules, correspondances à pied jusqu'à 450 m, y compris entre deux réseaux). L'info trafic
du moment (`alerts.js`) est appliquée par `disruptions.js` : arrêts non desservis évités, courses supprimées retirées. Seule la recherche
d'adresses passe par Internet (Géoplateforme IGN, Photon) ; les arrêts et le calcul fonctionnent hors-ligne
une fois les horaires en cache.
Dès que `docs/data/networks.json` est publié, l'app l'utilise à la place du jeu d'exemple.

### Vigilance météo

Le relais `pipeline/vigilance_relay.py` (workflow *Relais info trafic*, toutes les ~10 min) lit la carte de
vigilance de l'API Météo-France « DPVigilance » et publie `vigilance.json` sur la branche `realtime`.
L'API demande un compte gratuit sur [portail-api.meteofrance.fr](https://portail-api.meteofrance.fr) :
s'abonner à l'API *Données Publiques Vigilance*, générer une clé (« API Key ») et l'ajouter dans
*Settings → Secrets and variables → Actions* sous le nom `METEOFRANCE_API_KEY` (ou bien l'identifiant
d'application OAuth2 sous `METEOFRANCE_APPLICATION_ID`). Sans clé, l'accueil n'affiche simplement pas de bandeau.

L'app retrouve le département à partir de la position (Géoplateforme IGN) et notifie chaque hausse de
niveau. Dans l'APK, `VigilancePlugin` / `VigilanceWorker` refont la vérification toutes les ~30 min app fermée.

### Radars et trafic routier

Le relais `pipeline/roads_relay.py` (même workflow, toutes les ~10 min) publie `roads/traffic.json` (Bison Futé,
réseau national non concédé) et `roads/radars.json` (zones de contrôle) sur la branche `realtime`. Format et
règles des zones : `docs/data/ROADS.md`. Aucune clé n'est nécessaire.

## Mise en ligne

Settings → Pages → *Deploy from a branch* → `main` / `docs`. L'app est alors servie sur `https://<compte>.github.io/WestGo/`.

À chaque modification des fichiers de la coquille, incrémentez `VERSION` dans `docs/sw.js`.

## Application Android (APK)

La même PWA est emballée en app Android avec [Capacitor](https://capacitorjs.com/) (dossier `android/`). Version minimale : **Android 8.0** (API 26).

- **Publier une version** : changez `"version"` dans `package.json` (ex. `0.2.0`) et fusionnez sur `main`. Le workflow *APK Android* construit l'APK, crée le tag `v0.2.0` et la release GitHub avec l'APK.
- **Chaque PR** qui touche l'app produit une APK de test, téléchargeable dans les artefacts du run.
- **Signature** : sans secrets, l'APK est signée avec une clé de debug jetable (il faut désinstaller avant chaque mise à jour). Pour une signature stable, ajoutez dans *Settings → Secrets and variables → Actions* :
  - `ANDROID_KEYSTORE_BASE64` : le keystore encodé en base64 (alias de clé `westgo`) ;
  - `ANDROID_KEYSTORE_PASSWORD` : son mot de passe (même mot de passe pour la clé).
- **Données** : l'APK lit les horaires publiés chaque nuit sur GitHub Pages (`https://spacer3154.github.io/WestGo/data/`), avec repli sur les données embarquées au moment du build.
- **En local** (Node 24, JDK 21, SDK Android) : `npm ci && npx cap sync android && cd android && ./gradlew assembleDebug`.

### Partage de la Rétro

`StorySharePlugin.java` (plugin `StoryShare`) : la WebView ne sait pas partager un fichier, le JavaScript lui envoie donc l'image PNG de la Rétro. Partage vers Instagram (qui propose Story, publication ou message ; l'envoi direct en Story exigerait un identifiant d'app Facebook) ou feuille de partage d'Android (FileProvider), et enregistrement dans Images › WestGo (Android 10 et plus).

### Android Auto

L'APK déclare un écran Android Auto de catégorie *navigation* (bibliothèque `androidx.car.app`) :

| Fichier | Rôle |
| :--- | :--- |
| `CarEntryService.java` / `CarNavSession.java` | Point d'entrée Android Auto (manifeste) et session |
| `CarNavScreen.java` | Gabarit de navigation : manœuvre voiture, prochain arrêt en transports, heure d'arrivée, alertes, bouton « Arrêter », tableau de bord du véhicule |
| `CarMap.java` | Carte dessinée sur la surface de la voiture : Plan IGN (Géoplateforme, sans clé, cache disque), tracé, zones de contrôle, incidents, position |
| `CarHub.java` | Relais entre le guidage du téléphone (plugin `BackgroundGuidance`, `GuidanceService`) et l'écran de la voiture |
| `CarDrive.java` | Guidage voiture natif : calage GPS sur le tracé, prochaine manœuvre, zones à venir ; prend le relais de la notification et de la voix quand le JavaScript est gelé |

Le guidage reste lancé depuis le téléphone ; la voiture affiche le trajet en cours. Pour un trajet en voiture,
le plan natif (`setNativePlan`) porte `mode: 'drive'` et une étape `{ kind: 'drive', geom: [[lat, lon]], maneuvers: [{ i, type, modifier, exit, name, text }] }`
(format OSRM), plus `zones` (zones de contrôle de `radars.js`, jamais de position de radar) et `traffic` (`roadtraffic.js`).
Les alertes natives à clé (`man-<n>-far`, `man-<n>-near`, `zone-<id>`) ne sont dites qu'une fois, que ce soit par le JavaScript ou par le natif.

**Activer WestGo dans Android Auto** (application hors Play Store) :
1. Sur le téléphone, ouvrir les paramètres d'Android Auto (*Paramètres → Appareils connectés → Préférences de connexion → Android Auto*).
2. Toucher dix fois *Version* (en bas) pour débloquer les paramètres développeur, accepter.
3. Menu ⋮ → *Paramètres pour les développeurs* → cocher **Sources inconnues**.
4. Rebrancher le téléphone à la voiture : WestGo apparaît dans le lanceur d'Android Auto (sinon : *Personnaliser le lanceur* dans les paramètres d'Android Auto).

**Android Auto 17.x et plus** : avant d'afficher une appli de navigation, Android Auto demande au Play Store
qui l'a installée ; une APK installée par l'installeur système est refusée (`CAR.VALIDATOR: Package DENIED`
dans le logcat), même avec « Sources inconnues ». Contournement constaté par d'autres applis libres : installer
l'APK avec King Installer (méthode « Google installer » ou « Shizuku »), qui enregistre le Play Store comme
installeur, puis forcer l'arrêt d'Android Auto. *Paramètres > Android Auto* dans WestGo affiche l'installeur
et la dernière ouverture par la voiture ; la mise à jour intégrée propose alors l'APK en fichier
(`Updater.saveApk`) au lieu de l'installer, ce qui annulerait le contournement. L'émulateur DHU ne fait pas
cette vérification.

Pour tester sans voiture : l'émulateur *Desktop Head Unit* (DHU) du SDK Android, avec une APK de test (non signée en release, tous les hôtes sont acceptés).

## Traductions

L'interface est écrite en français dans le code, chaque texte passant par `_t()` (import `{ t as _t } from './i18n.js'`) :

```js
_t('Prochain arrêt')
_t('Arrêt {0}', place.name)        // valeurs variables : {0}, {1}…
_t('jusqu\'à {0}|heure', fin)      // « |contexte » : même texte français, deux traductions
```

Les dictionnaires `docs/i18n/<langue>.json` associent le texte français à sa traduction. Une chaîne absente s'affiche en français : on peut traduire petit à petit. Langues : `br` (breton), `nrf-cotentin`, `nrf-guernesey`, `nrf-jersey`, `nrf-caux` (normand), `en`, `de`, `ja`. Le breton et le normand sont des premiers jets à faire relire par des locuteurs ; le cotentinais est complet (orthographe Lechanteur, dictionnaire Magène), les autres parlers normands ne couvrent que les écrans principaux. Le pourcentage traduit de chaque langue (`pct` dans `LANGS`, affiché dans Paramètres › Langue, et les tableaux des README marqués `<!-- pct:… -->`) est vérifié par `tests/i18n.test.mjs` : après avoir modifié un dictionnaire, mettez-le à jour avec la valeur indiquée par le test. Les noms de lieux propres à une langue sont dans `docs/i18n/places/<langue>.json` (cotentinais : Cherbourg → Tchidbouo, Coutances → Coutaunches, Manche → Maunche… d'après le dictionnaire Magène) : `place()` de `i18n.js` les applique aux noms d'arrêts, de lignes, de destinations, de communes et de départements ; la recherche accepte aussi le nom français. Les villes des réseaux (`city` dans `pipeline/sources.toml`) passent aussi par `t()` : « Cherbourg-en-Cotentin » devient « Tchidbouo-en-Cotentin » en cotentinais.

Côté Android, `I18n.t("…")` (Java) lit les mêmes fichiers depuis les assets ; l'app lui transmet la langue (`BackgroundGuidance.setLanguage`). La voix suit la langue (voix française pour le breton et le normand).

Ajouter une langue : une entrée dans `LANGS` (`docs/js/i18n.js`), le fichier `docs/i18n/<id>.json`, sa ligne dans `SHELL` (`docs/sw.js`) et un `README.<id>.md`. `node --test tests/i18n.test.mjs` vérifie que chaque clé existe encore dans le code et qu'aucune traduction n'invente de `{n}`.
