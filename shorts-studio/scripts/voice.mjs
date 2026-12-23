// 起動中の VOICEVOX に原稿(narration)を読ませ、voice/01.wav, 02.wav … を作る。
// すでに音声がある場面は飛ばす（上書きしない）
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, inspect, listFiles, pickVideo, readVideo, VIDEOS } from "./lib.mjs";
import { findVoice } from "../src/lib/assets.mjs";

const HOST = process.env.VOICEVOX_URL ?? "http://127.0.0.1:50021";
const id = pickVideo();
const video = readVideo(id);
const { speaker, speed, pitch, intonation } = video.voice;

const call = async (url, options) => {
  const res = await fetch(HOST + url, options);
  if (!res.ok) fail(`VOICEVOX がエラーを返しました（${res.status}）: ${(await res.text()).slice(0, 300)}`);
  return res;
};

let speakers;
try {
  speakers = await (await fetch(`${HOST}/speakers`)).json();
} catch {
  fail("VOICEVOX につながりません。VOICEVOX を起動したまま、もう一度実行してください");
}
const styles = speakers.flatMap((s) => s.styles.map((x) => ({ id: x.id, name: s.name, style: x.name })));
const voice = styles.find((s) => s.id === speaker);
if (!voice) {
  fail(`話者番号 ${speaker} が見つかりません。使える番号:\n${styles.map((s) => `   ${s.id}: ${s.name}（${s.style}）`).join("\n")}`);
}
console.log(`\n🎙  ${voice.name}（${voice.style}）で音声を作ります`);

const dir = path.join(VIDEOS, id, "voice");
mkdirSync(dir, { recursive: true });
const existing = listFiles(id, "voice");
for (const [i, scene] of video.scenes.entries()) {
  const file = `${String(i + 1).padStart(2, "0")}.wav`;
  const found = findVoice(existing, scene, i);
  if (found) {
    console.log(`  ${file}: 「${found}」があるので飛ばします`);
    continue;
  }
  if (scene.voice || !scene.narration.trim()) {
    console.log(`  ${file}: ${scene.voice ? `voice に「${scene.voice}」が指定済み` : "原稿がない"}ので飛ばします`);
    continue;
  }
  const query = await (
    await call(`/audio_query?speaker=${speaker}&text=${encodeURIComponent(scene.narration)}`, { method: "POST" })
  ).json();
  Object.assign(query, { speedScale: speed, pitchScale: pitch, intonationScale: intonation, outputSamplingRate: 48000 });
  const wav = await call(`/synthesis?speaker=${speaker}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(query),
  });
  writeFileSync(path.join(dir, file), Buffer.from(await wav.arrayBuffer()), { flag: "wx" });
  console.log(`  ${file}: 作成しました`);
}
if (!video.credit.includes(voice.name)) {
  console.log(`⚠️  video.json の credit と動画の説明欄に「VOICEVOX:${voice.name}」と入れてください`);
}
process.exitCode = inspect(id) ? 1 : 0;
