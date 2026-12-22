import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { splitHighlight } from "../src/components/Highlighted";
import { projectSchema } from "../src/schema";
import { bgmVolume, buildTimeline } from "../src/timeline";

const load = (id: string) => JSON.parse(readFileSync(new URL(`../projects/${id}/project.json`, import.meta.url), "utf8"));
const make = (sections: unknown[], extra = {}) =>
  projectSchema.parse({ title: "t", header: { text: "t" }, sections, ...extra });
const rank = (extra = {}) => ({ type: "rank", rank: 1, duration: 5, ...extra });

test("video-001 は指示どおりの時間割で40秒", () => {
  const tl = buildTimeline(projectSchema.parse(load("video-001")), {});
  assert.deepEqual(tl.sections.map((s) => s.from / 30), [0, 3, 9, 15, 22, 30, 38]);
  assert.equal(tl.totalFrames, 1200);
});

test("auto はナレーションの長さに合い、後ろのセクションもずれる", () => {
  const tl = buildTimeline(make([rank({ duration: "auto", narration: { src: "a.mp3", at: 0.2 } }), rank()]), { "a.mp3": 3 });
  assert.equal(tl.sections[0].frames, 108); // 0.2 + 3 + 0.4秒
  assert.equal(tl.sections[1].from, 108);
  assert.deepEqual(tl.narration, [{ from: 6, to: 96 }]);
});

test("時間を省略した字幕はナレーション区間に文字数の比率で並ぶ", () => {
  const p = make([rank({ narration: { src: "a.mp3", at: 1 }, subtitles: [{ en: "aa" }, { en: "aaaa" }] })]);
  assert.deepEqual(
    buildTimeline(p, { "a.mp3": 3 }).sections[0].subtitles.map((s) => [s.from, s.to]),
    [[30, 60], [60, 120]],
  );
});

test("切り替えの間、前のセクションが残る", () => {
  const p = make([rank(), rank({ transition: { type: "zoom", duration: 0.5 } }), rank({ transition: { type: "none" } })]);
  assert.deepEqual(buildTimeline(p, {}).sections.map((s) => s.tail), [15, 0, 0]);
});

test("BGMはフェードし、ナレーション中は下がる", () => {
  const p = make([rank({ duration: 10, narration: { src: "a.mp3", at: 4 } })], { bgm: { src: "b.mp3", volume: 0.5, fadeIn: 1, fadeOut: 1, duck: 0.4 } });
  const tl = buildTimeline(p, { "a.mp3": 2 });
  const v = (f: number) => Number(bgmVolume(f, p.bgm!, tl).toFixed(3));
  assert.deepEqual([v(0), v(15), v(60), v(150), v(240), v(299)], [0, 0.25, 0.5, 0.2, 0.5, 0]);
});

test("設定の書き間違いとURL直接指定を拒否する", () => {
  assert.throws(() => make([rank({ durration: 3 })]));
  for (const src of ["https://example.com/a.mp4", "../a.mp4", "/a.mp4"]) assert.throws(() => make([rank({ clips: [{ src }] })]));
});

test("強調する単語を分割する", () => {
  assert.deepEqual(splitHighlight("Then CHAOS (now)", ["chaos", "(now)"]).filter((x) => x.hit).map((x) => x.text), ["CHAOS", "(now)"]);
});
