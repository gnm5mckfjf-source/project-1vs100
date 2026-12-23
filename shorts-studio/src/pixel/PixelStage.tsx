import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  random,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { heartbeat, motionProgress, poses, type Pose } from "../components/Layer";
import type { LayerData, LoadedScene, LoadedVideo } from "../lib/load";

const DOT = 4; // 1ドット = 動画の4px
const W = 1080 / DOT;
const H = 1920 / DOT;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
// 市松状に少しずつ切り替えるための順番表
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

type Images = Map<string, HTMLImageElement>;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`画像を開けません: ${src}`));
    img.src = src;
  });

const newCanvas = () => {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  return c.getContext("2d", { willReadFrequently: true })!;
};

const drawLayer = (
  ctx: CanvasRenderingContext2D,
  layer: LayerData,
  images: Images,
  t: number,
  scene: LoadedScene,
  seed: string,
) => {
  if (t < layer.delay || (layer.until !== undefined && t >= layer.until)) return;
  const img = layer.src ? images.get(layer.src) : undefined;
  if (!img) {
    ctx.strokeStyle = "#ff9a3d";
    ctx.strokeRect((layer.x / 100) * W - 30.5, (layer.y / 100) * H - 30.5, 60, 60);
    return;
  }
  const fw = img.naturalWidth / layer.frames;
  const fh = img.naturalHeight;
  const step = Math.max(0, Math.floor((t - layer.frameStart) * layer.frameFps + 1e-6));
  const cell = layer.loop ? step % layer.frames : Math.min(step, layer.frames - 1);

  const { from, to } = poses(layer);
  const p = motionProgress(layer, t, scene.duration);
  const mix = (k: keyof Pose) => from[k] + (to[k] - from[k]) * p;
  const phase = random(seed) * Math.PI * 2;
  const cover = layer.fit === "cover";
  const base = cover
    ? Math.max(W / fw, H / fh, 1)
    : layer.width
      ? layer.width / DOT / fw
      : 1;
  const scale = base * mix("scale") * (1 + layer.pulse * heartbeat(t));
  const x = cover ? W / 2 : (layer.x / 100) * W;
  const y = cover ? H / 2 : (layer.y / 100) * H;
  const floatX = Math.sin(t * 0.9 + phase) * 3 * layer.float;
  const floatY = Math.sin(t * 2.2 + phase) * 5 * layer.float;

  const fade = interpolate(
    t,
    [layer.delay, layer.delay + Math.max(layer.fadeIn, 0.001)],
    [0, 1],
    clamp,
  );
  const out = layer.fadeOut
    ? interpolate(t, [scene.duration - layer.fadeOut, scene.duration], [1, 0], clamp)
    : 1;
  ctx.save();
  // なめらかに薄くせず、段階的に切り替えて昔のゲームらしくする
  ctx.globalAlpha = (Math.round(fade * out * 5) / 5) * layer.opacity;
  if (layer.brightness !== 1) ctx.filter = `brightness(${layer.brightness})`;
  ctx.translate(
    Math.round(x + mix("x") / DOT + floatX),
    Math.round(y + mix("y") / DOT + floatY),
  );
  ctx.rotate(((layer.rotate + mix("rotate")) * Math.PI) / 180);
  if (layer.flip) ctx.scale(-1, 1);
  const w = Math.round(fw * scale);
  const h = Math.round(fh * scale);
  ctx.drawImage(img, cell * fw, 0, fw, fh, -Math.round(w / 2), -Math.round(h / 2), w, h);
  ctx.restore();
};

const drawScene = (
  ctx: CanvasRenderingContext2D,
  scene: LoadedScene,
  images: Images,
  t: number,
  background: string,
  particle: string,
) => {
  let shake = 0;
  let zoom = 1;
  for (const e of scene.effects) {
    const p = (t - e.at) / e.seconds;
    if (p < 0 || p >= 1) continue;
    if (e.type === "shake") shake += (1 - p) * 7 * e.strength;
    if (e.type === "zoom") zoom += Math.sin(Math.PI * Math.sqrt(p)) * 0.18 * e.strength;
  }
  // 揺れは1秒に20回だけ向きを変える。30回だと細かすぎて見えない
  const tick = Math.floor(t * 20);
  const jolt = (axis: string) =>
    Math.round((random(`${scene.id}${axis}${tick}`) * 2 - 1) * shake);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);
  ctx.setTransform(
    zoom, 0, 0, zoom,
    Math.round((W / 2) * (1 - zoom)) + jolt("x"),
    Math.round(H * 0.42 * (1 - zoom)) + jolt("y"),
  );
  scene.layers.forEach((l, i) => {
    drawLayer(ctx, l, images, t, scene, `${scene.id}-${i}`);
    // 漂う光の粒は背景のすぐ手前に置く
    if (i === 0) drawPlankton(ctx, t, particle);
  });

  for (const [i, e] of scene.effects.entries()) {
    const p = (t - e.at) / e.seconds;
    if (e.type !== "burst" || p < 0 || p >= 1) continue;
    ctx.fillStyle = e.color;
    const n = Math.round(46 * e.strength);
    for (let k = 0; k < n; k++) {
      const r = (key: string) => random(`${scene.id}${i}${key}${k}`);
      if (p > 0.45 + r("life") * 0.55) continue;
      const angle = r("a") * Math.PI * 2;
      const distance = (1 - (1 - p) ** 3) * (18 + r("d") * 95);
      const size = Math.max(1, Math.round((1 - p) * (2 + r("s") * 4)));
      ctx.fillStyle = k % 3 === 0 ? "#ffffff" : e.color;
      ctx.fillRect(
        Math.round((e.x / 100) * W + Math.cos(angle) * distance),
        Math.round((e.y / 100) * H + Math.sin(angle) * distance + p * p * 24),
        size,
        size,
      );
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const e of scene.effects) {
    const p = (t - e.at) / e.seconds;
    if (e.type !== "flash" || p < 0 || p >= 1) continue;
    ctx.globalAlpha = Math.min(1, (Math.ceil((1 - p) * 4) / 4) * 0.85 * e.strength);
    ctx.fillStyle = e.color;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
};

const drawPlankton = (ctx: CanvasRenderingContext2D, t: number, color: string) => {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < 46; i++) {
    const near = random(`n${i}`);
    const y = H - ((random(`y${i}`) * H + t * (4 + near * 14)) % H);
    const x = random(`x${i}`) * W + Math.sin(t * 0.8 + i) * 4;
    ctx.globalAlpha = Math.sin(t * (1.5 + near * 2) + i * 2) > 0 ? 0.75 : 0.3;
    const size = near > 0.85 ? 2 : 1;
    ctx.fillRect(Math.round(x), Math.round(y), size, size);
  }
  ctx.restore();
};

export const PixelStage: React.FC<{ loaded: LoadedVideo }> = ({ loaded }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [images, setImages] = useState<Images | null>(null);
  const { scenes, video } = loaded;

  const sources = useMemo(
    () => [
      ...new Set(
        scenes.flatMap((s) => s.layers.flatMap((l) => (l.src ? [l.src] : []))),
      ),
    ],
    [scenes],
  );
  const buffers = useMemo(() => [newCanvas(), newCanvas()], []);

  useLayoutEffect(() => {
    let active = true;
    const handle = delayRender("ドット絵を読み込み中");
    Promise.all(sources.map(async (s) => [s, await loadImage(s)] as const))
      .then((entries) => {
        if (!active) return;
        setImages(new Map(entries));
        requestAnimationFrame(() => continueRender(handle));
      })
      .catch((e) => {
        if (active) cancelRender(e);
      });
    return () => {
      active = false;
      continueRender(handle);
    };
  }, [sources]);

  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !images) return;
    const t = frame / fps;
    let index = 0;
    scenes.forEach((s, i) => {
      if (frame >= Math.round(s.from * fps)) index = i;
    });
    const { background, primary } = video.colors;
    const draw = (target: CanvasRenderingContext2D, i: number) =>
      drawScene(target, scenes[i], images, t - scenes[i].from, background, primary);

    const [a, b] = buffers;
    draw(a, index);
    const since = t - scenes[index].from;
    const cross = video.transitionSeconds;
    if (index > 0 && since < cross) {
      // 前の場面の点を、市松状に残しながら入れ替える
      draw(b, index - 1);
      const next = a.getImageData(0, 0, W, H);
      const prev = b.getImageData(0, 0, W, H);
      const to = new Uint32Array(next.data.buffer);
      const old = new Uint32Array(prev.data.buffer);
      const level = (since / cross) * 16;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          // 2ドット単位にして、切り替わりの粒を見えやすくする
          if (BAYER[((y >> 1) & 3) * 4 + ((x >> 1) & 3)] >= level) {
            to[y * W + x] = old[y * W + x];
          }
        }
      }
      a.putImageData(next, 0, 0);
    }
    ctx.drawImage(a.canvas, 0, 0);
  }, [images, frame, fps, scenes, video, buffers]);

  return (
    <canvas
      ref={canvas}
      width={W}
      height={H}
      style={{ position: "absolute", width: "100%", height: "100%", imageRendering: "pixelated" }}
    />
  );
};
