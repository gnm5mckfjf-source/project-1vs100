// 音声の長さから各場面の長さと字幕の出るタイミングを決める。
export const LEAD = 0.35; // 声が始まるまでの間(秒)
export const TAIL = 0.45; // 声が終わったあとの間(秒)
const MAX_EXTRA = 1.5; // targetSeconds に寄せるとき1場面に足す上限(秒)

/** voiceSeconds: 場面ごとの音声の長さ。音声がなければ null */
export const buildTimeline = (video, voiceSeconds) => {
  const base = video.scenes.map((s, i) => {
    const v = voiceSeconds[i];
    return Math.max(s.minSeconds, v === null ? s.seconds : LEAD + v + TAIL);
  });
  const total = base.reduce((a, b) => a + b, 0);
  const extra = Math.min(
    MAX_EXTRA,
    Math.max(0, ((video.targetSeconds ?? 0) - total) / base.length),
  );

  let from = 0;
  const scenes = video.scenes.map((s, i) => {
    const seconds = base[i] + extra;
    const start = from;
    from += seconds;
    return {
      from: start,
      seconds,
      subtitles: timeSubtitles(s.subtitles, voiceSeconds[i], seconds),
    };
  });
  return { scenes, totalSeconds: from };
};

const timeSubtitles = (subtitles, voice, sceneSeconds) => {
  const items = subtitles.map((s) => (typeof s === "string" ? { text: s } : s));
  const speech = voice ?? Math.max(0.5, sceneSeconds - LEAD - TAIL);
  const weight = items.map((s) => s.text.length + 8);
  const sum = weight.reduce((a, b) => a + b, 0);
  let used = 0;
  const starts = items.map((s, i) => {
    const auto = LEAD + (speech * used) / sum;
    used += weight[i];
    return s.at ?? auto;
  });
  return items.map((s, i) => ({
    text: s.text,
    from: starts[i],
    to: i + 1 < items.length ? starts[i + 1] : sceneSeconds,
  }));
};
