import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findAudio, findImage, findVoice, voiceCandidates } from "../src/lib/assets.mjs";
import { beatsToSeconds, endingSeconds, formatIssues, videoSchema } from "../src/lib/schema.mjs";
import { buildTimeline } from "../src/lib/timeline.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const VIDEOS = path.join(ROOT, "public", "videos");

export const fail = (message) => {
  console.error(`\n❌ ${message}\n`);
  process.exit(1);
};

export const listVideos = () =>
  existsSync(VIDEOS)
    ? readdirSync(VIDEOS).filter((d) => existsSync(path.join(VIDEOS, d, "video.json")))
    : [];

/** コマンドの引数から動画名を決める。1本しかなければ省略できる */
export const pickVideo = () => {
  const ids = listVideos();
  const id = process.argv[2] ?? (ids.length === 1 ? ids[0] : undefined);
  if (!id) {
    const command = path.basename(process.argv[1], ".mjs");
    fail(`動画の名前を付けてください。例: npm run ${command} ${ids[0] ?? "giant-squid"}\n   今ある動画: ${ids.join(", ") || "なし"}`);
  }
  if (!ids.includes(id)) fail(`「${id}」が見つかりません。今ある動画: ${ids.join(", ") || "なし"}`);
  return id;
};

export const readVideo = (id) => {
  let json;
  try {
    // メモ帳などが先頭に付ける目印(BOM)は取り除く
    json = JSON.parse(readFileSync(path.join(VIDEOS, id, "video.json"), "utf8").replace(/^\uFEFF/, ""));
  } catch (e) {
    fail(`video.json の書式が壊れています（カンマや " の抜けなど）\n   ${e.message}`);
  }
  const parsed = videoSchema.safeParse(json);
  if (!parsed.success) fail(`video.json に間違いがあります\n   ${formatIssues(parsed.error).join("\n   ")}`);
  return beatsToSeconds(parsed.data);
};

export const listFiles = (id, folder) => filesIn(path.join(VIDEOS, id, folder));

const filesIn = (dir) => {
  return existsSync(dir)
    ? readdirSync(dir).filter((f) => !f.startsWith(".") && statSync(path.join(dir, f)).isFile())
    : [];
};

/** WAVの長さ(秒)。WAVとして読めなければ null */
export const wavSeconds = (file) => {
  const b = readFileSync(file);
  if (b.length < 12 || b.toString("latin1", 0, 4) !== "RIFF" || b.toString("latin1", 8, 12) !== "WAVE") return null;
  let bytesPerSecond = 0;
  for (let p = 12; p + 8 <= b.length; ) {
    const id = b.toString("latin1", p, p + 4);
    const size = b.readUInt32LE(p + 4);
    if (id === "fmt ") bytesPerSecond = b.readUInt32LE(p + 16);
    if (id === "data") return bytesPerSecond ? Math.min(size, b.length - p - 8) / bytesPerSecond : null;
    p += 8 + size + (size % 2);
  }
  return null;
};

/** 素材の過不足を調べて表示し、エラーの数を返す */
export const inspect = (id) => {
  const video = readVideo(id);
  const images = listFiles(id, "images");
  const voices = listFiles(id, "voice");
  const audio = listFiles(id, "audio");
  const errors = [];
  const notes = [];

  const ids = video.scenes.map((s) => s.id);
  for (const dup of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) {
    errors.push(`場面の id「${dup}」が重複しています`);
  }

  const seconds = video.scenes.map((s, i) => {
    const where = `場面${i + 1}（${s.id}）`;
    for (const l of s.layers) {
      if (!findImage(images, l.image)) errors.push(`${where}: images/ に「${l.image}」がありません`);
    }
    for (const x of s.sfx) {
      if (!findAudio(audio, x.file)) notes.push(`${where}: audio/ に効果音「${x.file}」がないため鳴りません`);
    }
    const found = voiceCandidates(voices, i);
    if (!s.voice && found.length > 1) {
      errors.push(`${where}: 同じ番号の音声が複数あります（${found.join(", ")}）。1つだけ残してください`);
    }
    const voice = findVoice(voices, s, i);
    if (!voice) {
      if (s.voice) errors.push(`${where}: voice/ に「${s.voice}」がありません`);
      else if (s.narration) notes.push(`${where}: 音声がないため ${s.seconds} 秒の無音になります`);
      return null;
    }
    const length = wavSeconds(path.join(VIDEOS, id, "voice", voice));
    if (length === null) {
      if (voice.toLowerCase().endsWith(".wav")) errors.push(`${where}: ${voice} をWAVとして読めません`);
      else notes.push(`${where}: ${voice} はWAVではないため、下の合計時間は目安です`);
    }
    return length;
  });
  if (!findAudio(audio, video.bgm.file)) notes.push(`audio/ に「${video.bgm.file}」がないためBGMなしになります`);

  if (video.ending?.enabled) {
    const brand = filesIn(path.join(ROOT, "public", "brand"));
    for (const k of ["mascot", "logo"]) {
      if (!findImage(brand, video.ending[k])) errors.push(`エンディング: public/brand/ に「${video.ending[k]}」がありません`);
    }
    if (!findAudio(brand, video.ending.bgm)) notes.push(`エンディング: public/brand/ に「${video.ending.bgm}」がないため無音になります`);
  }

  const { scenes, totalSeconds: main } = buildTimeline(video, seconds);
  const totalSeconds = main + endingSeconds(video);
  console.log(`\n■ ${id}: 合計 ${totalSeconds.toFixed(1)} 秒`);
  scenes.forEach((s, i) => {
    const voice = seconds[i] === null ? "音声なし" : `音声 ${seconds[i].toFixed(1)}秒`;
    console.log(`  ${String(i + 1).padStart(2)}. ${s.from.toFixed(1).padStart(5)}秒〜  ${video.scenes[i].id}（${voice}）`);
  });
  if (video.ending?.enabled) console.log(`  ＋. ${main.toFixed(1).padStart(5)}秒〜  エンディング（${endingSeconds(video).toFixed(1)}秒）`);
  if (totalSeconds > 60) notes.push(`60秒を超えています（${totalSeconds.toFixed(1)}秒）。約45秒にするなら原稿を短くしてください`);
  for (const n of notes) console.log(`⚠️  ${n}`);
  for (const e of errors) console.log(`❌ ${e}`);
  if (!errors.length && !notes.length) console.log("✅ 素材はすべてそろっています");
  return errors.length;
};
