import React from 'react';
import { Img, OffthreadVideo, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { FONT_STACK_BODY, FONT_STACK_DISPLAY, FONT_STACK_MONO, StudioTheme } from '../themes/presets';
import { BlockProps } from './MotionBlocks';

const useSpringIn = (delay = 0, stiffness = 140, damping = 18) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping, stiffness, mass: 0.8 },
  });
};

const glassCard = (theme: StudioTheme, elevated = false): React.CSSProperties => ({
  background: elevated ? theme.surfaceElevated : theme.surface,
  border: `1.5px solid ${elevated ? theme.borderStrong : theme.border}`,
  borderRadius: 28,
  boxShadow: theme.isDark
    ? '0 26px 68px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.08)'
    : '0 20px 52px rgba(15,23,42,0.10), inset 0 1px 0 rgba(255,255,255,0.9)',
});

/**
 * IP17: 动能大字排版暴击 (源自 Remotion Scenes Kinetic Typography)
 * 逐词高速弹性砸字 + 斜切荧光高光块 + 强节奏视觉锚点
 */
export const IP17_KineticType: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const rawWords =
    scene.bullets && scene.bullets.length >= 2
      ? scene.bullets.slice(0, 4)
      : scene.title.split(/[，,。\s·|/]+/).filter(Boolean).slice(0, 4);
  const words = rawWords.length > 0 ? rawWords : [scene.title || '效率翻倍', '一键直出'];

  return (
    <div
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isPortrait ? 26 : 18,
        padding: isPortrait ? '16px 8px' : '12px 36px',
      }}
    >
      {/* 顶部冲能标签 */}
      <div
        style={{
          padding: '8px 22px',
          borderRadius: 999,
          background: `${theme.accent}24`,
          border: `1.5px solid ${theme.accent}`,
          color: theme.accent,
          fontFamily: FONT_STACK_MONO,
          fontSize: isPortrait ? 24 : 20,
          fontWeight: 800,
          letterSpacing: 3,
          textTransform: 'uppercase',
        }}
      >
        ⚡ {scene.kicker || 'KINETIC IMPACT'}
      </div>

      {/* 逐行斜切动能砸字 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isPortrait ? 22 : 14,
          width: '100%',
        }}
      >
        {words.map((w, idx) => {
          const sp = spring({
            frame: Math.max(0, frame - idx * 8),
            fps,
            config: { damping: 14, stiffness: 210, mass: 0.7 },
          });
          const isFocus = idx === 1 || idx === words.length - 1;
          const skew = idx % 2 === 0 ? -3 : 2;
          return (
            <div
              key={idx}
              style={{
                transform: `translateY(${interpolate(sp, [0, 1], [65, 0])}px) scale(${interpolate(sp, [0, 1], [0.78, 1])}) rotate(${skew}deg)`,
                opacity: sp,
                padding: isFocus ? (isPortrait ? '18px 42px' : '14px 44px') : '6px 24px',
                borderRadius: 22,
                background: isFocus
                  ? `linear-gradient(120deg, ${theme.accent}, ${theme.accentSecondary})`
                  : 'transparent',
                color: isFocus ? theme.accentText : theme.textPrimary,
                fontFamily: FONT_STACK_DISPLAY,
                fontSize: isPortrait ? (isFocus ? 76 : 64) : isFocus ? 68 : 54,
                fontWeight: 900,
                lineHeight: 1.12,
                letterSpacing: -1,
                textAlign: 'center',
                boxShadow: isFocus ? `0 22px 54px ${theme.accent}55` : 'none',
                textShadow: !isFocus && theme.isDark ? '0 10px 30px rgba(0,0,0,0.6)' : 'none',
                maxWidth: '94%',
                wordBreak: 'keep-all',
              }}
            >
              {w}
            </div>
          );
        })}
      </div>

      {scene.subtitle && (
        <div
          style={{
            marginTop: 8,
            fontFamily: FONT_STACK_BODY,
            fontSize: isPortrait ? 30 : 25,
            fontWeight: 600,
            color: theme.textSecondary,
            textAlign: 'center',
            maxWidth: '88%',
          }}
        >
          {scene.subtitle}
        </div>
      )}
    </div>
  );
};

/**
 * IP18: macOS 3D 透视玻璃浏览器/产品演示框 (源自 Video Shotcraft)
 * 把用户拖入的软件录屏、网页截图放入逼真 macOS 窗口 + 动态光标聚光灯 + 轻缓 3D 悬浮
 */
export const IP18_BrowserShowcase: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const enter = useSpringIn(0, 120, 18);
  const progress = frame / Math.max(1, durationInFrames);

  const tiltY = Math.sin(progress * Math.PI * 2) * 3.5;
  const tiltX = 2.5 - progress * 2.5;
  const cursorX = interpolate(progress, [0.1, 0.55, 0.9], [24, 62, 48], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const cursorY = interpolate(progress, [0.1, 0.55, 0.9], [68, 38, 52], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: isPortrait ? 22 : 16 }}>
      <div style={{ textAlign: 'center', opacity: enter }}>
        <div
          style={{
            fontFamily: FONT_STACK_DISPLAY,
            fontSize: isPortrait ? 48 : 42,
            fontWeight: 900,
            color: theme.textPrimary,
            lineHeight: 1.18,
          }}
        >
          {scene.title}
        </div>
        {scene.subtitle && (
          <div style={{ marginTop: 8, fontFamily: FONT_STACK_BODY, fontSize: isPortrait ? 26 : 22, color: theme.textSecondary }}>
            {scene.subtitle}
          </div>
        )}
      </div>

      {/* macOS 3D 透视玻璃窗口 */}
      <div
        style={{
          perspective: 1200,
          width: '100%',
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: isPortrait ? '100%' : '88%',
            ...glassCard(theme, true),
            overflow: 'hidden',
            transform: `translateY(${interpolate(enter, [0, 1], [48, 0])}px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`,
            opacity: enter,
          }}
        >
          {/* 顶部 macOS 红黄绿标题栏 + 地址栏 */}
          <div
            style={{
              height: 52,
              padding: '0 20px',
              background: theme.isDark ? 'rgba(15,23,42,0.92)' : 'rgba(241,245,249,0.95)',
              borderBottom: `1px solid ${theme.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', gap: 9 }}>
              <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#FF5F56' }} />
              <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#FFBD2E' }} />
              <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#27C93F' }} />
            </div>
            <div
              style={{
                padding: '6px 26px',
                borderRadius: 10,
                background: theme.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.06)',
                fontFamily: FONT_STACK_MONO,
                fontSize: 16,
                color: theme.textSecondary,
              }}
            >
              https://ipanstudio.app / live-workspace
            </div>
            <div style={{ width: 42 }} />
          </div>

          {/* 视口主体 */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: isPortrait ? 620 : 470,
              background: theme.isDark ? '#060913' : '#EEF2F8',
              overflow: 'hidden',
            }}
          >
            {scene.mediaUrl ? (
              scene.mediaType === 'video' ? (
                <OffthreadVideo
                  src={scene.mediaUrl}
                  muted
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <Img
                  src={scene.mediaUrl}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: `scale(${(1 + progress * 0.08).toFixed(3)})`,
                  }}
                />
              )
            ) : (
              /* 未传图时的精致高颜值模拟产品工作台画面 */
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  padding: 32,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  background: `radial-gradient(circle at 20% 20%, ${theme.accent}22, transparent 55%), ${theme.isDark ? '#0A1020' : '#FFFFFF'}`,
                }}
              >
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  {(scene.bullets && scene.bullets.length ? scene.bullets : ['60fps 实时渲染', '一键声音克隆', '全自动字幕']).map((b, i) => (
                    <div
                      key={i}
                      style={{
                        flex: '1 1 200px',
                        padding: '22px 24px',
                        borderRadius: 20,
                        background: theme.surfaceElevated,
                        border: `1.5px solid ${i === 0 ? theme.accent : theme.border}`,
                      }}
                    >
                      <div style={{ fontFamily: FONT_STACK_MONO, fontSize: 16, color: theme.accent, marginBottom: 8 }}>
                        MODULE 0{i + 1}
                      </div>
                      <div style={{ fontFamily: FONT_STACK_DISPLAY, fontSize: 28, fontWeight: 800, color: theme.textPrimary }}>
                        {b}
                      </div>
                    </div>
                  ))}
                </div>
                <div
                  style={{
                    height: 18,
                    borderRadius: 999,
                    background: theme.border,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.round(35 + progress * 60)}%`,
                      height: '100%',
                      background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentSecondary})`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* 聚光灯浮动鼠标光标 */}
            <div
              style={{
                position: 'absolute',
                left: `${cursorX}%`,
                top: `${cursorY}%`,
                width: 44,
                height: 44,
                borderRadius: '50%',
                border: `3px solid ${theme.accent}`,
                background: `${theme.accent}33`,
                boxShadow: `0 0 28px ${theme.accent}`,
                transform: 'translate(-50%, -50%)',
                pointerEvents: 'none',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * IP19: AI 对话气泡流式实演 (适合 AI 教程、提示词实战)
 */
export const IP19_ChatBubbleAI: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const messages =
    scene.chatMessages && scene.chatMessages.length > 0
      ? scene.chatMessages
      : [
          { role: 'user' as const, text: scene.subtitle || `帮我把「${scene.title}」一键做成 60fps 爆款视频` },
          {
            role: 'ai' as const,
            text:
              (scene.bullets && scene.bullets.length
                ? scene.bullets.map((b, i) => `✓ ${i + 1}. ${b}`).join('\n')
                : scene.narration || '已自动完成脚本拆解、克隆配音、精准词级字幕与电影转场！'),
          },
        ];

  return (
    <div style={{ width: '100%', ...glassCard(theme, true), padding: isPortrait ? 38 : 34, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: `1px solid ${theme.border}`, paddingBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 16, height: 16, borderRadius: '50%', background: '#10B981', boxShadow: '0 0 14px #10B981' }} />
          <span style={{ fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 34 : 28, fontWeight: 900, color: theme.textPrimary }}>
            {scene.title}
          </span>
        </div>
        <span style={{ fontFamily: FONT_STACK_MONO, fontSize: 18, color: theme.accent, padding: '6px 16px', borderRadius: 999, background: `${theme.accent}24` }}>
          AI COPILOT LIVE
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        {messages.map((msg, idx) => {
          const sp = spring({
            frame: Math.max(0, frame - idx * 22),
            fps,
            config: { damping: 18, stiffness: 150 },
          });
          const isUser = msg.role === 'user';
          const charsVisible = isUser
            ? msg.text.length
            : Math.min(msg.text.length, Math.max(0, Math.floor((frame - idx * 22 - 4) * 1.4)));
          const shown = msg.text.slice(0, charsVisible);

          return (
            <div
              key={idx}
              style={{
                display: 'flex',
                justifyContent: isUser ? 'flex-end' : 'flex-start',
                opacity: sp,
                transform: `translateY(${interpolate(sp, [0, 1], [24, 0])}px)`,
              }}
            >
              <div
                style={{
                  maxWidth: '86%',
                  padding: isPortrait ? '22px 28px' : '18px 26px',
                  borderRadius: isUser ? '26px 26px 6px 26px' : '26px 26px 26px 6px',
                  background: isUser
                    ? `linear-gradient(135deg, ${theme.accent}, ${theme.accentSecondary})`
                    : theme.isDark
                      ? 'rgba(30,41,59,0.92)'
                      : '#F1F5F9',
                  border: isUser ? 'none' : `1.5px solid ${theme.borderStrong}`,
                  color: isUser ? theme.accentText : theme.textPrimary,
                  fontFamily: FONT_STACK_BODY,
                  fontSize: isPortrait ? 31 : 25,
                  fontWeight: isUser ? 800 : 600,
                  lineHeight: 1.5,
                  whiteSpace: 'pre-line',
                }}
              >
                {shown}
                {!isUser && charsVisible < msg.text.length && (
                  <span style={{ color: theme.accent, marginLeft: 4 }}>▍</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * IP20: 发光演进时间轴 / 路线图 (Timeline Milestone)
 */
export const IP20_TimelineMilestone: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  const progress = Math.min(1, frame / Math.max(20, durationInFrames * 0.72));
  const steps =
    scene.bullets && scene.bullets.length
      ? scene.bullets.slice(0, 4)
      : ['Step 1 · 导入原始口播', 'Step 2 · AI 精准拆镜配字幕', 'Step 3 · 60fps 动效+SFX踩点', 'Step 4 · 全平台一键出片'];

  return (
    <div style={{ width: '100%', ...glassCard(theme, true), padding: isPortrait ? 40 : 34 }}>
      <div style={{ fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 46 : 38, fontWeight: 900, color: theme.textPrimary, marginBottom: 28 }}>
        {scene.title}
      </div>

      <div style={{ position: 'relative', paddingLeft: 54, display: 'flex', flexDirection: 'column', gap: isPortrait ? 28 : 20 }}>
        {/* 竖向背景轨 & 激光生长轨 */}
        <div style={{ position: 'absolute', left: 19, top: 14, bottom: 14, width: 6, borderRadius: 6, background: theme.border }} />
        <div
          style={{
            position: 'absolute',
            left: 19,
            top: 14,
            height: `${Math.round(progress * 92)}%`,
            width: 6,
            borderRadius: 6,
            background: `linear-gradient(180deg, ${theme.accent}, ${theme.accentSecondary})`,
            boxShadow: `0 0 18px ${theme.accent}`,
          }}
        />

        {steps.map((st, idx) => {
          const threshold = idx / Math.max(1, steps.length - 1);
          const lit = progress >= threshold * 0.85;
          const sp = spring({ frame: Math.max(0, frame - idx * 12), fps, config: { damping: 18, stiffness: 150 } });
          return (
            <div
              key={idx}
              style={{
                position: 'relative',
                opacity: sp,
                transform: `translateX(${interpolate(sp, [0, 1], [30, 0])}px)`,
                padding: isPortrait ? '20px 26px' : '16px 24px',
                borderRadius: 20,
                background: lit ? `${theme.accent}24` : theme.surface,
                border: `1.5px solid ${lit ? theme.accent : theme.border}`,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: -47,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: lit ? theme.accent : theme.surfaceElevated,
                  border: `3px solid ${lit ? '#FFFFFF' : theme.borderStrong}`,
                  boxShadow: lit ? `0 0 20px ${theme.accent}` : 'none',
                }}
              />
              <div style={{ fontFamily: FONT_STACK_MONO, fontSize: 16, fontWeight: 800, color: theme.accent, marginBottom: 4 }}>
                MILESTONE 0{idx + 1}
              </div>
              <div style={{ fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 31 : 25, fontWeight: 800, color: theme.textPrimary }}>
                {st}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * IP21: 爆款评论与信任战绩墙 (Social Proof Wall)
 */
export const IP21_SocialProofWall: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const items =
    scene.bullets && scene.bullets.length
      ? scene.bullets.slice(0, 4)
      : [
          '“把4小时剪辑压缩到5分钟，完播率直接涨了3倍！”',
          '“60fps代码动效质感太顶了，评论区都在问什么软件！”',
          '“免费开源还能自己克隆声纹，个人博主彻底起飞！”',
        ];
  const stats = ['🔥 12.8w 播放', '⭐ 9.6k 收藏', '💬 2.4k 追问教程', '🚀 完播率 +210%'];

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: isPortrait ? 24 : 18 }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontFamily: FONT_STACK_DISPLAY, fontSize: isPortrait ? 48 : 40, fontWeight: 900, color: theme.textPrimary }}>
          {scene.title}
        </div>
        {scene.subtitle && (
          <div style={{ marginTop: 6, fontFamily: FONT_STACK_BODY, fontSize: isPortrait ? 25 : 21, color: theme.textSecondary }}>
            {scene.subtitle}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: isPortrait ? 20 : 14 }}>
        {items.map((txt, idx) => {
          const sp = spring({ frame: Math.max(0, frame - idx * 10), fps, config: { damping: 16, stiffness: 150 } });
          const tilt = idx % 2 === 0 ? -1.2 : 1.2;
          return (
            <div
              key={idx}
              style={{
                ...glassCard(theme, idx === 0),
                padding: isPortrait ? '24px 30px' : '18px 28px',
                transform: `translateY(${interpolate(sp, [0, 1], [44, 0])}px) rotate(${tilt}deg)`,
                opacity: sp,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 20,
                borderLeft: `6px solid ${idx % 2 === 0 ? theme.accent : theme.accentSecondary}`,
              }}
            >
              <div style={{ fontFamily: FONT_STACK_BODY, fontSize: isPortrait ? 30 : 24, fontWeight: 700, color: theme.textPrimary, lineHeight: 1.4 }}>
                {txt}
              </div>
              <div
                style={{
                  flexShrink: 0,
                  padding: '8px 18px',
                  borderRadius: 999,
                  background: `${theme.accent}24`,
                  color: theme.accent,
                  fontFamily: FONT_STACK_MONO,
                  fontSize: isPortrait ? 20 : 17,
                  fontWeight: 800,
                }}
              >
                {stats[idx % stats.length]}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * IP22: 全屏电影感 B-Roll 慢推运镜 (源自 MoneyPrinterTurbo Ken Burns 运镜)
 * 支持拖入图片/AI 配图/视频片段全画幅慢推 + 电影渐变暗角 + 高级衬底大字
 */
export const IP22_FullBleedBroll: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const enter = useSpringIn(0, 110, 20);
  const prog = frame / Math.max(1, durationInFrames);

  // 经典 Ken Burns 丝滑慢推 + 轻微水平移镜
  const kenScale = 1.0 + prog * 0.14;
  const panX = (prog - 0.5) * -28;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        borderRadius: 34,
        overflow: 'hidden',
        position: 'relative',
        border: `2px solid ${theme.borderStrong}`,
        boxShadow: '0 30px 80px rgba(0,0,0,0.55)',
      }}
    >
      {scene.mediaUrl ? (
        scene.mediaType === 'video' ? (
          <OffthreadVideo
            src={scene.mediaUrl}
            muted
            style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${(1 + prog * 0.06).toFixed(3)})` }}
          />
        ) : (
          <Img
            src={scene.mediaUrl}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${kenScale.toFixed(4)}) translateX(${panX.toFixed(1)}px)`,
            }}
          />
        )
      ) : (
        <div
          style={{
            width: '100%',
            height: '100%',
            background: `radial-gradient(circle at ${Math.round(30 + prog * 40)}% 35%, ${theme.accent}44, transparent 58%), radial-gradient(circle at 75% 70%, ${theme.accentSecondary}33, transparent 55%), ${theme.bgBase}`,
          }}
        />
      )}

      {/* 电影级暗角渐变遮罩 */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, rgba(6,10,18,0.18) 0%, rgba(6,10,18,0.35) 55%, rgba(6,10,18,0.88) 100%)',
        }}
      />

      {/* 底部杂志级大字覆层 */}
      <div
        style={{
          position: 'absolute',
          left: isPortrait ? 38 : 54,
          right: isPortrait ? 38 : 54,
          bottom: isPortrait ? 44 : 42,
          transform: `translateY(${interpolate(enter, [0, 1], [32, 0])}px)`,
          opacity: enter,
        }}
      >
        <div
          style={{
            display: 'inline-block',
            padding: '6px 18px',
            borderRadius: 999,
            background: theme.accent,
            color: theme.accentText,
            fontFamily: FONT_STACK_MONO,
            fontSize: 18,
            fontWeight: 900,
            marginBottom: 14,
          }}
        >
          CINEMATIC B-ROLL · {scene.kicker}
        </div>
        <div
          style={{
            fontFamily: FONT_STACK_DISPLAY,
            fontSize: isPortrait ? 56 : 52,
            fontWeight: 900,
            color: '#FFFFFF',
            lineHeight: 1.16,
            textShadow: '0 8px 28px rgba(0,0,0,0.75)',
          }}
        >
          {scene.title}
        </div>
        {scene.subtitle && (
          <div
            style={{
              marginTop: 10,
              fontFamily: FONT_STACK_BODY,
              fontSize: isPortrait ? 28 : 24,
              fontWeight: 600,
              color: 'rgba(255,255,255,0.86)',
            }}
          >
            {scene.subtitle}
          </div>
        )}
      </div>
    </div>
  );
};
