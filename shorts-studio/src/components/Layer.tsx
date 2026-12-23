import { Easing, Img, interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";
import type { LayerData } from "../lib/load";
import { WavyImage } from "./WavyImage";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export type Pose = { scale: number; x: number; y: number; rotate: number };
const still: Pose = { scale: 1, x: 0, y: 0, rotate: 0 };

export const poses = (layer: LayerData): { from: Pose; to: Pose } => {
  if (typeof layer.motion === "object") return layer.motion;
  const s = layer.strength;
  const zoom = 1 + 0.16 * s;
  const move = 70 * s;
  // 画面いっぱいの画像は、動かしても端が見えないよう少し拡大しておく
  const cover = layer.fit === "cover" ? 1 + (2 * move + 20) / 1080 : 1;
  const pan = (x: number, y: number) => ({
    from: { ...still, scale: cover, x: -x, y: -y },
    to: { ...still, scale: cover, x, y },
  });
  switch (layer.motion) {
    case "zoomIn":
      return { from: still, to: { ...still, scale: zoom } };
    case "zoomOut":
      return { from: { ...still, scale: zoom }, to: still };
    case "panLeft":
      return pan(-move, 0);
    case "panRight":
      return pan(move, 0);
    case "panUp":
      return pan(0, -move);
    case "panDown":
      return pan(0, move);
    default:
      return { from: still, to: still };
  }
};

export const motionProgress = (
  layer: LayerData,
  t: number,
  sceneSeconds: number,
) =>
  interpolate(t, [layer.delay, sceneSeconds + 0.5], [0, 1], {
    ...clamp,
    easing: Easing.bezier(0.3, 0.1, 0.4, 1),
  });

/** 鼓動: 1.1秒ごとに「ドッ、クン」と2回ふくらむ (0〜1) */
export const heartbeat = (t: number) => {
  const beat = (t % 1.1) / 1.1;
  const bump = (at: number) => Math.exp(-(((beat - at) / 0.06) ** 2));
  return bump(0.15) + 0.6 * bump(0.38);
};

export const Layer: React.FC<{
  layer: LayerData;
  seed: string;
  sceneSeconds: number;
}> = ({ layer, seed, sceneSeconds }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const cover = layer.fit === "cover";
  const width = layer.width ?? 900;

  const { from, to } = poses(layer);
  const p = motionProgress(layer, t, sceneSeconds);
  const mix = (key: keyof Pose) => from[key] + (to[key] - from[key]) * p;

  // 浮遊: 周期の違う波を重ねて、同じ動きの繰り返しに見せない
  const phase = random(seed) * Math.PI * 2;
  const floatX = Math.sin(t * 0.9 + phase) * 14 * layer.float;
  const floatY =
    (Math.sin(t * 1.3 + phase) * 20 + Math.sin(t * 0.7) * 8) * layer.float;
  const floatRotate = Math.sin(t * 0.8 + phase) * 1.2 * layer.float;

  const pulse = 1 + layer.pulse * heartbeat(t);

  const fadeIn = interpolate(
    t,
    [layer.delay, layer.delay + Math.max(layer.fadeIn, 0.001)],
    [0, 1],
    clamp,
  );
  const fadeOut =
    layer.fadeOut > 0
      ? interpolate(t, [sceneSeconds - layer.fadeOut, sceneSeconds], [1, 0], clamp)
      : 1;

  const filter = [
    layer.brightness === 1 ? "" : `brightness(${layer.brightness})`,
    layer.blur ? `blur(${layer.blur}px)` : "",
  ]
    .join(" ")
    .trim();

  const box: React.CSSProperties = cover
    ? { inset: 0 }
    : { left: `${layer.x}%`, top: `${layer.y}%`, width };
  const center = cover ? "" : "translate(-50%, -50%) ";

  return (
    <div
      style={{
        position: "absolute",
        ...box,
        opacity: fadeIn * fadeOut * layer.opacity,
        filter: filter || undefined,
        transform:
          center +
          `translate(${mix("x") + floatX}px, ${mix("y") + floatY}px) ` +
          `rotate(${layer.rotate + mix("rotate") + floatRotate}deg) ` +
          `scale(${mix("scale") * pulse}) ` +
          (layer.flip ? "scaleX(-1)" : ""),
      }}
    >
      {layer.src === null ? (
        <Missing name={layer.image} />
      ) : layer.wave > 0 && !cover ? (
        <WavyImage src={layer.src} width={width} amount={layer.wave} />
      ) : (
        <Img
          src={layer.src}
          style={{
            display: "block",
            width: "100%",
            height: cover ? "100%" : "auto",
            objectFit: "cover",
          }}
        />
      )}
    </div>
  );
};

const Missing: React.FC<{ name: string }> = ({ name }) => (
  <div
    style={{
      border: "4px dashed #ff9a3d",
      color: "#ff9a3d",
      font: "600 40px sans-serif",
      padding: "120px 30px",
      textAlign: "center",
    }}
  >
    images/ に「{name}」を入れてください
  </div>
);
