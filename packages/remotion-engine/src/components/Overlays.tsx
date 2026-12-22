import React from 'react';
import { Img, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { AvatarEmotion, SubtitleItem } from '../types/storyboard';
import { FONT_STACK_BODY, FONT_STACK_DISPLAY, FONT_STACK_MONO, StudioTheme } from '../themes/presets';

export const BrandChrome: React.FC<{
  theme: StudioTheme;
  brandName: string;
  episodeTag: string;
  kicker?: string;
  showSafeZone?: boolean;
}> = ({ theme, brandName, episodeTag, kicker, showSafeZone }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const isPortrait = height > width;
  const progress = Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames - 1)));
  const driftX = Math.sin(frame / 95) * 28;
  const driftY = Math.cos(frame / 110) * 22;

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: theme.bgBase }}>
      {/* 主渐变背景 */}
      <div style={{ position: 'absolute', inset: 0, background: theme.bgGradient }} />

      {/* 缓慢呼吸氛围光斑 */}
      <div
        style={{
          position: 'absolute',
          top: -120 + driftY,
          left: -100 + driftX,
          width: isPortrait ? 620 : 760,
          height: isPortrait ? 620 : 760,
          borderRadius: '50%',
          background: theme.glowPrimary,
          filter: 'blur(140px)',
          opacity: 0.45,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: -140 - driftY,
          right: -120 - driftX,
          width: isPortrait ? 560 : 680,
          height: isPortrait ? 560 : 680,
          borderRadius: '50%',
          background: theme.glowSecondary,
          filter: 'blur(150px)',
          opacity: 0.35,
        }}
      />

      {/* 精密工程网格底纹 */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `linear-gradient(${theme.gridColor} 1px, transparent 1px), linear-gradient(90deg, ${theme.gridColor} 1px, transparent 1px)`,
          backgroundSize: isPortrait ? '56px 56px' : '64px 64px',
        }}
      />

      {/* 极细水印层 */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          opacity: theme.isDark ? 0.035 : 0.04,
          fontFamily: FONT_STACK_DISPLAY,
          fontWeight: 900,
          fontSize: isPortrait ? 130 : 180,
          letterSpacing: 18,
          color: theme.textPrimary,
          transform: 'rotate(-14deg)',
          userSelect: 'none',
        }}
      >
        {brandName.toUpperCase()}
      </div>

      {/* 顶部极细进度条 */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 6,
          background: theme.border,
          zIndex: 50,
        }}
      >
        <div
          style={{
            width: `${progress * 100}%`,
            height: '100%',
            background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentSecondary})`,
            boxShadow: `0 0 18px ${theme.accent}`,
          }}
        />
      </div>

      {/* 顶部品牌角标与章节胶囊 */}
      <div
        style={{
          position: 'absolute',
          top: isPortrait ? 56 : 36,
          left: isPortrait ? 48 : 64,
          right: isPortrait ? 48 : 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 40,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: '50%',
              background: theme.accent,
              boxShadow: `0 0 16px ${theme.accent}`,
            }}
          />
          <span
            style={{
              fontFamily: FONT_STACK_MONO,
              fontSize: isPortrait ? 24 : 22,
              fontWeight: 700,
              letterSpacing: 2.5,
              color: theme.textSecondary,
            }}
          >
            {brandName.toUpperCase()} // {episodeTag}
          </span>
        </div>
        {kicker && (
          <div
            style={{
              padding: isPortrait ? '10px 24px' : '8px 22px',
              borderRadius: 999,
              background: theme.surfaceElevated,
              border: `1.5px solid ${theme.borderStrong}`,
              fontFamily: FONT_STACK_BODY,
              fontSize: isPortrait ? 24 : 21,
              fontWeight: 700,
              color: theme.accent,
              boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
            }}
          >
            {kicker}
          </div>
        )}
      </div>

      {/* 全平台安全区辅助线（预览开启） */}
      {showSafeZone && isPortrait && (
        <>
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: '20%',
              borderTop: '2px dashed rgba(244,63,94,0.75)',
              background: 'rgba(244,63,94,0.08)',
              zIndex: 90,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FDA4AF',
              fontSize: 22,
              fontFamily: FONT_STACK_MONO,
            }}
          >
            抖音/视频号 底部互动遮挡区（字幕已自动规避）
          </div>
          <div
            style={{
              position: 'absolute',
              top: '30%',
              right: 0,
              width: '15%',
              height: '50%',
              borderLeft: '2px dashed rgba(244,63,94,0.75)',
              background: 'rgba(244,63,94,0.08)',
              zIndex: 90,
            }}
          />
        </>
      )}
    </div>
  );
};

export const AvatarPresenter: React.FC<{
  avatarUrl?: string;
  rms?: number[];
  emotion?: AvatarEmotion;
  theme: StudioTheme;
  name?: string;
}> = ({ avatarUrl, rms, emotion = 'explain', theme, name = 'iPan AI' }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isPortrait = height > width;

  if (!avatarUrl) return null;

  // 从真实 RMS 音量包络读取当前帧能量 (0..1)，若无包络则用柔和呼吸波形
  const energy =
    rms && rms.length > 0
      ? rms[Math.min(rms.length - 1, frame)] ?? 0
      : Math.abs(Math.sin(frame / 9)) * 0.45;

  const isSpeaking = energy > 0.1;
  const bounceY = -energy * 10 + Math.sin(frame / 18) * 3;
  const scalePulse = 1 + energy * 0.045;
  const ringScale = 1 + energy * 0.18;

  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });
  const size = isPortrait ? 186 : 168;

  const emotionBadge: Record<AvatarEmotion, string> = {
    welcome: 'LIVE',
    explain: 'ON AIR',
    think: 'THINK',
    amazed: 'WOW',
    laugh: 'FUN',
    focus: 'PRO',
    approve: 'TOP',
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: isPortrait ? 44 : 56,
        bottom: isPortrait ? 420 : 48,
        zIndex: 45,
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        transform: `translateY(${interpolate(enter, [0, 1], [36, 0])}px)`,
        opacity: enter,
      }}
    >
      <div style={{ position: 'relative', width: size, height: size }}>
        {/* 声波能量外环 */}
        <div
          style={{
            position: 'absolute',
            inset: -8,
            borderRadius: '50%',
            border: `3px solid ${theme.accent}`,
            opacity: isSpeaking ? 0.35 + energy * 0.55 : 0.18,
            transform: `scale(${ringScale})`,
            boxShadow: isSpeaking ? `0 0 28px ${theme.accent}` : 'none',
          }}
        />
        {/* 圆形玻璃底座 */}
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: '50%',
            overflow: 'hidden',
            background: theme.isDark
              ? 'radial-gradient(circle at 50% 30%, #1E293B, #090D16)'
              : 'radial-gradient(circle at 50% 30%, #FFFFFF, #DBEAFE)',
            border: `4px solid ${isSpeaking ? theme.accent : theme.borderStrong}`,
            boxShadow: '0 18px 40px rgba(0,0,0,0.38)',
            position: 'relative',
          }}
        >
          <Img
            src={avatarUrl}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center top',
              transform: `translateY(${bounceY}px) scale(${scalePulse * 1.08})`,
            }}
          />
        </div>

        {/* 底部实时音浪小胶囊（口型能量可视化） */}
        <div
          style={{
            position: 'absolute',
            bottom: -10,
            left: '50%',
            transform: 'translateX(-50%)',
            background: theme.accent,
            color: theme.accentText,
            padding: '4px 14px',
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontFamily: FONT_STACK_MONO,
            fontSize: 15,
            fontWeight: 800,
            boxShadow: '0 6px 16px rgba(0,0,0,0.35)',
          }}
        >
          {[0.6, 1.0, 0.75, 0.9].map((mul, i) => {
            const bh = isSpeaking ? Math.max(4, Math.round((4 + energy * 14) * mul)) : 4;
            return (
              <span
                key={i}
                style={{
                  width: 3.5,
                  height: bh,
                  borderRadius: 2,
                  background: theme.accentText,
                  display: 'inline-block',
                }}
              />
            );
          })}
          <span style={{ marginLeft: 4 }}>{emotionBadge[emotion] || name}</span>
        </div>
      </div>
    </div>
  );
};

export const DynamicCaptions: React.FC<{
  subtitles: SubtitleItem[];
  theme: StudioTheme;
  styleMode?: 'pill' | 'cinematic' | 'bold-stroke';
}> = ({ subtitles, theme, styleMode = 'pill' }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;
  const now = frame / fps;

  const current = subtitles.find((s) => now >= s.start && now <= s.end);
  if (!current) return null;

  const localFrame = Math.max(0, Math.round((now - current.start) * fps));
  const pop = spring({
    frame: localFrame,
    fps,
    config: { damping: 18, stiffness: 220, mass: 0.6 },
  });

  // 高亮关键词拆词渲染
  const renderHighlighted = (text: string, keywords: string[] = []) => {
    if (!keywords.length) return text;
    const escaped = keywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, idx) => {
      const isHit = keywords.some((k) => k.toLowerCase() === part.toLowerCase());
      if (!isHit) return <React.Fragment key={idx}>{part}</React.Fragment>;
      return (
        <span
          key={idx}
          style={{
            color: styleMode === 'pill' ? '#FACC15' : theme.highlightText,
            background: styleMode === 'pill' ? 'rgba(250,204,21,0.16)' : theme.highlightBg,
            padding: '2px 8px',
            borderRadius: 8,
            margin: '0 2px',
            fontWeight: 900,
          }}
        >
          {part}
        </span>
      );
    });
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: isPortrait ? 40 : 250,
        right: isPortrait ? 130 : 250,
        bottom: isPortrait ? 250 : 48,
        display: 'flex',
        justifyContent: 'center',
        zIndex: 60,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          transform: `translateY(${interpolate(pop, [0, 1], [16, 0])}px) scale(${interpolate(pop, [0, 1], [0.94, 1])})`,
          opacity: pop,
          padding: styleMode === 'bold-stroke' ? '8px 18px' : isPortrait ? '18px 34px' : '16px 36px',
          borderRadius: 22,
          background:
            styleMode === 'bold-stroke'
              ? 'transparent'
              : 'rgba(8, 12, 22, 0.86)',
          border:
            styleMode === 'bold-stroke'
              ? 'none'
              : '1.5px solid rgba(255,255,255,0.16)',
          boxShadow:
            styleMode === 'bold-stroke'
              ? 'none'
              : '0 16px 40px rgba(0,0,0,0.45)',
          fontFamily: FONT_STACK_DISPLAY,
          fontSize: isPortrait ? 44 : 42,
          fontWeight: 900,
          lineHeight: 1.32,
          letterSpacing: 1,
          color: '#FFFFFF',
          textAlign: 'center',
          textShadow:
            styleMode === 'bold-stroke'
              ? '0 4px 16px rgba(0,0,0,0.95), -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000'
              : '0 2px 8px rgba(0,0,0,0.5)',
        }}
      >
        {renderHighlighted(current.text, current.keywords)}
      </div>
    </div>
  );
};
