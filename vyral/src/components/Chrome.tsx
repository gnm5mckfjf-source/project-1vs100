import { fitText } from "@remotion/layout-utils";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { headingFont } from "../fonts";
import { ramp } from "../ramp";
import { WIDTH, type Project } from "../schema";
import { Highlighted } from "./Highlighted";

/** 上部のランキングタイトル */
export const Header: React.FC<{ project: Project }> = ({ project }) => {
  const frame = useCurrentFrame();
  const { header, style } = project;
  const fontFamily = headingFont(project);
  const size = Math.min(header.size, fitText({ text: header.text, withinWidth: WIDTH - 120, fontFamily }).fontSize);
  const p = ramp(frame, [0, 10], [0, 1]);
  return (
    <div
      style={{
        position: "absolute", left: 0, right: 0, top: style.videoTop - 190, height: 160,
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        opacity: p, transform: `translateY(${(1 - p) * -30}px)`,
      }}
    >
      <div style={{ fontFamily, fontSize: size, lineHeight: 1.2, color: style.text, whiteSpace: "nowrap" }}>
        <Highlighted text={header.text} words={header.highlight} color={style.rank} />
      </div>
      <div style={{ width: 120 * p, height: 8, marginTop: 8, backgroundColor: style.accent }} />
    </div>
  );
};

/** 動画枠の右上に置くブランドロゴ */
export const Brand: React.FC<{ project: Project; missing: string[] }> = ({ project, missing }) => {
  const { brand, style } = project;
  if (!brand.show) return null;
  return (
    <div style={{ position: "absolute", top: style.videoTop + 28, right: 36, opacity: 0.9 }}>
      {brand.logo && !missing.includes(brand.logo) ? (
        <Img src={staticFile(brand.logo)} style={{ height: 64 }} />
      ) : (
        <div
          style={{
            fontFamily: headingFont(project), fontSize: 40, letterSpacing: 6, color: style.text,
            textShadow: "0 2px 10px rgba(0,0,0,.8)",
          }}
        >
          {brand.text}
        </div>
      )}
    </div>
  );
};

export const DraftMark: React.FC = () => (
  <div
    style={{
      position: "absolute", top: 60, left: 40, padding: "6px 18px", border: "3px solid #888",
      color: "#aaa", fontFamily: "VyralBody0, VyralBody1, sans-serif", fontSize: 28,
    }}
  >
    DRAFT・公開不可
  </div>
);
