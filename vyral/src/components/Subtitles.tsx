import { useCurrentFrame } from "remotion";
import { bodyFont } from "../fonts";
import { ramp } from "../ramp";
import type { Project } from "../schema";
import type { TimedSubtitle } from "../timeline";
import { Highlighted } from "./Highlighted";

/** 下部の字幕。上が日本語、下が英語 */
export const Subtitles: React.FC<{ project: Project; subtitles: TimedSubtitle[] }> = ({ project, subtitles }) => {
  const frame = useCurrentFrame();
  const st = project.subtitleStyle;
  const current = subtitles.find((s) => frame >= s.from && frame < s.to);
  if (!current) return null;
  const p = ramp(frame - current.from, [0, 4], [0, 1]);
  const line = (text: string, size: number) => (
    <div style={{ fontSize: size, lineHeight: 1.3, textWrap: "balance", wordBreak: "auto-phrase" as "normal" }}>
      <Highlighted text={text} words={current.highlight} color={st.highlightColor} />
    </div>
  );
  return (
    <div
      lang="ja"
      style={{
        position: "absolute", left: 60, right: 60, top: st.y, transform: `translateY(-50%) scale(${0.94 + 0.06 * p})`,
        opacity: p, textAlign: "center", fontFamily: bodyFont(project), color: st.color,
        WebkitTextStroke: "10px #000", paintOrder: "stroke fill",
      }}
    >
      {current.ja && st.show !== "en" && line(current.ja, st.jaSize)}
      {current.en && st.show !== "ja" && line(current.en, st.enSize)}
    </div>
  );
};
