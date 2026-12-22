import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const ASSETS = path.join(ROOT, "assets");
export const PROJECTS = path.join(ROOT, "projects");
export const OUTPUT = path.join(ROOT, "output/rendered-videos");

/** エラーを読みやすく表示して終了する */
export const main = (fn: () => Promise<void>) =>
  fn().catch((e) => {
    console.error(`\n✖ ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  });
