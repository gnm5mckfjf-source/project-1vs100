// 素材ファイルを名前から探す共通ルール。
// 「squid」と書けば squid.png / squid.jpg / squid.svg などが見つかります。
const IMAGE = ["png", "webp", "jpg", "jpeg", "avif", "svg"]; // 左ほど優先
const AUDIO = ["wav", "mp3", "m4a", "aac", "ogg"];

const split = (name) => {
  const dot = name.lastIndexOf(".");
  return dot < 0
    ? [name, ""]
    : [name.slice(0, dot), name.slice(dot + 1).toLowerCase()];
};
const same = (a, b) =>
  a.normalize("NFC").toLowerCase() === b.normalize("NFC").toLowerCase();

const find = (files, wanted, extensions) => {
  const exact = files.find((f) => same(f, wanted));
  if (exact) return exact;
  for (const ext of extensions) {
    const hit = files.find((f) => {
      const [stem, e] = split(f);
      return e === ext && same(stem, wanted);
    });
    if (hit) return hit;
  }
  return null;
};

export const findImage = (files, name) => find(files, name, IMAGE);
export const findAudio = (files, name) => find(files, name, AUDIO);

/** 先頭の番号が場面番号と一致する音声。例: 01.wav / 001_ずんだもん（ノーマル）_….wav */
export const voiceCandidates = (files, index) =>
  files.filter((f) => {
    const [stem, ext] = split(f);
    const m = /^(\d+)(?!\d)/.exec(stem);
    return AUDIO.includes(ext) && m !== null && Number(m[1]) === index + 1;
  });

export const findVoice = (files, scene, index) =>
  scene.voice
    ? findAudio(files, scene.voice)
    : (voiceCandidates(files, index).sort()[0] ?? null);
