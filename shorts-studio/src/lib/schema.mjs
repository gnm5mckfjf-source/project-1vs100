// video.json の書式。動画(src)と点検スクリプト(scripts)の両方がこの1ファイルを使います。
import { z } from "zod";

const percent = z.number().min(-100).max(200);
const volume = z.number().min(0).max(2);

const pose = z.strictObject({
  scale: z.number().positive().default(1),
  x: z.number().default(0), // 右へ何px動かすか
  y: z.number().default(0), // 下へ何px動かすか
  rotate: z.number().default(0),
});

export const MOTIONS = [
  "none",
  "zoomIn",
  "zoomOut",
  "panLeft",
  "panRight",
  "panUp",
  "panDown",
];

const layer = z.strictObject({
  image: z.string().min(1), // images/ 内のファイル名（拡張子は省略可）
  fit: z.enum(["free", "cover"]).default("free"), // cover = 画面いっぱい
  x: percent.default(50), // 中心の横位置 (%)
  y: percent.default(42), // 中心の縦位置 (%)
  width: z.number().positive().optional(), // 表示幅 (px)。省略時 900、pixel では原寸×4
  rotate: z.number().default(0),
  flip: z.boolean().default(false),
  opacity: z.number().min(0).max(1).default(1),
  brightness: z.number().min(0).max(3).default(1),
  blur: z.number().min(0).max(60).default(0),
  motion: z
    .union([z.enum(MOTIONS), z.strictObject({ from: pose, to: pose })])
    .default("none"),
  strength: z.number().min(0).max(5).default(1), // motion の強さ
  float: z.number().min(0).max(5).default(0), // 浮遊の大きさ
  wave: z.number().min(0).max(5).default(0), // 水中で揺らぐ動き
  pulse: z.number().min(0).max(1).default(0), // 鼓動
  fadeIn: z.number().min(0).default(0.6),
  fadeOut: z.number().min(0).default(0),
  delay: z.number().min(0).default(0), // 何秒後に登場するか
  // ↓ style が "pixel" のときだけ有効
  frames: z.number().int().min(1).default(1), // 横に並べたコマの数
  frameFps: z.number().positive().default(6), // 1秒に進むコマ数
  frameStart: z.number().default(0), // コマ送りを始める時刻（秒）。マイナスなら途中のコマから
  loop: z.boolean().default(true),
  until: z.number().positive().optional(), // この秒数で消す
  dance: z.number().min(0).max(3).default(0), // ビートに合わせて跳ねる（beat が必要）
});

const subtitle = z.union([
  z.string().min(1),
  z.strictObject({ text: z.string().min(1), at: z.number().min(0) }),
]);

const callout = z.strictObject({
  value: z.string().min(1),
  label: z.string().min(1),
  x: percent.default(50),
  y: percent.default(16),
  delay: z.number().min(0).default(0.5),
  countUp: z.boolean().default(false),
});

const sfx = z.strictObject({
  file: z.string().min(1), // audio/ 内のファイル名（拡張子は省略可）
  at: z.number().min(0).default(0),
  volume: volume.default(0.6),
});

// ↓ style が "pixel" のときだけ有効
const effect = z.strictObject({
  type: z.enum(["shake", "flash", "burst", "zoom"]),
  at: z.number().min(0).default(0),
  seconds: z.number().positive().default(0.45),
  strength: z.number().min(0).max(3).default(1),
  color: z.string().default("#ffffff"),
  x: percent.default(50),
  y: percent.default(42),
});

const panel = z.strictObject({
  heading: z.string().min(1), // 上の帯
  name: z.string().min(1),
  y: percent.default(13), // 上端の位置 (%)
  delay: z.number().min(0).default(0.3),
  stats: z
    .array(
      z.strictObject({
        label: z.string().min(1),
        level: z.number().int().min(0).max(10), // ゲージ
        text: z.string().default(""),
      }),
    )
    .max(5)
    .default([]),
});

const label = z.strictObject({
  text: z.string().min(1),
  x: percent, // 文字の位置 (%)
  y: percent,
  toX: percent, // 指し示す場所 (%)
  toY: percent,
  delay: z.number().min(0).default(0.5),
  accent: z.boolean().default(false),
});

const scene = z.strictObject({
  id: z.string().min(1),
  narration: z.string().default(""), // VOICEVOX に読ませる日本語
  voice: z.string().optional(), // 省略時は voice/ 内の番号で自動対応
  seconds: z.number().positive().default(5), // 音声がないときの長さ
  minSeconds: z.number().min(0).default(0),
  depth: z.number().min(0).optional(), // 深度計の値 (m)
  subtitles: z.array(subtitle).default([]),
  title: z.string().optional(),
  layers: z.array(layer).default([]),
  callouts: z.array(callout).default([]),
  sfx: z.array(sfx).default([]),
  effects: z.array(effect).default([]),
  panel: panel.optional(),
  labels: z.array(label).default([]),
});

// 共通エンディング。素材は public/brand/ にあり、全動画で同じものを使う
const ending = z.strictObject({
  enabled: z.boolean().default(true),
  bpm: z.number().min(60).max(220).default(150),
  musicStart: z.number().min(0).default(0), // 曲の何秒目を1拍目にするか
  beats: z.number().int().min(4).max(32).default(8), // 全体の長さ（拍）
  drop: z.number().int().min(1).max(16).default(2), // 何拍目でロゴと閃光を出すか
  bgm: z.string().default("ending-bgm"), // ↓ public/brand/ 内のファイル名
  mascot: z.string().default("mascot"),
  glasses: z.string().default("mascot-glasses"), // サングラスの光る範囲（なくてもよい）
  logo: z.string().default("logo"),
  tagline: z.string().default("STAY CURIOUS."),
  volume: volume.default(0.6),
  flash: z.number().min(0).max(1).default(1), // 閃光の強さ
  shake: z.number().min(0).max(3).default(1),
  glow: z.number().min(0).max(3).default(1),
});

export const videoSchema = z.strictObject({
  style: z.enum(["smooth", "pixel"]).default("smooth"), // pixel = 16bit風ドット絵
  // これを書くと、場面の中の時間（seconds, at, delay など）はすべて「秒」ではなく「拍」になる
  beat: z
    .strictObject({
      bpm: z.number().min(60).max(220),
      musicStart: z.number().min(0).default(0), // 曲の何秒目を1拍目にするか
      strength: z.number().min(0).max(3).default(1), // 画面の弾みの強さ
      equalizer: z.boolean().default(true), // 音に反応するバー
    })
    .optional(),
  fps: z.number().int().min(24).max(60).default(30),
  targetSeconds: z.number().positive().optional(), // 短いとき間を足して近づける
  transitionSeconds: z.number().min(0).max(1.5).default(0.5),
  colors: z
    .strictObject({
      background: z.string().default("#010812"),
      glow: z.string().default("#0b4a66"),
      text: z.string().default("#ffffff"),
      primary: z.string().default("#7fe3ff"),
      accent: z.string().default("#ff9a3d"),
    })
    .prefault({}),
  depthMeter: z.boolean().default(true),
  voice: z
    .strictObject({
      speaker: z.number().int().default(3),
      speed: z.number().min(0.5).max(2).default(1),
      pitch: z.number().min(-0.15).max(0.15).default(0),
      intonation: z.number().min(0).max(2).default(1),
      volume: volume.default(1),
    })
    .prefault({}),
  bgm: z
    .strictObject({
      file: z.string().default("bgm"),
      volume: volume.default(0.5),
      volumeWhileVoice: volume.default(0.25),
    })
    .prefault({}),
  ending: ending.optional(), // 書くと最後に公式エンディングが付く
  credit: z.string().default(""), // 最後の場面に小さく出すクレジット
  scenes: z.array(scene).min(1),
}).refine((v) => !v.ending || v.ending.drop < v.ending.beats, {
  path: ["ending", "drop"],
  message: "drop は beats より小さくしてください",
});

/** beat があるとき、拍で書かれた時間をすべて秒に直す */
export const beatsToSeconds = (video) => {
  if (!video.beat) return video;
  const b = 60 / video.beat.bpm;
  const time = (o, ...keys) => ({
    ...o,
    ...Object.fromEntries(
      keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k] * b]),
    ),
  });
  return {
    ...video,
    transitionSeconds: video.transitionSeconds * b,
    scenes: video.scenes.map((s) => ({
      ...time(s, "seconds", "minSeconds"),
      layers: s.layers.map((l) => ({
        ...time(l, "delay", "until", "fadeIn", "fadeOut", "frameStart"),
        frameFps: l.frameFps / b, // 1拍に進むコマ数 → 1秒に進むコマ数
      })),
      subtitles: s.subtitles.map((x) => (typeof x === "string" ? x : time(x, "at"))),
      callouts: s.callouts.map((x) => time(x, "delay")),
      labels: s.labels.map((x) => time(x, "delay")),
      sfx: s.sfx.map((x) => time(x, "at")),
      effects: s.effects.map((x) => time(x, "at", "seconds")),
      ...(s.panel ? { panel: time(s.panel, "delay") } : {}),
    })),
  };
};

/** エンディングの長さ（秒）。付けないときは 0 */
export const endingSeconds = (video) =>
  video.ending?.enabled ? (video.ending.beats * 60) / video.ending.bpm : 0;

/** zod のエラーを「どこが・なぜ」の1行ずつに直す */
export const formatIssues = (error) =>
  error.issues.map((i) => `${i.path.join(" → ") || "全体"}: ${i.message}`);
