import React from 'react';
import { Img, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneItem } from '../types/storyboard';
import { FONT_STACK_BODY, FONT_STACK_DISPLAY, FONT_STACK_MONO, StudioTheme } from '../themes/presets';

export interface BlockProps {
  scene: SceneItem;
  theme: StudioTheme;
  isPortrait: boolean;
  rmsSlice?: number[];
  avatarBustUrl?: string;
}

const useEnter = (delay = 0) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 18, stiffness: 130, mass: 0.85 },
  });
};

const cardStyle = (theme: StudioTheme, strong = false): React.CSSProperties => ({
  background: strong ? theme.surfaceElevated : theme.surface,
  border: `1.5px solid ${strong ? theme.borderStrong : theme.border}`,
  borderRadius: 28,
  boxShadow: theme.isDark
    ? '0 24px 64px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)'
    : '0 20px 52px rgba(15,23,42,0.09), inset 0 1px 0 rgba(255,255,255,0.85)',
});

/** IP01: 震撼大字开场（黄金3秒钩子） */
export const IP01_HeroTitle: React.FC<BlockProps> = ({ scene, theme, isPortrait, avatarBustUrl }) => {
  const e1 = useEnter(0);
  const e2 = useEnter(8);
  const e3 = useEnter(16);
  const bullets = scene.bullets?.length ? scene.bullets : ['60FPS 代码动效', '声音克隆解说', '全平台一键导出'];

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isPortrait ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        gap: isPortrait ? 44 : 64,
      }}
    >
      <div
        style={{
          flex: 1.2,
          display: 'flex',
          flexDirection: 'column',
          alignItems: isPortrait ? 'center' : 'flex-start',
          textAlign: isPortrait ? 'center' : 'left',
          gap: 28,
        }}
      >
        <div
          style={{
            opacity: e1,
            transform: `translateY(${interpolate(e1, [0, 1], [32, 0])}px)`,
            fontFamily: FONT_STACK_MONO,
            fontSize: isPortrait ? 26 : 24,
            fontWeight: 800,
            letterSpacing: 3,
            color: theme.accent,
            textTransform: 'uppercase',
          }}
        >
          ★ {scene.kicker}
        </div>

        <h1
          style={{
            margin: 0,
            opacity: e1,
            transform: `translateY(${interpolate(e1, [0, 1], [48, 0])}px) scale(${interpolate(e1, [0, 1], [0.94, 1])})`,
            fontFamily: FONT_STACK_DISPLAY,
            fontSize: isPortrait ? 92 : 96,
            fontWeight: 900,
            lineHeight: 1.12,
            letterSpacing: -1,
            color: theme.textPrimary,
            textShadow: theme.isDark ? `0 12px 44px ${theme.glowPrimary}` : 'none',
          }}
        >
          {scene.title}
        </h1>

        {scene.subtitle && (
          <p
            style={{
              margin: 0,
              opacity: e2,
              transform: `translateY(${interpolate(e2, [0, 1], [28, 0])}px)`,
              fontFamily: FONT_STACK_BODY,
              fontSize: isPortrait ? 38 : 36,
              fontWeight: 600,
              lineHeight: 1.45,
              color: theme.textSecondary,
              maxWidth: isPortrait ? 900 : 940,
            }}
          >
            {scene.subtitle}
          </p>
        )}

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: isPortrait ? 'center' : 'flex-start',
            gap: 16,
            marginTop: 8,
            opacity: e3,
            transform: `translateY(${interpolate(e3, [0, 1], [24, 0])}px)`,
          }}
        >
          {bullets.slice(0, 3).map((b, i) => (
            <div
              key={i}
              style={{
                padding: '14px 28px',
                borderRadius: 999,
                background: i === 0 ? theme.accent : theme.surfaceElevated,
                color: i === 0 ? theme.accentText : theme.textPrimary,
                border: `1.5px solid ${i === 0 ? theme.accent : theme.borderStrong}`,
                fontFamily: FONT_STACK_BODY,
                fontSize: isPortrait ? 28 : 24,
                fontWeight: 800,
                boxShadow: i === 0 ? `0 12px 32px ${theme.glowPrimary}` : 'none',
              }}
            >
              {b}
            </div>
          ))}
        </div>
      </div>

      {avatarBustUrl && (
        <div
          style={{
            flex: 0.78,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            opacity: e2,
            transform: `translateY(${interpolate(e2, [0, 1], [60, 0])}px) scale(${interpolate(e2, [0, 1], [0.9, 1])})`,
          }}
        >
          <div
            style={{
              position: 'relative',
              width: isPortrait ? 520 : 540,
              height: isPortrait ? 520 : 560,
              borderRadius: 42,
              background: `radial-gradient(circle at 50% 35%, ${theme.glowPrimary}, transparent 72%)`,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              overflow: 'hidden',
              border: `1.5px solid ${theme.borderStrong}`,
            }}
          >
            <Img
              src={avatarBustUrl}
              style={{
                width: '92%',
                height: '96%',
                objectFit: 'contain',
                objectPosition: 'bottom center',
                filter: 'drop-shadow(0 24px 40px rgba(0,0,0,0.45))',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

/** IP02: 误区红线划除 + 破局真相卡 */
export const IP02_MythStrike: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e1 = useEnter(0);
  const strikeProg = interpolate(frame, [Math.round(fps * 0.45), Math.round(fps * 1.15)], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const eTruth = useEnter(Math.round(fps * 0.75));
  const myths = scene.bullets?.length ? scene.bullets : ['对话框盲做零沉淀', '前后画风严重割裂', '渲染像僵硬 PPT'];

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: isPortrait ? 36 : 32 }}>
      <div style={{ opacity: e1, transform: `translateY(${interpolate(e1, [0, 1], [28, 0])}px)` }}>
        <div
          style={{
            display: 'inline-block',
            padding: '8px 20px',
            borderRadius: 12,
            background: 'rgba(244,63,94,0.16)',
            border: `1.5px solid ${theme.danger}`,
            color: theme.danger,
            fontFamily: FONT_STACK_MONO,
            fontSize: 22,
            fontWeight: 800,
            marginBottom: 18,
          }}
        >
          ⚠ OLD PAIN POINT // 痛点直击
        </div>
        <h2
          style={{
            margin: 0,
            fontFamily: FONT_STACK_DISPLAY,
            fontSize: isPortrait ? 72 : 76,
            fontWeight: 900,
            lineHeight: 1.16,
            color: theme.textPrimary,
            position: 'relative',
            display: 'inline-block',
          }}
        >
          {scene.title}
          <span
            style={{
              position: 'absolute',
              left: -8,
              top: '52%',
              height: 10,
              width: `${strikeProg}%`,
              background: theme.danger,
              borderRadius: 8,
              transform: 'rotate(-1.8deg)',
              boxShadow: `0 4px 20px ${theme.danger}`,
            }}
          />
        </h2>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isPortrait ? '1fr' : `repeat(${Math.min(3, myths.length)}, 1fr)`,
          gap: 22,
        }}
      >
        {myths.slice(0, 3).map((m, idx) => {
          const itemE = useEnter(10 + idx * 8);
          return (
            <div
              key={idx}
              style={{
                ...cardStyle(theme),
                padding: isPortrait ? '28px 32px' : '30px 28px',
                opacity: itemE,
                transform: `translateY(${interpolate(itemE, [0, 1], [32, 0])}px)`,
                display: 'flex',
                alignItems: 'center',
                gap: 20,
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 16,
                  background: 'rgba(244,63,94,0.16)',
                  color: theme.danger,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 30,
                  fontWeight: 900,
                  flexShrink: 0,
                }}
              >
                ✕
              </div>
              <div
                style={{
                  fontFamily: FONT_STACK_BODY,
                  fontSize: isPortrait ? 34 : 30,
                  fontWeight: 700,
                  color: theme.textSecondary,
                  textDecoration: strikeProg > 70 ? 'line-through' : 'none',
                  textDecorationColor: theme.danger,
                }}
              >
                {m}
              </div>
            </div>
          );
        })}
      </div>

      {scene.subtitle && (
        <div
          style={{
            ...cardStyle(theme, true),
            padding: isPortrait ? '34px 38px' : '30px 40px',
            borderColor: theme.accent,
            opacity: eTruth,
            transform: `translateY(${interpolate(eTruth, [0, 1], [30, 0])}px) scale(${interpolate(eTruth, [0, 1], [0.96, 1])})`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 24,
          }}
        >
          <div>
            <div style={{ color: theme.accent, fontFamily: FONT_STACK_MONO, fontSize: 20, fontWeight: 800, marginBottom: 8 }}>
              → REALITY CHECK · 破局关键
            </div>
            <div style={{ fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 40 : 38, fontWeight: 900, color: theme.textPrimary }}>
              {scene.subtitle}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/** IP03: 后台全自动 4 大工序流水线（视频1同款实时进度推进） */
export const IP03_FlowPipeline: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const e1 = useEnter(0);
  const steps = scene.bullets?.length
    ? scene.bullets.slice(0, 4)
    : ['01 自动拆镜', '02 声音克隆', '03 代码动效', '04 压制成片'];

  const flowProgress = interpolate(frame, [10, Math.max(25, durationInFrames - 18)], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const activeIdx = Math.min(steps.length, Math.floor((flowProgress / 100) * steps.length));

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: isPortrait ? 38 : 42 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          opacity: e1,
        }}
      >
        <div>
          <div style={{ fontFamily: FONT_STACK_MONO, fontSize: 22, fontWeight: 700, color: theme.accent, marginBottom: 10 }}>
            WORKFLOW CANVAS // AUTO FLOW · {Math.round(flowProgress)}%
          </div>
          <h2 style={{ margin: 0, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 66 : 70, fontWeight: 900, color: theme.textPrimary }}>
            {scene.title}
          </h2>
        </div>
      </div>

      {/* 进度条 */}
      <div style={{ height: 10, borderRadius: 99, background: theme.border, overflow: 'hidden' }}>
        <div
          style={{
            width: `${flowProgress}%`,
            height: '100%',
            background: `linear-gradient(90deg, ${theme.accent}, ${theme.success})`,
            boxShadow: `0 0 24px ${theme.accent}`,
          }}
        />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isPortrait ? '1fr' : 'repeat(4, 1fr)',
          gap: isPortrait ? 22 : 24,
        }}
      >
        {steps.map((label, i) => {
          const isDone = i < activeIdx || flowProgress >= 99;
          const isRunning = i === activeIdx && flowProgress < 99;
          const itemE = useEnter(6 + i * 7);
          const statusColor = isDone ? theme.success : isRunning ? theme.accent : theme.textMuted;
          const statusText = isDone ? 'DONE ✓' : isRunning ? 'RUNNING ●' : 'QUEUED';
          return (
            <div
              key={i}
              style={{
                ...cardStyle(theme, isRunning || isDone),
                padding: isPortrait ? '28px 32px' : '34px 28px',
                borderColor: isRunning ? theme.accent : isDone ? theme.success : theme.border,
                transform: `translateY(${interpolate(itemE, [0, 1], [34, 0])}px) scale(${isRunning ? 1.03 : 1})`,
                opacity: itemE,
                display: 'flex',
                flexDirection: isPortrait ? 'row' : 'column',
                alignItems: isPortrait ? 'center' : 'flex-start',
                justifyContent: 'space-between',
                gap: 18,
                boxShadow: isRunning ? `0 20px 54px ${theme.glowPrimary}` : undefined,
              }}
            >
              <div>
                <div style={{ fontFamily: FONT_STACK_MONO, fontSize: 22, fontWeight: 800, color: statusColor, marginBottom: 8 }}>
                  0{i + 1} · {statusText}
                </div>
                <div style={{ fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 38 : 34, fontWeight: 900, color: theme.textPrimary }}>
                  {label.replace(/^0?\d[\s.·、:-]*/, '')}
                </div>
              </div>
              <div
                style={{
                  width: isPortrait ? 56 : '100%',
                  height: isPortrait ? 56 : 8,
                  borderRadius: 99,
                  background: isDone ? theme.success : isRunning ? theme.accent : theme.border,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontSize: 26,
                  fontWeight: 900,
                }}
              >
                {isPortrait ? (isDone ? '✓' : isRunning ? '▶' : '•') : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** IP04: 硬核双栏对比评测板（视频2同款高颜值评测卡片） */
export const IP04_CompareDeck: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const e1 = useEnter(0);
  const eL = useEnter(10);
  const eR = useEnter(18);
  const cmp = scene.compare || {
    leftTitle: '传统手剪流程',
    leftTag: 'OLD WAY',
    leftPoints: scene.bullets?.slice(0, 1) || ['耗时 4~6 小时/条', '换平台必须重排字幕封面', '每次开片零素材沉淀'],
    rightTitle: 'iPanStudio 全自动',
    rightTag: '★ WINNER',
    rightPoints: scene.bullets?.slice(1) || ['5 分钟一键出 60fps 成片', '一次编排全平台画幅自适应', '爆款动效与素材库越用越厚'],
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: isPortrait ? 30 : 34 }}>
      <div style={{ opacity: e1 }}>
        <h2 style={{ margin: 0, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 64 : 68, fontWeight: 900, color: theme.textPrimary }}>
          {scene.title}
        </h2>
        {scene.subtitle && (
          <div style={{ marginTop: 10, fontFamily: FONT_STACK_BODY, fontSize: 30, color: theme.textSecondary }}>
            {scene.subtitle}
          </div>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isPortrait ? '1fr' : '1fr 1fr',
          gap: 28,
        }}
      >
        {/* 左侧旧方案 */}
        <div
          style={{
            ...cardStyle(theme),
            padding: isPortrait ? '32px 34px' : '40px 38px',
            opacity: eL * 0.88,
            transform: `translateX(${interpolate(eL, [0, 1], [-40, 0])}px)`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <span style={{ fontFamily: FONT_STACK_DISPLAY, fontSize: 38, fontWeight: 900, color: theme.textSecondary }}>
              {cmp.leftTitle}
            </span>
            <span
              style={{
                padding: '6px 16px',
                borderRadius: 99,
                background: 'rgba(148,163,184,0.16)',
                color: theme.textMuted,
                fontFamily: FONT_STACK_MONO,
                fontSize: 20,
                fontWeight: 700,
              }}
            >
              {cmp.leftTag || 'BEFORE'}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {cmp.leftPoints.map((pt, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 29, color: theme.textMuted, fontFamily: FONT_STACK_BODY }}>
                <span style={{ color: theme.danger, fontWeight: 900 }}>✕</span>
                <span>{pt}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 右侧胜出方案 */}
        <div
          style={{
            ...cardStyle(theme, true),
            padding: isPortrait ? '32px 34px' : '40px 38px',
            border: `2.5px solid ${theme.accent}`,
            boxShadow: `0 24px 68px ${theme.glowPrimary}`,
            opacity: eR,
            transform: `translateX(${interpolate(eR, [0, 1], [40, 0])}px) scale(${interpolate(eR, [0, 1], [0.96, 1])})`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <span style={{ fontFamily: FONT_STACK_DISPLAY, fontSize: 40, fontWeight: 900, color: theme.textPrimary }}>
              {cmp.rightTitle}
            </span>
            <span
              style={{
                padding: '8px 18px',
                borderRadius: 99,
                background: theme.accent,
                color: theme.accentText,
                fontFamily: FONT_STACK_MONO,
                fontSize: 20,
                fontWeight: 900,
              }}
            >
              {cmp.rightTag || '★ WINNER'}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {cmp.rightPoints.map((pt, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 30, fontWeight: 700, color: theme.textPrimary, fontFamily: FONT_STACK_BODY }}>
                <span style={{ color: theme.success, fontWeight: 900 }}>✓</span>
                <span>{pt}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/** IP05: 真实 60fps RMS 多轨音频频谱仪（声音克隆实测王牌积木） */
export const IP05_AudioSpectrum: React.FC<BlockProps> = ({ scene, theme, isPortrait, rmsSlice }) => {
  const frame = useCurrentFrame();
  const e1 = useEnter(0);
  const bars = 28;
  const baseEnergy = rmsSlice && rmsSlice.length > 0 ? rmsSlice[Math.min(rmsSlice.length - 1, frame)] ?? 0.35 : 0.45;

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 30 }}>
      <div style={{ opacity: e1 }}>
        <div style={{ fontFamily: FONT_STACK_MONO, fontSize: 22, fontWeight: 800, color: theme.accent, marginBottom: 10 }}>
          VOICE CLONE LAB // LIVE RMS SPECTRUM · -16 LUFS
        </div>
        <h2 style={{ margin: 0, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 64 : 68, fontWeight: 900, color: theme.textPrimary }}>
          {scene.title}
        </h2>
      </div>

      <div
        style={{
          ...cardStyle(theme, true),
          padding: isPortrait ? '38px 30px' : '44px 48px',
          borderColor: theme.borderStrong,
        }}
      >
        <div
          style={{
            height: isPortrait ? 280 : 240,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: isPortrait ? 8 : 12,
          }}
        >
          {Array.from({ length: bars }).map((_, i) => {
            const wave = Math.abs(Math.sin(frame * 0.16 + i * 0.55)) * 0.6 + Math.abs(Math.cos(frame * 0.11 - i * 0.3)) * 0.4;
            const centerBoost = 1 - Math.abs(i - bars / 2) / (bars * 0.72);
            const hPct = Math.max(10, Math.min(98, (0.2 + baseEnergy * 0.85) * wave * centerBoost * 118));
            const isHot = hPct > 68;
            return (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: `${hPct}%`,
                  borderRadius: 99,
                  background: isHot
                    ? `linear-gradient(180deg, ${theme.accentSecondary}, ${theme.accent})`
                    : `linear-gradient(180deg, ${theme.accent}, rgba(56,189,248,0.28))`,
                  boxShadow: isHot ? `0 0 18px ${theme.accent}` : 'none',
                }}
              />
            );
          })}
        </div>

        <div
          style={{
            marginTop: 30,
            paddingTop: 22,
            borderTop: `1px solid ${theme.border}`,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 20,
          }}
        >
          {(scene.bullets?.length
            ? scene.bullets.slice(0, 3)
            : ['声纹还原 | 99% 逼真', '响度标准 | -16.0 LUFS', '发音清洗 | 0 错读']
          ).map((b, i) => {
            const [k, v] = b.includes('|') ? b.split('|') : [`核心特性 0${i + 1}`, b];
            return (
              <div key={i}>
                <div style={{ fontFamily: FONT_STACK_MONO, fontSize: 19, color: theme.textMuted }}>{k.trim()}</div>
                <div style={{ fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 30 : 32, fontWeight: 900, color: theme.accent, marginTop: 4 }}>
                  {v.trim()}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/** IP06: 动态 KPI 硬核数据卡 */
export const IP06_KpiMetrics: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const e1 = useEnter(0);
  const metrics =
    scene.metrics && scene.metrics.length
      ? scene.metrics
      : (scene.bullets || ['60fps | 电影级动效帧率', '-16 LUFS | 广播级听感', '10x | 一键出片提速']).map((b, i) => {
          const [v, l] = b.includes('|') ? b.split('|') : [`0${i + 1}`, b];
          return { value: v.trim(), label: l.trim(), highlight: i === 0 };
        });

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 34 }}>
      <div style={{ opacity: e1 }}>
        <h2 style={{ margin: 0, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 64 : 68, fontWeight: 900, color: theme.textPrimary }}>
          {scene.title}
        </h2>
        {scene.subtitle && (
          <div style={{ marginTop: 10, fontFamily: FONT_STACK_BODY, fontSize: 30, color: theme.textSecondary }}>
            {scene.subtitle}
          </div>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isPortrait ? '1fr' : `repeat(${Math.min(3, metrics.length)}, 1fr)`,
          gap: 26,
        }}
      >
        {metrics.slice(0, 3).map((m, i) => {
          const me = useEnter(8 + i * 8);
          const isHi = m.highlight || i === 0;
          return (
            <div
              key={i}
              style={{
                ...cardStyle(theme, isHi),
                padding: isPortrait ? '34px 36px' : '44px 36px',
                borderColor: isHi ? theme.accent : theme.border,
                opacity: me,
                transform: `translateY(${interpolate(me, [0, 1], [40, 0])}px) scale(${interpolate(me, [0, 1], [0.94, 1])})`,
              }}
            >
              <div
                style={{
                  fontFamily: FONT_STACK_DISPLAY,
                  fontSize: isPortrait ? 82 : 84,
                  fontWeight: 900,
                  lineHeight: 1.05,
                  color: isHi ? theme.accent : theme.textPrimary,
                  textShadow: isHi && theme.isDark ? `0 8px 34px ${theme.glowPrimary}` : 'none',
                }}
              >
                {m.value}
              </div>
              <div style={{ marginTop: 16, fontFamily: FONT_STACK_BODY, fontSize: 30, fontWeight: 700, color: theme.textSecondary }}>
                {m.label}
              </div>
              {'delta' in m && m.delta && (
                <div
                  style={{
                    marginTop: 14,
                    display: 'inline-block',
                    padding: '6px 16px',
                    borderRadius: 99,
                    background: 'rgba(16,185,129,0.16)',
                    color: theme.success,
                    fontFamily: FONT_STACK_MONO,
                    fontSize: 20,
                    fontWeight: 800,
                  }}
                >
                  ▲ {m.delta}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** IP07: 焦点递增三步法卡片（视频1同款逐行 FOCUS） */
export const IP07_StepCards: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const e1 = useEnter(0);
  const items = scene.bullets?.length ? scene.bullets : ['一个爆款想法', '一段 10 秒原声口播', '一段可选操作录屏'];
  const activeIdx = Math.min(items.length - 1, Math.floor((frame / Math.max(1, durationInFrames)) * items.length));

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 28 }}>
      <div style={{ opacity: e1 }}>
        <h2 style={{ margin: 0, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 64 : 68, fontWeight: 900, color: theme.textPrimary }}>
          {scene.title}
        </h2>
        {scene.subtitle && (
          <div style={{ marginTop: 8, fontFamily: FONT_STACK_BODY, fontSize: 30, color: theme.textSecondary }}>
            {scene.subtitle}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {items.slice(0, 4).map((text, idx) => {
          const isFocus = idx === activeIdx;
          const ie = useEnter(6 + idx * 6);
          return (
            <div
              key={idx}
              style={{
                ...cardStyle(theme, isFocus),
                padding: isPortrait ? '30px 34px' : '28px 38px',
                borderColor: isFocus ? theme.accent : theme.border,
                opacity: ie * (isFocus ? 1 : 0.62),
                transform: `translateX(${interpolate(ie, [0, 1], [-30, 0])}px) scale(${isFocus ? 1.02 : 0.99})`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 24,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                <span
                  style={{
                    fontFamily: FONT_STACK_MONO,
                    fontSize: 34,
                    fontWeight: 900,
                    color: isFocus ? theme.accent : theme.textMuted,
                  }}
                >
                  0{idx + 1}
                </span>
                <span
                  style={{
                    fontFamily: FONT_STACK_DISPLAY,
                    fontSize: isPortrait ? 40 : 38,
                    fontWeight: 900,
                    color: theme.textPrimary,
                  }}
                >
                  {text}
                </span>
              </div>
              <span
                style={{
                  fontFamily: FONT_STACK_MONO,
                  fontSize: 22,
                  fontWeight: 800,
                  color: isFocus ? theme.accent : theme.textMuted,
                }}
              >
                {isFocus ? '● FOCUS' : '—'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** IP08: 剧烈反差 BEFORE vs NOW 分屏 */
export const IP08_BeforeAfter: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const e1 = useEnter(0);
  const e2 = useEnter(14);
  const leftText = scene.bullets?.[0] || '过去：写稿/抠图/配音/手剪来回复制粘贴';
  const rightText = scene.bullets?.[1] || '现在：iPanStudio 一键全自动 60fps 出片';

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 30 }}>
      <h2 style={{ margin: 0, opacity: e1, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 60 : 64, fontWeight: 900, color: theme.textPrimary }}>
        {scene.title}
      </h2>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isPortrait ? '1fr' : '1fr 1fr',
          gap: 24,
          minHeight: isPortrait ? 640 : 440,
        }}
      >
        <div
          style={{
            borderRadius: 32,
            padding: 42,
            background: theme.isDark ? '#141923' : '#E2E8F0',
            border: `2px solid ${theme.border}`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 20,
            opacity: e1,
          }}
        >
          <div style={{ fontFamily: FONT_STACK_MONO, fontSize: 22, fontWeight: 800, color: theme.danger }}>
            BEFORE · 旧做法
          </div>
          <div
            style={{
              fontFamily: FONT_STACK_DISPLAY,
              fontSize: isPortrait ? 46 : 48,
              fontWeight: 900,
              color: theme.textSecondary,
              textDecoration: 'line-through',
              textDecorationColor: theme.danger,
              textDecorationThickness: 6,
            }}
          >
            {leftText}
          </div>
        </div>

        <div
          style={{
            borderRadius: 32,
            padding: 42,
            background: `linear-gradient(145deg, ${theme.accent}, ${theme.accentSecondary})`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 20,
            opacity: e2,
            transform: `scale(${interpolate(e2, [0, 1], [0.92, 1])})`,
            boxShadow: `0 28px 72px ${theme.glowPrimary}`,
          }}
        >
          <div style={{ fontFamily: FONT_STACK_MONO, fontSize: 22, fontWeight: 900, color: theme.accentText, opacity: 0.85 }}>
            NOW · 降维升级
          </div>
          <div style={{ fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 50 : 52, fontWeight: 900, color: theme.accentText }}>
            {rightText}
          </div>
        </div>
      </div>
    </div>
  );
};
