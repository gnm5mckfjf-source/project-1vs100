import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { BODY, DISPLAY } from "../lib/fonts";
import type { SceneData, Video } from "../lib/load";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** "13 m" の数字部分だけを 0 から数え上げる */
export const countTo = (value: string, p: number) =>
  value.replace(/\d+(\.\d+)?/, (n) => {
    const decimals = n.split(".")[1]?.length ?? 0;
    return (Number(n) * p).toFixed(decimals);
  });

export const Callout: React.FC<{
  callout: SceneData["callouts"][number];
  colors: Video["colors"];
}> = ({ callout, colors }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps - callout.delay;
  const easing = Easing.out(Easing.cubic);
  const show = interpolate(t, [0, 0.5], [0, 1], { ...clamp, easing });
  const count = interpolate(t, [0, 1.3], [0, 1], { ...clamp, easing });

  return (
    <div
      style={{
        position: "absolute",
        left: `${callout.x}%`,
        top: `${callout.y}%`,
        transform: `translate(-50%, -50%) translateY(${(1 - show) * 26}px)`,
        opacity: show,
        textAlign: "center",
        whiteSpace: "nowrap",
        textShadow: "0 4px 36px rgba(0,8,20,0.95)",
      }}
    >
      <div
        style={{
          fontFamily: DISPLAY,
          fontWeight: 700,
          fontSize: 190,
          lineHeight: 0.95,
          color: colors.text,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {callout.countUp ? countTo(callout.value, count) : callout.value}
      </div>
      <div
        style={{
          height: 6,
          width: 150 * show,
          margin: "16px auto 18px",
          backgroundColor: colors.accent,
        }}
      />
      <div
        style={{
          fontFamily: BODY,
          fontWeight: 600,
          fontSize: 42,
          color: colors.primary,
        }}
      >
        {callout.label}
      </div>
    </div>
  );
};
