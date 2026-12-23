// 次の動画用のフォルダを作る。同じ名前があれば何もしない
import { cpSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fail, ROOT, VIDEOS } from "./lib.mjs";

const id = process.argv[2];
if (!id || !/^[a-zA-Z0-9-]+$/.test(id)) {
  fail("半角の英数字とハイフンで名前を付けてください。例: npm run new blue-whale");
}
const dir = path.join(VIDEOS, id);
if (existsSync(dir)) fail(`「${id}」はすでにあります。別の名前にしてください`);

for (const folder of ["images", "voice", "audio"]) mkdirSync(path.join(dir, folder), { recursive: true });
cpSync(path.join(ROOT, "template", "video.json"), path.join(dir, "video.json"));
// 音楽と効果音は、差し替えるまで最初の動画のものを使えるようにしておく
const sample = path.join(VIDEOS, "giant-squid", "audio");
if (existsSync(sample)) cpSync(sample, path.join(dir, "audio"), { recursive: true });

console.log(`
✅ public/videos/${id}/ を作りました

  1. video.json の narration（日本語原稿）と subtitles（英語字幕）を書く
  2. images/ に subject.png（背景が透明な主役の画像）を入れる
  3. VOICEVOX を起動して  npm run voice ${id}
  4. npm run studio で確認し、npm run render ${id} で書き出す
`);
