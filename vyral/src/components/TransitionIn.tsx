import { AbsoluteFill, Easing, useCurrentFrame } from "remotion";
import { ramp } from "../ramp";
import type { Section } from "../schema";

/** 前のセクションの上に重なりながら登場する。前の映像はこの間、下で再生され続ける */
export const TransitionIn: React.FC<{
  type: Section["transition"]["type"];
  frames: number;
  background: string;
  children: React.ReactNode;
}> = ({ type, frames, background, children }) => {
  const frame = useCurrentFrame();
  const linear = ramp(frame, [0, frames], [0, 1]);
  const p = Easing.out(Easing.cubic)(linear);
  const rest = (1 - p) * 100;
  const styles: Record<typeof type, React.CSSProperties> = {
    none: {},
    flash: {},
    fade: { opacity: linear },
    zoom: { opacity: Math.min(1, linear * 2), transform: `scale(${1.35 - 0.35 * p})` },
    "slide-left": { transform: `translateX(${rest}%)` },
    "slide-right": { transform: `translateX(${-rest}%)` },
    "slide-up": { transform: `translateY(${rest}%)` },
    "slide-down": { transform: `translateY(${-rest}%)` },
  };
  return (
    <>
      <AbsoluteFill style={{ backgroundColor: background, ...styles[type] }}>{children}</AbsoluteFill>
      {type === "flash" && linear < 1 && <AbsoluteFill style={{ backgroundColor: "#fff", opacity: (1 - p) * 0.85 }} />}
    </>
  );
};
