import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { DISPLAY } from "../lib/fonts";
import type { LoadedScene, Video } from "../lib/load";
import { Callout } from "./Callout";
import { Layer } from "./Layer";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const Scene: React.FC<{
  scene: LoadedScene;
  colors: Video["colors"];
  transition: number;
  first: boolean;
}> = ({ scene, colors, transition, first }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const cross = Math.max(transition, 0.001);
  const fadeIn = first ? 1 : interpolate(t, [0, cross], [0, 1], clamp);
  const fadeOut = interpolate(
    t,
    [scene.duration, scene.duration + cross],
    [1, 0],
    clamp,
  );
  // 文字は次の場面と重ならないよう、場面の終わりまでに消す
  const textOut = interpolate(t, [scene.duration - 0.35, scene.duration], [1, 0], clamp);
  const titleIn = interpolate(t, [0.3, 1], [0, 1], clamp);

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: fadeIn * fadeOut }}>
        {scene.layers.map((layer, i) => (
          <Layer
            key={i}
            layer={layer}
            seed={`${scene.id}-${i}`}
            sceneSeconds={scene.duration}
          />
        ))}
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: textOut }}>
        {scene.title ? (
          <div
            style={{
              position: "absolute",
              top: 210,
              width: "100%",
              padding: "0 90px",
              boxSizing: "border-box",
              textAlign: "center",
              fontFamily: DISPLAY,
              fontWeight: 700,
              fontSize: 150,
              lineHeight: 0.92,
              textTransform: "uppercase",
              color: colors.text,
              textShadow: "0 6px 40px rgba(0,8,20,0.9)",
              opacity: titleIn,
              translate: `0 ${(1 - titleIn) * 24}px`,
              whiteSpace: "pre-line",
            }}
          >
            {scene.title}
          </div>
        ) : null}
        {scene.callouts.map((c, i) => (
          <Callout key={i} callout={c} colors={colors} />
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
