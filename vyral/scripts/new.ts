import { cpSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { main, PROJECTS } from "./lib/paths";

// 使い方: npm run new video-003 [コピー元（省略時 video-001）]
main(async () => {
  const [id, from = "video-001"] = process.argv.slice(2);
  if (!id || !/^[a-zA-Z0-9-]+$/.test(id)) throw new Error("半角英数字とハイフンで名前を指定してください（例: npm run new video-003）");
  const source = path.join(PROJECTS, from, "project.json");
  const dest = path.join(PROJECTS, id);
  if (!existsSync(source)) throw new Error(`コピー元 projects/${from} がありません`);
  if (existsSync(dest)) throw new Error(`projects/${id} はすでにあります`);
  mkdirSync(dest);
  cpSync(source, path.join(dest, "project.json"));
  console.log(`✔ projects/${id}/project.json を作りました。編集後に npm run draft ${id} で確認できます`);
});
