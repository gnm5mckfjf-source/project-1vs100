# Shorts Studio

素材と音声を入れ替えるだけで、縦型ショート動画（1080×1920）を作れる Remotion プロジェクトです。
「巨大イカ」の日本語音声版（giant-squid）と、海外向けの英語版（giant-squid-en）のほか、「不老不死のクラゲ」（immortal-jellyfish）、ドット絵スタイルの「モンハナシャコ」（声ありの mantis-shrimp と、声なしの mantis-shrimp-beat）が入っています。

## 1. 準備（最初の1回だけ）

### ① Node.js を入れる

[nodejs.org](https://nodejs.org/) から **LTS 版**を入れます（バージョン20以上）。

### ② このフォルダをターミナルで開く

- **Windows**: `shorts-studio` フォルダを開き、上のアドレス欄に `cmd` と入力して Enter
- **Mac**: ターミナルに `cd `（最後に半角スペース）と入力し、`shorts-studio` フォルダを画面にドラッグして Enter

### ③ 必要な部品を入れる

```
npm install
```

### ④ PCの状態を確認する

```
npm run doctor
```

`❌` が出たら、その下の `→` の案内に従ってください。このコマンドはPCの設定を変更しません。

### ⑤ VOICEVOX を入れる（音声を作るとき）

[voicevox.hiroshiba.jp](https://voicevox.hiroshiba.jp/) から入れて起動しておきます。

## 2. 動画を見る・書き出す

```
npm run studio
```

ブラウザが開きます。左の `giant-squid` を選んで再生します。終わるときはターミナルで `Ctrl + C` を押します。

```
npm run render giant-squid
```

`out/giant-squid.mp4` ができます。同じ名前の動画があれば `giant-squid-2.mp4` のように番号が付き、上書きしません。
初回だけ、書き出し用のブラウザが自動でダウンロードされます。

## 3. 素材を差し替える

```
public/videos/giant-squid/
├── video.json   台本と演出
├── images/      画像
├── voice/       VOICEVOX の音声
└── audio/       BGM と効果音
```

| 替えたいもの | やること |
| --- | --- |
| 画像 | `images/` に同じ名前で置く。`squid.png` を置けば、元の `squid.svg` より優先される |
| 音声 | `voice/` の該当番号のファイルを外し、新しい音声を入れる |
| BGM | `audio/` の `bgm.wav` を外し、`bgm.mp3` か `bgm.wav` を入れる |
| 効果音 | `audio/` の同じ名前のファイルを入れ替える |

- 画像は PNG / WebP / JPG / SVG、音は WAV / MP3 / M4A が使えます。主役の画像は**背景が透明な PNG** がきれいです。
- 音声は**先頭の番号**で場面に対応します。`01.wav` も、VOICEVOX から書き出した `001_玄野武宏（ノーマル）_….wav` も1番目の場面で使われます。
- 場面の長さ、字幕のタイミング、全体の長さは**音声の長さから自動で決まります**。
- 元のファイルは消さずに、別のフォルダへ移しておくと安心です。

素材がそろっているかは次のコマンドで確認できます。

```
npm run check giant-squid
```

### 音声を自動で作る

VOICEVOX を起動したまま実行すると、`video.json` の `narration` を読み上げた WAV ができます。

```
npm run voice giant-squid
```

すでに音声がある場面は飛ばします。原稿を直した場面は、その番号の WAV を `voice/` から外してから実行してください。

## 4. 次の動画を作る

```
npm run new blue-whale
```

`public/videos/blue-whale/` ができます。

1. `video.json` に日本語原稿と英語字幕を書く
2. `images/` に `subject.png` を入れる
3. `npm run voice blue-whale`
4. `npm run studio` で確認
5. `npm run render blue-whale`

### 英語の動画について

`giant-squid-en`、`immortal-jellyfish`、`mantis-shrimp` は、英語の音声AI「Kokoro」（af_heart の声）で作った WAV を使っています。

- VOICEVOX は日本語用なので、英語の原稿に `npm run voice` は使わないでください。
- 声を替えるときは、好きな英語の音声AIで `video.json` の `narration` を場面ごとに読み上げ、`01.wav` から順に `voice/` に入れます。
- 一部の字幕は `at` で時刻を固定しています。声を替えてずれたら、`at` の秒数を直してください。

## 5. video.json の書き方

```json
{
  "id": "eye",
  "narration": "日本語の原稿",
  "subtitles": ["Its eyes are about *27 cm* across,", "among the largest."],
  "depth": 750,
  "callouts": [{ "value": "27 cm", "label": "Eye diameter", "countUp": true }],
  "layers": [{ "image": "eye", "x": 50, "y": 46, "width": 780, "motion": "zoomIn", "float": 0.4 }],
  "sfx": [{ "file": "whoosh", "at": 0, "volume": 0.4 }]
}
```

**字幕**: `*` で囲んだ語がオレンジになります。タイミングを手で決めるときは `{ "text": "...", "at": 1.5 }`（場面が始まってからの秒数）と書きます。

**画像（layers）**: 後に書いたものほど手前に表示されます。

| 項目 | 意味 |
| --- | --- |
| `x` `y` | 画像の中心の位置（%）。`50, 50` が画面中央 |
| `width` | 表示幅（px）。画面の幅は1080 |
| `fit` | `"cover"` で画面いっぱい（背景写真向き） |
| `motion` | `zoomIn` `zoomOut` `panLeft` `panRight` `panUp` `panDown` `none` |
| `strength` | motion の強さ（標準は1） |
| `float` | 浮遊の大きさ（0で停止） |
| `wave` | 水中で体が揺らぐ動き。0.5〜1が目安（`fit: "cover"` では無効） |
| `pulse` | 鼓動。0.1が目安 |
| `fadeIn` `fadeOut` `delay` | フェードの秒数と、登場を遅らせる秒数 |
| `opacity` `brightness` `blur` `rotate` `flip` | 透明度、明るさ、ぼかし、回転、左右反転 |

動きを細かく決めるときは、始まりと終わりを書きます。

```json
"motion": { "from": { "x": 200, "scale": 0.8 }, "to": { "x": 0, "scale": 1.1 } }
```

**全体の設定**（ファイルの上のほうに書きます）

| 項目 | 意味 |
| --- | --- |
| `targetSeconds` | 目標の長さ。短いときだけ場面の間を少し延ばす。長い場合は原稿を短くする |
| `voice` | `speaker`（話者番号）、`speed`、`pitch`、`intonation`、`volume` |
| `bgm` | `volume` と、声が出ている間の音量 `volumeWhileVoice` |
| `colors` | `background` `glow` `text` `primary`（水色） `accent`（オレンジ） |
| `depthMeter` | `false` で左の深度計を消す（深海以外の動画向け） |
| `credit` | 最後の場面に出すクレジット |

### 16bitドット絵スタイル（ODDVERSE）

`video.json` の一番上に `"style": "pixel"` と書くと、ドット絵の動画になります。見本は `public/videos/mantis-shrimp/` です。書かなければ、これまでどおりのなめらかなスタイルです。

- 画面は 270×480 ドットで描き、4倍に拡大します。画像は**小さいドット絵の PNG**（キャラクターは幅200ドット前後、背景は 320×540）を用意してください。`width` を省略すると、原寸の4倍で表示します。
- 字幕はゲームの会話ウィンドウ風になります。1つの字幕は40文字くらいまでが目安です。
- `wave` `blur` `depthMeter` は、このスタイルでは使われません。

`layers` に足せる項目:

| 項目 | 意味 |
| --- | --- |
| `frames` | コマの数。横一列に同じ幅で並べた画像を使う |
| `frameFps` `frameStart` `loop` | コマ送りの速さ、始める時刻、繰り返すか |
| `until` | この秒数で消す（別のポーズに切り替えるとき） |

場面に足せる項目:

```json
"panel": {
  "heading": "ODDVERSE FILE 001", "name": "MANTIS SHRIMP",
  "stats": [{ "label": "SPEED", "level": 10, "text": "23 m/s" }]
},
"labels": [{ "text": "MUSCLE", "x": 22, "y": 24, "toX": 30, "toY": 39, "delay": 1.6 }],
"effects": [{ "type": "shake", "at": 1.0, "seconds": 0.7, "strength": 1.4 }]
```

- `panel`: 図鑑のステータス画面。`level` は0〜10の演出用ゲージ
- `labels`: 仕組みを指し示す引き出し線。`x` `y` が文字、`toX` `toY` が指す場所（%）
- `effects`: `shake`（揺れ） `flash`（光） `burst`（ドット粒子） `zoom`（寄り）。光に敏感な人のため、`flash` は1秒に3回までにしてください

### 声なし・ビート同期（pixel スタイル用）

見本は `public/videos/mantis-shrimp-beat/` です。`video.json` に次の設定を足すと、場面の中の時間（`seconds` `at` `delay` など）が**秒ではなく拍**になります。

```json
"beat": { "bpm": 150, "musicStart": 0, "strength": 1.2 }
```

- 曲を替えるときは `audio/` の `bgm` を入れ替え、`bpm` と `musicStart`（曲の何秒目を1拍目にするか）を直します。演出はすべて新しい拍に合います。途中でテンポが変わる曲には対応していません。
- 30fps では 150BPM や 120BPM など、1拍がちょうど整数コマになる曲が最もきれいに合います。
- `layers` に `"dance": 1` と書くと、拍に合わせて跳ねます。
- 字幕は半拍ごとに1語ずつ出ます。1つの字幕は2〜4語が目安です。
- 盛り上がりの位置は曲ごとに違うので、場面の長さ（拍数）を曲の展開に合わせてください。

### 公式エンディング（ODDVERSEの猫）

`video.json` に次の1行を書くと、最後に約3秒のエンディングが付きます。どの動画でも同じ猫が出ます。

```json
"ending": {},
```

- **付けない**: この行を消すか、`"ending": { "enabled": false }` にします。
- **新しく作る動画**: 最初から付いています。
- **素材**: `public/brand/` にあります。同じ名前で差し替えると、エンディングを付けた全動画に反映されます。
  - `mascot.png`（猫）、`logo.png`（ロゴ）、`mascot-glasses.png`（サングラスの光る範囲）、`ending-bgm.wav`（曲）
- **曲を替えるとき**: BPM と、DROP（盛り上がり）が何拍目かを書きます。動きはすべて拍に合わせて変わります。

```json
"ending": { "bpm": 128, "beats": 8, "drop": 2, "musicStart": 0, "volume": 0.6 }
```

| 項目 | 意味 |
| --- | --- |
| `beats` / `drop` | 全体の長さ（拍）／ロゴと閃光が出る拍 |
| `musicStart` | 曲の何秒目を1拍目にするか |
| `tagline` | 最後の言葉（最初は `STAY CURIOUS.`） |
| `flash` / `shake` / `glow` | 閃光・揺れ・光る縁取りの強さ（0で無し） |

## 6. 公開前に確認すること

- **VOICEVOX**: 動画か説明欄に `VOICEVOX:玄野武宏` のようなクレジットが必要です。声を変えたら `credit` も変え、その声の利用規約を確認してください。
- **Remotion**: 個人と小規模な会社は無料で使えます。それ以外は有料ライセンスが必要です（[remotion.dev/license](https://www.remotion.dev/license)）。
- **付属の素材**: `giant-squid` のイラスト、BGM、効果音はこのプロジェクト用に作ったものです。差し替えた素材の権利は各自で確認してください。

## 困ったとき

| 症状 | 対処 |
| --- | --- |
| `npm` が見つからない | Node.js を入れたあと、ターミナルを開き直す |
| `video.json の書式が壊れています` | カンマの過不足や `"` の抜けを直す。最後の項目の後ろにはカンマを付けない |
| `Unrecognized key` | 項目名のつづりを直す |
| Studio に変更が出ない | ブラウザを再読み込みする |
| `VOICEVOX につながりません` | VOICEVOX を起動してから実行する |
