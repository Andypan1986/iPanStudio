import React from 'react';
import { Img, OffthreadVideo, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { BlockProps } from './MotionBlocks';
import { FONT_STACK_BODY, FONT_STACK_DISPLAY, FONT_STACK_MONO, StudioTheme } from '../themes/presets';

const isVideoMedia = (url?: string, mediaType?: string) =>
  mediaType === 'video' || Boolean(url && /\.(mp4|mov|webm|mkv)(\?|$)/i.test(url));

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

/** IP09: 极客代码终端实演（打字机输出） */
export const IP09_CodeTerminal: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const e1 = useEnter(0);
  const lines = scene.codeLines?.length
    ? scene.codeLines
    : scene.bullets?.length
      ? scene.bullets
      : [
          '$ ipanstudio create --topic "AI一键剪辑工作台" --aspect 9:16,16:9',
          '✔ [Director] 语义拆镜完成 (6 scenes · ASL 4.1s)',
          '✔ [VoiceLab] CosyVoice v3.5 克隆配音 · -16.0 LUFS 对齐',
          '✔ [Remotion] 60fps 电影级动效 + 大字封面渲染完成',
        ];

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 28 }}>
      <h2 style={{ margin: 0, opacity: e1, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 60 : 64, fontWeight: 900, color: theme.textPrimary }}>
        {scene.title}
      </h2>

      <div
        style={{
          borderRadius: 28,
          overflow: 'hidden',
          background: '#090D16',
          border: `2px solid ${theme.borderStrong}`,
          boxShadow: '0 30px 80px rgba(0,0,0,0.6)',
          opacity: e1,
        }}
      >
        <div
          style={{
            padding: '18px 26px',
            background: '#111827',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span style={{ width: 15, height: 15, borderRadius: '50%', background: '#EF4444' }} />
          <span style={{ width: 15, height: 15, borderRadius: '50%', background: '#F59E0B' }} />
          <span style={{ width: 15, height: 15, borderRadius: '50%', background: '#10B981' }} />
          <span style={{ marginLeft: 14, fontFamily: FONT_STACK_MONO, fontSize: 20, color: '#94A3B8' }}>
            iPanStudio CLI — 60fps auto-pipeline
          </span>
        </div>

        <div style={{ padding: isPortrait ? '34px 28px' : '38px 42px', display: 'flex', flexDirection: 'column', gap: 22 }}>
          {lines.map((line, idx) => {
            const startF = idx * 24;
            const visibleChars = Math.max(0, Math.floor((frame - startF) * 1.9));
            if (frame < startF) return null;
            const text = line.slice(0, visibleChars);
            const isOk = line.startsWith('✔') || line.startsWith('✓');
            return (
              <div
                key={idx}
                style={{
                  fontFamily: FONT_STACK_MONO,
                  fontSize: isPortrait ? 26 : 27,
                  lineHeight: 1.5,
                  color: isOk ? '#34D399' : line.startsWith('$') ? '#38BDF8' : '#E2E8F0',
                  fontWeight: isOk ? 700 : 500,
                }}
              >
                {text}
                {visibleChars < line.length && <span style={{ color: '#FACC15' }}>▊</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/** IP10: 智能录屏局部放大聚焦框（视频1同款录屏自动聚焦） */
export const IP10_ScreenFocus: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const e1 = useEnter(0);
  const fp = scene.focusPoint || { x: 0.52, y: 0.48, zoom: 1.55, label: 'AI 自动锁定关键操作区域' };
  const zoomNow = interpolate(frame, [10, Math.round(durationInFrames * 0.55)], [1.0, fp.zoom], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const pulse = 1 + Math.sin(frame * 0.25) * 0.14;

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ opacity: e1 }}>
        <h2 style={{ margin: 0, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 58 : 62, fontWeight: 900, color: theme.textPrimary }}>
          {scene.title}
        </h2>
      </div>

      <div
        style={{
          ...cardStyle(theme, true),
          height: isPortrait ? 720 : 540,
          overflow: 'hidden',
          position: 'relative',
          borderColor: theme.accent,
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            transformOrigin: `${fp.x * 100}% ${fp.y * 100}%`,
            transform: `scale(${zoomNow})`,
            position: 'relative',
            background: theme.isDark ? '#0B1221' : '#F1F5F9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {scene.mediaUrl ? (
            isVideoMedia(scene.mediaUrl, scene.mediaType) ? (
              <OffthreadVideo src={scene.mediaUrl} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <Img src={scene.mediaUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            )
          ) : (
            /* 高颜值工作台界面矢量示意（未传录屏时自动呈现） */
            <div style={{ width: '88%', height: '82%', borderRadius: 22, border: `1.5px solid ${theme.borderStrong}`, background: theme.surfaceElevated, padding: 28, display: 'grid', gridTemplateColumns: '220px 1fr', gap: 20 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, borderRight: `1px solid ${theme.border}`, paddingRight: 18 }}>
                {['爆款雷达', '分镜编排', '声音克隆', '60帧导出'].map((n, i) => (
                  <div key={i} style={{ padding: '12px 16px', borderRadius: 12, background: i === 1 ? theme.accent : theme.surface, color: i === 1 ? theme.accentText : theme.textSecondary, fontSize: 20, fontWeight: 800 }}>
                    {n}
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ height: 46, borderRadius: 12, background: theme.surface, border: `1px solid ${theme.border}` }} />
                <div style={{ flex: 1, borderRadius: 18, background: `linear-gradient(135deg, ${theme.glowPrimary}, transparent)`, border: `1.5px solid ${theme.accent}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT_STACK_MONO, fontSize: 24, color: theme.textPrimary, fontWeight: 800 }}>
                  AUTO ZOOM FOCUS · {(zoomNow * 100).toFixed(0)}%
                </div>
              </div>
            </div>
          )}

          {/* 脉冲聚焦环 */}
          <div
            style={{
              position: 'absolute',
              left: `${fp.x * 100}%`,
              top: `${fp.y * 100}%`,
              width: 84,
              height: 84,
              marginLeft: -42,
              marginTop: -42,
              borderRadius: '50%',
              border: `4px solid ${theme.accentSecondary}`,
              boxShadow: `0 0 30px ${theme.accentSecondary}`,
              transform: `scale(${pulse})`,
            }}
          />
        </div>

        {/* 底部悬浮注释条 */}
        <div
          style={{
            position: 'absolute',
            left: 28,
            bottom: 24,
            padding: '12px 24px',
            borderRadius: 99,
            background: 'rgba(6,10,18,0.88)',
            border: `1.5px solid ${theme.accent}`,
            color: '#fff',
            fontFamily: FONT_STACK_BODY,
            fontSize: 24,
            fontWeight: 700,
          }}
        >
          🎯 {fp.label || scene.subtitle || '自动抽帧识图 · 踩点局部放大聚焦'}
        </div>
      </div>
    </div>
  );
};

/** IP11: 社论纸感荧光批注卡（AGENTS.md 审美固化风格） */
export const IP11_PaperNote: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const e1 = useEnter(0);
  const rules = scene.bullets?.length
    ? scene.bullets
    : [
        '按语义起承转合 3~5 秒自然分镜，节奏呼吸感拉满',
        '80% 高级代码动效 + 统一 IP 锚定，拒绝廉价拼接',
        '审片偏好写入 AGENTS.md 常驻记忆，越用越默契',
      ];

  return (
    <div style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          width: '100%',
          maxWidth: isPortrait ? 980 : 1480,
          background: '#FCFBF7',
          color: '#111827',
          borderRadius: 28,
          padding: isPortrait ? '46px 40px' : '50px 58px',
          boxShadow: '0 32px 90px rgba(0,0,0,0.45)',
          border: '1px solid rgba(15,23,42,0.12)',
          transform: `translateY(${interpolate(e1, [0, 1], [40, 0])}px)`,
          opacity: e1,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #E5E7EB', paddingBottom: 22, marginBottom: 30 }}>
          <h2 style={{ margin: 0, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 50 : 54, fontWeight: 900, color: '#0F172A' }}>
            {scene.title}
          </h2>
          <span
            style={{
              padding: '8px 20px',
              borderRadius: 10,
              background: '#FEF3C7',
              color: '#92400E',
              border: '1.5px solid #F59E0B',
              fontFamily: FONT_STACK_MONO,
              fontSize: 21,
              fontWeight: 800,
            }}
          >
            AGENTS.md · 已固化
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          {rules.map((r, i) => {
            const hl = interpolate(frame, [14 + i * 16, 36 + i * 16], [0, 100], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 20 }}>
                <span style={{ color: '#059669', fontSize: 34, fontWeight: 900, lineHeight: 1.2 }}>✓</span>
                <div style={{ position: 'relative', fontFamily: FONT_STACK_BODY, fontSize: isPortrait ? 34 : 34, fontWeight: 800, lineHeight: 1.45, color: '#1E293B' }}>
                  <span
                    style={{
                      backgroundImage: 'linear-gradient(120deg, rgba(250,204,21,0.52) 0%, rgba(250,204,21,0.52) 100%)',
                      backgroundRepeat: 'no-repeat',
                      backgroundSize: `${hl}% 38%`,
                      backgroundPosition: '0 88%',
                    }}
                  >
                    {r}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/** IP12: 满屏巨型金句冲击 */
export const IP12_QuoteImpact: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const e1 = useEnter(0);
  const e2 = useEnter(14);
  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 32 }}>
      <div
        style={{
          fontFamily: FONT_STACK_DISPLAY,
          fontSize: isPortrait ? 140 : 160,
          lineHeight: 0.6,
          color: theme.accent,
          opacity: 0.35,
        }}
      >
        “
      </div>
      <h2
        style={{
          margin: 0,
          maxWidth: isPortrait ? 940 : 1480,
          fontFamily: FONT_STACK_DISPLAY,
          fontSize: isPortrait ? 86 : 96,
          fontWeight: 900,
          lineHeight: 1.18,
          color: theme.textPrimary,
          opacity: e1,
          transform: `scale(${interpolate(e1, [0, 1], [0.86, 1])})`,
          textShadow: theme.isDark ? `0 16px 54px ${theme.glowPrimary}` : 'none',
        }}
      >
        {scene.title}
      </h2>
      {scene.subtitle && (
        <div
          style={{
            padding: '14px 34px',
            borderRadius: 99,
            background: theme.highlightBg,
            color: theme.highlightText,
            fontFamily: FONT_STACK_DISPLAY,
            fontSize: isPortrait ? 34 : 34,
            fontWeight: 900,
            opacity: e2,
            transform: `translateY(${interpolate(e2, [0, 1], [24, 0])}px)`,
          }}
        >
          {scene.subtitle}
        </div>
      )}
    </div>
  );
};

/** IP13: 动态横向对比柱状图 */
export const IP13_ChartBars: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const e1 = useEnter(0);
  const rows = (scene.metrics?.length
    ? scene.metrics.map((m) => ({ label: m.label, valText: m.value, pct: parseFloat(m.delta || '85') || 85, hi: !!m.highlight }))
    : [
        { label: 'iPanStudio 全自动工作台', valText: '96 分', pct: 96, hi: true },
        { label: '传统人工手剪 + 找素材', valText: '42 分', pct: 42, hi: false },
        { label: '纯对话框盲生脚本拼接', valText: '28 分', pct: 28, hi: false },
      ]);

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 34 }}>
      <h2 style={{ margin: 0, opacity: e1, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 62 : 66, fontWeight: 900, color: theme.textPrimary }}>
        {scene.title}
      </h2>
      <div style={{ ...cardStyle(theme, true), padding: isPortrait ? '36px 32px' : '44px 48px', display: 'flex', flexDirection: 'column', gap: 34 }}>
        {rows.map((r, i) => {
          const grow = interpolate(frame, [8 + i * 10, 40 + i * 10], [0, r.pct], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontFamily: FONT_STACK_BODY, fontSize: 30, fontWeight: r.hi ? 900 : 700, color: r.hi ? theme.textPrimary : theme.textSecondary }}>
                  {r.label}
                </span>
                <span style={{ fontFamily: FONT_STACK_MONO, fontSize: 34, fontWeight: 900, color: r.hi ? theme.accent : theme.textMuted }}>
                  {r.valText}
                </span>
              </div>
              <div style={{ height: 26, borderRadius: 99, background: theme.border, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${grow}%`,
                    height: '100%',
                    borderRadius: 99,
                    background: r.hi ? `linear-gradient(90deg, ${theme.accent}, ${theme.accentSecondary})` : theme.textMuted,
                    boxShadow: r.hi ? `0 0 24px ${theme.accent}` : 'none',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** IP14: 视频2同款全自动质检盖章清单 */
export const IP14_ChecklistQA: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e1 = useEnter(0);
  const checks = scene.bullets?.length
    ? scene.bullets
    : ['音画同步毫秒校准 · PASS', '广播级 -16 LUFS 响度 · PASS', 'IP 抠图零白边检测 · PASS', '全平台字幕与安全区 · PASS'];
  const stamp = spring({ frame: Math.max(0, frame - Math.round(fps * 1.4)), fps, config: { damping: 12, stiffness: 200 } });

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 30, position: 'relative' }}>
      <h2 style={{ margin: 0, opacity: e1, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 62 : 66, fontWeight: 900, color: theme.textPrimary }}>
        {scene.title}
      </h2>

      <div style={{ ...cardStyle(theme, true), padding: isPortrait ? '34px 32px' : '40px 46px', display: 'flex', flexDirection: 'column', gap: 22 }}>
        {checks.map((c, i) => {
          const checked = frame > 14 + i * 16;
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 22px', borderRadius: 18, background: theme.surface, border: `1.5px solid ${checked ? theme.success : theme.border}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <span style={{ width: 38, height: 38, borderRadius: '50%', background: checked ? theme.success : theme.border, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 900 }}>
                  {checked ? '✓' : '…'}
                </span>
                <span style={{ fontFamily: FONT_STACK_BODY, fontSize: 30, fontWeight: 800, color: theme.textPrimary }}>{c}</span>
              </div>
              <span style={{ fontFamily: FONT_STACK_MONO, fontSize: 20, fontWeight: 800, color: checked ? theme.success : theme.textMuted }}>
                {checked ? 'VERIFIED' : 'SCANNING'}
              </span>
            </div>
          );
        })}
      </div>

      {/* 荧光验收通过印章 */}
      <div
        style={{
          position: 'absolute',
          right: isPortrait ? 30 : 70,
          bottom: isPortrait ? -24 : 24,
          padding: '16px 36px',
          borderRadius: 18,
          border: `5px solid ${theme.success}`,
          color: theme.success,
          background: 'rgba(6, 24, 18, 0.85)',
          fontFamily: FONT_STACK_DISPLAY,
          fontSize: 42,
          fontWeight: 900,
          letterSpacing: 4,
          transform: `rotate(-10deg) scale(${interpolate(stamp, [0, 1], [1.9, 1])})`,
          opacity: stamp,
          boxShadow: `0 0 40px rgba(16,185,129,0.45)`,
        }}
      >
        验收通过 PASSED
      </div>
    </div>
  );
};

/** IP15: 人景一体双层素材展台 */
export const IP15_SplitShowcase: React.FC<BlockProps> = ({ scene, theme, isPortrait, avatarBustUrl }) => {
  const e1 = useEnter(0);
  const e2 = useEnter(10);
  return (
    <div style={{ width: '100%', display: 'grid', gridTemplateColumns: isPortrait ? '1fr' : '1.1fr 0.9fr', gap: 32, alignItems: 'center' }}>
      <div style={{ ...cardStyle(theme, true), height: isPortrait ? 560 : 540, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: e1 }}>
        {scene.mediaUrl ? (
          isVideoMedia(scene.mediaUrl, scene.mediaType) ? (
            <OffthreadVideo src={scene.mediaUrl} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <Img src={scene.mediaUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          )
        ) : avatarBustUrl ? (
          <Img src={avatarBustUrl} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        ) : (
          <div style={{ fontSize: 32, color: theme.textMuted }}>拖入图片或视频素材到 A-Roll 槽位</div>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 22, opacity: e2 }}>
        <h2 style={{ margin: 0, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 56 : 58, fontWeight: 900, color: theme.textPrimary }}>{scene.title}</h2>
        {scene.subtitle && <p style={{ margin: 0, fontFamily: FONT_STACK_BODY, fontSize: 30, color: theme.textSecondary, lineHeight: 1.5 }}>{scene.subtitle}</p>}
        {(scene.bullets || []).map((b, i) => (
          <div key={i} style={{ ...cardStyle(theme), padding: '18px 24px', fontFamily: FONT_STACK_BODY, fontSize: 28, fontWeight: 700, color: theme.textPrimary }}>
            ◆ {b}
          </div>
        ))}
      </div>
    </div>
  );
};

/** IP16: 爆款三连引导结尾卡 */
export const IP16_OutroCTA: React.FC<BlockProps> = ({ scene, theme, isPortrait, avatarBustUrl }) => {
  const frame = useCurrentFrame();
  const e1 = useEnter(0);
  const pulse = 1 + Math.sin(frame * 0.14) * 0.04;

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: isPortrait ? 'column' : 'row', alignItems: 'center', justifyContent: 'space-between', gap: 40 }}>
      <div style={{ flex: 1.2, display: 'flex', flexDirection: 'column', alignItems: isPortrait ? 'center' : 'flex-start', textAlign: isPortrait ? 'center' : 'left', gap: 26, opacity: e1 }}>
        <div style={{ fontFamily: FONT_STACK_MONO, fontSize: 24, fontWeight: 800, color: theme.accent }}>
          NEXT EPISODE · OPEN SOURCE ON GITHUB
        </div>
        <h2 style={{ margin: 0, fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 76 : 80, fontWeight: 900, lineHeight: 1.14, color: theme.textPrimary }}>
          {scene.title}
        </h2>
        {scene.subtitle && (
          <div style={{ fontFamily: FONT_STACK_BODY, fontSize: 34, color: theme.textSecondary, fontWeight: 600 }}>
            {scene.subtitle}
          </div>
        )}
        <div style={{ display: 'flex', gap: 18, marginTop: 12, transform: `scale(${pulse})` }}>
          {['👍 点赞', '⭐ 收藏', '🔔 关注不迷路'].map((btn, i) => (
            <div
              key={i}
              style={{
                padding: '18px 34px',
                borderRadius: 99,
                background: i === 2 ? theme.accent : theme.surfaceElevated,
                color: i === 2 ? theme.accentText : theme.textPrimary,
                border: `2px solid ${theme.accent}`,
                fontFamily: FONT_STACK_DISPLAY,
                fontSize: isPortrait ? 30 : 28,
                fontWeight: 900,
                boxShadow: i === 2 ? `0 16px 40px ${theme.glowPrimary}` : 'none',
              }}
            >
              {btn}
            </div>
          ))}
        </div>
      </div>

      {avatarBustUrl && (
        <div style={{ flex: 0.7, display: 'flex', justifyContent: 'center', opacity: e1 }}>
          <Img
            src={avatarBustUrl}
            style={{
              width: isPortrait ? 440 : 480,
              height: isPortrait ? 440 : 480,
              objectFit: 'contain',
              filter: `drop-shadow(0 24px 50px ${theme.glowPrimary})`,
            }}
          />
        </div>
      )}
    </div>
  );
};
