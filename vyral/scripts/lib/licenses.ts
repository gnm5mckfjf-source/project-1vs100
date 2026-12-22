import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { z } from "zod";
import { ASSETS, ROOT } from "./paths";

// 素材の権利台帳（licenses.json）。キーは assets/ からの相対パス
export const STATUSES = ["confirmed", "unconfirmed", "rejected", "test"] as const;
const entry = z.strictObject({
  /** confirmed=公開可 / unconfirmed=未確認 / rejected=使用不可 / test=動作確認用の仮素材 */
  status: z.enum(STATUSES),
  sourceUrl: z.string().default(""),
  rightsHolder: z.string().default(""),
  license: z.string().default(""),
  /** 許諾メールの保存場所、規約のURLなど */
  evidence: z.string().default(""),
  checkedAt: z.string().default(""),
  sha256: z.string().default(""),
  note: z.string().default(""),
});
export type License = z.output<typeof entry>;
const ledger = z.record(z.string(), entry);

export const LEDGER = path.join(ROOT, "licenses.json");

export const readLedger = (): Record<string, License> =>
  existsSync(LEDGER) ? ledger.parse(JSON.parse(readFileSync(LEDGER, "utf8"))) : {};

export const writeLedger = (l: Record<string, License>) => {
  const sorted = Object.fromEntries(Object.entries(l).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(LEDGER, JSON.stringify(ledger.parse(sorted), null, 2) + "\n");
};

export const sha256 = async (src: string) => {
  const h = createHash("sha256");
  await pipeline(createReadStream(path.join(ASSETS, src)), h);
  return h.digest("hex");
};

/** 公開できない理由を返す。null なら公開してよい */
export const whyNotPublishable = (l: License | undefined, actualHash: string): string | null => {
  if (!l) return "権利台帳（licenses.json）に登録がありません";
  if (l.status === "unconfirmed") return "利用許諾が未確認です";
  if (l.status === "rejected") return "使用不可と記録されています";
  if (l.status === "test") return "動作確認用の仮素材です";
  const blank = (["sourceUrl", "license", "evidence", "checkedAt"] as const).filter((k) => !l[k].trim());
  if (blank.length) return `確認済みですが記録が足りません: ${blank.join(", ")}`;
  if (l.sha256 !== actualHash) return "確認後にファイルが差し替えられています。新しい素材の権利を確認し直してください";
  return null;
};
