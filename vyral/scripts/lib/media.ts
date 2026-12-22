import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

export const exec = async (cmd: "ffmpeg" | "ffprobe", args: string[]) => {
  try {
    return await run(cmd, args, { maxBuffer: 64 * 1024 * 1024 });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`${cmd} が見つかりません。FFmpegをインストールしてください（Mac: brew install ffmpeg / Windows: winget install ffmpeg）`);
    }
    throw e;
  }
};

export type MediaInfo = {
  duration: number;
  video?: { codec: string; width: number; height: number; fps: number; pixFmt: string };
  audio?: { codec: string; sampleRate: number };
};

export const probe = async (file: string): Promise<MediaInfo> => {
  const { stdout } = await exec("ffprobe", ["-v", "error", "-of", "json", "-show_format", "-show_streams", file]);
  const j = JSON.parse(stdout);
  const v = j.streams.find((s: { codec_type: string }) => s.codec_type === "video");
  const a = j.streams.find((s: { codec_type: string }) => s.codec_type === "audio");
  const [num, den] = (v?.avg_frame_rate ?? "0/1").split("/").map(Number);
  return {
    duration: Number(j.format.duration ?? 0),
    video: v && { codec: v.codec_name, width: v.width, height: v.height, fps: den ? num / den : 0, pixFmt: v.pix_fmt },
    audio: a && { codec: a.codec_name, sampleRate: Number(a.sample_rate) },
  };
};
