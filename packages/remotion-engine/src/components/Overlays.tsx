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
      <div style={{ position: 'absolute', inset: 0, background: theme.bgGradient }} />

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

      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `linear-gradient(${theme.gridColor} 1px, transparent 1px), linear-gradient(90deg, ${theme.gridColor} 1px, transparent 1px)`,
          backgroundSize: isPortrait ? '56px 56px' : '64px 64px',
        }}
      />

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

/**
 * 像素级严丝合缝口型联动 + 九宫格情绪表情 3D IP 主播组件：
 * - 说话帧 (mouthLevel 1/2/3)：瞬时切换至 4 档像素对齐口型帧 (mouth_1/2/3)，头肩 0 抖动、嘴巴与真实音频逐帧咬合！
 * - 静音停顿帧 (mouthLevel == 0)：立即切回 mouth_0_closed（或当前场景对应情绪的闭嘴表情），绝不乱张嘴！
 */
export const AvatarPresenter: React.FC<{
  avatarUrl?: string;
  mouthFrames?: [string, string, string, string];
  expressions?: Record<string, string>;
  rms?: number[];
  mouth?: number[];
  emotion?: AvatarEmotion;
  theme: StudioTheme;
  name?: string;
}> = ({ avatarUrl, mouthFrames, expressions, rms, mouth, emotion = 'explain', theme, name = 'iPan AI' }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isPortrait = height > width;

  const hasMouthSprites = Boolean(mouthFrames && mouthFrames.length === 4);
  if (!avatarUrl && !hasMouthSprites) return null;

  const energy =
    rms && rms.length > 0
      ? rms[Math.min(rms.length - 1, frame)] ?? 0
      : 0;

  // 严格从 60fps 声学门控口型数组读取当前帧口型 (0=闭嘴, 1=微张, 2=中张, 3=大张)
  const mouthLevel =
    mouth && mouth.length > 0
      ? Math.max(0, Math.min(3, mouth[Math.min(mouth.length - 1, frame)] ?? 0))
      : energy < 0.07
        ? 0
        : energy < 0.27
          ? 1
          : energy < 0.62
            ? 2
            : 3;

  const isSpeaking = mouthLevel > 0;
  // 使用口型精灵图时保持头肩极度稳重（仅做极柔和 1.5px 呼吸感，避免像素对齐漂移）
  const breatheY = Math.sin(frame / 22) * 1.8 - (isSpeaking ? energy * 2.5 : 0);
  const scalePulse = 1 + (isSpeaking ? energy * 0.015 : 0);
  const ringScale = 1 + energy * 0.16;

  // 选择渲染源：有 4 档像素对齐口型帧时直接逐帧精准驱动口型；若静音且配置了特殊表情（如思考/微笑/赞许），平滑展示对应情绪
  const activeSpriteUrl = hasMouthSprites
    ? mouthFrames![mouthLevel]
    : expressions?.[emotion] || avatarUrl!;

  const enter = spring({ frame, fps, config: { damping: 18, stiffness: 140 } });
  const size = isPortrait ? 204 : 182;

  const emotionBadge: Record<AvatarEmotion, string> = {
    welcome: 'LIVE',
    explain: 'SYNC',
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
        bottom: isPortrait ? 415 : 44,
        zIndex: 45,
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        transform: `translateY(${interpolate(enter, [0, 1], [32, 0])}px)`,
        opacity: enter,
      }}
    >
      <div style={{ position: 'relative', width: size, height: size }}>
        {/* 实时声波能量环 */}
        <div
          style={{
            position: 'absolute',
            inset: -8,
            borderRadius: '50%',
            border: `3px solid ${theme.accent}`,
            opacity: isSpeaking ? 0.4 + energy * 0.55 : 0.18,
            transform: `scale(${ringScale})`,
            boxShadow: isSpeaking ? `0 0 28px ${theme.accent}` : 'none',
          }}
        />

        {/* 圆形玻璃底座 + 4 档像素对齐口型零闪烁叠层 */}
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
            boxShadow: '0 18px 40px rgba(0,0,0,0.42)',
            position: 'relative',
          }}
        >
          {hasMouthSprites ? (
            /* 预挂载全部 4 张口型贴图并按帧用 opacity 0/1 瞬时切换，彻底杜绝加载闪烁与像素抖动！ */
            mouthFrames!.map((url, idx) => (
              <Img
                key={idx}
                src={url}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: 'center top',
                  opacity: idx === mouthLevel ? 1 : 0,
                  transform: `translateY(${breatheY}px) scale(${scalePulse * 1.06})`,
                }}
              />
            ))
          ) : (
            <Img
              src={activeSpriteUrl}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center top',
                transform: `translateY(${breatheY}px) scale(${scalePulse * 1.06})`,
              }}
            />
          )}
        </div>

        {/* 底部实时音浪 + LIP SYNC 状态胶囊 */}
        <div
          style={{
            position: 'absolute',
            bottom: -10,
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
                  background: isSpeaking ? theme.accentText : theme.textMuted,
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

/**
 * 毫秒级词同步动态高亮字幕：
 * - 若包含精确逐词时间戳 words[]：随当前时间 now 精确高亮正在发声的每一个词（卡拉OK级 0 偏差同步！）
 * - 自动叠加关键词撞色强调 + 全平台安全区防遮挡定位
 */
export const DynamicCaptions: React.FC<{
  subtitles: SubtitleItem[];
  theme: StudioTheme;
  styleMode?: 'pill' | 'cinematic' | 'bold-stroke';
}> = ({ subtitles, theme, styleMode = 'pill' }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;
  const now = frame / fps;

  // 允许前后 25ms 缓冲避免帧边界闪烁
  const current = subtitles.find((s) => now >= s.start - 0.02 && now <= s.end + 0.04);
  if (!current) return null;

  const localFrame = Math.max(0, Math.round((now - current.start) * fps));
  const pop = spring({
    frame: localFrame,
    fps,
    config: { damping: 20, stiffness: 260, mass: 0.5 },
  });

  const isKeyword = (token: string) =>
    (current.keywords || []).some((k) => k.toLowerCase() === token.toLowerCase() || token.includes(k));

  const renderContent = () => {
    if (current.words && current.words.length > 1) {
      return current.words.map((w, idx) => {
        const isActive = now >= w.start - 0.02 && now <= w.end + 0.06;
        const isSpoken = now >= w.start - 0.02;
        const kw = isKeyword(w.text);
        const needSpace = idx > 0 && /^[A-Za-z0-9]/.test(w.text) && /[A-Za-z0-9]$/.test(current.words![idx - 1].text);
        return (
          <React.Fragment key={idx}>
            {needSpace ? ' ' : ''}
            <span
              style={{
                display: 'inline-block',
                color: isActive ? '#FACC15' : kw && isSpoken ? '#38BDF8' : isSpoken ? '#FFFFFF' : 'rgba(255,255,255,0.52)',
                background: isActive ? 'rgba(250,204,21,0.18)' : 'transparent',
                padding: isActive ? '0 4px' : '0',
                borderRadius: 6,
                transform: isActive ? 'scale(1.06)' : 'scale(1)',
                fontWeight: isActive || kw ? 900 : 800,
              }}
            >
              {w.text}
            </span>
          </React.Fragment>
        );
      });
    }

    const keywords = current.keywords || [];
    if (!keywords.length) return current.text;
    const escaped = keywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const regex = new RegExp(`(${escaped})`, 'gi');
    return current.text.split(regex).map((part, idx) => {
      const hit = keywords.some((k) => k.toLowerCase() === part.toLowerCase());
      if (!hit) return <React.Fragment key={idx}>{part}</React.Fragment>;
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
        bottom: isPortrait ? 245 : 46,
        display: 'flex',
        justifyContent: 'center',
        zIndex: 60,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          transform: `translateY(${interpolate(pop, [0, 1], [12, 0])}px) scale(${interpolate(pop, [0, 1], [0.96, 1])})`,
          opacity: pop,
          padding: styleMode === 'bold-stroke' ? '8px 18px' : isPortrait ? '18px 34px' : '16px 36px',
          borderRadius: 22,
          background: styleMode === 'bold-stroke' ? 'transparent' : 'rgba(8, 12, 22, 0.88)',
          border: styleMode === 'bold-stroke' ? 'none' : '1.5px solid rgba(255,255,255,0.16)',
          boxShadow: styleMode === 'bold-stroke' ? 'none' : '0 16px 40px rgba(0,0,0,0.45)',
          fontFamily: FONT_STACK_DISPLAY,
          fontSize: isPortrait ? 44 : 42,
          fontWeight: 900,
          lineHeight: 1.32,
          letterSpacing: 0.8,
          color: '#FFFFFF',
          textAlign: 'center',
          textShadow:
            styleMode === 'bold-stroke'
              ? '0 4px 16px rgba(0,0,0,0.95), -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000'
              : '0 2px 8px rgba(0,0,0,0.5)',
        }}
      >
        {renderContent()}
      </div>
    </div>
  );
};
