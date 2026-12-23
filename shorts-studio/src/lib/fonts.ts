import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

export const DISPLAY = "Barlow Condensed";
export const BODY = "Barlow";

export const PIXEL_HUD = "PressStart";
export const PIXEL_BODY = "Jersey";

const load = (family: string, weight: string, file: string) =>
  loadFont({ family, weight, url: staticFile(`fonts/${file}`) });

load(DISPLAY, "500", "barlow-condensed-latin-500-normal.woff2");
load(DISPLAY, "700", "barlow-condensed-latin-700-normal.woff2");
load(BODY, "600", "barlow-latin-600-normal.woff2");
load(PIXEL_HUD, "400", "press-start-2p-latin-400-normal.woff2");
load(PIXEL_BODY, "400", "jersey-10-latin-400-normal.woff2");
load(BODY, "700", "barlow-latin-700-normal.woff2");
