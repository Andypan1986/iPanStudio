import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { MotionBlockId, SceneItem, SfxId, StoryboardData, TransitionId } from './types/storyboard';
import { STUDIO_THEMES } from './themes/presets';
import { BrandChrome, DynamicCaptions } from './components/Overlays';
import { DynamicStageAvatar } from './components/DynamicStageAvatar';
import { ShouzhuoCursorOverlay } from './components/ShouzhuoCursor';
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
  IP23_StyleWallGrid,
  IP24_StyleSpotlight,
} from './blocks/ExtendedBlocks';
import {
  IP17_KineticType,
  IP18_BrowserShowcase,
  IP19_ChatBubbleAI,
  IP20_TimelineMilestone,
  IP21_SocialProofWall,
  IP22_FullBleedBroll,
} from './blocks/ProBlocks';
import { IP25_InkCollageCard, IP26_VibeDesktopStage } from './blocks/VibeMotionBlocks';
import { IP27_StickmanAwakening } from './blocks/StickmanCliffBlock';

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
  IP17_KineticType,
  IP18_BrowserShowcase,
  IP19_ChatBubbleAI,
  IP20_TimelineMilestone,
  IP21_SocialProofWall,
  IP22_FullBleedBroll,
  IP23_StyleWallGrid,
  IP24_StyleSpotlight,
  IP25_InkCollageCard,
  IP26_VibeDesktopStage,
  IP27_StickmanAwakening,
};

/**
 * 守拙 Shouzhuo 双层频段配音法则 + Video Shotcraft 自动踩点：
 * - 70%~85% 常规动作由低中频实体基底承担（whoosh / ui_click / soft_click / paper_slap / type_click）
 * - <= 30% 关键转折/数据/收尾点用高频中和层（select_confirm / ding_chime / success_chord）提亮
 */
function resolveAutoSfx(scene: SceneItem, idx: number, transition: TransitionId): Exclude<SfxId, 'auto' | 'none'> {
  if (idx === 0) return 'bass_drop';
  if (scene.block === 'IP25_InkCollageCard') return 'paper_slap';
  if (scene.block === 'IP26_VibeDesktopStage') return 'ui_click';
  if (scene.block === 'IP12_QuoteImpact' || scene.block === 'IP17_KineticType' || scene.block === 'IP23_StyleWallGrid') return 'bass_drop';
  if (scene.block === 'IP02_MythStrike') return 'glitch_hit';
  if (scene.block === 'IP09_CodeTerminal') return 'type_click';
  if (scene.block === 'IP14_ChecklistQA' || scene.block === 'IP16_OutroCTA') return 'success_chord';
  if (scene.block === 'IP06_KpiMetrics' || scene.block === 'IP13_ChartBars') return idx % 2 === 0 ? 'select_confirm' : 'ding_chime';
  if (scene.block === 'IP21_SocialProofWall') return 'select_confirm';
  if (scene.block === 'IP19_ChatBubbleAI' || scene.block === 'IP07_StepCards') return 'soft_click';
  if (scene.cursorCue?.enabled) return 'ui_click';
  if (transition === 'flash-cut' || scene.block === 'IP10_ScreenFocus' || scene.block === 'IP18_BrowserShowcase' || scene.block === 'IP24_StyleSpotlight') return 'shutter_snap';
  if (transition === 'cross-blur' || scene.block === 'IP11_PaperNote' || scene.block === 'IP22_FullBleedBroll') return 'whoosh_soft';
  return 'whoosh_fast';
}

const SceneWrapper: React.FC<{
  scene: SceneItem;
  sceneIdx: number;
  storyboard: StoryboardData;
  rmsSlice: number[];
  mouthSlice: number[];
  mouthOpenSlice: number[];
  prosodySlice: number[];
}> = ({ scene, sceneIdx, storyboard, rmsSlice, mouthSlice, mouthOpenSlice, prosodySlice }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames, fps } = useVideoConfig();
  const isPortrait = height > width;
  const theme = STUDIO_THEMES[scene.themeOverride || storyboard.theme] || STUDIO_THEMES['obsidian-cyber'];
  const BlockComp = BLOCK_MAP[scene.block] || IP01_HeroTitle;

  const transition: TransitionId = scene.transition || storyboard.defaultTransition || 'smooth-slide';
  const transProgress = spring({
    frame,
    fps,
    config:
      transition === 'flash-cut'
        ? { damping: 24, stiffness: 280, mass: 0.45 }
        : transition === 'zoom-burst'
          ? { damping: 18, stiffness: 190, mass: 0.7 }
          : { damping: 22, stiffness: 145, mass: 0.85 },
  });

  // 计算 6 大电影转场入场样式（首镜温柔入场，后续镜头执行选定转场）
  let stageTransform = '';
  let stageFilter = 'none';
  let stageClip: string | undefined;
  let flashOverlayOpacity = 0;

  if (sceneIdx > 0 || transition === 'zoom-burst') {
    switch (transition) {
      case 'smooth-slide':
        stageTransform = `translateX(${interpolate(transProgress, [0, 1], [110, 0]).toFixed(1)}px)`;
        break;
      case 'zoom-burst':
        stageTransform = `scale(${interpolate(transProgress, [0, 1], [1.14, 1]).toFixed(4)})`;
        break;
      case 'wipe-glass': {
        const pct = Math.round(interpolate(transProgress, [0, 1], [100, 0]));
        stageClip = `inset(0 ${pct}% 0 0)`;
        break;
      }
      case 'cross-blur': {
        const blurPx = interpolate(transProgress, [0, 1], [14, 0]);
        stageFilter = blurPx > 0.3 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
        stageTransform = `scale(${interpolate(transProgress, [0, 1], [1.04, 1]).toFixed(4)})`;
        break;
      }
      case 'flip-card':
        stageTransform = `perspective(1200px) rotateY(${interpolate(transProgress, [0, 1], [-18, 0]).toFixed(2)}deg) scale(${interpolate(transProgress, [0, 1], [0.94, 1]).toFixed(4)})`;
        break;
      case 'flash-cut':
        stageTransform = `scale(${interpolate(transProgress, [0, 1], [1.06, 1]).toFixed(4)})`;
        flashOverlayOpacity = interpolate(frame, [0, 4, 11], [0.55, 0.25, 0], { extrapolateRight: 'clamp' });
        break;
      default:
        break;
    }
  }

  const fadeIn = interpolate(frame, [0, 8], [0.25, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeOut = interpolate(
    frame,
    [Math.max(0, durationInFrames - 9), durationInFrames],
    [1, 0.25],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const heroAvatarUrl = storyboard.avatar?.enabled
    ? (scene.emotion && storyboard.avatar.expressions?.[scene.emotion] && scene.block === 'IP16_OutroCTA'
        ? storyboard.avatar.expressions[scene.emotion]
        : storyboard.avatar.bustUrl)
    : undefined;
  // 若全局灵动舞台人物启用了 C位/破框模式，开场与结尾不再重复渲染静态立绘，改由活体灵动人物独挑大梁！
  const avoidDuplicateStaticHero = Boolean(storyboard.avatar?.enabled && (storyboard.avatar.talkingVideoUrl || storyboard.avatar.visemeFrames));

  // 纯净全屏微电影模式（如火柴人悬崖寓言）：跳过顶部品牌 HUD 与安全区裁切，让电影画面 100% 满屏呈现！
  const isFullCinema = scene.block === 'IP27_StickmanAwakening';

  if (isFullCinema) {
    const cinemaFadeIn = interpolate(frame, [0, Math.round(fps * 0.45)], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const cinemaFadeOut = interpolate(
      frame,
      [Math.max(0, durationInFrames - Math.round(fps * 0.5)), durationInFrames],
      [1, 0],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
    );
    return (
      <AbsoluteFill style={{ background: '#03060C', opacity: Math.min(cinemaFadeIn, cinemaFadeOut) }}>
        <BlockComp
          scene={scene}
          theme={theme}
          isPortrait={isPortrait}
          rmsSlice={rmsSlice}
        />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill>
      <BrandChrome
        theme={theme}
        brandName={storyboard.brandName || 'iPanStudio'}
        episodeTag={storyboard.episodeTag || 'EP.01'}
        kicker={scene.kicker}
        showSafeZone={storyboard.showSafeZone}
      />

      {/* 主舞台安全内容区 + 电影转场层 */}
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
          opacity: Math.min(fadeIn, fadeOut),
          transform: stageTransform || undefined,
          filter: stageFilter !== 'none' ? stageFilter : undefined,
          clipPath: stageClip,
        }}
      >
        <BlockComp
          scene={scene}
          theme={theme}
          isPortrait={isPortrait}
          rmsSlice={rmsSlice}
          avatarBustUrl={avoidDuplicateStaticHero ? undefined : heroAvatarUrl}
        />
      </div>

      {/* 守拙物理鼠标覆层（任意镜头一键开启 cursorCue 即可叠加微弧点击与名牌跟随） */}
      {scene.cursorCue?.enabled && scene.block !== 'IP26_VibeDesktopStage' && (
        <ShouzhuoCursorOverlay cue={scene.cursorCue} />
      )}

      {/* 闪切高光覆层 */}
      {flashOverlayOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            background: '#FFFFFF',
            opacity: flashOverlayOpacity,
            pointerEvents: 'none',
            zIndex: 80,
          }}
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
  const sfxBase = (storyboard.sfxBaseUrl || '/static/vault/assets/sfx').replace(/\/$/, '');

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

        const transition: TransitionId = scene.transition || storyboard.defaultTransition || 'smooth-slide';
        const sfxChoice: SfxId =
          scene.sfx || (storyboard.autoSfx !== false ? 'auto' : 'none');
        const resolvedSfx =
          sfxChoice === 'none'
            ? null
            : sfxChoice === 'auto'
              ? resolveAutoSfx(scene, idx, transition)
              : sfxChoice;
        const sfxUrl = resolvedSfx ? `${sfxBase}/${resolvedSfx}.wav` : null;

        return (
          <Sequence
            key={scene.id || idx}
            from={startFrame}
            durationInFrames={durationInFrames}
            name={`${scene.block} - ${scene.title}`}
          >
            {sfxUrl && <Audio src={sfxUrl} volume={scene.sfxVolume ?? 0.24} />}
            <SceneWrapper
              scene={scene}
              sceneIdx={idx}
              storyboard={storyboard}
              rmsSlice={rmsSlice}
              mouthSlice={mouthSlice}
              mouthOpenSlice={mouthOpenSlice}
              prosodySlice={prosodySlice}
            />
          </Sequence>
        );
      })}

      {/* 全局舞台灵动 3D 主播：支持 AI 电影活体视频 & 8音素精准对口型，镜间丝滑弹簧变大缩小变形移位！ */}
      <DynamicStageAvatar storyboard={storyboard} />

      <DynamicCaptions
        subtitles={storyboard.subtitles || []}
        theme={theme}
        styleMode={storyboard.captionStyle || 'pill'}
        cinemaMode={storyboard.scenes.length > 0 && storyboard.scenes.every((s) => s.block === 'IP27_StickmanAwakening')}
      />
    </AbsoluteFill>
  );
};
