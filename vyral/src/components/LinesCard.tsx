import { fitText } from "@remotion/layout-utils";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { headingFont } from "../fonts";
import { WIDTH, type Project, type Section } from "../schema";
import { Clips } from "./ClipView";

/** オープニングと締めの文字画面。clips を指定すると暗くして背景に敷く */
export const LinesCard: React.FC<{
  project: Project;
  section: Exclude<Section, { type: "rank" }>;
  missing: string[];
  frames: number;
  tail: number;
}> = ({ project, section, missing, frames, tail }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { style } = project;
  const fontFamily = headingFont(project);
  const opening = section.type === "opening";
  return (
    <AbsoluteFill>
      {section.clips.length > 0 && (
        <>
          <Clips clips={section.clips} missing={missing} frames={frames} tail={tail} />
          <AbsoluteFill style={{ backgroundColor: "rgba(0,0,0,.6)" }} />
        </>
      )}
      <AbsoluteFill
        style={{ height: 1300, top: 120, alignItems: "center", justifyContent: "center", transform: `scale(${1 + frame * 0.0006})` }}
      >
        {section.lines.map((l, i) => {
          // 1行目は最初のフレームから見せて、冒頭で離脱されにくくする
          const s = spring({ frame: frame - i * 4 + (i === 0 ? 7 : 0), fps, config: { damping: 15, stiffness: 200 } });
          const size = Math.min(l.size, fitText({ text: l.text, withinWidth: WIDTH - 140, fontFamily }).fontSize);
          return (
            <div
              key={i}
              style={{
                fontFamily, fontSize: size, lineHeight: 1.16, color: style[l.color], whiteSpace: "nowrap",
                opacity: Math.min(1, s * 1.5),
                transform: opening ? `scale(${2 - s})` : `translateY(${(1 - s) * 60}px)`,
                textShadow: "0 6px 30px rgba(0,0,0,.6)",
              }}
            >
              {l.text}
            </div>
          );
        })}
        <div
          style={{
            height: 12, marginTop: 36, backgroundColor: style.accent,
            width: 360 * spring({ frame: frame - 8, fps, config: { damping: 20 } }),
          }}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
