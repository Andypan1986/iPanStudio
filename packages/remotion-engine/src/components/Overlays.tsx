import React from 'react';
import { Img, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { AvatarEmotion, CaptionStyleId, SubtitleItem } from '../types/storyboard';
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
          top: -240 + driftY,
          left: -220 + driftX,
          width: isPortrait ? 860 : 1020,
          height: isPortrait ? 860 : 1020,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${theme.glowPrimary} 0%, transparent 68%)`,
          opacity: 0.72,
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: -260 - driftY,
          right: -240 - driftX,
          width: isPortrait ? 820 : 960,
          height: isPortrait ? 820 : 960,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${theme.glowSecondary} 0%, transparent 68%)`,
          opacity: 0.62,
          pointerEvents: 'none',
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
 * 电影级自然舒缓对口型 3D 主播组件 (Fluid Crossfade Lip-Sync + Natural Life Motion)：
 * - 彻底摒弃生硬离散跳切！使用连续浮点口型曲线 mouthOpen (0.000~1.000) 在 4 档像素对齐口型帧之间
 *   做丝绸般连续交叉溶解过渡（如 0.45 = 65% 微张 + 35% 说话中张）
 * - 叠加自然生命感微韵律：轻缓胸腔呼吸、随语势起伏的温柔点头与 ±1.4° 自然微侧倾，
 *   停顿气口优雅回正闭嘴微笑，流畅自然毫无恐怖谷机械感！
 */
export const AvatarPresenter: React.FC<{
  avatarUrl?: string;
  mouthFrames?: [string, string, string, string];
  expressions?: Record<string, string>;
  rms?: number[];
  mouth?: number[];
  mouthOpen?: number[];
  prosody?: number[];
  emotion?: AvatarEmotion;
  theme: StudioTheme;
  name?: string;
}> = ({
  avatarUrl,
  mouthFrames,
  expressions,
  rms,
  mouth,
  mouthOpen,
  prosody,
  emotion = 'explain',
  theme,
  name = 'iPan AI',
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isPortrait = height > width;

  const hasMouthSprites = Boolean(mouthFrames && mouthFrames.length === 4);
  if (!avatarUrl && !hasMouthSprites) return null;

  // 读取连续平滑的 60fps 口型开合度 (0.0 ~ 1.0)
  let openVal = 0;
  if (mouthOpen && mouthOpen.length > 0) {
    openVal = mouthOpen[Math.min(mouthOpen.length - 1, frame)] ?? 0;
  } else if (rms && rms.length > 0) {
    // 兼容旧包络：在相邻 5 帧做实时均值平滑
    let sum = 0;
    let cnt = 0;
    for (let d = -2; d <= 2; d++) {
      const idx = Math.max(0, Math.min(rms.length - 1, frame + d));
      sum += rms[idx] ?? 0;
      cnt++;
    }
    const avg = sum / Math.max(1, cnt);
    openVal = avg < 0.05 ? 0 : Math.min(1, Math.pow((avg - 0.05) / 0.95, 0.8));
  } else if (mouth && mouth.length > 0) {
    openVal = (mouth[Math.min(mouth.length - 1, frame)] ?? 0) / 3;
  }

  // 读取超低频语势韵律曲线，驱动自然舒缓的呼吸、微倾与点头
  const prosodyVal =
    prosody && prosody.length > 0
      ? prosody[Math.min(prosody.length - 1, frame)] ?? openVal * 0.6
      : openVal * 0.6;

  const isSpeaking = openVal > 0.04;
  const tSec = frame / fps;

  // 舒缓自然生命韵律：极柔缓胸腔呼吸 (0.28Hz) + 谈吐自然微侧倾 (±1.35°) + 语势柔和轻点
  const idleBreathY = Math.sin(tSec * 1.75) * 2.2;
  const speakNodY = -prosodyVal * 3.2 + Math.sin(tSec * 4.2) * prosodyVal * 1.1;
  const gentleTiltDeg =
    Math.sin(tSec * 0.95) * 0.85 + Math.cos(tSec * 1.9) * prosodyVal * 1.15;
  const breatheScale = 1.06 + Math.sin(tSec * 1.75) * 0.006 + prosodyVal * 0.012;
  const ringScale = 1 + prosodyVal * 0.12 + openVal * 0.05;

  // 将连续值 openVal (0..1) 映射为 4 张口型帧 [closed, slight, open, wide] 的平滑混合权重
  // 底层永远保持 closed=1 托底避免半透明穿帮，上层相邻态按平滑 Hermite (smoothstep) 柔和交叉溶解
  const scaled = Math.max(0, Math.min(3, openVal * 3));
  const smoothstep = (x: number) => {
    const c = Math.max(0, Math.min(1, x));
    return c * c * (3 - 2 * c);
  };
  const w1 = smoothstep(scaled); // 0 -> 1 渐入 slight
  const w2 = smoothstep(scaled - 1); // 1 -> 2 渐入 open
  const w3 = smoothstep(scaled - 2); // 2 -> 3 渐入 wide
  const layerOpacities = [1, w1, w2, w3];

  const enter = spring({ frame, fps, config: { damping: 22, stiffness: 110, mass: 1.0 } });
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

  const sharedTransform = `translateY(${(idleBreathY + speakNodY).toFixed(2)}px) rotate(${gentleTiltDeg.toFixed(2)}deg) scale(${breatheScale.toFixed(4)})`;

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
        transform: `translateY(${interpolate(enter, [0, 1], [28, 0])}px)`,
        opacity: enter,
      }}
    >
      <div style={{ position: 'relative', width: size, height: size }}>
        {/* 柔光声波呼吸环 */}
        <div
          style={{
            position: 'absolute',
            inset: -8,
            borderRadius: '50%',
            border: `2.5px solid ${theme.accent}`,
            opacity: isSpeaking ? 0.32 + prosodyVal * 0.48 : 0.16,
            transform: `scale(${ringScale})`,
            boxShadow: isSpeaking ? `0 0 ${Math.round(14 + prosodyVal * 20)}px ${theme.accent}` : 'none',
          }}
        />

        {/* 圆形玻璃主播窗 + 4 层连续交叉溶解口型 */}
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: '50%',
            overflow: 'hidden',
            background: theme.isDark
              ? 'radial-gradient(circle at 50% 30%, #1E293B, #090D16)'
              : 'radial-gradient(circle at 50% 30%, #FFFFFF, #DBEAFE)',
            border: `3.5px solid ${isSpeaking ? theme.accent : theme.borderStrong}`,
            boxShadow: '0 18px 42px rgba(0,0,0,0.38)',
            position: 'relative',
          }}
        >
          {hasMouthSprites ? (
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
                  opacity: layerOpacities[idx],
                  transform: sharedTransform,
                  transformOrigin: '50% 78%',
                }}
              />
            ))
          ) : (
            <Img
              src={expressions?.[emotion] || avatarUrl!}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center top',
                transform: sharedTransform,
                transformOrigin: '50% 78%',
              }}
            />
          )}
        </div>

        {/* 底部柔和音浪胶囊 */}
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
            boxShadow: '0 6px 16px rgba(0,0,0,0.32)',
          }}
        >
          {[0.55, 1.0, 0.72, 0.88].map((mul, i) => {
            const wave = 0.65 + 0.35 * Math.sin(tSec * 8 + i * 1.4);
            const bh = isSpeaking ? Math.max(4, Math.round((4 + openVal * 13) * mul * wave)) : 4;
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

export const DynamicCaptions: React.FC<{
  subtitles: SubtitleItem[];
  theme: StudioTheme;
  styleMode?: CaptionStyleId;
}> = ({ subtitles, theme, styleMode = 'pill' }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;
  const now = frame / fps;

  const current = subtitles.find((s) => now >= s.start - 0.02 && now <= s.end + 0.04);
  if (!current) return null;

  const localFrame = Math.max(0, Math.round((now - current.start) * fps));
  const pop = spring({
    frame: localFrame,
    fps,
    config: { damping: 20, stiffness: 240, mass: 0.58 },
  });

  const isKeyword = (token: string) =>
    (current.keywords || []).some((k) => k.toLowerCase() === token.toLowerCase() || token.includes(k));

  const isTikTok = styleMode === 'tiktok-bounce';
  const isBilingual = styleMode === 'bilingual-cinema' || styleMode === 'cinematic';
  const isBoldStroke = styleMode === 'bold-stroke';

  const renderContent = () => {
    if (current.words && current.words.length > 1) {
      return current.words.map((w, idx) => {
        const isActive = now >= w.start - 0.02 && now <= w.end + 0.06;
        const isSpoken = now >= w.start - 0.02;
        const kw = isKeyword(w.text);
        const needSpace = idx > 0 && /^[A-Za-z0-9]/.test(w.text) && /[A-Za-z0-9]$/.test(current.words![idx - 1].text);

        if (isTikTok) {
          // 源自 Remotion Elements：TikTok 爆款弹跳卡拉OK（当前词高饱和亮盒 + 弹性放大）
          const wordFrame = Math.max(0, Math.round((now - w.start) * fps));
          const bounce = isActive
            ? spring({ frame: wordFrame, fps, config: { damping: 12, stiffness: 320, mass: 0.45 } })
            : 0;
          return (
            <React.Fragment key={idx}>
              {needSpace ? ' ' : ''}
              <span
                style={{
                  display: 'inline-block',
                  color: isActive ? '#060A14' : isSpoken ? '#FFFFFF' : 'rgba(255,255,255,0.62)',
                  background: isActive ? '#FACC15' : 'transparent',
                  padding: isActive ? '2px 10px' : '0 2px',
                  margin: isActive ? '0 3px' : '0',
                  borderRadius: 12,
                  transform: isActive ? `scale(${(1 + bounce * 0.16).toFixed(3)}) translateY(${(-bounce * 4).toFixed(1)}px)` : 'scale(1)',
                  boxShadow: isActive ? '0 8px 24px rgba(250,204,21,0.55)' : 'none',
                  textShadow: isActive ? 'none' : undefined,
                  fontWeight: 900,
                }}
              >
                {w.text}
              </span>
            </React.Fragment>
          );
        }

        return (
          <React.Fragment key={idx}>
            {needSpace ? ' ' : ''}
            <span
              style={{
                display: 'inline-block',
                color: isActive
                  ? '#FACC15'
                  : kw && isSpoken
                    ? '#38BDF8'
                    : isSpoken
                      ? '#FFFFFF'
                      : 'rgba(255,255,255,0.58)',
                background: isActive && !isBilingual ? 'rgba(250,204,21,0.18)' : 'transparent',
                padding: isActive && !isBilingual ? '0 4px' : '0',
                borderRadius: 6,
                transform: isActive ? 'scale(1.05)' : 'scale(1)',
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
            color: isTikTok ? '#060A14' : '#FACC15',
            background: isTikTok ? '#FACC15' : 'rgba(250,204,21,0.18)',
            padding: '2px 8px',
            borderRadius: 8,
            margin: '0 2px',
            textShadow: isTikTok ? 'none' : undefined,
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
        left: isPortrait ? 38 : 220,
        right: isPortrait ? 126 : 220,
        bottom: isPortrait ? 242 : 42,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        zIndex: 60,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          transform: `translateY(${interpolate(pop, [0, 1], [10, 0])}px) scale(${interpolate(pop, [0, 1], [0.96, 1])})`,
          opacity: pop,
          padding:
            isBoldStroke || isTikTok
              ? '8px 18px'
              : isBilingual
                ? '14px 34px'
                : isPortrait
                  ? '18px 34px'
                  : '16px 36px',
          borderRadius: isBilingual ? 16 : 22,
          background:
            isBoldStroke || isTikTok
              ? 'transparent'
              : isBilingual
                ? 'rgba(5, 8, 16, 0.76)'
                : 'rgba(8, 12, 22, 0.88)',
          border:
            isBoldStroke || isTikTok
              ? 'none'
              : isBilingual
                ? '1px solid rgba(255,255,255,0.12)'
                : '1.5px solid rgba(255,255,255,0.16)',
          boxShadow: isBoldStroke || isTikTok ? 'none' : '0 16px 40px rgba(0,0,0,0.45)',
          fontFamily: FONT_STACK_DISPLAY,
          fontSize: isTikTok ? (isPortrait ? 50 : 48) : isBilingual ? (isPortrait ? 40 : 38) : isPortrait ? 44 : 42,
          fontWeight: 900,
          lineHeight: 1.32,
          letterSpacing: 0.8,
          color: '#FFFFFF',
          textAlign: 'center',
          textShadow:
            isBoldStroke || isTikTok
              ? '0 5px 18px rgba(0,0,0,0.95), -2.5px -2.5px 0 #000, 2.5px -2.5px 0 #000, -2.5px 2.5px 0 #000, 2.5px 2.5px 0 #000'
              : '0 2px 8px rgba(0,0,0,0.55)',
        }}
      >
        <div>{renderContent()}</div>
        {isBilingual && current.secondaryText && (
          <div
            style={{
              marginTop: 6,
              fontFamily: FONT_STACK_BODY,
              fontSize: isPortrait ? 24 : 22,
              fontWeight: 600,
              letterSpacing: 0.4,
              color: 'rgba(226, 232, 240, 0.88)',
              textShadow: '0 2px 6px rgba(0,0,0,0.8)',
            }}
          >
            {current.secondaryText}
          </div>
        )}
      </div>
    </div>
  );
};
