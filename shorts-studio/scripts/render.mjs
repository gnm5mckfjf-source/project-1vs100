// 動画をMP4に書き出す。同じ名前のファイルがあれば番号を付け、上書きしない
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fail, inspect, pickVideo, ROOT } from "./lib.mjs";

const id = pickVideo();
if (inspect(id)) fail("❌ の項目を直してから、もう一度実行してください");

let name = `${id}.mp4`;
for (let n = 2; existsSync(path.join(ROOT, "out", name)); n++) name = `${id}-${n}.mp4`;
console.log(`\n🎬 out/${name} に書き出します（数分かかります）\n`);

const cli = path.join(ROOT, "node_modules", "@remotion", "cli", "remotion-cli.js");
if (!existsSync(cli)) fail("先に npm install を実行してください");
spawn(process.execPath, [cli, "render", id, path.join("out", name), ...process.argv.slice(3)], {
  cwd: ROOT,
  stdio: "inherit",
}).on("exit", (code) => {
  if (code === 0) console.log(`\n✅ 完成: ${path.join(ROOT, "out", name)}\n`);
  process.exitCode = code ?? 1;
});
