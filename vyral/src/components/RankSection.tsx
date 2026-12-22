import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { bodyFont, headingFont } from "../fonts";
import { ramp } from "../ramp";
import { WIDTH, type Project, type Section } from "../schema";
import { Clips } from "./ClipView";

type RankData = Extract<Section, { type: "rank" }>;

// 中央で大きく見せた数字が、この間に左上のバッジへ移動する
const HOLD = 16;
const MOVE = 10;
const BIG = 620;
const SMALL = 210;

export const RankSection: React.FC<{
  project: Project;
  section: RankData;
  missing: string[];
  frames: number;
  tail: number;
}> = ({ project, section, missing, frames, tail }) => {
  const frame = useCurrentFrame();
  const { style } = project;
  const move = ramp(frame, [HOLD, HOLD + MOVE], [0, 1]);
  const eased = move * move * (3 - 2 * move);
  const titleIn = ramp(frame, [HOLD + 4, HOLD + 14], [0, 1]);
  const { en, ja } = section.title;

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute", top: style.videoTop, left: 0, width: WIDTH, height: style.videoHeight, overflow: "hidden",
        }}
      >
        <Clips clips={section.clips} missing={missing} frames={frames} tail={tail} />
        <AbsoluteFill style={{ backgroundColor: "#000", opacity: 0.6 * (1 - eased) }} />
        {(en || ja) && (
          <div
            style={{
              position: "absolute", left: 0, right: 0, bottom: 0, padding: "120px 48px 32px",
              background: "linear-gradient(transparent, rgba(0,0,0,.85))", opacity: titleIn,
              transform: `translateY(${(1 - titleIn) * 24}px)`, color: style.text,
            }}
          >
            <div style={{ borderLeft: `10px solid ${style.accent}`, paddingLeft: 24 }}>
              {en && <div style={{ fontFamily: headingFont(project), fontSize: 62, lineHeight: 1.2 }}>{en}</div>}
              {ja && <div style={{ fontFamily: bodyFont(project), fontSize: 36, lineHeight: 1.4 }}>{ja}</div>}
            </div>
          </div>
        )}
      </div>
      <RankNumber project={project} section={section} move={eased} />
    </AbsoluteFill>
  );
};

const RankNumber: React.FC<{ project: Project; section: RankData; move: number }> = ({ project, section, move }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { style } = project;
  const s = spring({ frame, fps, config: { damping: section.animation === "pop" ? 9 : 14, stiffness: 190 } });
  const enter: Record<RankData["animation"], string> = {
    slam: `scale(${interpolate(s, [0, 1], [2.6, 1])})`,
    pop: `scale(${s})`,
    slide: `translateX(${(1 - s) * -900}px)`,
    flip: `perspective(1400px) rotateY(${(1 - s) * 100}deg)`,
    champion: `scale(${interpolate(s, [0, 1], [3.4, 1])}) rotate(${(1 - s) * -14}deg)`,
  };
  const size = BIG + (SMALL - BIG) * move;
  const x = WIDTH / 2 + (130 - WIDTH / 2) * move;
  const centerY = style.videoTop + style.videoHeight / 2;
  const y = centerY + (style.videoTop + 130 - centerY) * move;
  const glow = section.animation === "champion" ? `0 0 ${60 - 30 * move}px ${style.rank}` : "0 8px 30px rgba(0,0,0,.7)";
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: "translate(-50%, -50%)" }}>
      <div
        style={{
          transform: enter[section.animation], opacity: ramp(frame, [0, 4], [0, 1]),
          fontFamily: headingFont(project), fontSize: size, lineHeight: 1, color: style.rank,
          WebkitTextStroke: `${size * 0.05}px #000`, paintOrder: "stroke fill", textShadow: glow, whiteSpace: "nowrap",
        }}
      >
        {section.rank}
      </div>
    </div>
  );
};
