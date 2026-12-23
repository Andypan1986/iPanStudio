import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { MotionBlockId, SceneItem, StoryboardData } from './types/storyboard';
import { STUDIO_THEMES } from './themes/presets';
import { AvatarPresenter, BrandChrome, DynamicCaptions } from './components/Overlays';
import {
  BlockProps,
  IP01_HeroTitle,
  IP02_MythStrike,
  IP03_FlowPipeline,
  IP04_CompareDeck,
  IP05_AudioSpectrum,
  IP06_KpiMetrics,
  IP07_StepCards,
  IP08_BeforeAfter,
} from './blocks/MotionBlocks';
import {
  IP09_CodeTerminal,
  IP10_ScreenFocus,
  IP11_PaperNote,
  IP12_QuoteImpact,
  IP13_ChartBars,
  IP14_ChecklistQA,
  IP15_SplitShowcase,
  IP16_OutroCTA,
} from './blocks/ExtendedBlocks';

const BLOCK_MAP: Record<MotionBlockId, React.FC<BlockProps>> = {
  IP01_HeroTitle,
  IP02_MythStrike,
  IP03_FlowPipeline,
  IP04_CompareDeck,
  IP05_AudioSpectrum,
  IP06_KpiMetrics,
  IP07_StepCards,
  IP08_BeforeAfter,
  IP09_CodeTerminal,
  IP10_ScreenFocus,
  IP11_PaperNote,
  IP12_QuoteImpact,
  IP13_ChartBars,
  IP14_ChecklistQA,
  IP15_SplitShowcase,
  IP16_OutroCTA,
};

const SceneWrapper: React.FC<{
  scene: SceneItem;
  storyboard: StoryboardData;
  rmsSlice: number[];
  mouthSlice: number[];
  mouthOpenSlice: number[];
  prosodySlice: number[];
}> = ({ scene, storyboard, rmsSlice, mouthSlice, mouthOpenSlice, prosodySlice }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const isPortrait = height > width;
  const theme = STUDIO_THEMES[scene.themeOverride || storyboard.theme] || STUDIO_THEMES['obsidian-cyber'];
  const BlockComp = BLOCK_MAP[scene.block] || IP01_HeroTitle;

  const fadeOut = interpolate(
    frame,
    [Math.max(0, durationInFrames - 10), durationInFrames],
    [1, 0.25],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const heroAvatarUrl = storyboard.avatar?.enabled
    ? (scene.emotion && storyboard.avatar.expressions?.[scene.emotion] && scene.block === 'IP16_OutroCTA'
        ? storyboard.avatar.expressions[scene.emotion]
        : storyboard.avatar.bustUrl)
    : undefined;

  return (
    <AbsoluteFill>
      <BrandChrome
        theme={theme}
        brandName={storyboard.brandName || 'iPanStudio'}
        episodeTag={storyboard.episodeTag || 'EP.01'}
        kicker={scene.kicker}
        showSafeZone={storyboard.showSafeZone}
      />

      {/* 主舞台安全内容区 */}
      <div
        style={{
          position: 'absolute',
          top: isPortrait ? 150 : 108,
          left: isPortrait ? 52 : 76,
          right: isPortrait ? 52 : 76,
          bottom: isPortrait ? 430 : 168,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 20,
          opacity: fadeOut,
        }}
      >
        <BlockComp
          scene={scene}
          theme={theme}
          isPortrait={isPortrait}
          rmsSlice={rmsSlice}
          avatarBustUrl={heroAvatarUrl}
        />
      </div>

      {/* 角落 3D IP 电影级舒缓自然连续对口型浮窗 */}
      {storyboard.avatar?.enabled && scene.showAvatar !== false && (
        <AvatarPresenter
          avatarUrl={storyboard.avatar.avatarUrl || storyboard.avatar.bustUrl}
          mouthFrames={storyboard.avatar.mouthFrames}
          expressions={storyboard.avatar.expressions}
          rms={rmsSlice}
          mouth={mouthSlice}
          mouthOpen={mouthOpenSlice}
          prosody={prosodySlice}
          emotion={scene.emotion || 'explain'}
          theme={theme}
          name={storyboard.avatar.name}
        />
      )}
    </AbsoluteFill>
  );
};

export const VideoComposition: React.FC<{ storyboard: StoryboardData }> = ({ storyboard }) => {
  const { fps } = useVideoConfig();
  const theme = STUDIO_THEMES[storyboard.theme] || STUDIO_THEMES['obsidian-cyber'];
  const rmsAll = storyboard.audio?.rmsData || [];
  const mouthAll = storyboard.audio?.mouthData || [];
  const mouthOpenAll = storyboard.audio?.mouthOpenData || [];
  const prosodyAll = storyboard.audio?.prosodyData || [];

  let cursorFrames = 0;

  return (
    <AbsoluteFill style={{ background: theme.bgBase }}>
      {storyboard.audio?.masterUrl && <Audio src={storyboard.audio.masterUrl} />}

      {storyboard.scenes.map((scene, idx) => {
        const startFrame = scene.startSec !== undefined ? Math.round(scene.startSec * fps) : cursorFrames;
        const durationInFrames = Math.max(30, Math.round((scene.durationSec || 4) * fps));
        cursorFrames = startFrame + durationInFrames;
        const rmsSlice = rmsAll.slice(startFrame, startFrame + durationInFrames);
        const mouthSlice = mouthAll.slice(startFrame, startFrame + durationInFrames);
        const mouthOpenSlice = mouthOpenAll.slice(startFrame, startFrame + durationInFrames);
        const prosodySlice = prosodyAll.slice(startFrame, startFrame + durationInFrames);

        return (
          <Sequence
            key={scene.id || idx}
            from={startFrame}
            durationInFrames={durationInFrames}
            name={`${scene.block} - ${scene.title}`}
          >
            <SceneWrapper
              scene={scene}
              storyboard={storyboard}
              rmsSlice={rmsSlice}
              mouthSlice={mouthSlice}
              mouthOpenSlice={mouthOpenSlice}
              prosodySlice={prosodySlice}
            />
          </Sequence>
        );
      })}

      <DynamicCaptions
        subtitles={storyboard.subtitles || []}
        theme={theme}
        styleMode={storyboard.captionStyle || 'pill'}
      />
    </AbsoluteFill>
  );
};
