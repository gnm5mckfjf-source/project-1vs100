import { Audio } from "@remotion/media";
import { useAudioData } from "@remotion/media-utils";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AbsoluteFill,
  cancelRender,
  continueRender,
  delayRender,
  random,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { PIXEL_HUD } from "../lib/fonts";
import type { LoadedEnding } from "../lib/load";
import {
  BAYER,
  beatPulse,
  DOT,
  H,
  loadImage,
  SILENCE,
  soundBars,
  W,
} from "../pixel/PixelStage";

// 公式エンディング。動きはすべて「拍」で決まるので、BPM を変えれば全体が付いてくる。
const BLUE = "#2a6cff";
const PURPLE = "#a03cff";
const CYAN = "#22d8ff";
const NIGHT = "#05030f";
const BOOTH = 272; // DJブースの上端。猫はこの後ろから飛び出す

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** 行き過ぎてから戻る動き */
const outBack = (p: number, over = 1.9) => {
  const q = clamp01(p) - 1;
  return 1 + (over + 1) * q ** 3 + over * q * q;
};

type Art = {
  mascot: HTMLImageElement | null;
  glasses: HTMLImageElement | null;
  logo: HTMLImageElement | null;
};
type Ctx = CanvasRenderingContext2D;

const canvasOf = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
};

/** 跳ねても下の切れ目が見えないよう、いちばん下の行を下へ伸ばす */
const extendDown = (img: HTMLImageElement) => {
  const { naturalWidth: w, naturalHeight: h } = img;
  const c = canvasOf(w, h + 40);
  c.drawImage(img, 0, 0);
  c.drawImage(img, 0, h - 1, w, 1, 0, h, w, 40);
  return c.canvas;
};

/** 絵の形をそのまま1色で塗ったもの */
const silhouette = (img: HTMLCanvasElement, color: string) => {
  const c = canvasOf(img.width, img.height);
  c.drawImage(img, 0, 0);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = color;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  return c.canvas;
};

const drawClub = (ctx: Ctx, beat: number, light: number, purple: boolean) => {
  ctx.fillStyle = NIGHT;
  ctx.fillRect(-W, -H, W * 3, H * 3);
  // 猫の後ろから広がる光の筋
  ctx.save();
  ctx.translate(W / 2, 200);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + beat * 0.09;
    ctx.globalAlpha = (i % 2 ? 0.3 : 0.55) * light;
    ctx.fillStyle = (i % 2 === 0) === purple ? PURPLE : BLUE;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 520, Math.sin(a) * 520);
    ctx.lineTo(Math.cos(a + 0.3) * 520, Math.sin(a + 0.3) * 520);
    ctx.fill();
  }
  ctx.restore();
  for (let i = 0; i < 50; i++) {
    ctx.globalAlpha = 0.25 + 0.6 * light * random(`a${i}`);
    ctx.fillStyle = i % 3 ? "#ffffff" : CYAN;
    ctx.fillRect(Math.round(random(`x${i}`) * W), Math.round(random(`y${i}`) * BOOTH), 1, 1);
  }
  ctx.globalAlpha = 1;
};

const drawBooth = (
  ctx: Ctx,
  bars: number[],
  light: number,
  purple: boolean,
  speakers: boolean,
) => {
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#0b0722";
  ctx.fillRect(-20, BOOTH, W + 40, H);
  ctx.fillStyle = purple ? PURPLE : BLUE;
  ctx.fillRect(-20, BOOTH, W + 40, 3);
  ctx.globalAlpha = 0.35 * light;
  ctx.fillRect(-20, BOOTH + 3, W + 40, 4);
  if (speakers) {
    // DROP でロゴが入る場所。それまでは低音で膨らむスピーカーを見せる
    const bass = Math.max(...bars.slice(0, 5));
    for (const x of [52, W / 2, W - 52]) {
      const dots = (r: number, color: string, alpha = 1) => {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        for (let y = -r; y <= r; y += 2) {
          const half = Math.round(Math.sqrt(r * r - y * y) / 2) * 2;
          ctx.fillRect(x - half, 330 + y, half * 2, 2);
        }
      };
      dots(34, purple ? PURPLE : BLUE, 0.4 + 0.6 * light);
      dots(31, "#140c38");
      dots(20 + Math.round(bass * 6), purple ? BLUE : PURPLE, 0.35 + 0.5 * light);
      dots(17 + Math.round(bass * 6), "#1d1250");
      dots(7 + Math.round(bass * 3), light > 0.6 ? CYAN : BLUE);
    }
  }
  const width = W / 18;
  bars.forEach((v, i) => {
    const lit = Math.round(v * 14);
    for (let k = 0; k < 14; k++) {
      ctx.globalAlpha = k < lit ? 0.95 : 0.12;
      ctx.fillStyle = k >= 10 ? "#ffffff" : k >= 5 ? PURPLE : BLUE;
      ctx.fillRect(Math.round(i * width) + 1, H - 8 - k * 6, Math.floor(width) - 2, 4);
    }
  });
  ctx.globalAlpha = 1;
};

const drawSparkle = (ctx: Ctx, x: number, y: number, size: number) => {
  const s = Math.round(size);
  ctx.fillStyle = CYAN;
  ctx.fillRect(x - s, y - 1, s * 2 + 1, 3);
  ctx.fillRect(x - 1, y - s, 3, s * 2 + 1);
  ctx.fillStyle = "#ffffff";
  const long = Math.round(s * 1.5);
  ctx.fillRect(x - long, y, long * 2 + 1, 1);
  ctx.fillRect(x, y - long, 1, long * 2 + 1);
  ctx.fillRect(x - 2, y - 2, 5, 5);
};

export const Ending: React.FC<{ ending: LoadedEnding }> = ({ ending }) => {
  const { config, mascotSrc, glassesSrc, logoSrc, bgmSrc } = ending;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [art, setArt] = useState<Art | null>(null);
  const audio = useAudioData(bgmSrc ?? SILENCE);

  useLayoutEffect(() => {
    let active = true;
    const handle = delayRender("エンディングの絵を読み込み中");
    const load = (src: string | null) => (src ? loadImage(src) : null);
    Promise.all([load(mascotSrc), load(glassesSrc), load(logoSrc)])
      .then(([mascot, glasses, logo]) => {
        if (!active) return;
        setArt({ mascot, glasses, logo });
        requestAnimationFrame(() => continueRender(handle));
      })
      .catch((e) => {
        if (active) cancelRender(e);
      });
    return () => {
      active = false;
      continueRender(handle);
    };
  }, [mascotSrc, glassesSrc, logoSrc]);

  const cat = useMemo(() => {
    if (!art?.mascot) return null;
    const body = extendDown(art.mascot);
    return { body, blue: silhouette(body, CYAN), purple: silhouette(body, PURPLE) };
  }, [art]);

  const t = frame / fps + 1e-4;
  const beat = (t * config.bpm) / 60;
  const { drop, beats } = config;
  const after = beat - drop; // DROP からの拍数（前はマイナス）
  const dropped = after >= 0;

  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d", { willReadFrequently: true });
    if (!ctx || !art) return;
    const bars = audio && bgmSrc
      ? soundBars(audio, t + config.musicStart, fps)
      : new Array<number>(18).fill(beatPulse(beat) * 0.6);
    const bass = Math.max(...bars.slice(0, 5));
    const whole = Math.floor(beat);
    const phase = beat - whole;
    const pulse = beatPulse(beat);
    const purple = whole % 2 === 1;
    // DROP の直前の半拍は、照明を落としてタメを作る
    const hush = dropped ? 0 : clamp01((after + 0.5) / 0.4);
    const light = (0.45 + 0.55 * Math.max(pulse, bass * 0.8)) * (1 - hush * 0.8);

    // カメラ
    const zoom = dropped
      ? 1 + 0.16 * Math.exp(-5 * after) + pulse * 0.03
      : 1 + pulse * 0.03 * (1 - hush) + hush * 0.12;
    const shake = dropped ? Math.exp(-2.6 * after) * 9 * config.shake : 0;
    const tick = Math.floor(t * 20);
    const jolt = (axis: string) => Math.round((random(`${axis}${tick}`) * 2 - 1) * shake);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(
      zoom, 0, 0, zoom,
      Math.round((W / 2) * (1 - zoom)) + jolt("x"),
      Math.round(200 * (1 - zoom)) + jolt("y"),
    );
    drawClub(ctx, beat, light, purple);

    const { mascot, glasses, logo } = art;
    if (mascot && cat) {
      const w = mascot.naturalWidth;
      const h = mascot.naturalHeight;
      const rise = (1 - outBack((beat + 0.18) / 0.62)) * h;
      const hop = beat < 0.62 ? 0 : Math.sin(Math.PI * phase) * (dropped ? 11 : 6) * (1 - hush);
      const squash = (beat < 0.62 ? 0 : pulse * (dropped ? 0.1 : 0.06)) + hush * 0.07;
      const lean = (purple ? -1 : 1) * (dropped ? 4 : 2.5) * (1 - hush) * outBack(phase / 0.45);
      const pop = dropped ? 1 + 0.12 * Math.exp(-4 * after) : 1;

      ctx.save();
      ctx.beginPath();
      ctx.rect(-W, -H, W * 3, H + BOOTH);
      ctx.clip();
      ctx.translate(Math.round(W / 2), Math.round(BOOTH + 10 + rise - hop));
      ctx.rotate((lean * Math.PI) / 180);
      ctx.scale(pop * (1 + squash * 0.7), pop * (1 - squash));
      const left = -Math.round(w / 2);
      // 低音に合わせて太くなる光の縁取り
      const r = Math.round((1 + bass * 3) * config.glow * (1 - hush * 0.6));
      if (r > 0) {
        for (const [ring, alpha] of [[r + 2, 0.35], [r, 0.9]] as const) {
          ctx.globalAlpha = alpha;
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2;
            ctx.drawImage(
              purple ? cat.purple : cat.blue,
              left + Math.round(Math.cos(a) * ring),
              -h + Math.round(Math.sin(a) * ring),
            );
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(cat.body, left, -h);

      // サングラスを横切る光。DROP の1拍後に走り、最後にキラッと光る
      if (glasses) {
        const sweep = (after - 1) / 0.7;
        const c = canvasOf(w, h);
        c.drawImage(glasses, 0, 0);
        c.globalCompositeOperation = "source-in";
        if (hush > 0) {
          c.fillStyle = `rgba(34,216,255,${hush * 0.75})`;
          c.fillRect(0, 0, w, h);
          ctx.drawImage(c.canvas, left, -h);
        } else if (sweep >= 0 && sweep < 1) {
          const x = 40 + sweep * 150;
          c.fillStyle = "#ffffff";
          c.beginPath();
          for (const [a, b] of [[0, 14], [19, 24]]) {
            c.moveTo(x + a, 0);
            c.lineTo(x + b, 0);
            c.lineTo(x + b - 60, h);
            c.lineTo(x + a - 60, h);
          }
          c.fill();
          ctx.drawImage(c.canvas, left, -h);
        }
        const spark = (after - 1.5) / 0.9;
        if (spark >= 0 && spark < 1) {
          drawSparkle(ctx, left + 152, -h + 66, 15 * Math.sin(Math.PI * Math.sqrt(spark)));
        }
      }
      ctx.restore();
    }

    drawBooth(ctx, bars, light, purple, !dropped);

    if (logo && dropped) {
      // 大きい状態から叩きつけて止める
      const slam = 1 + 0.9 * (1 - clamp01((after + 0.1) / 0.3)) ** 2;
      const size = slam * (1 + (after > 0.6 ? pulse * 0.05 : 0));
      const w = Math.round(logo.naturalWidth * 1.14 * size);
      const h = Math.round(logo.naturalHeight * 1.14 * size);
      ctx.drawImage(logo, Math.round((W - w) / 2), Math.round(286 - h / 2), w, h);
    }

    if (dropped && after < 1.6) {
      const p = after / 1.6;
      for (let k = 0; k < 90; k++) {
        const v = (key: string) => random(`spark${key}${k}`);
        if (p > 0.35 + v("life") * 0.65) continue;
        const a = v("a") * Math.PI * 2;
        const d = (1 - (1 - p) ** 3) * (50 + v("d") * 190);
        const s = Math.max(1, Math.round((1 - p) * (2 + v("s") * 4)));
        ctx.fillStyle = ["#ffffff", CYAN, "#ffd23c", PURPLE][k % 4];
        ctx.fillRect(
          Math.round(W / 2 + Math.cos(a) * d),
          Math.round(225 + Math.sin(a) * d + p * p * 60),
          s,
          s,
        );
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // 強い白の閃光は DROP の1回だけ
    if (dropped && after < 0.6) {
      ctx.globalAlpha = (Math.ceil((1 - after / 0.6) * 4) / 4) * 0.82 * config.flash;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    // 最後の1拍で、市松状に黒へ消える
    const gone = clamp01((beat - (beats - 1)) / 0.85) * 17;
    if (gone > 0) {
      const image = ctx.getImageData(0, 0, W, H);
      const dots = new Uint32Array(image.data.buffer);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (BAYER[((y >> 1) & 3) * 4 + ((x >> 1) & 3)] < gone - 1) dots[y * W + x] = 0xff000000;
        }
      }
      ctx.putImageData(image, 0, 0);
    }
  });

  // キャッチコピーは DROP の2拍後から、1拍ごとに1単語ずつ出す
  const words = config.tagline.split(" ").filter(Boolean);
  const tail = clamp01((beat - (beats - 1)) / 0.85);
  const size = Math.min(76, Math.floor(980 / Math.max(1, config.tagline.length)));

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <canvas
        ref={canvas}
        width={W}
        height={H}
        style={{ position: "absolute", width: "100%", height: "100%", imageRendering: "pixelated" }}
      />
      <div
        style={{
          position: "absolute",
          top: 345 * DOT,
          width: "100%",
          display: "flex",
          justifyContent: "center",
          gap: size,
          fontFamily: PIXEL_HUD,
          fontSize: size,
          lineHeight: 1,
          whiteSpace: "nowrap",
          opacity: Math.round((1 - tail) * 4) / 4,
        }}
      >
        {words.map((word, i) => {
          const age = after - 2 - i;
          return (
            <span
              key={i}
              style={{
                visibility: age >= 0 ? "visible" : "hidden",
                color: i === words.length - 1 ? CYAN : "#ffffff",
                transform: `scale(${age < 0.09 ? 1.1 : age < 0.17 ? 1.04 : 1})`,
                textShadow: "0 8px 0 #1a0a4a, 8px 0 0 #1a0a4a, -8px 0 0 #1a0a4a, 0 -8px 0 #1a0a4a",
              }}
            >
              {word}
            </span>
          );
        })}
      </div>
      {bgmSrc ? (
        <Audio
          src={bgmSrc}
          trimBefore={config.musicStart ? Math.round(config.musicStart * fps) : undefined}
          volume={config.volume}
        />
      ) : null}
    </AbsoluteFill>
  );
};
