import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { countTo } from "../components/Callout";
import { highlight } from "../components/Subtitles";
import { PIXEL_BODY, PIXEL_HUD } from "../lib/fonts";
import { beatPulse } from "./PixelStage";
import type { LoadedScene, LoadedVideo, Video } from "../lib/load";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
type Colors = Video["colors"];
const snap = (n: number) => Math.round(n / 4) * 4; // ドットの升目にそろえる

/** 角を1ドット欠いた、ゲームのウィンドウ枠 */
const frameStyle = (color: string): React.CSSProperties => ({
  backgroundColor: "rgba(8,6,32,0.93)",
  boxShadow: [
    `0 -8px 0 0 ${color}`,
    `0 8px 0 0 ${color}`,
    `-8px 0 0 0 ${color}`,
    `8px 0 0 0 ${color}`,
    "0 -16px 0 0 #05030f",
    "0 16px 0 0 #05030f",
    "-16px 0 0 0 #05030f",
    "16px 0 0 0 #05030f",
    "8px 8px 0 0 #05030f",
    "-8px 8px 0 0 #05030f",
    "8px -8px 0 0 #05030f",
    "-8px -8px 0 0 #05030f",
  ].join(","),
});
const outline = "4px 0 #05030f, -4px 0 #05030f, 0 4px #05030f, 0 -4px #05030f, 4px 4px #05030f, -4px 4px #05030f, 4px -4px #05030f, -4px -4px #05030f, 0 8px #05030f";

export const PixelHud: React.FC<{ loaded: LoadedVideo }> = ({ loaded }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps + (loaded.video.beat ? 1e-4 : 0);
  const { colors, credit } = loaded.video;
  const bpm = loaded.video.beat?.bpm;
  const scene = loaded.scenes.reduce((a, s) => (frame >= Math.round(s.from * fps) ? s : a));
  const t = time - scene.from;
  const last = scene === loaded.scenes[loaded.scenes.length - 1];
  const visible = last || t < scene.duration - 0.1;

  return (
    <>
      {visible ? (
        <>
          <Labels scene={scene} t={t} colors={colors} />
          {scene.title ? (
            <div
              style={{
                position: "absolute",
                top: 230 + snap((1 - Math.min(1, t / 0.25)) * -60),
                width: "100%",
                textAlign: "center",
                whiteSpace: "pre-line",
                fontFamily: PIXEL_HUD,
                fontSize: 80,
                lineHeight: "104px",
                color: colors.text,
                textShadow: outline,
              }}
            >
              {scene.title}
            </div>
          ) : null}
          {scene.callouts.map((c, i) => {
            const u = t - c.delay;
            if (u < 0) return null;
            const pop = u < 0.07 ? 1.5 : u < 0.14 ? 1.2 : 1;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: `${c.x}%`,
                  top: `${c.y}%`,
                  transform: `translate(-50%, -50%) scale(${pop})`,
                  textAlign: "center",
                  whiteSpace: "nowrap",
                  fontFamily: PIXEL_HUD,
                  textShadow: outline,
                }}
              >
                <div style={{ fontSize: 112, lineHeight: "128px", color: colors.accent }}>
                  {c.countUp ? countTo(c.value, Math.min(1, u / 0.7)) : c.value}
                </div>
                <div style={{ fontSize: 32, lineHeight: "56px", color: colors.primary }}>
                  {c.label}
                </div>
              </div>
            );
          })}
          <Panel scene={scene} t={t} colors={colors} beat={bpm ? 60 / bpm : null} />
        </>
      ) : null}
      {bpm ? (
        <BeatCaption scene={scene} t={t} beat={60 / bpm} pulse={beatPulse((time * bpm) / 60)} colors={colors} />
      ) : (
        <Dialogue scene={scene} t={t} colors={colors} />
      )}
      {last && credit ? (
        <div
          style={{
            position: "absolute",
            top: 1552,
            width: "100%",
            textAlign: "center",
            fontFamily: `${PIXEL_BODY}, "Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif`,
            fontSize: 32,
            color: "rgba(255,255,255,0.8)",
          }}
        >
          {credit}
        </div>
      ) : null}
    </>
  );
};

const Panel: React.FC<{
  scene: LoadedScene;
  t: number;
  colors: Colors;
  beat: number | null;
}> = ({ scene, t, colors, beat }) => {
  const { panel } = scene;
  const u = t - (panel?.delay ?? 0);
  if (!panel || u < 0) return null;
  const open = Math.ceil(Math.min(1, u / 0.25) * 5) / 5; // カクカクと開く
  return (
    <div
      style={{
        position: "absolute",
        left: 84,
        right: 84,
        top: `${panel.y}%`,
        transform: `scaleY(${open})`,
        padding: "36px 40px 32px",
        fontFamily: PIXEL_HUD,
        color: colors.text,
        ...frameStyle(colors.primary),
      }}
    >
      <div style={{ fontSize: 24, lineHeight: "32px", color: colors.primary }}>
        {panel.heading}
      </div>
      <div
        style={{
          fontSize: 48,
          lineHeight: "64px",
          margin: "16px 0 24px",
          whiteSpace: "pre-line",
        }}
      >
        {panel.name}
      </div>
      {panel.stats.map((s, i) => {
        // ビート版では1拍に1項目ずつ出す
        const shown = u - (beat ? (i + 1) * beat : 0.5 + i * 0.35) + 1e-6;
        const filled = Math.max(0, Math.min(s.level, Math.floor(shown / (beat ? 0.03 : 0.045))));
        return (
          <div
            key={s.label}
            style={{
              display: "flex",
              alignItems: "center",
              height: 60,
              fontSize: 32,
              visibility: shown < 0 ? "hidden" : "visible",
            }}
          >
            <div style={{ width: 216 }}>{s.label}</div>
            <div style={{ display: "flex", gap: 4 }}>
              {new Array(10).fill(0).map((_, k) => (
                <div
                  key={k}
                  style={{
                    width: 24,
                    height: 32,
                    backgroundColor: k < filled ? colors.accent : "#241f55",
                    boxShadow: k < filled ? "inset 0 8px 0 0 #ffe3a8" : "none",
                  }}
                />
              ))}
            </div>
            <div style={{ flex: 1, textAlign: "right", fontSize: 24, color: colors.primary }}>
              {s.text}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Labels: React.FC<{ scene: LoadedScene; t: number; colors: Colors }> = ({
  scene,
  t,
  colors,
}) => {
  const shown = scene.labels.filter((l) => t >= l.delay);
  const px = (v: number, size: number) => snap((v / 100) * size);
  return (
    <>
      <svg width={1080} height={1920} shapeRendering="crispEdges" style={{ position: "absolute" }}>
        {shown.map((l) => {
          const color = l.accent ? colors.accent : colors.primary;
          const [x, y, toX, toY] = [px(l.x, 1080), px(l.y, 1920), px(l.toX, 1080), px(l.toY, 1920)];
          const p = Math.min(1, (t - l.delay) / 0.2);
          // 横に動いてから縦に折れる、図鑑らしい引き出し線
          return (
            <g key={l.text} fill={color}>
              <rect x={x - 4} y={Math.min(y, y + (toY - y) * p)} width={8} height={Math.abs((toY - y) * p)} />
              {p === 1 ? (
                <>
                  <rect x={Math.min(x, toX) - 4} y={toY - 4} width={Math.abs(toX - x) + 8} height={8} />
                  <rect x={toX - 12} y={toY - 12} width={24} height={24} />
                  <rect x={toX - 4} y={toY - 4} width={8} height={8} fill="#ffffff" />
                </>
              ) : null}
            </g>
          );
        })}
      </svg>
      {shown.map((l) => (
        <div
          key={l.text}
          style={{
            position: "absolute",
            left: px(l.x, 1080),
            top: px(l.y, 1920),
            transform: "translate(-50%, -50%)",
            padding: "16px 20px 12px",
            fontFamily: PIXEL_HUD,
            fontSize: 32,
            lineHeight: "36px",
            whiteSpace: "nowrap",
            color: "#0a0720",
            backgroundColor: l.accent ? colors.accent : colors.primary,
            boxShadow: "0 0 0 8px #05030f",
          }}
        >
          {l.text}
        </div>
      ))}
    </>
  );
};

// 声なしのビート版の字幕。半拍ごとに1語ずつ飛び出し、拍に合わせて弾む
const BeatCaption: React.FC<{
  scene: LoadedScene;
  t: number;
  beat: number;
  pulse: number;
  colors: Colors;
}> = ({ scene, t, beat, pulse, colors }) => {
  const current = scene.subtitles.find((s) => t >= s.from - 1e-6 && t < s.to - 1e-6);
  if (!current) return null;
  let accent = false;
  const words = current.text.split(/\s+/).map((raw) => {
    const starts = raw.startsWith("*");
    if (starts) accent = true;
    const word = { text: raw.replaceAll("*", ""), accent };
    if (raw.replace(/[.,!?]+$/, "").endsWith("*") && (!starts || raw.length > 1)) accent = false;
    return word;
  });
  const u = t - current.from;
  return (
    <div
      style={{
        position: "absolute",
        top: 1216,
        left: 60,
        right: 60,
        height: 320,
        display: "flex",
        flexWrap: "wrap",
        alignContent: "center",
        justifyContent: "center",
        gap: "12px 44px",
        transform: `scale(${1 + 0.09 * pulse})`,
        fontFamily: PIXEL_HUD,
        fontSize: 72,
        lineHeight: "88px",
        textShadow: outline,
      }}
    >
      {words.map((w, i) => {
        const age = u - (i * beat) / 2 + 1e-6;
        const pop = age < 0.035 ? 1.3 : age < 0.07 ? 1.12 : 1;
        return (
          <span
            key={i}
            style={{
              color: w.accent ? colors.accent : colors.text,
              visibility: age < 0 ? "hidden" : "visible",
              display: "inline-block",
              transform: `scale(${pop})`,
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};

// 字幕はRPGの会話ウィンドウ風
const Dialogue: React.FC<{ scene: LoadedScene; t: number; colors: Colors }> = ({
  scene,
  t,
  colors,
}) => {
  const current = scene.subtitles.find((s) => t >= s.from && t < s.to);
  if (!current) return null;
  const typed = interpolate(t, [current.from, current.from + 0.35], [0, 100], clamp);
  return (
    <div
      style={{
        position: "absolute",
        top: 1252,
        left: 76,
        right: 76,
        height: 236,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "0 36px",
        ...frameStyle(colors.text),
      }}
    >
      <div
        style={{
          fontFamily: PIXEL_BODY,
          fontSize: 92,
          lineHeight: "84px",
          textAlign: "center",
          textWrap: "balance",
          color: colors.text,
          clipPath: `inset(-10% ${100 - typed}% -10% 0)`,
        }}
      >
        {highlight(current.text, colors.accent)}
      </div>
    </div>
  );
};
