import { writeFileSync } from "node:fs";
import path from "node:path";
import { readLedger, sha256, writeLedger } from "./lib/licenses";
import { exec } from "./lib/media";
import { ASSETS, main } from "./lib/paths";

// 動作確認用の素材をすべて自前で合成する（外部素材は使わない）。
// ナレーションは FFmpeg の flite（男性音声 rms）を使うため、flite 入りの FFmpeg が必要。
const RATE = 44100;
const out = (p: string) => path.join(ASSETS, p);

// 毎回同じ結果になるよう、乱数は種を固定する
let seed = 1;
const noise = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed / 2147483647) * 2 - 1;
};

const writeWav = (file: string, seconds: number, sample: (t: number, i: number) => number) => {
  const n = Math.round(seconds * RATE);
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample(i / RATE, i))) * 32767), 44 + i * 2);
  writeFileSync(file, b);
};
const TAU = Math.PI * 2;

const soundEffects = () => {
  // 切り替え：風切り音
  let low = 0;
  writeWav(out("sound-effects/vyral-whoosh.wav"), 0.45, (t) => {
    const env = Math.sin((Math.PI * t) / 0.45) ** 2;
    low += (0.05 + 0.35 * env) * (noise() - low);
    return low * env * 0.9;
  });
  const impact = (len: number, base: number, ring: number) => (t: number) => {
    const phase = TAU * (base * t + (110 / 30) * (1 - Math.exp(-30 * t)));
    const body = Math.sin(phase) * Math.exp(-t * (4.5 / len));
    const click = noise() * Math.exp(-t * 90) * 0.5;
    const bell = ring * (Math.sin(TAU * 880 * t) + 0.6 * Math.sin(TAU * 1318.5 * t)) * Math.exp(-t * 5);
    return (body * 0.75 + click + bell) * Math.min(1, (len - t) * 20);
  };
  writeWav(out("sound-effects/vyral-impact.wav"), 0.6, impact(0.6, 48, 0));
  writeWav(out("sound-effects/vyral-champion.wav"), 1.6, impact(1.6, 42, 0.14));
};

const music = async () => {
  // 100BPM・20小節（48秒）のシンプルなビート
  const beat = 0.6;
  const roots = [55, 55, 43.65, 49]; // A, A, F, G
  const tmp = out("music/.beat.wav");
  let hp = 0;
  writeWav(tmp, beat * 4 * 20, (t) => {
    const bar = Math.floor(t / (beat * 4));
    const root = roots[bar % 4];
    const tb = t % beat;
    const b = Math.floor(t / beat) % 4;
    const kick = Math.sin(TAU * (46 * tb + 4 * (1 - Math.exp(-28 * tb)))) * Math.exp(-tb * 9);
    const n = noise();
    const bright = n - hp;
    hp = n;
    const clap = b % 2 === 1 ? n * Math.exp(-tb * 22) * 0.35 : 0;
    const th = t % (beat / 2);
    const hat = bright * Math.exp(-th * 60) * 0.12;
    const step = t % (beat / 2);
    const bass = Math.tanh(2.2 * Math.sin(TAU * root * t)) * Math.exp(-step * 3) * 0.32;
    const minor = root === 55 ? 1.189 : 1.26;
    const pad = [2, 2 * minor, 3].reduce((s, r) => s + Math.sin(TAU * root * 2 * r * t), 0) * 0.035;
    return (kick * 0.55 + clap + hat + bass + pad) * 0.7;
  });
  await exec("ffmpeg", ["-y", "-v", "error", "-i", tmp, "-c:a", "aac", "-b:a", "160k", out("music/vyral-beat.m4a")]);
  (await import("node:fs")).rmSync(tmp);
};

const NARRATION: Record<string, string> = {
  opening: "Top five funniest Speed moments.",
  "rank-5": "Number five. We start with pure chaos. Watch his face right here.",
  "rank-4": "Number four. Nobody in the room saw this one coming.",
  "rank-3": "Number three. It looks normal at first. Then everything goes wrong.",
  "rank-2": "Number two. This reaction broke the internet. Wait for the very end.",
  "rank-1": "And number one. The funniest moment of all time. You have to see this twice.",
  ending: "Which one was the funniest?",
};
const narration = () =>
  Promise.all(
    Object.entries(NARRATION).map(([name, text]) =>
      exec("ffmpeg", [
        "-y", "-v", "error", "-f", "lavfi", "-i", `flite=voice=rms:text='${text}'`,
        "-af", "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-2",
        "-ar", "44100", "-c:a", "aac", "-b:a", "128k", out(`audio/test/${name}.m4a`),
      ]),
    ),
  );

const CLIPS = [
  { name: "clip-5", size: "1280x720", colors: ["0x10243f", "0x2f6fb0"] },
  { name: "clip-4", size: "1280x720", colors: ["0x2a1038", "0x9a3fb5"] },
  { name: "clip-3", size: "720x1280", colors: ["0x0f2e22", "0x2f9e6e"] }, // 縦動画
  { name: "clip-2", size: "1280x720", colors: ["0x3a1d08", "0xd07a1f"] },
  { name: "clip-1", size: "1280x720", colors: ["0x3a0a0a", "0xd02a2a"] },
];
const clips = () =>
  Promise.all(
    CLIPS.map(({ name, size, colors }) => {
      const font = out("fonts/anton-latin-400-normal.woff2").replace(/([:\\'])/g, "\\$1");
      const text = (t: string, s: number, y: string, x = "(w-tw)/2") =>
        `drawtext=fontfile='${font}':text='${t}':fontsize=${s}:fontcolor=white@0.9:x=${x}:y=${y}`;
      return exec("ffmpeg", [
        "-y", "-v", "error",
        "-f", "lavfi", "-i", `gradients=s=${size}:r=30:d=12:c0=${colors[0]}:c1=${colors[1]}:nb_colors=2:speed=0.02:seed=1`,
        "-f", "lavfi", "-i", "sine=frequency=330:duration=12:sample_rate=44100",
        "-vf", [
          text("TEST FOOTAGE", 84, "(h-th)/2-30", "(w-tw)/2+60*sin(t*2)"),
          text(`${name.toUpperCase()}  %{pts\\:hms}`, 40, "(h-th)/2+70"),
        ].join(","),
        "-af", "volume=0.05", "-c:v", "libx264", "-crf", "24", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "64k",
        "-shortest", out(`videos/test/${name}.mp4`),
      ]);
    }),
  );

main(async () => {
  soundEffects();
  await Promise.all([music(), narration(), clips()]);

  const ledger = readLedger();
  const add = async (src: string, e: { status: "confirmed" | "test"; sourceUrl: string; license: string; evidence: string; rightsHolder: string; note?: string }) => {
    ledger[src] = { note: "", ...e, checkedAt: new Date().toISOString().slice(0, 10), sha256: await sha256(src) };
  };
  const own = { sourceUrl: "scripts/make-test-assets.ts", rightsHolder: "VYRAL", license: "自作（計算で合成した音）", evidence: "scripts/make-test-assets.ts" };
  for (const f of ["music/vyral-beat.m4a", ...["whoosh", "impact", "champion"].map((x) => `sound-effects/vyral-${x}.wav`)]) {
    await add(f, { status: "confirmed", ...own });
  }
  for (const f of [...CLIPS.map((c) => `videos/test/${c.name}.mp4`), ...Object.keys(NARRATION).map((n) => `audio/test/${n}.m4a`)]) {
    await add(f, { status: "test", ...own, license: "動作確認用", note: "本番では差し替える" });
  }
  const ofl = "SIL Open Font License 1.1";
  await add("fonts/anton-latin-400-normal.woff2", { status: "confirmed", sourceUrl: "https://fonts.google.com/specimen/Anton", rightsHolder: "The Anton Project Authors", license: ofl, evidence: "assets/fonts/Anton-LICENSE.txt" });
  for (const s of ["latin", "japanese"]) {
    await add(`fonts/noto-sans-jp-${s}-900-normal.woff2`, { status: "confirmed", sourceUrl: "https://fonts.google.com/noto/specimen/Noto+Sans+JP", rightsHolder: "Google / Adobe", license: ofl, evidence: "assets/fonts/NotoSansJP-LICENSE.txt" });
  }
  writeLedger(ledger);
  console.log("✔ テスト素材を作成しました");
});
