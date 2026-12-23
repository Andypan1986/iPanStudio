import React from 'react';
import { Img, OffthreadVideo, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import {
  AvatarPosition,
  AvatarShape,
  MotionBlockId,
  SceneItem,
  StoryboardData,
} from '../types/storyboard';
import { FONT_STACK_MONO, STUDIO_THEMES } from '../themes/presets';

interface ResolvedStagePose {
  /** 中心点 X（百分比 0~100） */
  xPct: number;
  /** 中心点 Y（百分比 0~100） */
  yPct: number;
  /** 基准像素宽度 */
  widthPx: number;
  /** 基准像素高度 */
  heightPx: number;
  /** 最终渲染形状 */
  shape: Exclude<AvatarShape, 'auto'>;
  /** 缩放倍率 */
  scale: number;
  /** 是否可见 */
  visible: boolean;
}

/** 导演级自动运镜配方：根据不同场景积木智能编排人物站位、尺寸与形状，绝不死板钉死左下角！ */
function resolveAutoDirector(
  block: MotionBlockId,
  sceneIdx: number,
  isPortrait: boolean
): { pos: Exclude<AvatarPosition, 'auto'>; shape: Exclude<AvatarShape, 'auto'>; scale: number } {
  if (sceneIdx === 0 || block === 'IP01_HeroTitle') {
    return { pos: isPortrait ? 'bottom-right' : 'center-right', shape: 'cutout', scale: isPortrait ? 1.25 : 1.38 };
  }
  if (block === 'IP16_OutroCTA') {
    return { pos: isPortrait ? 'center-stage' : 'center-right', shape: 'cutout', scale: isPortrait ? 1.32 : 1.48 };
  }
  if (block === 'IP12_QuoteImpact' || block === 'IP17_KineticType') {
    return { pos: isPortrait ? 'bottom-right' : 'bottom-right', shape: 'hexagon', scale: 1.18 };
  }
  if (block === 'IP18_BrowserShowcase' || block === 'IP10_ScreenFocus' || block === 'IP22_FullBleedBroll') {
    return { pos: isPortrait ? 'top-right' : 'bottom-right', shape: 'squircle', scale: 0.96 };
  }
  if (block === 'IP05_AudioSpectrum' || block === 'IP06_KpiMetrics' || block === 'IP13_ChartBars') {
    return { pos: isPortrait ? 'bottom-left' : 'center-left', shape: 'portrait-card', scale: 1.12 };
  }
  if (block === 'IP03_FlowPipeline' || block === 'IP20_TimelineMilestone' || block === 'IP14_ChecklistQA') {
    return { pos: 'bottom-right', shape: 'portrait-card', scale: 1.08 };
  }
  // 交替变化位置与形状，保持全片高度灵动感
  const cycle: Array<{ pos: Exclude<AvatarPosition, 'auto'>; shape: Exclude<AvatarShape, 'auto'>; scale: number }> = [
    { pos: 'bottom-right', shape: 'squircle', scale: 1.08 },
    { pos: 'bottom-left', shape: 'circle', scale: 1.02 },
    { pos: 'top-right', shape: 'hexagon', scale: 1.0 },
    { pos: 'bottom-right', shape: 'cutout', scale: 1.22 },
  ];
  return cycle[sceneIdx % cycle.length];
}

function getPoseForScene(
  scene: SceneItem,
  sceneIdx: number,
  storyboard: StoryboardData,
  isPortrait: boolean
): ResolvedStagePose {
  if (scene.showAvatar === false) {
    return { xPct: 84, yPct: 72, widthPx: 200, heightPx: 200, shape: 'circle', scale: 0.01, visible: false };
  }

  const autoDir = resolveAutoDirector(scene.block, sceneIdx, isPortrait);
  const rawShape = scene.avatarShape || storyboard.avatar?.shape || 'auto';
  const shape: Exclude<AvatarShape, 'auto'> = rawShape === 'auto' ? autoDir.shape : rawShape;

  const rawPos = scene.avatarPosition || storyboard.avatar?.position || 'auto';
  const pos: Exclude<AvatarPosition, 'auto'> = rawPos === 'auto' ? autoDir.pos : rawPos;

  const userScale = scene.avatarScale ?? storyboard.avatar?.scale ?? (rawPos === 'auto' ? autoDir.scale : 1.0);

  // 不同外形的黄金基准尺寸（像素）
  let baseW = isPortrait ? 240 : 230;
  let baseH = isPortrait ? 240 : 230;
  if (shape === 'cutout') {
    baseW = isPortrait ? 310 : 340;
    baseH = isPortrait ? 410 : 450;
  } else if (shape === 'portrait-card') {
    baseW = isPortrait ? 245 : 240;
    baseH = isPortrait ? 320 : 315;
  } else if (shape === 'cinema-hero') {
    baseW = isPortrait ? 480 : 460;
    baseH = isPortrait ? 600 : 580;
  } else if (shape === 'squircle') {
    baseW = isPortrait ? 250 : 240;
    baseH = isPortrait ? 275 : 265;
  } else if (shape === 'hexagon') {
    baseW = isPortrait ? 255 : 245;
    baseH = isPortrait ? 270 : 260;
  }

  // 根据 9:16 竖屏 vs 16:9 横屏安全区精准定位中心点 (xPct, yPct)
  let xPct = 82;
  let yPct = 70;
  if (shape === 'cinema-hero' || pos === 'center-stage') {
    xPct = 50;
    yPct = shape === 'cutout' ? (isPortrait ? 68 : 62) : isPortrait ? 52 : 50;
  } else if (pos === 'bottom-left') {
    xPct = isPortrait ? 19 : 13;
    yPct = isPortrait ? 73 : 76;
  } else if (pos === 'bottom-right') {
    xPct = isPortrait ? 80 : 86;
    yPct = isPortrait ? 73 : 74;
  } else if (pos === 'top-right') {
    xPct = isPortrait ? 81 : 87;
    yPct = isPortrait ? 22 : 26;
  } else if (pos === 'center-right') {
    xPct = isPortrait ? 77 : 83;
    yPct = isPortrait ? 64 : 56;
  } else if (pos === 'center-left') {
    xPct = isPortrait ? 23 : 16;
    yPct = isPortrait ? 64 : 56;
  }

  return {
    xPct,
    yPct,
    widthPx: baseW,
    heightPx: baseH,
    shape,
    scale: Math.max(0.55, Math.min(2.2, userScale)),
    visible: true,
  };
}

/**
 * 全局舞台级灵动 3D 主播引擎 (DynamicStageAvatar)：
 * 1. 双核精准对口型：
 *    - 电影级 AI 活体模式：直接播放阿里通义 `wan2.2-s2v` 驱动的活体说话视频（支持无框透明抠像 WebM 与影棚高清 MP4），
 *      真实唇形肌肉、牙齿、自然眨眼、挑眉、转头与丰富手势，全局连续播到底 0 切镜断帧！
 *    - 本地 8 音素极速模式：读取 `pypinyin + Rhubarb` 产出的 8 大音素序列 (X/M/A/E/O/U/F/S) + 真实眨眼曲线 (blink)，
 *      在 9 张像素对齐 3D 音素图之间精准切换并柔和微过渡，彻底告别“单调一张一合”！
 * 2. 灵动舞台导演运镜：
 *    - 随场景切换做 60fps 物理弹簧平滑飞移、变大/缩小与形状变形（6 大形态 + 7 种站位）。
 */
export const DynamicStageAvatar: React.FC<{ storyboard: StoryboardData }> = ({ storyboard }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  if (!storyboard.avatar?.enabled) return null;
  const isPortrait = height > width;
  const tSec = frame / fps;

  // 定位当前所在分镜与上一镜，计算平滑弹簧跨镜过渡
  const scenes = storyboard.scenes || [];
  let curIdx = 0;
  let sceneStartFrame = 0;
  let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const sf = scenes[i].startSec !== undefined ? Math.round(scenes[i].startSec * fps) : cursor;
    const df = Math.max(30, Math.round((scenes[i].durationSec || 4) * fps));
    cursor = sf + df;
    if (frame >= sf) {
      curIdx = i;
      sceneStartFrame = sf;
    }
  }

  const curScene = scenes[curIdx];
  if (!curScene) return null;
  const prevScene = curIdx > 0 ? scenes[curIdx - 1] : curScene;
  const theme = STUDIO_THEMES[curScene.themeOverride || storyboard.theme] || STUDIO_THEMES['obsidian-cyber'];

  const targetPose = getPoseForScene(curScene, curIdx, storyboard, isPortrait);
  const prevPose = getPoseForScene(prevScene, Math.max(0, curIdx - 1), storyboard, isPortrait);

  // 跨镜 0.55 秒电影弹簧飞移缩放插值！
  const localFrame = Math.max(0, frame - sceneStartFrame);
  const moveSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 18, stiffness: 120, mass: 0.9 },
  });

  const xPct = interpolate(moveSpring, [0, 1], [prevPose.xPct, targetPose.xPct]);
  const yPct = interpolate(moveSpring, [0, 1], [prevPose.yPct, targetPose.yPct]);
  const curScale = interpolate(moveSpring, [0, 1], [prevPose.scale, targetPose.scale]);
  const boxW = interpolate(moveSpring, [0, 1], [prevPose.widthPx, targetPose.widthPx]);
  const boxH = interpolate(moveSpring, [0, 1], [prevPose.heightPx, targetPose.heightPx]);
  const visOpacity = interpolate(moveSpring, [0, 1], [prevPose.visible ? 1 : 0, targetPose.visible ? 1 : 0]);

  if (visOpacity < 0.02) return null;

  // 音频/音素/眨眼特征
  const mouthOpenArr = storyboard.audio?.mouthOpenData || [];
  const prosodyArr = storyboard.audio?.prosodyData || [];
  const visemeArr = storyboard.audio?.visemeData || [];
  const blinkArr = storyboard.audio?.blinkData || [];
  const openVal = mouthOpenArr[Math.min(mouthOpenArr.length - 1, frame)] ?? 0;
  const prosodyVal = prosodyArr[Math.min(prosodyArr.length - 1, frame)] ?? openVal * 0.6;
  const blinkVal = blinkArr[Math.min(blinkArr.length - 1, frame)] ?? 0;
  const isSpeaking = openVal > 0.04;

  // 自然生命感微韵律：胸腔呼吸 + 语势微弹 + 轻微灵动侧倾（AI视频自带真实动作时幅度减半避免叠加过头）
  const useAiVideo = Boolean(
    storyboard.avatar.talkingVideoUrl && storyboard.avatar.lipSyncMode !== 'phoneme-viseme'
  );
  const motionAmp = useAiVideo ? 0.35 : 1.0;
  const floatY = (Math.sin(tSec * 1.85) * 3.2 - prosodyVal * 4.5) * motionAmp;
  const tiltDeg = (Math.sin(tSec * 1.05) * 1.15 + Math.cos(tSec * 2.1) * prosodyVal * 1.55) * motionAmp;

  const shape = targetPose.shape;
  const isCutout = shape === 'cutout';

  // 外框形状 CSS 样式（6 种完全不同的精致形态！）
  let frameStyle: React.CSSProperties = {};
  if (shape === 'circle') {
    frameStyle = {
      borderRadius: '50%',
      border: `4px solid ${isSpeaking ? theme.accent : theme.borderStrong}`,
      background: theme.isDark
        ? 'radial-gradient(circle at 50% 25%, #1E293B, #090D16)'
        : 'radial-gradient(circle at 50% 25%, #FFFFFF, #DBEAFE)',
      boxShadow: `0 20px 52px rgba(0,0,0,0.45), 0 0 ${isSpeaking ? 26 : 10}px ${theme.accent}55`,
    };
  } else if (shape === 'squircle') {
    frameStyle = {
      borderRadius: 44,
      border: `3.5px solid ${isSpeaking ? theme.accent : theme.borderStrong}`,
      background: theme.isDark
        ? 'linear-gradient(180deg, #17233B 0%, #0A101D 100%)'
        : 'linear-gradient(180deg, #FFFFFF 0%, #E2E8F0 100%)',
      boxShadow: `0 24px 58px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.22)`,
    };
  } else if (shape === 'portrait-card' || shape === 'cinema-hero') {
    frameStyle = {
      borderRadius: 32,
      border: `3px solid ${isSpeaking ? theme.accent : theme.borderStrong}`,
      background: 'linear-gradient(180deg, #141E33 0%, #090E1A 100%)',
      boxShadow: `0 28px 72px rgba(0,0,0,0.58), 0 0 32px ${theme.accent}33`,
    };
  } else if (shape === 'hexagon') {
    frameStyle = {
      clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)',
      background: 'linear-gradient(180deg, #162440 0%, #090E1B 100%)',
      filter: `drop-shadow(0 16px 32px rgba(0,0,0,0.55))`,
    };
  } else {
    // cutout 破框无边框模式！
    frameStyle = {
      background: 'transparent',
      border: 'none',
      filter: `drop-shadow(0 20px 38px rgba(0,0,0,0.52))`,
    };
  }

  // 解析当前帧的 8 音素 Viseme 资产
  const visemeMap = storyboard.avatar.visemeFrames || {};
  const hasVisemes = Object.keys(visemeMap).length >= 6;
  const curViseme = visemeArr[Math.min(visemeArr.length - 1, frame)] || 'X';
  const prevViseme = visemeArr[Math.max(0, Math.min(visemeArr.length - 1, frame - 2))] || curViseme;
  const isBlinking = blinkVal > 0.55 && Boolean(visemeMap['blink']);

  // 兜底旧 4 档平滑口型
  const mouthFrames = storyboard.avatar.mouthFrames;
  const hasOldMouth = Boolean(mouthFrames && mouthFrames.length === 4);
  const scaled4 = Math.max(0, Math.min(3, openVal * 3));
  const smoothstep = (x: number) => {
    const c = Math.max(0, Math.min(1, x));
    return c * c * (3 - 2 * c);
  };
  const oldOpacities = [1, smoothstep(scaled4), smoothstep(scaled4 - 1), smoothstep(scaled4 - 2)];

  const renderVisualBody = () => {
    // 优先级 1：电影级 AI 活体对口型视频 (Wan2.2-S2V)
    if (useAiVideo) {
      const useAlpha = Boolean(isCutout && storyboard.avatar?.talkingAlphaUrl);
      const videoSrc = useAlpha
        ? storyboard.avatar!.talkingAlphaUrl!
        : storyboard.avatar!.talkingVideoUrl!;
      return (
        <OffthreadVideo
          src={videoSrc}
          muted
          transparent={useAlpha}
          style={{
            width: '100%',
            height: '100%',
            objectFit: isCutout ? 'contain' : 'cover',
            objectPosition: 'center 18%',
          }}
        />
      );
    }

    // 优先级 2：真 8 音素 Viseme (X/M/A/E/O/U/F/S) + 自然眨眼精准对口型！
    if (hasVisemes) {
      const activeSrc = isBlinking ? visemeMap['blink'] : visemeMap[curViseme] || visemeMap['X'];
      const underSrc = visemeMap[prevViseme] || visemeMap['X'];
      return (
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
          {underSrc && underSrc !== activeSrc && (
            <Img
              src={underSrc}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: isCutout ? 'contain' : 'cover',
                objectPosition: 'center top',
              }}
            />
          )}
          <Img
            src={activeSrc}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: isCutout ? 'contain' : 'cover',
              objectPosition: 'center top',
              opacity: underSrc !== activeSrc ? 0.88 : 1,
            }}
          />
        </div>
      );
    }

    // 优先级 3：4 档平滑交叉溶解兜底
    if (hasOldMouth) {
      return (
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
          {mouthFrames!.map((url, idx) => (
            <Img
              key={idx}
              src={url}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: isCutout ? 'contain' : 'cover',
                objectPosition: 'center top',
                opacity: oldOpacities[idx],
              }}
            />
          ))}
        </div>
      );
    }

    return (
      <Img
        src={storyboard.avatar?.bustUrl || storyboard.avatar?.avatarUrl || ''}
        style={{ width: '100%', height: '100%', objectFit: isCutout ? 'contain' : 'cover', objectPosition: 'center top' }}
      />
    );
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: `${xPct.toFixed(2)}%`,
        top: `${yPct.toFixed(2)}%`,
        width: Math.round(boxW),
        height: Math.round(boxH),
        transform: `translate(-50%, -50%) translateY(${floatY.toFixed(2)}px) rotate(${tiltDeg.toFixed(2)}deg) scale(${curScale.toFixed(3)})`,
        opacity: visOpacity,
        zIndex: shape === 'cinema-hero' ? 48 : 44,
        pointerEvents: 'none',
      }}
    >
      {/* 外框能量光环（非破框态） */}
      {shape === 'circle' && (
        <div
          style={{
            position: 'absolute',
            inset: -10,
            borderRadius: '50%',
            border: `2.5px solid ${theme.accent}`,
            opacity: isSpeaking ? 0.35 + prosodyVal * 0.5 : 0.14,
            transform: `scale(${(1 + prosodyVal * 0.1).toFixed(3)})`,
          }}
        />
      )}

      {/* 人物主体视口 */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: isCutout ? 'visible' : 'hidden',
          ...frameStyle,
        }}
      >
        {renderVisualBody()}
      </div>

      {/* 精致灵动声波胶囊徽标 */}
      {!isCutout && shape !== 'hexagon' && (
        <div
          style={{
            position: 'absolute',
            bottom: -12,
            left: '50%',
            transform: 'translateX(-50%)',
            background: isSpeaking ? theme.accent : theme.surfaceElevated,
            color: isSpeaking ? theme.accentText : theme.textSecondary,
            border: `1.5px solid ${theme.accent}`,
            padding: '4px 14px',
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontFamily: FONT_STACK_MONO,
            fontSize: 13,
            fontWeight: 900,
            whiteSpace: 'nowrap',
            boxShadow: '0 8px 20px rgba(0,0,0,0.38)',
          }}
        >
          {[0.55, 1.0, 0.72, 0.88].map((mul, i) => {
            const bh = isSpeaking ? Math.max(4, Math.round((4 + openVal * 12) * mul)) : 4;
            return (
              <span
                key={i}
                style={{
                  width: 3,
                  height: bh,
                  borderRadius: 2,
                  background: isSpeaking ? theme.accentText : theme.textMuted,
                  display: 'inline-block',
                }}
              />
            );
          })}
          <span style={{ marginLeft: 3 }}>
            {useAiVideo ? 'AI LIVE' : hasVisemes ? `SYNC·${curViseme}` : storyboard.avatar.name || 'iPan AI'}
          </span>
        </div>
      )}
    </div>
  );
};
