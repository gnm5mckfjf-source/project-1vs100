import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { DISPLAY } from "../lib/fonts";
import type { LoadedScene, Video } from "../lib/load";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const HEIGHT = 560;
const STEP = 50; // 1目盛り = 50m
const GAP = 40;

export const DepthMeter: React.FC<{
  scenes: LoadedScene[];
  colors: Video["colors"];
}> = ({ scenes, colors }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const stops = scenes.filter((s) => s.depth !== undefined);
  if (stops.length === 0) return null;
  let depth = 0;
  for (const s of stops) {
    const p = interpolate(t, [s.from, s.from + 2.6], [0, 1], {
      ...clamp,
      easing: Easing.inOut(Easing.cubic),
    });
    depth += (s.depth! - depth) * p;
  }

  const first = Math.max(0, Math.floor(depth / STEP) - 8);
  const ticks = new Array(17).fill(0).map((_, i) => (first + i) * STEP);
  return (
    <div style={{ position: "absolute", left: 40, top: 560, height: HEIGHT, width: 220 }}>
      <svg
        width={60}
        height={HEIGHT}
        style={{
          position: "absolute",
          maskImage: "linear-gradient(transparent, #000 30%, #000 70%, transparent)",
        }}
      >
        {ticks.map((m) => (
          <rect
            key={m}
            x={0}
            y={HEIGHT / 2 + ((m - depth) / STEP) * GAP - 1.5}
            width={m % 250 === 0 ? 40 : 20}
            height={3}
            fill={colors.primary}
            opacity={m % 250 === 0 ? 0.9 : 0.5}
          />
        ))}
      </svg>
      <div
        style={{
          position: "absolute",
          top: HEIGHT / 2 - 3,
          width: 56,
          height: 6,
          backgroundColor: colors.accent,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 70,
          top: HEIGHT / 2 - 27,
          fontFamily: DISPLAY,
          fontWeight: 500,
          fontSize: 46,
          lineHeight: "54px",
          color: colors.text,
          whiteSpace: "nowrap",
          fontVariantNumeric: "tabular-nums",
          textShadow: "0 0 18px rgba(0,8,20,1), 0 0 6px rgba(0,8,20,1)",
        }}
      >
        {Math.round(depth).toLocaleString("en-US")} m
      </div>
    </div>
  );
};
