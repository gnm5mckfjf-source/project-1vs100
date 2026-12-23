import { useMemo } from "react";
import { AbsoluteFill, random, useCurrentFrame, useVideoConfig } from "remotion";
import type { Video } from "../lib/load";

const W = 1080;
const H = 1920;
const mod = (n: number, m: number) => ((n % m) + m) % m;

// 深海の暗い水と、降り続けるマリンスノー
export const Background: React.FC<{ colors: Video["colors"] }> = ({ colors }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const snow = useMemo(
    () =>
      new Array(90).fill(0).map((_, i) => {
        const near = random(`near${i}`) ** 3;
        return {
          x: random(`x${i}`) * W,
          y: random(`y${i}`) * H,
          r: 1.2 + near * 5,
          speed: 14 + near * 60,
          sway: 8 + random(`s${i}`) * 26,
          phase: random(`p${i}`) * 6.28,
          opacity: 0.16 + random(`o${i}`) * 0.4 - near * 0.2,
        };
      }),
    [],
  );

  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 85% 48% at ${50 + Math.sin(t * 0.22) * 9}% ${38 + Math.cos(t * 0.17) * 4}%, ${colors.glow} 0%, transparent 100%)`,
          opacity: 0.8 + Math.sin(t * 0.5) * 0.08,
        }}
      />
      <svg width={W} height={H} style={{ position: "absolute" }}>
        {snow.map((s, i) => (
          <circle
            key={i}
            cx={s.x + Math.sin(t * 0.6 + s.phase) * s.sway}
            cy={mod(s.y + t * s.speed, H + 40) - 20}
            r={s.r}
            fill={colors.primary}
            opacity={Math.max(0.08, s.opacity)}
          />
        ))}
      </svg>
    </AbsoluteFill>
  );
};
