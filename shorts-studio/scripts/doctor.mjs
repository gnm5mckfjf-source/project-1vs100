// PC環境の確認（何も変更しない）。npm install の前でも動く
import { existsSync, statfsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let ng = 0;
const show = (state, name, detail, fix) => {
  console.log(`${{ ok: "✅", warn: "⚠️ ", ng: "❌" }[state]} ${name}: ${detail}`);
  if (state !== "ok" && fix) console.log(`     → ${fix}`);
  if (state === "ng") ng++;
};

console.log("\nPC環境の確認\n");
const os_ = { win32: "Windows", darwin: "macOS", linux: "Linux" }[process.platform] ?? process.platform;
show("ok", "OS", `${os_} ${os.release()} (${process.arch})`);

const node = Number(process.versions.node.split(".")[0]);
show(node >= 20 ? "ok" : "ng", "Node.js", process.version, "https://nodejs.org/ から LTS 版を入れ直してください");

const memory = os.totalmem() / 1024 ** 3;
show(memory >= 7 ? "ok" : "warn", "メモリ", `${memory.toFixed(0)} GB`, "8GB以上を推奨。書き出し中は他のアプリを閉じてください");

const disk = statfsSync(root);
const free = (disk.bavail * disk.bsize) / 1024 ** 3;
show(free >= 3 ? "ok" : "warn", "空き容量", `${free.toFixed(0)} GB`, "3GB以上空けてください");

const installed = existsSync(path.join(root, "node_modules", "@remotion", "cli"));
show(installed ? "ok" : "ng", "Remotion", installed ? "導入済み" : "まだ入っていません", "npm install を実行してください");

try {
  const res = await fetch(`${process.env.VOICEVOX_URL ?? "http://127.0.0.1:50021"}/version`, {
    signal: AbortSignal.timeout(3000),
  });
  show("ok", "VOICEVOX", `起動中 (${await res.json()})`);
} catch {
  show("warn", "VOICEVOX", "起動していません", "音声を作るときだけ必要です。https://voicevox.hiroshiba.jp/ から入れて起動してください");
}
console.log(ng ? "\n❌ の項目を直してから、もう一度 npm run doctor を実行してください\n" : "\n準備できています。次は npm run studio です\n");
process.exitCode = ng ? 1 : 0;
