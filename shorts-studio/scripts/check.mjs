// 素材の過不足と動画の長さを確認する（ファイルは変更しない）
import { inspect, pickVideo } from "./lib.mjs";

process.exitCode = inspect(pickVideo()) ? 1 : 0;
