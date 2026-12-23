import { getStaticFiles, watchPublicFolder } from "@remotion/studio";
import { useEffect, useState } from "react";
import { Composition, getRemotionEnvironment } from "remotion";
import { loadVideo } from "./lib/load";
import { ShortVideo } from "./ShortVideo";

const listVideoIds = () =>
  getStaticFiles()
    .map((f) => /^videos\/([^/]+)\/video\.json$/.exec(f.name)?.[1])
    .filter((id): id is string => Boolean(id))
    .sort();

// public/videos/ の中のフォルダが、そのまま1本ずつの動画になる。
export const Root: React.FC = () => {
  const [ids, setIds] = useState(listVideoIds);
  const [revision, setRevision] = useState(0);

  // Studio を開いたまま素材や video.json を差し替えたら読み込み直す
  useEffect(() => {
    if (!getRemotionEnvironment().isStudio) return;
    const { cancel } = watchPublicFolder(() => {
      setIds(listVideoIds());
      setRevision((r) => r + 1);
    });
    return cancel;
  }, []);

  return ids.map((id) => (
    <Composition
      key={id}
      id={id}
      component={ShortVideo}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={1350}
      defaultProps={{ videoId: id, revision, loaded: null }}
      calculateMetadata={async ({ props }) => {
        const loaded = await loadVideo(props.videoId);
        const { fps } = loaded.video;
        return {
          fps,
          durationInFrames: 
            Math.round(loaded.totalSeconds * fps) +
            Math.round((loaded.ending?.seconds ?? 0) * fps),
          props: { ...props, loaded },
        };
      }}
    />
  ));
};
