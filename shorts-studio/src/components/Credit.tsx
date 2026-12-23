import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { BODY } from "../lib/fonts";

export const Credit: React.FC<{ text: string }> = ({ text }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div
      style={{
        position: "absolute",
        top: 1530,
        width: "100%",
        textAlign: "center",
        fontFamily: `${BODY}, "Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif`,
        fontWeight: 600,
        fontSize: 32,
        color: "rgba(255,255,255,0.8)",
        opacity: interpolate(frame, [0, 0.6 * fps], [0, 1], { extrapolateRight: "clamp" }),
      }}
    >
      {text}
    </div>
  );
};
