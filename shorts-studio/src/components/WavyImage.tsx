import { useLayoutEffect, useRef, useState } from "react";
import { cancelRender, continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";

const STRIP = 2;

/**
 * 1枚の画像を細い帯に分けてずらし、水中で揺らぐように見せる。
 * 縦長の画像は下側ほど、横長の画像は右側ほど大きく揺れる。
 */
export const WavyImage: React.FC<{
  src: string;
  width: number;
  amount: number;
}> = ({ src, width, amount }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bitmap, setBitmap] = useState<HTMLCanvasElement | null>(null);
  const pad = Math.ceil(34 * amount);

  useLayoutEffect(() => {
    const handle = delayRender(`画像を読み込み中: ${src}`);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = Math.round(width);
      c.height = Math.round((width * img.naturalHeight) / img.naturalWidth);
      const ctx = c.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, c.width, c.height);
      setBitmap(c);
      // React が描き終えてから次へ進める
      requestAnimationFrame(() => continueRender(handle));
    };
    img.onerror = () => cancelRender(new Error(`画像を開けません: ${src}`));
    img.src = src;
    return () => {
      img.onload = null;
      img.onerror = null;
      continueRender(handle);
    };
  }, [src, width]);

  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !bitmap) return;
    const { width: w, height: h } = bitmap;
    const t = frame / fps;
    const tall = h >= w;
    const length = tall ? h : w;
    ctx.clearRect(0, 0, w + pad * 2, h + pad * 2);
    for (let i = 0; i < length; i += STRIP) {
      const p = i / length;
      const size = Math.min(STRIP, length - i);
      const shift =
        (Math.sin(t * 2.1 - p * 6) * 24 + Math.sin(t * 1.3 - p * 11) * 8) *
        amount *
        p ** 1.4;
      if (tall) ctx.drawImage(bitmap, 0, i, w, size, pad + shift, pad + i, w, size);
      else ctx.drawImage(bitmap, i, 0, size, h, pad + i, pad + shift, size, h);
    }
  }, [bitmap, frame, fps, amount, pad]);

  return (
    <canvas
      ref={canvas}
      width={(bitmap?.width ?? 1) + pad * 2}
      height={(bitmap?.height ?? 1) + pad * 2}
      style={{ display: "block", margin: -pad }}
    />
  );
};
