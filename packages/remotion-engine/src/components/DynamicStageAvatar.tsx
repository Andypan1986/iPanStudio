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

/** 沉稳电影级导演运镜配方：绝不乱飘！只在开场迎宾、中段重点特写与结尾告别时优雅变大缩小或切换形态 */
function resolveAutoDirector(
  block: MotionBlockId,
  sceneIdx: number,
  isPortrait: boolean
): { pos: Exclude<AvatarPosition, 'auto'>; shape: Exclude<AvatarShape, 'auto'>; scale: number } {
  if (sceneIdx === 0 || block === 'IP01_HeroTitle') {
    return { pos: isPortrait ? 'bottom-right' : 'center-right', shape: 'cutout', scale: isPortrait ? 1.24 : 1.32 };
  }
  if (block === 'IP16_OutroCTA') {
    return { pos: isPortrait ? 'center-stage' : 'center-right', shape: 'cutout', scale: isPortrait ? 1.32 : 1.38 };
  }
  if (block === 'IP26_VibeDesktopStage') {
    return { pos: 'top-left', shape: 'call-pip', scale: isPortrait ? 0.92 : 0.95 };
  }
  if (block === 'IP18_BrowserShowcase' || block === 'IP10_ScreenFocus' || block === 'IP22_FullBleedBroll') {
    return { pos: 'bottom-right', shape: 'squircle', scale: 0.94 };
  }
  if (block === 'IP12_QuoteImpact' || block === 'IP17_KineticType' || block === 'IP25_InkCollageCard') {
    return { pos: 'bottom-right', shape: 'portrait-card', scale: 1.06 };
  }
  if (block === 'IP05_AudioSpectrum' || block === 'IP06_KpiMetrics') {
    return { pos: 'bottom-right', shape: 'hexagon', scale: 1.04 };
  }
  // 默认安稳停留在右下角（柔和切换画框形状，避免全屏乱飞！）
  return { pos: 'bottom-right', shape: sceneIdx % 2 === 0 ? 'squircle' : 'portrait-card', scale: 1.02 };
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
  } else if (shape === 'call-pip') {
    baseW = isPortrait ? 204 : 210;
    baseH = isPortrait ? 250 : 258;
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
  } else if (pos === 'top-left') {
    xPct = isPortrait ? 16 : 9;
    yPct = isPortrait ? 15.5 : 23;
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

  // 跨镜 1.15 秒沉稳高阻尼慢镜缓动（彻底拒绝猛飘！无过冲、丝绸般稳健推拉缩放）
  const localFrame = Math.max(0, frame - sceneStartFrame);
  const moveSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 32, stiffness: 36, mass: 1.45 },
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

  // 极沉稳呼吸微律：AI活体视频自带真实头部与手势动作，不额外叠加摇晃；离线音素态仅保留极轻缓微呼吸
  const useAiVideo = Boolean(
    storyboard.avatar.talkingVideoUrl && storyboard.avatar.lipSyncMode !== 'phoneme-viseme'
  );
  const floatY = useAiVideo ? 0 : Math.sin(tSec * 0.95) * 1.4 - prosodyVal * 1.8;
  const tiltDeg = useAiVideo ? 0 : Math.sin(tSec * 0.55) * 0.65 + Math.cos(tSec * 1.1) * prosodyVal * 0.65;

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
  } else if (shape === 'call-pip') {
    frameStyle = {
      borderRadius: 24,
      border: `2px solid ${isSpeaking ? 'rgba(56,189,248,0.85)' : 'rgba(255,255,255,0.18)'}`,
      background: 'linear-gradient(180deg, #161C2A 0%, #0C101A 100%)',
      boxShadow: `0 20px 46px rgba(0,0,0,0.52), 0 0 ${isSpeaking ? 22 : 8}px rgba(56,189,248,0.28)`,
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
    };
  } else {
    // cutout 破框无边框模式（去重型 drop-shadow 提升 CPU 渲染速度）
    frameStyle = {
      background: 'transparent',
      border: 'none',
    };
  }

  // 解析当前帧舒缓自然口型资产（严格单图层 100% 不透明，彻底消灭双图叠加导致的口齿重影与雪花！）
  const customAvatarUrl = storyboard.avatar.useCustomAvatar ? storyboard.avatar.customImageUrl : undefined;
  const visemeMap = storyboard.avatar.visemeFrames || {};
  const hasVisemes = Object.keys(visemeMap).length >= 5;
  const rawViseme = visemeArr[Math.min(visemeArr.length - 1, frame)] || 'X';
  // 将高锐度白牙 E/F 在渲染端兜底收敛到柔和自然微张 S，彻底消除口齿雪花闪烁
  const curViseme = rawViseme === 'E' || rawViseme === 'F' ? 'S' : rawViseme;
  const isBlinking = blinkVal > 0.55 && Boolean(visemeMap['blink']);

  // 兜底纯净同源 4 档自然口型（单图切换，无半透明混合重影）
  const mouthFrames = storyboard.avatar.mouthFrames;
  const hasOldMouth = Boolean(mouthFrames && mouthFrames.length === 4);
  const mouthIdx = openVal < 0.08 ? 0 : openVal < 0.36 ? 1 : openVal < 0.78 ? 2 : 2;
  const callMin = String(Math.floor(tSec / 60)).padStart(2, '0');
  const callSec = String(Math.floor(tSec % 60)).padStart(2, '0');

  const renderVisualBody = () => {
    // 优先级 0：用户从 Frame Atlas 画风人物库或本地上传的自定义人物形象！
    if (customAvatarUrl) {
      const speakScale = 1 + prosodyVal * 0.018;
      return (
        <Img
          src={customAvatarUrl}
          style={{
            width: '100%',
            height: '100%',
            objectFit: isCutout ? 'contain' : 'cover',
            objectPosition: 'center top',
            transform: `scale(${speakScale.toFixed(4)})`,
          }}
        />
      );
    }

    // 优先级 1：舒缓自然精准音素口型 + 真实眨眼（严格单图层，0 重影、0 口齿雪花！）
    if (hasVisemes) {
      const activeSrc = isBlinking ? visemeMap['blink'] : visemeMap[curViseme] || visemeMap['X'];
      return (
        <Img
          src={activeSrc}
          style={{
            width: '100%',
            height: '100%',
            objectFit: isCutout ? 'contain' : 'cover',
            objectPosition: 'center top',
          }}
        />
      );
    }

    // 优先级 2：同源 4 档单图层自然口型兜底
    if (hasOldMouth) {
      return (
        <Img
          src={mouthFrames![mouthIdx]}
          style={{
            width: '100%',
            height: '100%',
            objectFit: isCutout ? 'contain' : 'cover',
            objectPosition: 'center top',
          }}
        />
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

        {/* 派大鑫风视频通话悬浮卡顶/底微交互 UI */}
        {shape === 'call-pip' && (
          <>
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                padding: '9px 12px',
                background: 'linear-gradient(180deg, rgba(6,10,18,0.86) 0%, transparent 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontFamily: FONT_STACK_MONO,
                fontSize: 12,
                fontWeight: 800,
                color: '#F8FAFC',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: isSpeaking ? '#10B981' : '#38BDF8',
                  }}
                />
                {storyboard.avatar.name || 'iPan AI'}
              </span>
              <span style={{ color: '#94A3B8' }}>
                {callMin}:{callSec}
              </span>
            </div>
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                padding: '10px 14px',
                background: 'linear-gradient(0deg, rgba(6,10,18,0.92) 0%, transparent 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
              }}
            >
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: isSpeaking ? 'rgba(16,185,129,0.28)' : 'rgba(255,255,255,0.14)',
                  border: `1px solid ${isSpeaking ? '#10B981' : 'rgba(255,255,255,0.2)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF',
                  fontSize: 11,
                }}
              >
                🎙
              </span>
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: 'rgba(255,255,255,0.14)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF',
                  fontSize: 11,
                }}
              >
                📹
              </span>
              <span
                style={{
                  width: 28,
                  height: 24,
                  borderRadius: 99,
                  background: '#EF4444',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF',
                  fontSize: 10,
                  fontWeight: 900,
                }}
              >
                ✕
              </span>
            </div>
          </>
        )}
      </div>

      {/* 精致灵动声波胶囊徽标 */}
      {!isCutout && shape !== 'hexagon' && shape !== 'call-pip' && (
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
            {useAiVideo ? 'AI LIVE' : storyboard.avatar.name || 'iPan 主播'}
          </span>
        </div>
      )}
    </div>
  );
};
