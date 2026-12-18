<p align="center">
  <img src="Logo-PNG.png" width="220" alt="Logo WestGo">
</p>

<h1 align="center">WestGo</h1>

<p align="center">
  <strong>Le compagnon mobilité du Grand Ouest : bus, tram, car, train, bateau… et voiture.</strong><br>
  Bretagne · Normandie · Pays de la Loire
</p>

<p align="center">
  <a href="README.md">🇫🇷 Français</a> · <a href="README.br.md">Brezhoneg</a> ·
  Normand : <a href="README.nrf-cotentin.md">Cotentinais</a> · <a href="README.nrf-guernesey.md">Dgèrnésiais</a> · <a href="README.nrf-jersey.md">Jèrriais</a> · <a href="README.nrf-caux.md">Cauchois</a> ·
  <a href="README.en.md">🇬🇧 English</a> · <a href="README.de.md">🇩🇪 Deutsch</a> · <a href="README.ja.md">🇯🇵 日本語</a>
</p>

<p align="center">
  <a href="https://spacer3154.github.io/WestGo/">Ouvrir l'app web</a> ·
  <a href="https://github.com/spacer3154/westgo/releases/latest">Télécharger l'APK Android</a> ·
  <a href="DEVELOPPEMENT.md">Développer</a>
</p>

---

**WestGo** réunit les horaires, le temps réel, le calcul d'itinéraire et le guidage GPS de **70 réseaux de transport** du Grand Ouest dans une seule application. Elle est **gratuite, sans compte, sans publicité et sans serveur** : les horaires sont préparés chaque nuit à partir de l'Open Data, puis tout le reste (recherche, calcul, favoris, statistiques) se passe sur votre téléphone.

Elle existe en deux versions qui partagent le même code :

- **Application web (PWA)** : [spacer3154.github.io/WestGo](https://spacer3154.github.io/WestGo/), installable depuis le navigateur.
- **Application Android** (Android 8.0 ou plus récent) : l'APK se télécharge sur la page [Releases](https://github.com/spacer3154/westgo/releases/latest). Elle ajoute le guidage écran éteint, Android Auto, le lecteur de musique, le statut Discord et les mises à jour intégrées.

---

## ✨ Fonctionnalités

### 🚏 Horaires, temps réel et info trafic
- **Tous les réseaux à la fois** : plus besoin de choisir un réseau, WestGo charge ceux qui sont autour de vous et cherche dans tous.
- **Fiches arrêt et ligne** : prochains passages, grille horaire, ordre des arrêts, tracé de la ligne et logo du réseau.
- **Temps réel** sur 25 réseaux : passages en direct et position des véhicules sur la carte, avec une distinction nette entre l'heure en direct et l'heure théorique.
- **Info trafic** : perturbations des réseaux, lignes perturbées signalées, **arrêts non desservis** barrés sur la fiche et sur le plan de la ligne.

### 🧭 Itinéraires en transports
- **Départ et arrivée** par arrêt, position GPS, adresse ou lieu (commerces, mairies, hôpitaux, écoles, monuments…).
- **Calcul sur le téléphone**, même entre plusieurs réseaux (urbain + cars régionaux + TER), avec les correspondances à pied et les quais réels.
- **L'info trafic est prise en compte** : arrêts non desservis évités, courses supprimées retirées.
- **Empreinte CO₂** de chaque trajet (facteurs ADEME), comparée à la voiture, et **prix estimé** des tickets.

### 📍 Guidage GPS pas à pas
- **Écran « En route »** : marche jusqu'à l'arrêt, attente, arrêts restants, puis **« Descendez au prochain arrêt »** avec vibration, bip et voix.
- **Heures d'arrivée recalculées en direct**, retard ou avance affichés, bus pris plus tôt reconnu.
- **Dans l'APK** : le guidage continue écran éteint, avec une notification qui se met à jour et une fenêtre flottante quand on quitte l'app.

### 🚗 Voiture
- **Ma voiture** : modèle, carburant (essence, diesel, hybride, électrique, GPL, E85…) pour estimer le **coût** et le CO₂ de chaque trajet.
- **Jusqu'à 4 itinéraires** sur la carte (Recommandé, Le plus rapide…), choix au toucher, **étapes** par appui long, options **Éviter** (péages, autoroutes, ferries, tunnels) et vitesses **jeune permis**.
- **Guidage vocal** avec heure d'arrivée recalculée en continu, recalcul hors tracé et noms de routes lisibles façon panneaux (N12, D650…).
- **Stations-service** avec les prix officiels des carburants, autour de vous ou le long du trajet.
- **Zones de contrôle radar** (jamais l'emplacement exact d'un radar) et **trafic Bison Futé** (accidents, bouchons, travaux) signalés à l'approche.

### 🎵 Lecteur de musique (nouveau en 0.6.0)
- **Pilotez votre app de musique sans quitter WestGo** : Spotify, Deezer, Poweramp, Harmonoid, Napster, Nyx… ou la radio avec **Radio Garden**.
- Titre, artiste, pochette, lecture / pause, piste précédente / suivante, sur l'accueil et pendant le guidage (transports et voiture).
- Les annonces vocales du guidage baissent le son de la musique le temps de la consigne.

### 📊 Statistiques et Rétro WestGo (nouveau en 0.6.0)
- **Mes statistiques** : trajets guidés comptés sur l'appareil (transports et voiture) : distance, temps, modes, lignes et arrêts favoris, habitudes, CO₂ évité, par semaine, mois ou année.
- **Rétro WestGo** : le récap de votre année façon « story », puis une **image 9:16 prête à partager** en story Instagram ou à enregistrer.

### ⛈️ Vigilance météo
- **Vigilance Météo-France** de votre département sur l'accueil (vent, pluie-inondation, vagues-submersion…), avec une notification à chaque hausse de niveau, même app fermée sur Android.
- **Changement de région** : un mot de bienvenue un brin fantaisiste (notification) quand vous passez d'une région à une autre, de la Bretagne à la Normandie par exemple, avec plusieurs messages tirés au sort par région, Jersey, Guernesey et Sercq comprises (normandes, mais quasi indépendantes, accueil en jèrriais et en guernesiais), même app fermée sur Android.

### 📱 Android Auto et Discord
- **Android Auto** : carte et guidage sur l'écran de la voiture : manœuvres flèche par flèche et heure d'arrivée, zones de contrôle et incidents à l'approche, ou prochain arrêt et descente pour un trajet en transports. WestGo n'étant pas sur le Play Store, il faut l'autoriser dans Android Auto (voir [DEVELOPPEMENT.md](DEVELOPPEMENT.md#android-auto)).
- **Statut Discord** pendant le guidage, en 4 niveaux au choix dans les Paramètres :
  - *Désactivé* : rien n'apparaît ;
  - *Discret* : `Utilise WestGo` ;
  - *Réseau* : `En bus sur Bibus` ;
  - *Complet* : ligne, direction, arrêt de descente et minuteur jusqu'à l'arrivée.

### 🌍 Neuf langues (nouveau en 0.6.5)
- **Français, breton, normand (cotentinais, guernésiais, jèrriais, cauchois), anglais, allemand et japonais** : la langue se choisit au **tout premier lancement**, puis à tout moment dans **Paramètres › Langue**.
- Notifications, Android Auto et annonces vocales suivent la langue choisie (voix française pour le breton et le normand, faute de voix dédiée sur Android).
- Un texte pas encore traduit s'affiche en français. Les traductions en **breton** et surtout en **normand** sont des premiers jets qui **méritent une relecture par des locuteurs** : le **cotentinais** est traduit en entier (orthographe de Fernand Lechanteur, d'après le dictionnaire Magène), les autres parlers normands ne couvrent pour l'instant que les écrans principaux. Corrections bienvenues (fichiers `docs/i18n/*.json`).

**Avancement des traductions** (part des textes de l'app traduits, aussi affichée dans **Paramètres › Langue**) :

| Langue | Traduit |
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

### ⭐ Favoris et confort
- **Favoris** et recherches récentes stockés sur l'appareil, avec **export / import** en JSON.
- **Thème clair ou sombre** selon le réglage du téléphone.
- **Hors connexion** : l'app et les horaires déjà consultés restent disponibles, et le calcul d'itinéraire fonctionne une fois les horaires en cache (seule la recherche d'adresses a besoin d'Internet).
- **Mise à jour intégrée** dans l'APK : WestGo propose la nouvelle version dès sa sortie.

---

## 🌐 Réseaux couverts

70 réseaux, mis à jour chaque nuit depuis [transport.data.gouv.fr](https://transport.data.gouv.fr) et les agrégats régionaux (Korrigo en Bretagne, Atoumod en Normandie, Destinéo en Pays de la Loire). Les réseaux marqués ⚡ ont le temps réel.

| Région | Réseaux |
| :--- | :--- |
| **Bretagne** | **BreizhGo** (cars, TER, bateaux) · **Bibus** ⚡ (Brest) · **STAR** ⚡ (Rennes) · **QUB** ⚡ (Quimper) · **Kicéo** ⚡ (Vannes) · **Izilo** ⚡ (Lorient) · **MAT** ⚡ (Saint-Malo) · **TUB** (Saint-Brieuc) · **TILT** ⚡ (Lannion) · **SURF** ⚡ (Fougères) · **TBK** ⚡ (Quimperlé) · **Ar Bus** ⚡ (Landerneau) · **Glazgo** ⚡ (Auray-Quiberon) · **Dinamo** (Dinan) · **Linéotim** (Morlaix) · **Coralie** (Concarneau) · **Tud'Bus** (Douarnenez) · **Distribus** (Lamballe) · **Guingamp-Paimpol Mobilité** · **PondiBUS** (Pontivy) · **RIV** (Ploërmel) · **Finist'Air** (Brest – Ouessant) |
| **Normandie** | **Nomad** (trains, cars) · **Twisto** ⚡ (Caen) · **Astuce** ⚡ (Rouen) · **LiA** ⚡ (Le Havre) · **Cap Cotentin** ⚡ (Cherbourg) · **Néva** ⚡ (Granville) · **Transurbain** ⚡ (Évreux) · **SN'go!** ⚡ (Vernon) · **Astrobus** ⚡ (Lisieux) · **Deep Mob** ⚡ (Dieppe) · **Vikibus** ⚡ (Yvetot) · **Altobus** (Alençon) · **SLAM** (Saint-Lô) · **Cosibus** (Coutances) · **Bybus** (Bayeux) · **Hobus** (Honfleur) · **Ficibus** (Fécamp) · **Rézo'Bus** (Caux Seine) · **MOCA** (Caux Austreberthe) · **Semo** (Louviers) · **Némus** (Flers) · **Tiva** (Vire) · **I'BUS** (Bernay) · **Le Bus** (Pont-Audemer) · **Terres d'Argentan Mobilités** · **Navette du Mont-Saint-Michel** · **Bacs de Seine** · **Brittany Ferries** · **Transmanche Ferries** |
| **Pays de la Loire** | **Aléop** ⚡ (cars, TER, île d'Yeu) · **Naolib** ⚡ (Nantes) · **Irigo** ⚡ (Angers) · **Setram** ⚡ (Le Mans) · **Choletbus** ⚡ (Cholet) · **Impulsyon** ⚡ (La Roche-sur-Yon) · **Ycéo** (Saint-Nazaire) · **Brévibus** (Saint-Brevin) · **Oléane** (Les Sables-d'Olonne) · **Lila Presqu'île** (Guérande / La Baule) · **May'Bus** (Mayenne) · **Réso** (Sablé-sur-Sarthe) · **Bacs de Loire** · et d'autres réseaux de l'agrégat Destinéo |
| **National** | **SNCF** (TGV, Intercités, TER), limité au Grand Ouest |

La liste à jour est publiée chaque nuit dans [`networks.json`](https://spacer3154.github.io/WestGo/data/networks.json).

---

## 🏗️ Comment ça marche (0 €)

| Brique | Technologie | Coût |
| :--- | :--- | :--- |
| **App web (PWA)** | HTML / JS sans build, servie par GitHub Pages (`docs/`) | **0 €** |
| **Horaires** | Pipeline Python nocturne sur GitHub Actions (GTFS → JSON) | **0 €** |
| **Info trafic, vigilance, radars, trafic routier** | Relais GitHub Actions toutes les ~10 min | **0 €** |
| **Carte** | MapLibre GL JS + OpenFreeMap (sans clé API) | **0 €** |
| **Itinéraires** | Transports : algorithme RAPTOR sur le téléphone · Voiture : Valhalla, OSRM, Géoplateforme IGN | **0 €** |
| **Adresses et lieux** | Géoplateforme IGN, Photon / OpenStreetMap | **0 €** |
| **Données personnelles** | IndexedDB + Service Worker, 100 % sur l'appareil | **0 €** |
| **Application Android** | Capacitor + Java, APK publiée sur GitHub Releases | **0 €** |

Les détails techniques (structure du code, pipeline, Android Auto, signature de l'APK) sont dans [DEVELOPPEMENT.md](DEVELOPPEMENT.md).

---

## 🔭 En projet

Ces idées font partie de la vision de WestGo mais ne sont **pas encore** dans l'application :

- les réseaux des **îles Anglo-Normandes** (LibertyBus à Jersey, buses.gg à Guernesey) et les liaisons maritimes vers les îles bretonnes et anglo-normandes ;
- les **vélos en libre-service** en direct (VéloZef, STAR le vélo, Bicloo…), déjà recensés par le pipeline ;
- des traductions **relues par des locuteurs** du breton et du normand, la traduction complète du guernésiais, du jèrriais et du cauchois, et le **gallo** ;
- le **modèle exact du véhicule** (tram, bus…) d'après son numéro de parc ;
- le **téléchargement des horaires par département** pour un usage entièrement hors connexion.

---

## 🔒 Confidentialité

- **Aucun compte, aucune collecte** : favoris, trajets, statistiques et positions GPS restent sur votre appareil.
- Les seules requêtes vers l'extérieur servent à charger les horaires, le temps réel, la carte et à rechercher une adresse.
- Le statut Discord est désactivable à tout moment. Voir aussi la [politique de confidentialité](https://spacer3154.github.io/WestGo/legal/confidentialite.html).

## 🤖 Avec l'aide de Claude

Le code de WestGo est relu et corrigé avec l'aide de **Claude**, l'assistant d'IA d'Anthropic (correction de bugs, revues de code, traductions).

## ⚖️ Mentions

Projet indépendant et bénévole, **non affilié** aux réseaux de transport, opérateurs et autorités organisatrices cités. Les horaires viennent de l'Open Data publié par ces réseaux ; en cas de doute, l'information officielle du réseau fait foi.
