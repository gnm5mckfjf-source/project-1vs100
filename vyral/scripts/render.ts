import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { mkdirSync, rmSync } from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { FPS, HEIGHT, WIDTH } from "../src/schema";
import { inspect, printReport } from "./lib/inspect";
import { exec, probe } from "./lib/media";
import { ASSETS, main, OUTPUT, ROOT } from "./lib/paths";

// 使い方: npm run render video-001（公開用） / npm run draft video-001（確認用）
// 一部だけ確認: npm run draft video-001 -- --range 9-15（秒）
main(async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { draft: { type: "boolean", default: false }, range: { type: "string" } },
  });
  const { draft } = values;
  const id = positionals[0];
  const range = values.range?.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/)?.slice(1).map(Number);
  if (values.range && (!draft || !range || range[1] <= range[0])) {
    throw new Error("--range は確認用(draft)専用です。秒で指定してください（例: --range 9-15）");
  }
  if (!id) throw new Error("プロジェクト名を指定してください（例: npm run draft video-001）");

  const report = await inspect(id);
  printReport(report);
  if (report.errors.length) throw new Error("設定の誤りを直してから、もう一度実行してください");
  if (!draft && (report.missing.length || report.rights.length)) {
    throw new Error(`素材の不足または権利未確認のため、公開用の書き出しを中止しました。確認用なら: npm run draft ${id}`);
  }

  const started = Date.now();
  console.log("\n準備中...");
  const serveUrl = await bundle({
    entryPoint: path.join(ROOT, "src/index.ts"),
    publicDir: ASSETS,
    // 大きな動画素材を毎回コピーしない（Windowsは権限が必要なためコピーする）
    symlinkPublicDir: process.platform !== "win32",
  });
  const browserExecutable = process.env.REMOTION_BROWSER ?? null;
  const inputProps = { publish: !draft };
  const composition = await selectComposition({ serveUrl, id, inputProps, browserExecutable, logLevel: "error" });

  const total = composition.durationInFrames;
  const frames: [number, number] = range
    ? [Math.round(range[0] * FPS), Math.min(total, Math.round(range[1] * FPS)) - 1]
    : [0, total - 1];
  if (frames[1] < frames[0]) throw new Error(`--range が動画の長さ(${(total / FPS).toFixed(1)}秒)を超えています`);

  mkdirSync(OUTPUT, { recursive: true });
  const out = path.join(OUTPUT, `${id}${draft ? ".draft" : ""}${range ? `.${range.join("-")}s` : ""}.mp4`);
  const raw = path.join(OUTPUT, `.${id}.raw.mp4`);
  let shown = -1;
  try {
    await renderMedia({
      serveUrl, composition, inputProps, browserExecutable,
      codec: "h264", crf: 18, pixelFormat: "yuv420p", imageFormat: "jpeg", jpegQuality: 95, colorSpace: "bt709",
      audioCodec: "aac", audioBitrate: "320k", enforceAudioTrack: true,
      frameRange: frames, logLevel: "error",
      // 1コアは残して、書き出し中もPCを使えるようにする
      concurrency: Math.max(1, availableParallelism() - 1),
      outputLocation: raw,
      onProgress: ({ progress }) => {
        const pct = Math.floor(progress * 10) * 10;
        if (pct > shown) console.log(`書き出し ${(shown = pct)}%`);
      },
    });
    await normalizeLoudness(raw, out);
  } finally {
    rmSync(raw, { force: true });
    if (serveUrl.startsWith("/") || /^[A-Z]:/i.test(serveUrl)) rmSync(serveUrl, { recursive: true, force: true });
  }
  await verify(out, (frames[1] - frames[0] + 1) / FPS);
  console.log(`\n✔ 完成（${Math.round((Date.now() - started) / 1000)}秒）: ${path.relative(process.cwd(), out)}`);
});

/** 音量をSNS向けの目安（-14 LUFS）にそろえる。映像は再圧縮しない */
const normalizeLoudness = async (input: string, output: string) => {
  const target = "I=-14:TP=-1.5:LRA=11";
  const { stderr } = await exec("ffmpeg", ["-hide_banner", "-i", input, "-vn", "-af", `loudnorm=${target}:print_format=json`, "-f", "null", "-"]);
  const m = JSON.parse(stderr.slice(stderr.lastIndexOf("{"), stderr.lastIndexOf("}") + 1));
  // 無音の動画は測定値が -inf になるため、そのまま使う
  const filter = Number.isFinite(Number(m.input_i))
    ? ["-af", `loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`]
    : [];
  await exec("ffmpeg", ["-y", "-v", "error", "-i", input, "-c:v", "copy", ...filter, "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-movflags", "+faststart", output]);
};

const verify = async (file: string, seconds: number) => {
  const { video: v, audio: a, duration } = await probe(file);
  const checks: [string, boolean][] = [
    [`${v?.width}×${v?.height}`, v?.width === WIDTH && v.height === HEIGHT],
    [`${v?.fps}fps`, v?.fps === FPS],
    [`${v?.codec} / ${v?.pixFmt}`, v?.codec === "h264" && v.pixFmt === "yuv420p"],
    [`音声 ${a?.codec} ${a?.sampleRate}Hz`, a?.codec === "aac"],
    [`${duration.toFixed(2)}秒`, Math.abs(duration - seconds) < 0.15],
  ];
  console.log(`規格チェック: ${checks.map(([t, ok]) => `${ok ? "✔" : "✖"} ${t}`).join("  ")}`);
  if (checks.some(([, ok]) => !ok)) throw new Error("書き出した動画が規格と違います");
};
