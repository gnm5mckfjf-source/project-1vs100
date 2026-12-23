import { AbsoluteFill, Sequence, useVideoConfig } from "remotion";
import { Background } from "./components/Background";
import { Credit } from "./components/Credit";
import { DepthMeter } from "./components/DepthMeter";
import { Scene } from "./components/Scene";
import { Soundtrack } from "./components/Soundtrack";
import { Subtitles } from "./components/Subtitles";
import { Ending } from "./ending/Ending";
import type { LoadedVideo } from "./lib/load";
import { PixelVideo } from "./pixel/PixelVideo";

export type ShortVideoProps = {
  videoId: string;
  revision: number;
  loaded: LoadedVideo | null;
};

export const ShortVideo: React.FC<ShortVideoProps> = ({ loaded }) => {
  const { fps } = useVideoConfig();
  if (!loaded) return null;
  if (!loaded.ending) return <MainVideo loaded={loaded} />;
  const main = Math.round(loaded.totalSeconds * fps);
  return (
    <>
      <Sequence name="本編" durationInFrames={main}>
        <MainVideo loaded={loaded} />
      </Sequence>
      <Sequence name="エンディング" from={main} premountFor={fps}>
        <Ending ending={loaded.ending} />
      </Sequence>
    </>
  );
};

const MainVideo: React.FC<{ loaded: LoadedVideo }> = ({ loaded }) => {
  const { fps } = useVideoConfig();
  const { video, scenes } = loaded;
  if (video.style === "pixel") return <PixelVideo loaded={loaded} />;
  const { colors, transitionSeconds } = video;
  const frames = (seconds: number) => Math.round(seconds * fps);

  return (
    <AbsoluteFill style={{ backgroundColor: colors.background }}>
      <Background colors={colors} />
      {scenes.map((scene, i) => {
        const last = i === scenes.length - 1;
        // 次の場面と重ねて、溶けるように切り替える
        const overlap = last ? 0 : transitionSeconds;
        const from = frames(scene.from);
        return (
          <Sequence
            key={scene.id}
            name={`${i + 1}. ${scene.id}`}
            from={from}
            durationInFrames={frames(scene.from + scene.duration + overlap) - from}
            premountFor={fps}
          >
            <Scene
              scene={scene}
              colors={colors}
              transition={transitionSeconds}
              first={i === 0}
            />
          </Sequence>
        );
      })}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 75% 62% at 50% 44%, transparent 55%, rgba(0,4,10,0.72) 100%), linear-gradient(to bottom, transparent 58%, rgba(0,4,10,0.7) 82%)",
        }}
      />
      {video.depthMeter ? <DepthMeter scenes={scenes} colors={colors} /> : null}
      {video.credit ? (
        <Sequence name="クレジット" from={frames(scenes[scenes.length - 1].from + 0.5)}>
          <Credit text={video.credit} />
        </Sequence>
      ) : null}
      <Subtitles scenes={scenes} colors={colors} />
      <Soundtrack loaded={loaded} />
    </AbsoluteFill>
  );
};
