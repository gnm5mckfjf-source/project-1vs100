import { z } from "zod";

// projects/<ID>/project.json の形。時間の単位はすべて「秒」。
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const FPS = 30;

const sec = z.number().min(0);
const volume = z.number().min(0).max(2);
const color = z.string().min(1);
/** assets/ からの相対パス。URLの直接指定は権利確認を素通りするため禁止 */
const assetPath = z
  .string()
  .min(1)
  .refine((p) => !/^([a-z]+:|[/\\])/i.test(p) && !p.includes("..") && !p.includes("\\"), {
    message: "assets/ からの相対パスで指定してください（例: videos/clip.mp4）。URLや絶対パスは使えません",
  });

const sound = z.strictObject({ src: assetPath, volume: volume.default(1) });

export const TRANSITIONS = ["none", "fade", "slide-left", "slide-right", "slide-up", "slide-down", "zoom", "flash"] as const;
export const MOTIONS = ["none", "zoom-in", "zoom-out", "pan-left", "pan-right"] as const;
export const RANK_ANIMATIONS = ["slam", "slide", "flip", "pop", "champion"] as const;

const transition = z.strictObject({
  type: z.enum(TRANSITIONS).default("fade"),
  duration: z.number().min(0).max(2).default(0.3),
});

const clip = z.strictObject({
  /** 動画または画像 */
  src: assetPath,
  /** セクション開始から何秒後に出すか */
  at: sec.default(0),
  /** 表示する長さ。省略するとセクションの最後まで */
  duration: z.number().positive().optional(),
  /** 元素材の何秒目から使うか */
  trimStart: sec.default(0),
  speed: z.number().min(0.25).max(4).default(1),
  volume: volume.default(0),
  fit: z.enum(["cover", "contain"]).default("cover"),
  scale: z.number().min(0.1).max(5).default(1),
  /** 位置の調整（px） */
  x: z.number().default(0),
  y: z.number().default(0),
  motion: z.enum(MOTIONS).default("none"),
  /** 動きの強さ。0.12 = 12% */
  motionAmount: z.number().min(0).max(1).default(0.12),
  fadeIn: sec.default(0),
  fadeOut: sec.default(0),
});

const subtitle = z
  .strictObject({
    /** セクション開始からの秒。start/end を両方省略するとナレーションの長さに合わせて自動配分 */
    start: sec.optional(),
    end: sec.optional(),
    ja: z.string().optional(),
    en: z.string().optional(),
    /** 強調表示する単語 */
    highlight: z.array(z.string().min(1)).default([]),
  })
  .refine((s) => s.ja || s.en, { message: "ja か en のどちらかは必要です" })
  .refine((s) => (s.start === undefined) === (s.end === undefined), { message: "start と end は両方書くか、両方省略してください" })
  .refine((s) => s.start === undefined || s.end === undefined || s.end > s.start, { message: "end は start より後にしてください" });

const line = z.strictObject({
  text: z.string().min(1),
  color: z.enum(["text", "rank", "accent"]).default("text"),
  /** 文字サイズの上限(px)。長い文は自動で縮む */
  size: z.number().positive().default(150),
});

const sectionBase = {
  memo: z.string().optional(),
  /** 秒数。"auto" にするとナレーションの長さに合わせる */
  duration: z.union([z.number().positive(), z.literal("auto")]),
  transition: transition.prefault({}),
  clips: z.array(clip).default([]),
  narration: sound.extend({ at: sec.default(0) }).optional(),
  subtitles: z.array(subtitle).default([]),
  /** このセクションだけの効果音 */
  soundEffects: z.array(sound.extend({ at: sec.default(0) })).default([]),
};

const section = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("opening"), ...sectionBase, lines: z.array(line).min(1) }),
  z.strictObject({
    type: z.literal("rank"),
    ...sectionBase,
    rank: z.number().int().positive(),
    title: z.strictObject({ en: z.string().optional(), ja: z.string().optional() }).default({}),
    animation: z.enum(RANK_ANIMATIONS).default("slam"),
  }),
  z.strictObject({ type: z.literal("ending"), ...sectionBase, lines: z.array(line).min(1) }),
]);

export const projectSchema = z.strictObject({
  memo: z.string().optional(),
  title: z.string().min(1),
  header: z.strictObject({
    text: z.string().min(1),
    highlight: z.array(z.string().min(1)).default([]),
    size: z.number().positive().default(92),
  }),
  brand: z
    .strictObject({ text: z.string().default("VYRAL"), logo: assetPath.optional(), show: z.boolean().default(true) })
    .prefault({}),
  style: z
    .strictObject({
      background: color.default("#000000"),
      text: color.default("#FFFFFF"),
      rank: color.default("#FFD400"),
      accent: color.default("#FF2D2D"),
      /** 中央の動画枠 */
      videoTop: z.number().default(360),
      videoHeight: z.number().positive().default(960),
      headingFonts: z.array(assetPath).min(1).default(["fonts/anton-latin-400-normal.woff2"]),
      bodyFonts: z
        .array(assetPath)
        .min(1)
        .default(["fonts/noto-sans-jp-latin-900-normal.woff2", "fonts/noto-sans-jp-japanese-900-normal.woff2"]),
    })
    .prefault({}),
  subtitleStyle: z
    .strictObject({
      show: z.enum(["both", "ja", "en"]).default("both"),
      /** 字幕ブロック中央の縦位置(px)。1550より下はShortsのボタンや説明文に隠れやすい */
      y: z.number().default(1452),
      jaSize: z.number().positive().default(62),
      enSize: z.number().positive().default(42),
      color: color.default("#FFFFFF"),
      highlightColor: color.default("#FFD400"),
    })
    .prefault({}),
  bgm: sound
    .extend({
      fadeIn: sec.default(0.5),
      fadeOut: sec.default(1.5),
      /** ナレーション中のBGM音量の倍率。1で下げない */
      duck: z.number().min(0).max(1).default(0.4),
    })
    .optional(),
  /** 動画全体で1本のナレーションを使う場合（セクション別の narration の代わり） */
  narration: sound.extend({ at: sec.default(0) }).optional(),
  /** 全セクションに自動で付く効果音 */
  sounds: z.strictObject({ transition: sound.optional(), rank: sound.optional(), champion: sound.optional() }).default({}),
  sections: z.array(section).min(1),
});

export type Project = z.output<typeof projectSchema>;
export type Section = Project["sections"][number];
export type Clip = Section["clips"][number];
export type Subtitle = Section["subtitles"][number];

export const isImage = (src: string) => /\.(png|jpe?g|webp|avif)$/i.test(src);

/** 設定が参照している素材を、使っている場所つきで列挙する */
export const listAssets = (p: Project): { src: string; usedBy: string }[] => {
  const out: { src: string; usedBy: string }[] = [];
  const add = (src: string | undefined, usedBy: string) => src && out.push({ src, usedBy });
  p.style.headingFonts.forEach((f) => add(f, "見出しフォント"));
  p.style.bodyFonts.forEach((f) => add(f, "字幕フォント"));
  add(p.brand.logo, "ブランドロゴ");
  add(p.bgm?.src, "BGM");
  add(p.narration?.src, "全体ナレーション");
  add(p.sounds.transition?.src, "切り替え効果音");
  add(p.sounds.rank?.src, "順位の効果音");
  add(p.sounds.champion?.src, "1位の効果音");
  for (const s of p.sections) {
    const name = sectionName(s);
    s.clips.forEach((c, i) => add(c.src, `${name} 映像${i + 1}`));
    add(s.narration?.src, `${name} ナレーション`);
    s.soundEffects.forEach((e) => add(e.src, `${name} 効果音`));
  }
  return out;
};

export const sectionName = (s: Section) =>
  s.type === "rank" ? `第${s.rank}位` : s.type === "opening" ? "オープニング" : "締め";
