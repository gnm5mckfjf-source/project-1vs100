import { Audio } from "@remotion/media";
import { interpolate, Sequence, useVideoConfig } from "remotion";
import type { LoadedVideo } from "../lib/load";
import { LEAD } from "../lib/timeline.mjs";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const RAMP = 0.4;

export const Soundtrack: React.FC<{ loaded: LoadedVideo }> = ({ loaded }) => {
  const { fps } = useVideoConfig();
  const { video, scenes, bgmSrc, totalSeconds } = loaded;
  const speech = scenes
    .filter((s) => s.voiceSrc)
    .map((s) => [s.from + LEAD, s.from + LEAD + s.voiceSeconds]);

  // 声が出ている間だけBGMを下げる
  const bgmVolume = (frame: number) => {
    const t = frame / fps;
    const talking = Math.max(
      0,
      ...speech.map(([a, b]) =>
        interpolate(t, [a - RAMP, a, b, b + RAMP], [0, 1, 1, 0], clamp),
      ),
    );
    const level =
      video.bgm.volume + (video.bgm.volumeWhileVoice - video.bgm.volume) * talking;
    // ビート同期の動画は1拍目から鳴らし、最後の音まで残す
    if (video.beat) return level * interpolate(t, [totalSeconds - 0.25, totalSeconds], [1, 0], clamp);
    const fadeIn = interpolate(t, [0, 0.8], [0, 1], clamp);
    const fadeOut = interpolate(t, [totalSeconds - 1.5, totalSeconds], [1, 0], clamp);
    return level * fadeIn * fadeOut;
  };

  return (
    <>
      {bgmSrc ? (
        <Audio
          src={bgmSrc}
          trimBefore={video.beat?.musicStart ? Math.round(video.beat.musicStart * fps) : undefined}
          loop
          loopVolumeCurveBehavior="extend"
          volume={bgmVolume}
        />
      ) : null}
      {scenes.map((s) => (
        <Sequence key={s.id} name={`音: ${s.id}`} from={Math.round(s.from * fps)}>
          {s.voiceSrc ? (
            <Sequence name="voice" from={Math.round(LEAD * fps)} premountFor={fps}>
              <Audio src={s.voiceSrc} volume={video.voice.volume} />
            </Sequence>
          ) : null}
          {s.sfx.map((x, i) => (
            <Sequence key={i} name="sfx" from={Math.round(x.at * fps)} premountFor={fps}>
              <Audio src={x.src} volume={x.volume} />
            </Sequence>
          ))}
        </Sequence>
      ))}
    </>
  );
};
