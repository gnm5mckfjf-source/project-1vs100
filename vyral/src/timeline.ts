import { FPS, type Project, type Section, type Subtitle } from "./schema";

export type TimedSubtitle = Subtitle & { from: number; to: number };
export type TimedSection = {
  section: Section;
  from: number;
  frames: number;
  /** 次のセクションの切り替えが終わるまで、下に残しておくフレーム数 */
  tail: number;
  transitionFrames: number;
  subtitles: TimedSubtitle[];
};
export type Timeline = {
  sections: TimedSection[];
  totalFrames: number;
  /** ナレーションが鳴っている区間（BGMを下げるため） */
  narration: { from: number; to: number }[];
};

/** "auto" のとき、ナレーションの後ろに空ける余白 */
const AUTO_PADDING = 0.4;
/** "auto" なのに音声の長さが分からないときの仮の長さ */
const AUTO_FALLBACK = 4;

const f = (seconds: number) => Math.round(seconds * FPS);

/** 音声ファイルの長さ（秒）を受け取り、全体の時間割を作る */
export const buildTimeline = (p: Project, audioDurations: Record<string, number>): Timeline => {
  const narration: Timeline["narration"] = [];
  if (p.narration && audioDurations[p.narration.src]) {
    narration.push({ from: f(p.narration.at), to: f(p.narration.at + audioDurations[p.narration.src]) });
  }

  let t = 0;
  const sections = p.sections.map((section): TimedSection => {
    const audio = section.narration ? audioDurations[section.narration.src] : undefined;
    const audioStart = section.narration?.at ?? 0;
    const seconds =
      section.duration === "auto" ? (audio ? audioStart + audio + AUTO_PADDING : AUTO_FALLBACK) : section.duration;
    const from = f(t);
    const to = f(t + seconds);
    if (audio) narration.push({ from: f(t + audioStart), to: f(t + audioStart + audio) });

    const window = audio
      ? { start: audioStart, end: Math.min(seconds, audioStart + audio) }
      : { start: 0, end: seconds };
    const subtitles = timeSubtitles(section.subtitles, window).map((s) => ({
      ...s,
      from: f(t + s.start),
      to: Math.min(to, f(t + s.end)),
    }));
    t += seconds;
    return { section, from, frames: to - from, tail: 0, transitionFrames: f(section.transition.duration), subtitles };
  });

  sections.forEach((s, i) => {
    if (i === 0 || s.section.transition.type === "none") s.transitionFrames = 0;
    else s.transitionFrames = Math.min(s.transitionFrames, s.frames);
    if (i > 0) sections[i - 1].tail = s.transitionFrames;
  });
  return { sections, totalFrames: Math.max(1, f(t)), narration };
};

/** 時間指定のない字幕を、文字数の比率で window に割り振る */
const timeSubtitles = (subs: Subtitle[], window: { start: number; end: number }) => {
  const weight = (s: Subtitle) => Math.max(1, (s.en ?? s.ja ?? "").length);
  const total = subs.reduce((n, s) => n + (s.start === undefined ? weight(s) : 0), 0);
  let t = window.start;
  return subs.map((s) => {
    if (s.start !== undefined && s.end !== undefined) return { ...s, start: s.start, end: s.end };
    const start = t;
    t += ((window.end - window.start) * weight(s)) / total;
    return { ...s, start, end: t };
  });
};

/** BGMの音量。フェードと、ナレーション中の自動音量下げを含む */
export const bgmVolume = (frame: number, bgm: NonNullable<Project["bgm"]>, tl: Timeline) => {
  const ramp = (x: number, len: number) => (len <= 0 ? 1 : Math.min(1, Math.max(0, x / len)));
  const fade = Math.min(ramp(frame, f(bgm.fadeIn)), ramp(tl.totalFrames - 1 - frame, f(bgm.fadeOut)));
  // 0 = 通常, 1 = 下げきった状態。前後6フレームでなめらかに変える
  const RAMP = 6;
  let ducked = 0;
  for (const n of tl.narration) {
    const outside = Math.max(n.from - frame, frame - n.to, 0);
    ducked = Math.max(ducked, 1 - Math.min(1, outside / RAMP));
  }
  return bgm.volume * fade * (1 - ducked * (1 - bgm.duck));
};
