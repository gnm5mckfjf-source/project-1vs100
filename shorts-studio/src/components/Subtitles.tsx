import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { BODY } from "../lib/fonts";
import type { LoadedScene, Video } from "../lib/load";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** *このように* 囲んだ語をアクセント色にする */
export const highlight = (text: string, accent: string) =>
  text.split(/\*([^*]+)\*/).map((part, i) =>
    i % 2 ? (
      <span key={i} style={{ color: accent }}>
        {part}
      </span>
    ) : (
      part
    ),
  );

export const Subtitles: React.FC<{
  scenes: LoadedScene[];
  colors: Video["colors"];
}> = ({ scenes, colors }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const current = scenes
    .flatMap((s) =>
      s.subtitles.map((x) => ({ text: x.text, from: s.from + x.from, to: s.from + x.to })),
    )
    .find((s) => t >= s.from && t < s.to);
  if (!current) return null;

  const show = interpolate(t, [current.from, current.from + 0.18], [0, 1], clamp);
  const hide = interpolate(t, [current.to - 0.12, current.to], [1, 0], clamp);
  return (
    <div
      style={{
        position: "absolute",
        // YouTube Shorts のボタンや説明文に隠れない高さ
        top: 1250,
        height: 260,
        left: 110,
        right: 110,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity: Math.min(show, hide),
        translate: `0 ${(1 - show) * 14}px`,
      }}
    >
      <div
        style={{
          fontFamily: BODY,
          fontWeight: 700,
          fontSize: 66,
          lineHeight: 1.18,
          textAlign: "center",
          textWrap: "balance",
          color: colors.text,
          textShadow:
            "0 0 8px rgba(0,6,14,0.95), 0 3px 18px rgba(0,6,14,0.95), 0 0 44px rgba(0,6,14,0.8)",
        }}
      >
        {highlight(current.text, colors.accent)}
      </div>
    </div>
  );
};
