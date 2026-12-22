import { existsSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { readLedger, sha256, STATUSES, whyNotPublishable, writeLedger, type License } from "./lib/licenses";
import { ASSETS, main } from "./lib/paths";

const USAGE = `使い方:
  一覧:   npm run license
  登録:   npm run license -- videos/clip.mp4 --status confirmed --url "https://..." --holder "権利者" --license "許諾の内容" --evidence "許諾メールの保存場所など"
  status: ${STATUSES.join(" / ")}`;

main(async () => {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      status: { type: "string" }, url: { type: "string" }, holder: { type: "string" },
      license: { type: "string" }, evidence: { type: "string" }, note: { type: "string" },
    },
  });
  const ledger = readLedger();
  const src = positionals[0]?.replace(/^(\.\/)?assets\//, "");
  if (!src) {
    for (const [name, l] of Object.entries(ledger)) {
      const reason = existsSync(path.join(ASSETS, name)) ? whyNotPublishable(l, await sha256(name)) : "ファイルがありません";
      console.log(`${reason ? "✖ 公開不可" : "✔ 公開可  "}  ${name}${reason ? `  … ${reason}` : ""}`);
    }
    console.log(`\n${USAGE}`);
    return;
  }
  if (!existsSync(path.join(ASSETS, src))) throw new Error(`assets/${src} がありません`);
  if (!v.status || !(STATUSES as readonly string[]).includes(v.status)) throw new Error(`--status を指定してください\n${USAGE}`);
  // 前回の記録は引き継がない。差し替えた素材に古い許諾情報が残るのを防ぐ
  const entry: License = {
    status: v.status as License["status"],
    sourceUrl: v.url ?? "", rightsHolder: v.holder ?? "", license: v.license ?? "",
    evidence: v.evidence ?? "", note: v.note ?? "",
    checkedAt: new Date().toISOString().slice(0, 10),
    sha256: await sha256(src),
  };
  if (entry.status === "confirmed") {
    const reason = whyNotPublishable(entry, entry.sha256);
    if (reason) throw new Error(`${reason}\n--url --license --evidence は必須です`);
  }
  ledger[src] = entry;
  writeLedger(ledger);
  console.log(`✔ 登録しました: ${src}（${entry.status}）`);
});
