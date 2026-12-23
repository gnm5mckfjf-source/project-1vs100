import { AbsoluteFill } from "remotion";
import { Soundtrack } from "../components/Soundtrack";
import type { LoadedVideo } from "../lib/load";
import { PixelHud } from "./PixelHud";
import { PixelStage } from "./PixelStage";

// 16bit風スタイル。絵は 270×480 の粗い画面に描いて4倍に拡大し、
// 文字とステータス画面はその上に重ねる。
export const PixelVideo: React.FC<{ loaded: LoadedVideo }> = ({ loaded }) => (
  <AbsoluteFill style={{ backgroundColor: loaded.video.colors.background }}>
    <PixelStage loaded={loaded} />
    <PixelHud loaded={loaded} />
    <Soundtrack loaded={loaded} />
  </AbsoluteFill>
);
