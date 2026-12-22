import { Config } from "@remotion/cli/config";

// Studio（プレビュー）用の設定。書き出しの設定は scripts/render.ts にある
Config.setPublicDir("./assets");
Config.setEntryPoint("./src/index.ts");
if (process.env.REMOTION_BROWSER) Config.setBrowserExecutable(process.env.REMOTION_BROWSER);
