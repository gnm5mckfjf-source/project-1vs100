import { getAudioDurationInSeconds } from "@remotion/media-utils";
import { getStaticFiles } from "@remotion/studio";
import { Composition, staticFile, type CalculateMetadataFunction } from "remotion";
import { FPS, HEIGHT, listAssets, projectSchema, WIDTH, type Project } from "./schema";
import { buildTimeline, type Timeline } from "./timeline";
import { VyralVideo } from "./VyralVideo";

export type VideoProps = {
  project: Project;
  /** false の間は DRAFT 表示が入る。scripts/render.ts が権利確認に合格したときだけ true にする */
  publish: boolean;
  missing: string[];
  timeline: Timeline | null;
};

const calculateMetadata: CalculateMetadataFunction<VideoProps> = async ({ props }) => {
  const { project } = props;
  const existing = new Set(getStaticFiles().map((x) => x.name));
  const missing = [...new Set(listAssets(project).map((a) => a.src))].filter((src) => !existing.has(src));
  const narrations = [project.narration, ...project.sections.map((s) => s.narration)]
    .flatMap((n) => (n ? [n.src] : []))
    .filter((src) => !missing.includes(src));
  const durations = Object.fromEntries(
    await Promise.all(
      [...new Set(narrations)].map(async (src) => [src, await getAudioDurationInSeconds(staticFile(src))] as const),
    ),
  );
  const timeline = buildTimeline(project, durations);
  return { durationInFrames: timeline.totalFrames, props: { ...props, missing, timeline } };
};

// projects/ 以下の project.json を自動で読み込む。動画を増やしてもこのファイルの変更は不要
const context = require.context("../projects", true, /^\.\/[^/]+\/project\.json$/);

export const Root: React.FC = () => (
  <>
    {context.keys().map((key: string) => {
      const id = key.split("/")[1];
      const parsed = projectSchema.safeParse(context(key));
      if (!parsed.success) {
        console.error(`${id}: 設定に誤りがあるため表示しません。npm run check ${id} で確認してください`);
        return null;
      }
      return (
        <Composition
          key={id}
          id={id}
          component={VyralVideo}
          width={WIDTH}
          height={HEIGHT}
          fps={FPS}
          durationInFrames={1}
          defaultProps={{ project: parsed.data, publish: false, missing: [], timeline: null } as VideoProps}
          calculateMetadata={calculateMetadata}
        />
      );
    })}
  </>
);
