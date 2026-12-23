import { getAudioDurationInSeconds } from "@remotion/media-utils";
import { getStaticFiles } from "@remotion/studio";
import { staticFile } from "remotion";
import type { z } from "zod";
import { findAudio, findImage, findVoice } from "./assets.mjs";
import { beatsToSeconds, endingSeconds, formatIssues, videoSchema } from "./schema.mjs";
import { buildTimeline } from "./timeline.mjs";

export type Video = z.infer<typeof videoSchema>;
export type SceneData = Video["scenes"][number];
export type LayerData = SceneData["layers"][number] & { src: string | null };
export type Subtitle = { text: string; from: number; to: number };

export type LoadedScene = Omit<SceneData, "layers" | "subtitles" | "sfx"> & {
  from: number;
  duration: number;
  layers: LayerData[];
  subtitles: Subtitle[];
  sfx: { src: string; at: number; volume: number }[];
  voiceSrc: string | null;
  voiceSeconds: number;
};

export type LoadedVideo = {
  video: Video;
  scenes: LoadedScene[];
  bgmSrc: string | null;
  totalSeconds: number; // 本編の長さ（エンディングは含まない）
  ending: LoadedEnding | null;
};

export type LoadedEnding = {
  config: NonNullable<Video["ending"]>;
  seconds: number;
  mascotSrc: string | null;
  glassesSrc: string | null;
  logoSrc: string | null;
  bgmSrc: string | null;
};

export const loadVideo = async (id: string): Promise<LoadedVideo> => {
  const all = getStaticFiles();
  const folder = (name: string, prefix = `videos/${id}/${name}/`) => {
    const entries = all.filter((f) => f.name.startsWith(prefix));
    return {
      names: entries.map((f) => f.name.slice(prefix.length)),
      // ?v= を付けて、同じ名前で差し替えたときに古い素材が残らないようにする
      src: (file: string | null) => {
        const hit = entries.find((f) => f.name === prefix + file);
        return hit ? `${hit.src}?v=${hit.lastModified}` : null;
      },
    };
  };
  const images = folder("images");
  const voices = folder("voice");
  const audio = folder("audio");
  const brand = folder("brand", "brand/");

  const response = await fetch(staticFile(`videos/${id}/video.json`), {
    cache: "no-store",
  });
  let json: unknown;
  try {
    json = await response.json();
  } catch (e) {
    throw new Error(
      `videos/${id}/video.json の書式が壊れています（カンマや " の抜けなど）: ${(e as Error).message}`,
    );
  }
  const parsed = videoSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error(
      `videos/${id}/video.json に間違いがあります:\n${formatIssues(parsed.error).join("\n")}`,
    );
  }
  const video = beatsToSeconds(parsed.data) as Video;

  const voiceSrc = video.scenes.map((s, i) =>
    voices.src(findVoice(voices.names, s, i)),
  );
  const voiceSeconds = await Promise.all(
    voiceSrc.map((src) => (src ? getAudioDurationInSeconds(src) : null)),
  );
  const timeline = buildTimeline(video, voiceSeconds);

  const e = video.ending;
  return {
    video,
    ending: e?.enabled
      ? {
          config: e,
          seconds: endingSeconds(video),
          mascotSrc: brand.src(findImage(brand.names, e.mascot)),
          glassesSrc: brand.src(findImage(brand.names, e.glasses)),
          logoSrc: brand.src(findImage(brand.names, e.logo)),
          bgmSrc: brand.src(findAudio(brand.names, e.bgm)),
        }
      : null,
    bgmSrc: audio.src(findAudio(audio.names, video.bgm.file)),
    totalSeconds: timeline.totalSeconds,
    scenes: video.scenes.map((s, i) => ({
      ...s,
      from: timeline.scenes[i].from,
      duration: timeline.scenes[i].seconds,
      subtitles: timeline.scenes[i].subtitles,
      voiceSrc: voiceSrc[i],
      voiceSeconds: voiceSeconds[i] ?? 0,
      layers: s.layers.map((l) => ({
        ...l,
        src: images.src(findImage(images.names, l.image)),
      })),
      sfx: s.sfx.flatMap((x) => {
        const src = audio.src(findAudio(audio.names, x.file));
        return src ? [{ src, at: x.at, volume: x.volume }] : [];
      }),
    })),
  };
};
