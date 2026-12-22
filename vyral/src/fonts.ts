import { useEffect, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import type { Project } from "./schema";

// 1ファイル=1ファミリーとして読み込み、無い文字は次のフォントで補う
const names = (prefix: string, files: string[]) => files.map((_, i) => `${prefix}${i}`);
const stack = (families: string[]) => [...families, "sans-serif"].join(", ");

export const bodyFont = (p: Project) => stack(names("VyralBody", p.style.bodyFonts));
export const headingFont = (p: Project) =>
  stack([...names("VyralHeading", p.style.headingFonts), ...names("VyralBody", p.style.bodyFonts)]);

export const useFonts = (p: Project, missing: string[]) => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("フォントの読み込み"));
  useEffect(() => {
    const load = (prefix: string, files: string[]) =>
      files.map(async (file, i) => {
        if (missing.includes(file)) return;
        const face = new FontFace(`${prefix}${i}`, `url("${staticFile(file)}")`);
        document.fonts.add(await face.load());
      });
    Promise.all([...load("VyralHeading", p.style.headingFonts), ...load("VyralBody", p.style.bodyFonts)])
      .then(() => {
        setReady(true);
        continueRender(handle);
      })
      .catch(cancelRender);
  }, [handle, missing, p]);
  return ready;
};
