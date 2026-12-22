import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { isImage, listAssets, projectSchema, sectionName, FPS, type Project } from "../../src/schema";
import { buildTimeline, type Timeline } from "../../src/timeline";
import { readLedger, sha256, whyNotPublishable } from "./licenses";
import { probe, type MediaInfo } from "./media";
import { ASSETS, PROJECTS } from "./paths";

export type Report = {
  id: string;
  /** 設定の誤り。どの書き出しもできない */
  errors: string[];
  /** 不足素材。DRAFTなら仮画像で書き出せる */
  missing: string[];
  /** 権利が理由で公開できない素材 */
  rights: string[];
  warnings: string[];
  project?: Project;
  timeline?: Timeline;
};

export const projectIds = () =>
  readdirSync(PROJECTS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(path.join(PROJECTS, d.name, "project.json")))
    .map((d) => d.name)
    .sort();

export const inspect = async (id: string): Promise<Report> => {
  const r: Report = { id, errors: [], missing: [], rights: [], warnings: [] };
  const file = path.join(PROJECTS, id, "project.json");
  if (!/^[a-zA-Z0-9-]+$/.test(id)) {
    r.errors.push("プロジェクト名は半角英数字とハイフンだけにしてください");
    return r;
  }
  if (!existsSync(file)) {
    r.errors.push(`projects/${id}/project.json がありません（あるもの: ${projectIds().join(", ") || "なし"}）`);
    return r;
  }
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    r.errors.push(`JSONの書き方に誤りがあります: ${(e as Error).message}`);
    return r;
  }
  const parsed = projectSchema.safeParse(json);
  if (!parsed.success) {
    r.errors.push(...parsed.error.issues.map((i) => `${i.path.join(".") || "全体"}: ${i.message}`));
    return r;
  }
  const project = (r.project = parsed.data);

  const usage = new Map<string, string[]>();
  for (const a of listAssets(project)) usage.set(a.src, [...(usage.get(a.src) ?? []), a.usedBy]);
  const ledger = readLedger();
  const info: Record<string, MediaInfo> = {};
  await Promise.all(
    [...usage].map(async ([src, usedBy]) => {
      const label = `assets/${src}（${usedBy.join("、")}）`;
      if (!existsSync(path.join(ASSETS, src))) {
        r.missing.push(label);
        return;
      }
      const reason = whyNotPublishable(ledger[src], await sha256(src));
      if (reason) r.rights.push(`${label}: ${reason}`);
      if (src.startsWith("fonts/") || isImage(src)) return;
      try {
        info[src] = await probe(path.join(ASSETS, src));
      } catch (e) {
        if (/見つかりません/.test((e as Error).message)) throw e;
        r.errors.push(`${label}: 動画・音声として読み込めません。ファイルが壊れている可能性があります`);
      }
    }),
  );
  r.missing.sort();
  r.rights.sort();

  const tl = (r.timeline = buildTimeline(
    project,
    Object.fromEntries(Object.entries(info).map(([k, v]) => [k, v.duration])),
  ));
  checkTiming(project, tl, info, r);
  return r;
};

/** 時間に関する食い違いを探す */
export const checkTiming = (project: Project, tl: Timeline, info: Record<string, MediaInfo>, r: Report) => {
  const total = tl.totalFrames / FPS;
  if (total < 30 || total > 60) r.warnings.push(`動画の長さが ${total.toFixed(1)}秒です（目安は30〜60秒）`);
  for (const { section, frames, tail, subtitles } of tl.sections) {
    const name = sectionName(section);
    const length = frames / FPS;
    if (section.type === "rank" && section.clips.length === 0) r.warnings.push(`${name}: 映像が設定されていません`);
    for (const c of section.clips) {
      if (c.at >= length) r.errors.push(`${name}: ${c.src} の開始(${c.at}秒)がセクションの長さ(${length.toFixed(1)}秒)を超えています`);
      const media = info[c.src];
      if (!media || isImage(c.src)) continue;
      if (!media.video) {
        r.errors.push(`${name}: ${c.src} に映像が入っていません`);
        continue;
      }
      const toEnd = c.duration === undefined || c.at + c.duration >= length;
      const shown = toEnd ? length - c.at + tail / FPS : c.duration!;
      const need = c.trimStart + shown * c.speed;
      if (need > media.duration + 0.1) {
        r.warnings.push(
          `${name}: ${c.src} の長さが足りません（必要 ${need.toFixed(1)}秒 / 実際 ${media.duration.toFixed(1)}秒）。足りない間は最後の画面で止まります`,
        );
      }
      if (c.volume > 0 && !media.audio) r.warnings.push(`${name}: ${c.src} には音声が入っていません`);
    }
    const n = section.narration;
    if (n && info[n.src] && n.at + info[n.src].duration > length + 0.05) {
      r.warnings.push(
        `${name}: ナレーション(${(n.at + info[n.src].duration).toFixed(1)}秒)がセクション(${length.toFixed(1)}秒)より長く、次と重なります。duration を "auto" にすると自動で合います`,
      );
    }
    subtitles.forEach((s, i) => {
      if (s.end !== undefined && s.end > length + 0.05) r.warnings.push(`${name}: 字幕${i + 1} がセクションの終わりで切れます`);
      if (i > 0 && s.from < subtitles[i - 1].to) r.warnings.push(`${name}: 字幕${i} と字幕${i + 1} の時間が重なっています`);
    });
  }
};

export const printReport = (r: Report) => {
  const block = (mark: string, title: string, items: string[]) => {
    if (items.length) console.log(`  ${mark} ${title}\n${items.map((x) => `      - ${x}`).join("\n")}`);
  };
  console.log(`\n■ ${r.id}${r.project ? `  ${r.project.title}` : ""}${r.timeline ? `  (${(r.timeline.totalFrames / FPS).toFixed(1)}秒)` : ""}`);
  block("✖", "設定の誤り", r.errors);
  block("✖", "不足している素材", r.missing);
  block("⚠", "公開できない素材（権利）", r.rights);
  block("⚠", "注意", r.warnings);
  const blocked = r.errors.length ? "書き出し不可" : r.missing.length || r.rights.length ? "確認用(draft)のみ書き出し可" : "公開用の書き出し可";
  console.log(`  → ${blocked}`);
};
