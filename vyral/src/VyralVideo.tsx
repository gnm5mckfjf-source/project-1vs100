import { AbsoluteFill, Html5Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import { Brand, DraftMark, Header } from "./components/Chrome";
import { LinesCard } from "./components/LinesCard";
import { RankSection } from "./components/RankSection";
import { Subtitles } from "./components/Subtitles";
import { TransitionIn } from "./components/TransitionIn";
import { useFonts } from "./fonts";
import type { VideoProps } from "./Root";
import { sectionName } from "./schema";
import { bgmVolume } from "./timeline";

export const VyralVideo: React.FC<VideoProps> = ({ project, publish, missing, timeline }) => {
  const { fps } = useVideoConfig();
  const fontsReady = useFonts(project, missing);
  if (!timeline || !fontsReady) return null;

  const has = (src: string) => !missing.includes(src);
  const { sounds } = project;
  // タイトルは順位のセクションが続いている間だけ出す
  const ranks = timeline.sections.filter((s) => s.section.type === "rank");
  const headerFrom = ranks[0] ? ranks[0].from + ranks[0].transitionFrames : 0;
  const last = ranks[ranks.length - 1];
  const headerTo = last ? last.from + last.frames : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: project.style.background }}>
      {timeline.sections.map((s, i) => (
        <Sequence key={i} from={s.from} durationInFrames={s.frames + s.tail} name={sectionName(s.section)}>
          <TransitionIn type={s.section.transition.type} frames={s.transitionFrames} background={project.style.background}>
            {s.section.type === "rank" ? (
              <RankSection project={project} section={s.section} missing={missing} frames={s.frames} tail={s.tail} />
            ) : (
              <LinesCard project={project} section={s.section} missing={missing} frames={s.frames} tail={s.tail} />
            )}
          </TransitionIn>
        </Sequence>
      ))}

      {headerTo > headerFrom && (
        <Sequence from={headerFrom} durationInFrames={headerTo - headerFrom} name="タイトル">
          <Header project={project} />
          <Brand project={project} missing={missing} />
        </Sequence>
      )}
      <Subtitles project={project} subtitles={timeline.sections.flatMap((s) => s.subtitles)} />
      {!publish && <DraftMark />}

      {project.bgm && has(project.bgm.src) && (
        <Html5Audio
          name="BGM"
          loop
          src={staticFile(project.bgm.src)}
          volume={(frame) => bgmVolume(frame, project.bgm!, timeline)}
          loopVolumeCurveBehavior="extend"
        />
      )}
      {project.narration && has(project.narration.src) && (
        <Sequence from={Math.round(project.narration.at * fps)} name="ナレーション" layout="none">
          <Html5Audio src={staticFile(project.narration.src)} volume={project.narration.volume} />
        </Sequence>
      )}
      {timeline.sections.map((s, i) => {
        const auto = [
          i > 0 && s.section.transition.type !== "none" ? sounds.transition : undefined,
          s.section.type === "rank" ? (s.section.rank === 1 && sounds.champion ? sounds.champion : sounds.rank) : undefined,
        ].flatMap((x) => (x ? [{ ...x, at: 0 }] : []));
        const effects = [...auto, ...s.section.soundEffects].filter((e) => has(e.src));
        const n = s.section.narration;
        return (
          <Sequence key={i} from={s.from} name={`${sectionName(s.section)} 音声`} layout="none">
            {effects.map((e, j) => (
              <Sequence key={j} from={Math.round(e.at * fps)} name="効果音" layout="none">
                <Html5Audio src={staticFile(e.src)} volume={e.volume} />
              </Sequence>
            ))}
            {n && has(n.src) && (
              <Sequence from={Math.round(n.at * fps)} name="ナレーション" layout="none">
                <Html5Audio src={staticFile(n.src)} volume={n.volume} />
              </Sequence>
            )}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
