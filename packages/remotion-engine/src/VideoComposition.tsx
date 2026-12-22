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
}> = ({ scene, storyboard, rmsSlice }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const isPortrait = height > width;
  const theme = STUDIO_THEMES[scene.themeOverride || storyboard.theme] || STUDIO_THEMES['obsidian-cyber'];
  const BlockComp = BLOCK_MAP[scene.block] || IP01_HeroTitle;

  // 优雅的进退场过渡
  const fadeOut = interpolate(
    frame,
    [Math.max(0, durationInFrames - 10), durationInFrames],
    [1, 0.25],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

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
          avatarBustUrl={storyboard.avatar?.enabled ? storyboard.avatar.bustUrl : undefined}
        />
      </div>

      {/* 角落 3D IP 实时口型联动浮窗（避开本身已是大图展示 IP 的首尾帧） */}
      {storyboard.avatar?.enabled &&
        scene.showAvatar !== false &&
        scene.block !== 'IP01_HeroTitle' &&
        scene.block !== 'IP16_OutroCTA' && (
          <AvatarPresenter
            avatarUrl={storyboard.avatar.avatarUrl || storyboard.avatar.bustUrl}
            rms={rmsSlice}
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

  let cursorFrames = 0;

  return (
    <AbsoluteFill style={{ background: theme.bgBase }}>
      {/* 主音轨 */}
      {storyboard.audio?.masterUrl && <Audio src={storyboard.audio.masterUrl} />}

      {/* 逐镜时间轴编排 */}
      {storyboard.scenes.map((scene, idx) => {
        const startFrame = scene.startSec !== undefined ? Math.round(scene.startSec * fps) : cursorFrames;
        const durationInFrames = Math.max(30, Math.round((scene.durationSec || 4) * fps));
        cursorFrames = startFrame + durationInFrames;
        const rmsSlice = rmsAll.slice(startFrame, startFrame + durationInFrames);

        return (
          <Sequence
            key={scene.id || idx}
            from={startFrame}
            durationInFrames={durationInFrames}
            name={`${scene.block} - ${scene.title}`}
          >
            <SceneWrapper scene={scene} storyboard={storyboard} rmsSlice={rmsSlice} />
          </Sequence>
        );
      })}

      {/* 顶层动态高亮字幕 */}
      <DynamicCaptions
        subtitles={storyboard.subtitles || []}
        theme={theme}
        styleMode={storyboard.captionStyle || 'pill'}
      />
    </AbsoluteFill>
  );
};
