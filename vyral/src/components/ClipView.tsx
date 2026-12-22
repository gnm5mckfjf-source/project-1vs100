import { AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ramp } from "../ramp";
import { isImage, type Clip } from "../schema";

type Props = { clips: Clip[]; missing: string[]; frames: number; tail: number };

/** セクション内の素材を時間どおりに並べる */
export const Clips: React.FC<Props> = ({ clips, missing, frames, tail }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {clips.map((clip, i) => {
        const from = Math.round(clip.at * fps);
        const end = clip.duration === undefined ? frames : Math.min(frames, Math.round((clip.at + clip.duration) * fps));
        if (end <= from) return null;
        // セクションの最後まで出ている素材は、次の切り替えが終わるまで残す
        const length = end - from + (end === frames ? tail : 0);
        return (
          <Sequence key={i} from={from} durationInFrames={length} name={clip.src}>
            {missing.includes(clip.src) ? <Placeholder src={clip.src} /> : <ClipView clip={clip} frames={end - from} />}
          </Sequence>
        );
      })}
    </>
  );
};

const ClipView: React.FC<{ clip: Clip; frames: number }> = ({ clip, frames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = ramp(frame, [0, frames], [0, 1]);
  const m = clip.motionAmount;
  let zoom = 1;
  let panX = 0;
  if (clip.motion === "zoom-in") zoom = 1 + m * p;
  if (clip.motion === "zoom-out") zoom = 1 + m * (1 - p);
  if (clip.motion === "pan-left" || clip.motion === "pan-right") {
    // 端に黒が出ないよう、動かす幅のぶんだけ拡大しておく
    zoom = 1 + m;
    panX = (p - 0.5) * m * 100 * (clip.motion === "pan-left" ? -1 : 1);
  }
  const fade = (f: number) =>
    Math.min(
      clip.fadeIn > 0 ? ramp(f, [0, clip.fadeIn * fps], [0, 1]) : 1,
      clip.fadeOut > 0 ? ramp(f, [frames - clip.fadeOut * fps, frames - 1], [1, 0]) : 1,
    );
  const style: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: clip.fit,
    transform: `translate(calc(${clip.x}px + ${panX}%), ${clip.y}px) scale(${clip.scale * zoom})`,
  };
  return (
    <AbsoluteFill style={{ opacity: fade(frame) }}>
      {isImage(clip.src) ? (
        <Img src={staticFile(clip.src)} style={style} />
      ) : (
        <OffthreadVideo
          src={staticFile(clip.src)}
          trimBefore={Math.round(clip.trimStart * fps)}
          playbackRate={clip.speed}
          muted={clip.volume === 0}
          // 切り替えの重なり部分では素材の音を絞る
          volume={(f) => clip.volume * fade(f) * ramp(f, [frames, frames + 6], [1, 0])}
          style={style}
        />
      )}
    </AbsoluteFill>
  );
};

const Placeholder: React.FC<{ src: string }> = ({ src }) => (
  <AbsoluteFill
    style={{
      backgroundColor: "#1a1a1a", color: "#fff", alignItems: "center", justifyContent: "center", textAlign: "center",
      fontFamily: "VyralBody0, VyralBody1, sans-serif", fontSize: 44, lineHeight: 1.5, padding: 60, wordBreak: "break-all",
    }}
  >
    素材がありません
    <div style={{ fontSize: 34, color: "#FFD400" }}>assets/{src}</div>
  </AbsoluteFill>
);
