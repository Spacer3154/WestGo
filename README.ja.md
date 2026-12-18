<p align="center">
  <img src="Logo-PNG.png" width="220" alt="WestGo ロゴ">
</p>

<h1 align="center">WestGo</h1>

<p align="center">
  <strong>フランス西部の移動をサポート：バス、トラム、長距離バス、鉄道、船… そして車。</strong><br>
  ブルターニュ · ノルマンディー · ペイ・ド・ラ・ロワール
</p>

<p align="center">
  <a href="README.md">🇫🇷 Français</a> · <a href="README.br.md">Brezhoneg</a> ·
  Normand : <a href="README.nrf-cotentin.md">Cotentinais</a> · <a href="README.nrf-guernesey.md">Dgèrnésiais</a> · <a href="README.nrf-jersey.md">Jèrriais</a> · <a href="README.nrf-caux.md">Cauchois</a> ·
  <a href="README.en.md">🇬🇧 English</a> · <a href="README.de.md">🇩🇪 Deutsch</a> · <a href="README.ja.md">🇯🇵 日本語</a>
</p>

<p align="center">
  <a href="https://spacer3154.github.io/WestGo/">Web アプリを開く</a> ·
  <a href="https://github.com/spacer3154/westgo/releases/latest">Android APK をダウンロード</a> ·
  <a href="DEVELOPPEMENT.md">開発者向け（フランス語）</a>
</p>

---

**WestGo** は、フランス西部の **70 の公共交通網** の時刻表、リアルタイム情報、経路検索、GPS ナビをひとつにまとめたアプリです。**無料・アカウント不要・広告なし・サーバーなし**：時刻表は毎晩オープンデータから作成され、それ以外（検索、経路計算、お気に入り、統計）はすべてスマートフォン上で動作します。

同じコードから 2 つのバージョンを提供しています。

- **Web アプリ（PWA）**：[spacer3154.github.io/WestGo](https://spacer3154.github.io/WestGo/)、ブラウザからインストールできます。
- **Android アプリ**（Android 8.0 以降）：APK は [Releases](https://github.com/spacer3154/westgo/releases/latest) ページからダウンロードできます。画面オフ時の案内、Android Auto、音楽プレーヤー、Discord ステータス、アプリ内アップデートが加わります。

---

## ✨ 機能

### 🚏 時刻表・リアルタイム・運行情報
- **すべての交通網を同時に**：交通網を選ぶ必要はなく、周辺の交通網を読み込んですべてを検索します。
- **停留所・路線ページ**：次の発車、時刻表、停留所の順序、路線図、交通網のロゴ。
- **リアルタイム**（25 の交通網）：発車情報と地図上の車両位置。リアルタイムと時刻表の時刻をはっきり区別します。
- **運行情報**：運行障害、影響を受ける路線、**通過する停留所** を表示。

### 🧭 公共交通の経路検索
- **出発地・目的地**：停留所、GPS 位置、住所、場所（店舗、役所、病院、学校、名所…）。
- **スマートフォン上で計算**：複数の交通網をまたぐ経路（市内バス + 地域バス + TER）にも対応、乗り換え時の徒歩も考慮。
- **運行情報を反映**：通過する停留所や運休便を除外。
- 各経路の **CO₂ 排出量**（ADEME 係数）と車との比較、**推定運賃**。

### 📍 GPS ステップ案内
- **「移動中」画面**：停留所までの徒歩、待ち時間、残りの停留所、そして振動・ビープ音・音声で **「次の停留所で降車」**。
- **到着時刻をリアルタイムで再計算**、遅れや早着を表示。
- **APK 版**：画面オフでも案内が続き、通知とフローティングウィンドウで表示します。

### 🚗 車
- **マイカー**：車種と燃料（ガソリン、軽油、ハイブリッド、電気、LPG、E85…）から各ルートの **費用** と CO₂ を推定。
- 地図上に **最大 4 ルート**（おすすめ、最速…）、長押しで **経由地**、**回避** オプション（有料道路、高速道路、フェリー、トンネル）、**初心者ドライバー** の制限速度。
- **音声ナビ**：到着予定時刻を常に更新、ルート逸脱時の再計算、標識風の道路名表示（N12、D650…）。
- **ガソリンスタンド**：周辺またはルート沿いの公式燃料価格。
- **取締りゾーン**（取締り機の正確な位置は表示しません）と **Bison Futé の交通情報**（事故、渋滞、工事）を接近時に通知。

### 🎵 音楽プレーヤー（0.6.0 の新機能）
- **WestGo から音楽アプリを操作**：Spotify、Deezer、Poweramp、Harmonoid、Napster、Nyx… または **Radio Garden** のラジオ。

### 📊 統計と WestGo 振り返り（0.6.0 の新機能）
- **マイ統計**：端末上で記録した案内付きの移動（距離、時間、交通手段、よく使う路線と停留所、習慣、削減した CO₂）。
- **WestGo 振り返り**：1 年をストーリー形式で振り返り、Instagram で共有できる **9:16 の画像** を作成。

### ⛈️ 気象警報
- ホーム画面に県の **Météo-France 気象警報** を表示。レベルが上がると通知します（Android ではアプリを閉じていても）。

### 📱 Android Auto と Discord
- **Android Auto**：車の画面に地図と案内を表示。WestGo は Play ストアにないため、Android Auto で許可する必要があります（[DEVELOPPEMENT.md](DEVELOPPEMENT.md#android-auto)、フランス語）。
- 案内中の **Discord ステータス**（設定で 4 段階から選択）。

### 🌍 9 つの言語（0.6.5 の新機能）
- **フランス語、ブルトン語、ノルマン語（コタンタン方言、ガーンジー語、ジェリエ語、コー方言）、英語、ドイツ語、日本語**：**初回起動時** に言語を選び、**設定 › 言語** でいつでも変更できます。
- 通知、Android Auto、音声アナウンスも選んだ言語に従います（ブルトン語とノルマン語は Android に専用の音声がないためフランス語の音声）。
- 未翻訳のテキストはフランス語で表示されます。**ブルトン語**、特に **ノルマン語** の翻訳は初稿で、**ネイティブスピーカーによる確認が必要** です。ノルマン語は現在主要な画面のみ対応しています。修正を歓迎します（`docs/i18n/*.json`）。

**翻訳の進み具合**（アプリの文言のうち翻訳済みの割合。**設定 › 言語** にも表示）：

| 言語 | 翻訳率 |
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

### ⭐ お気に入りと便利機能
- **お気に入り** と最近の検索は端末に保存、JSON で **エクスポート / インポート**。
- 端末の設定に合わせた **ライト / ダークテーマ**。
- **オフライン**：一度表示した時刻表はオフラインでも利用可能。
- APK の **アプリ内アップデート**。

---

## 🌐 対応する交通網

70 の交通網を [transport.data.gouv.fr](https://transport.data.gouv.fr) と地域のデータポータル（ブルターニュの Korrigo、ノルマンディーの Atoumod、ペイ・ド・ラ・ロワールの Destinéo）から毎晩更新。⚡ はリアルタイム対応の交通網です。

| 地域 | 交通網 |
| :--- | :--- |
| **ブルターニュ** | **BreizhGo** （長距離バス、TER、船） · **Bibus** ⚡ (Brest) · **STAR** ⚡ (Rennes) · **QUB** ⚡ (Quimper) · **Kicéo** ⚡ (Vannes) · **Izilo** ⚡ (Lorient) · **MAT** ⚡ (Saint-Malo) · **TUB** (Saint-Brieuc) · **TILT** ⚡ (Lannion) · **SURF** ⚡ (Fougères) · **TBK** ⚡ (Quimperlé) · **Ar Bus** ⚡ (Landerneau) · **Glazgo** ⚡ (Auray-Quiberon) · **Dinamo** (Dinan) · **Linéotim** (Morlaix) · **Coralie** (Concarneau) · **Tud'Bus** (Douarnenez) · **Distribus** (Lamballe) · **Guingamp-Paimpol Mobilité** · **PondiBUS** (Pontivy) · **RIV** (Ploërmel) · **Finist'Air** (Brest – Ouessant) |
| **ノルマンディー** | **Nomad** （鉄道、長距離バス） · **Twisto** ⚡ (Caen) · **Astuce** ⚡ (Rouen) · **LiA** ⚡ (Le Havre) · **Cap Cotentin** ⚡ (Cherbourg) · **Néva** ⚡ (Granville) · **Transurbain** ⚡ (Évreux) · **SN'go!** ⚡ (Vernon) · **Astrobus** ⚡ (Lisieux) · **Deep Mob** ⚡ (Dieppe) · **Vikibus** ⚡ (Yvetot) · **Altobus** (Alençon) · **SLAM** (Saint-Lô) · **Cosibus** (Coutances) · **Bybus** (Bayeux) · **Hobus** (Honfleur) · **Ficibus** (Fécamp) · **Rézo'Bus** (Caux Seine) · **MOCA** (Caux Austreberthe) · **Semo** (Louviers) · **Némus** (Flers) · **Tiva** (Vire) · **I'BUS** (Bernay) · **Le Bus** (Pont-Audemer) · **Terres d'Argentan Mobilités** · **Navette du Mont-Saint-Michel** · **Bacs de Seine** · **Brittany Ferries** · **Transmanche Ferries** |
| **ペイ・ド・ラ・ロワール** | **Aléop** ⚡ （長距離バス、TER、ユー島） · **Naolib** ⚡ (Nantes) · **Irigo** ⚡ (Angers) · **Setram** ⚡ (Le Mans) · **Choletbus** ⚡ (Cholet) · **Impulsyon** ⚡ (La Roche-sur-Yon) · **Ycéo** (Saint-Nazaire) · **Brévibus** (Saint-Brevin) · **Oléane** (Les Sables-d'Olonne) · **Lila Presqu'île** (Guérande / La Baule) · **May'Bus** (Mayenne) · **Réso** (Sablé-sur-Sarthe) · **Bacs de Loire** · Destinéo のその他の交通網 |
| **全国** | **SNCF** (TGV, Intercités, TER), フランス西部のみ |

最新の一覧は毎晩 [`networks.json`](https://spacer3154.github.io/WestGo/data/networks.json) で公開されます。

---

## 🏗️ 仕組み（0 ユーロ）

| 構成要素 | 技術 | 費用 |
| :--- | :--- | :--- |
| **Web アプリ（PWA）** | ビルド不要の HTML / JS、GitHub Pages で配信（`docs/`） | **0 €** |
| **時刻表** | GitHub Actions 上の夜間 Python パイプライン（GTFS → JSON） | **0 €** |
| **運行情報・気象警報・取締り・道路交通** | 約 10 分ごとの GitHub Actions リレー | **0 €** |
| **地図** | MapLibre GL JS + OpenFreeMap（API キー不要） | **0 €** |
| **経路** | 公共交通：端末上の RAPTOR アルゴリズム · 車：Valhalla、OSRM、IGN Géoplateforme | **0 €** |
| **個人データ** | IndexedDB + Service Worker、100% 端末内 | **0 €** |
| **Android アプリ** | Capacitor + Java、APK を GitHub Releases で公開 | **0 €** |

---

## 🔭 今後の予定

- **チャンネル諸島** の交通網（ジャージーの LibertyBus、ガーンジーの buses.gg）と、ブルターニュの島々・チャンネル諸島への航路；
- **シェアサイクル** のリアルタイム情報（VéloZef、STAR le vélo、Bicloo…）；
- ブルトン語・ノルマン語の **ネイティブによる確認済み** 翻訳、ノルマン語の完全翻訳、そして **ガロ語**；
- 車両番号からの **正確な車両モデル** 表示；
- 完全オフライン利用のための **県ごとの時刻表ダウンロード**。

---

## 🔒 プライバシー

- **アカウントなし、データ収集なし**：お気に入り、移動、統計、GPS 位置はすべて端末内に保存されます。
- 外部への通信は、時刻表・リアルタイム情報・地図の読み込みと住所検索のみです。
- [プライバシーポリシー](https://spacer3154.github.io/WestGo/legal/confidentialite.html)（フランス語）もご覧ください。

## 🤖 Claude の協力

WestGo のコードは、Anthropic の AI アシスタント **Claude** の助けを借りてレビュー・修正されています（バグ修正、コードレビュー、翻訳）。

## ⚖️ 注意事項

個人によるボランティアの独立プロジェクトであり、記載の交通網・事業者・運営機関とは **一切関係ありません**。時刻表は各交通網が公開するオープンデータに基づきます。不明な点は各交通網の公式情報をご確認ください。
