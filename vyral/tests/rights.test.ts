import assert from "node:assert/strict";
import { test } from "node:test";
import { inspect } from "../scripts/lib/inspect";
import { whyNotPublishable, type License } from "../scripts/lib/licenses";

const ok: License = { status: "confirmed", sourceUrl: "u", rightsHolder: "", license: "l", evidence: "e", checkedAt: "2026-01-01", sha256: "h", note: "" };

test("記録がそろった確認済み素材だけが公開できる", () => {
  assert.equal(whyNotPublishable(ok, "h"), null);
  assert.match(whyNotPublishable(undefined, "h")!, /登録がありません/);
  for (const status of ["unconfirmed", "rejected", "test"] as const) assert.ok(whyNotPublishable({ ...ok, status }, "h"));
  assert.match(whyNotPublishable({ ...ok, evidence: " " }, "h")!, /evidence/);
});

test("確認後に差し替えられた素材は公開できない", () => {
  assert.match(whyNotPublishable(ok, "other")!, /差し替え/);
});

test("サンプルは不足なし・仮素材のため公開不可", async () => {
  for (const id of ["video-001", "video-002"]) {
    const r = await inspect(id);
    assert.deepEqual([r.errors, r.missing, r.warnings.filter((w) => !/目安/.test(w))], [[], [], []]);
    assert.ok(r.rights.length > 0);
  }
});
