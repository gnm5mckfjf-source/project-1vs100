# VYRAL — ランキング動画の自動編集

設定ファイル(JSON)と素材を入れ替えるだけで、YouTube Shorts / TikTok / Reels 向けの縦動画(1080×1920・30fps・MP4)を作れます。

## 準備(最初の1回)

1. [Node.js](https://nodejs.org) 20以上と FFmpeg を入れる(Mac: `brew install ffmpeg` / Windows: `winget install ffmpeg`)
2. この `vyral` フォルダで `npm install`

書き出し用のブラウザは、初回の実行時に Remotion が自動で用意します。手元のものを使う場合は、環境変数 `REMOTION_BROWSER` に実行ファイルの場所を指定します。

## 動画の作り方

```bash
npm run new video-003        # 1. video-001 をコピーして新しい動画を作る
                             # 2. assets/ に素材を入れ、projects/video-003/project.json を編集
npm run check video-003      # 3. 設定・不足素材・権利を確認
npm run draft video-003      # 4. 確認用に書き出す(DRAFT表示入り)
npm run render video-003     # 5. 公開用に書き出す
```

完成した動画は `output/rendered-videos/` に入ります。投稿は自動では行いません。

| コマンド | 内容 |
|---|---|
| `npm run studio` | ブラウザで再生しながら編集。JSONを保存すると反映される |
| `npm run draft video-001 -- --range 9-15` | 9〜15秒だけ書き出す(早く確認したいとき) |
| `npm run license` | 素材の権利状況の一覧 |
| `npm test` | システムの自動テスト |

書き出し時間の目安は、4コアのPCで40秒の動画が約2分です。

## 素材の置き場所

| フォルダ | 入れるもの |
|---|---|
| `assets/videos/` | 動画(画像は `images/`) |
| `assets/audio/` | ナレーション |
| `assets/music/` | BGM |
| `assets/sound-effects/` | 効果音 |
| `assets/fonts/` | フォント |

自分で入れた動画・音声・画像は、誤って公開しないようGitの対象外にしています。別の場所にもバックアップしてください。

## 権利の管理

すべての素材は `licenses.json` に登録します。**未登録・未確認の素材が1つでもあると、公開用の書き出しは止まります。**

```bash
npm run license -- videos/speed-05.mp4 --status confirmed \
  --url "素材の出典URL" --holder "権利者" \
  --license "許諾の内容" --evidence "許諾メールの保存場所や規約のURL"
```

| status | 意味 | 公開用の書き出し |
|---|---|---|
| `confirmed` | 許諾を確認済み(URL・許諾内容・証拠が必須) | できる |
| `unconfirmed` | 未確認 | 止まる |
| `rejected` | 使用不可 | 止まる |
| `test` | 動作確認用の仮素材 | 止まる |

- 確認後にファイルを差し替えると、自動で未確認の扱いに戻ります。もう一度登録してください。
- この仕組みは記録の確認であり、許諾が法的に有効かどうかは判断しません。
- Studioの書き出しボタンでは、権利に関係なく必ずDRAFT表示が入ります。

## project.json の書き方

時間の単位はすべて秒、素材は `assets/` からの相対パスです。省略した項目は標準値になります。書き間違いは `npm run check` が場所つきで教えます。全項目は `src/schema.ts` にあります。

```jsonc
{
  "title": "管理用のタイトル",
  "header": { "text": "FUNNIEST SPEED MOMENTS", "highlight": ["FUNNIEST"] },   // 画面上部
  "bgm": { "src": "music/vyral-beat.m4a", "volume": 0.6, "fadeIn": 0.3, "fadeOut": 1.5,
           "duck": 0.4 },                          // duck: ナレーション中のBGM音量の倍率
  "sounds": {                                      // 自動で付く効果音
    "transition": { "src": "sound-effects/vyral-whoosh.wav", "volume": 0.5 },
    "rank": { "src": "sound-effects/vyral-impact.wav" },
    "champion": { "src": "sound-effects/vyral-champion.wav" }                  // 1位専用
  },
  "sections": [
    {
      "type": "rank",                              // opening / rank / ending
      "rank": 5,
      "duration": 6,                               // "auto" でナレーションの長さに合わせる
      "animation": "slam",
      "transition": { "type": "slide-left", "duration": 0.3 },
      "title": { "en": "PURE CHAOS", "ja": "いきなりカオス" },
      "clips": [{ "src": "videos/speed-05.mp4", "trimStart": 12.5, "motion": "zoom-in" }],
      "narration": { "src": "audio/005.mp3", "at": 0.2, "volume": 1 },
      "subtitles": [
        { "ja": "第5位", "en": "Number five.", "highlight": ["第5位"] },
        { "ja": "この顔に注目", "en": "Watch his face.", "highlight": ["顔", "face"] }
      ]
    }
  ]
}
```

(`//` の説明は実際のファイルには書けません。メモは `"memo": "..."` に書きます)

### 選べる演出

| 項目 | 値 |
|---|---|
| `transition.type` 切り替え | `none` `fade` `slide-left` `slide-right` `slide-up` `slide-down` `zoom` `flash` |
| `animation` 順位の数字 | `slam` `slide` `flip` `pop` `champion` |
| `clips[].motion` 素材の動き | `none` `zoom-in` `zoom-out` `pan-left` `pan-right`(強さは `motionAmount`) |

### 素材(clips)

- `trimStart` 元動画の何秒目から使うか / `at` 何秒後に出すか / `duration` 表示する長さ
- `scale` `x` `y` 拡大と位置 / `fit` `cover`(枠を埋める)・`contain`(全体を見せる)
- `speed` 再生速度(0.5でスロー) / `volume` 元動画の音量(標準は0) / `fadeIn` `fadeOut`
- 1つのセクションに複数並べられます

### 字幕

- `start` と `end` を省略すると、ナレーションの長さに文字数の比率で自動配分します(音声認識ではないため目安)。ずれる場合は秒数を指定してください。
- 見た目は `subtitleStyle`: `show`(`both` / `ja` / `en`)、`y`、`jaSize`、`enSize`、`color`、`highlightColor`

### デザイン

- `style`: `background` `text` `rank` `accent` の色、`videoTop` `videoHeight`(動画枠)、`headingFonts` `bodyFonts`
- `brand`: `text`、`logo`(画像パス)、`show`

### ナレーション

セクションごとに音声を分けるのがおすすめです。全体で1本の音声を使う場合は、一番外側に `"narration": { "src": "audio/full.mp3" }` を書き、各セクションの `duration` を秒数で指定します。

## サンプル

- `video-001` 「IShowSpeed FUNNIEST MOMENTS TOP 5」40秒。映像とナレーションは仮素材で、見出しと字幕も仮の文です。
- `video-002` 設定だけで別デザインのTOP3になる見本(長さは自動)。

仮素材・BGM・効果音はすべて `scripts/make-test-assets.ts` で合成したものです。

## ライセンスの注意

Remotion は個人と小規模な会社は無料ですが、一定以上の規模の会社では有料ライセンスが必要です。[最新の条件](https://www.remotion.dev/license)を確認してください。
