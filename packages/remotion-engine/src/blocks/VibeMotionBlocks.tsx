import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { BlockProps } from './MotionBlocks';
import { FONT_STACK_BODY, FONT_STACK_DISPLAY, FONT_STACK_MONO } from '../themes/presets';
import {
  CURSOR_CURVES,
  CursorSegment,
  ShouzhuoCursorSVG,
  evalClickScale,
  sampleCursorSegment,
} from '../components/ShouzhuoCursor';

/**
 * 守拙活版油墨剪纸色板（源自 @守拙Shouzhuo shouzhuo-ink-collage）
 */
const INK_PALETTES = {
  navy: {
    name: '藏青活版',
    paper: '#2E4A7A',
    back: '#DCD9CE',
    ink: '#EFE8D6',
    highlight: '#68975B',
    highlightInk: '#EFE8D6',
    subPaper: '#233B63',
  },
  cream: {
    name: '米白社论',
    paper: '#EBE3CF',
    back: '#FBFAF6',
    ink: '#1B1814',
    highlight: '#E2B53E',
    highlightInk: '#1B1814',
    subPaper: '#E2D8C0',
  },
  kraft: {
    name: '牛皮手作',
    paper: '#B28A5F',
    back: '#E3D3B8',
    ink: '#1E1914',
    highlight: '#C2452E',
    highlightInk: '#F3EADA',
    subPaper: '#A07A50',
  },
  vermilion: {
    name: '朱红印章',
    paper: '#B23B29',
    back: '#EFDCD2',
    ink: '#F3EBD9',
    highlight: '#22324F',
    highlightInk: '#F3EBD9',
    subPaper: '#942F20',
  },
} as const;

const SERIF_STACK = '"Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", Georgia, serif';

/** 15fps 截短定格关键帧插值（复刻 shouzhuo-ink-collage/src/entries.js） */
function sampleKeys(keys: Array<[number, number]>, f: number): number {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [f1, v1] = keys[i];
    if (f <= f1) {
      const [f0, v0] = keys[i - 1];
      const u = (f - f0) / Math.max(1e-6, f1 - f0);
      const s = u * u * (3 - 2 * u);
      return v0 + (v1 - v0) * s;
    }
  }
  return keys[keys.length - 1][1];
}

function parseMarkedText(raw: string): Array<{ text: string; highlight: boolean }> {
  const parts: Array<{ text: string; highlight: boolean }> = [];
  const regex = /(?:\[([^\]]+)\]|【([^】]+)】)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(raw)) !== null) {
    if (m.index > last) parts.push({ text: raw.slice(last, m.index), highlight: false });
    parts.push({ text: m[1] || m[2] || '', highlight: true });
    last = m.index + m[0].length;
  }
  if (last < raw.length) parts.push({ text: raw.slice(last), highlight: false });
  return parts.length ? parts : [{ text: raw, highlight: false }];
}

/**
 * IP25: 守拙活版油墨剪纸拼贴卡 (Ink Collage Strip)
 * Inspired by @守拙Shouzhuo (shouzhuo-ink-collage).
 * - 4 套古法色板（藏青/米白/牛皮/朱红 + 纸背异色）
 * - [关键词] / 【关键词】手工剪纸异色贴片
 * - 15fps 截短定格入场（slap 拍下 / snap 回正 / slide 滑入 / unfurl 揭角，首帧已在画内）
 * - 8fps posterizeTime 右下角折纸微颤 + 纸背翻折投影
 */
export const IP25_InkCollageCard: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tSec = frame / fps;

  const autoPal: keyof typeof INK_PALETTES =
    scene.inkPalette ||
    (theme.id === 'warm-paper' || theme.id === 'mist-editorial' || theme.id === 'apple-whiteboard'
      ? 'cream'
      : theme.id === 'crimson-viral'
        ? 'vermilion'
        : theme.id === 'gold-noir'
          ? 'kraft'
          : 'navy');
  const pal = INK_PALETTES[autoPal] || INK_PALETTES.navy;
  const entryMode = scene.inkEntry || 'slap';

  // 15fps 截短定格入场姿态
  const entryFrame = Math.floor(tSec * 15);
  let scale = 1;
  let rotate = -0.8;
  let dx = 0;
  let dy = 0;
  let lift = 0;
  let foldGrow = 1;

  if (entryMode === 'slap' && entryFrame < 9) {
    scale = sampleKeys([[0, 1.14], [3, 1.06], [5, 0.985], [6, 1.006], [7, 1]], entryFrame);
    lift = sampleKeys([[0, 1], [3, 0.6], [5, 0]], entryFrame);
    rotate = sampleKeys([[0, 3.6], [3, 1.8], [5, -1.1], [6, -0.5], [7, -0.8]], entryFrame);
    dy = sampleKeys([[0, -24], [5, 0]], entryFrame);
    foldGrow = sampleKeys([[0, 2.0], [5, 1.15], [7, 1]], entryFrame);
  } else if (entryMode === 'snap' && entryFrame < 6) {
    rotate = sampleKeys([[0, -11], [1, -7.5], [2, -3.5], [3, -1.2], [4, -0.4], [5, -0.8]], entryFrame);
    dy = sampleKeys([[0, 52], [2, 18], [4, 2], [5, 0]], entryFrame);
    foldGrow = sampleKeys([[0, 1.7], [3, 1.1], [5, 1]], entryFrame);
  } else if (entryMode === 'slide' && entryFrame < 10) {
    dx = sampleKeys([[0, -240], [2, -110], [4, -36], [6, -8], [8, 0]], entryFrame);
    rotate = sampleKeys([[0, -3.2], [3, -1.2], [5, 0.4], [7, -0.9], [9, -0.8]], entryFrame);
    foldGrow = sampleKeys([[0, 2.3], [4, 1.6], [7, 1.12], [9, 1]], entryFrame);
  } else if (entryMode === 'unfurl' && entryFrame < 10) {
    foldGrow = sampleKeys([[0, 2.8], [2, 2.4], [4, 1.85], [6, 1.35], [8, 1.08], [9, 1]], entryFrame);
  }

  // 8fps 定格微颤折纸角（复刻 AE posterizeTime(8)）
  const step8 = Math.floor(tSec * 8);
  const wiggleA = Math.sin(step8 * 1.93 + 0.4) * 0.55 + Math.cos(step8 * 3.17) * 0.45;
  const foldSize = Math.round((isPortrait ? 78 : 88) * foldGrow * (1 + wiggleA * 0.08));

  // 如果用户未写 [词]，自动把 highlightWord 或前半段关键词套上剪纸补丁
  let markedTitle = scene.title || '活版油墨剪纸拼贴';
  if (!/[\[\【]/.test(markedTitle)) {
    if (scene.highlightWord && markedTitle.includes(scene.highlightWord)) {
      markedTitle = markedTitle.replace(scene.highlightWord, `[${scene.highlightWord}]`);
    } else if (markedTitle.length >= 6) {
      const mid = Math.floor(markedTitle.length * 0.42);
      const end = Math.min(markedTitle.length, mid + Math.min(5, markedTitle.length - mid));
      markedTitle = `${markedTitle.slice(0, mid)}[${markedTitle.slice(mid, end)}]${markedTitle.slice(end)}`;
    }
  }
  const titleSegments = parseMarkedText(markedTitle);
  const bullets = (scene.bullets || []).slice(0, 3);

  const shadowY = Math.round(14 + lift * 24);
  const shadowBlur = Math.round(28 + lift * 32);

  return (
    <div
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isPortrait ? 26 : 24,
        marginBottom: isPortrait ? 130 : 20,
      }}
    >
      {/* 顶部活版工艺小标 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '6px 18px',
          borderRadius: 99,
          background: theme.surfaceElevated,
          border: `1.5px solid ${theme.borderStrong}`,
          fontFamily: FONT_STACK_MONO,
          fontSize: isPortrait ? 20 : 18,
          fontWeight: 800,
          color: theme.textSecondary,
          letterSpacing: 1.5,
        }}
      >
        <span style={{ color: pal.highlight }}>✦</span>
        <span>LETTERPRESS INK COLLAGE · {pal.name}</span>
      </div>

      {/* 主活版油墨剪纸长条 */}
      <div
        style={{
          position: 'relative',
          width: isPortrait ? '96%' : '86%',
          maxWidth: isPortrait ? 920 : 1380,
          transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${rotate.toFixed(2)}deg) scale(${scale.toFixed(4)})`,
          filter: `drop-shadow(0 ${shadowY}px ${shadowBlur}px rgba(0,0,0,0.42))`,
        }}
      >
        {/* 手工剪裁纸条本体（微斜切边 + 纸纹肌理 + 右下角折角切口） */}
        <div
          style={{
            position: 'relative',
            background: pal.paper,
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 2px, transparent 2px, transparent 9px), repeating-linear-gradient(0deg, rgba(0,0,0,0.025) 0px, rgba(0,0,0,0.025) 1px, transparent 1px, transparent 7px)',
            padding: isPortrait ? '46px 46px 52px' : '48px 64px 54px',
            clipPath: `polygon(0.5% 1.4%, 99.6% 0%, 100% calc(100% - ${foldSize}px), calc(100% - ${foldSize}px) 100%, 0.4% 98.8%)`,
            border: '1px solid rgba(255,255,255,0.12)',
          }}
        >
          <div
            style={{
              fontFamily: SERIF_STACK,
              fontSize: isPortrait ? 60 : 66,
              fontWeight: 900,
              lineHeight: 1.38,
              color: pal.ink,
              letterSpacing: 1.5,
              textAlign: 'left',
              wordBreak: 'break-word',
            }}
          >
            {titleSegments.map((seg, i) =>
              seg.highlight ? (
                <span
                  key={i}
                  style={{
                    display: 'inline-block',
                    background: pal.highlight,
                    color: pal.highlightInk,
                    padding: '2px 16px 4px',
                    margin: '0 6px',
                    transform: 'rotate(-1.2deg)',
                    clipPath: 'polygon(1.5% 4%, 99% 0%, 98.5% 96%, 0% 100%)',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.22)',
                  }}
                >
                  {seg.text}
                </span>
              ) : (
                <React.Fragment key={i}>{seg.text}</React.Fragment>
              )
            )}
          </div>

          {scene.subtitle && (
            <div
              style={{
                marginTop: 22,
                fontFamily: FONT_STACK_BODY,
                fontSize: isPortrait ? 28 : 26,
                fontWeight: 700,
                color: pal.ink,
                opacity: 0.84,
                letterSpacing: 0.8,
                paddingRight: foldSize,
              }}
            >
              {scene.subtitle}
            </div>
          )}
        </div>

        {/* 右下角 8fps 颤动翻折纸背（CC Page Turn 剪纸质感） */}
        <div
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: foldSize,
            height: foldSize,
            background: `linear-gradient(135deg, ${pal.back} 0%, ${pal.back} 48%, rgba(0,0,0,0.25) 51%, transparent 52%)`,
            clipPath: 'polygon(0 100%, 0 0, 100% 0)',
            boxShadow: '-8px -8px 18px rgba(0,0,0,0.28)',
            pointerEvents: 'none',
          }}
        />
      </div>

      {/* 下方配套手工剪纸要点条（15fps 错峰拍落） */}
      {bullets.length > 0 && (
        <div
          style={{
            width: isPortrait ? '94%' : '82%',
            maxWidth: isPortrait ? 900 : 1320,
            display: 'flex',
            flexDirection: isPortrait ? 'column' : 'row',
            gap: isPortrait ? 14 : 18,
            justifyContent: 'center',
          }}
        >
          {bullets.map((b, idx) => {
            const bStart = 0.28 + idx * 0.16;
            const bf = Math.floor((tSec - bStart) * 15);
            const visible = bf >= 0;
            const bRot = idx % 2 === 0 ? 0.7 : -0.8;
            const bScale = visible ? sampleKeys([[0, 1.08], [2, 0.99], [4, 1]], Math.min(4, bf)) : 0.9;
            return (
              <div
                key={idx}
                style={{
                  flex: 1,
                  opacity: visible ? 1 : 0,
                  transform: `rotate(${bRot}deg) scale(${bScale.toFixed(3)})`,
                  background: pal.subPaper,
                  color: pal.ink,
                  padding: isPortrait ? '16px 24px' : '18px 24px',
                  clipPath: 'polygon(0.8% 2%, 99.4% 0%, 99% 98%, 0.4% 100%)',
                  boxShadow: '0 10px 22px rgba(0,0,0,0.25)',
                  borderLeft: `6px solid ${pal.highlight}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_STACK_MONO,
                    fontSize: isPortrait ? 24 : 22,
                    fontWeight: 900,
                    color: pal.highlight,
                  }}
                >
                  0{idx + 1}
                </span>
                <span
                  style={{
                    fontFamily: SERIF_STACK,
                    fontSize: isPortrait ? 27 : 25,
                    fontWeight: 800,
                    lineHeight: 1.25,
                  }}
                >
                  {b}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/**
 * IP26: 派大鑫 × 守拙 VibeMotion 桌面演示舞台
 * - 轻盈 macOS 桌面画布（顶部菜单栏 + 圆角窗口 + 音频波形/缓动曲线锚点图 + 交互卡片 + 底部 Dock）
 * - 内置守拙物理鼠标（微弧滑入 -> 速度自适应倾角 -> 共享 clickSec 同步按压回弹 -> 二阶弹簧名牌跟随）
 */
export const IP26_VibeDesktopStage: React.FC<BlockProps> = ({ scene, theme, isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const tSec = frame / fps;
  const totalSec = durationInFrames / fps;

  const winEnter = spring({ frame, fps, config: { damping: 20, stiffness: 135, mass: 0.85 } });
  const stageW = isPortrait ? 956 : 1460;
  const stageH = isPortrait ? 970 : 720;

  const bullets =
    scene.bullets && scene.bullets.length > 0
      ? scene.bullets.slice(0, 3)
      : ['开源工程蒸馏个人 Skill', 'SRT 真实语速驱动曲线', '逐帧批注 · 一键复制给 AI'];

  // 鼠标精确交互时间轴（在舞台局部坐标系内，按钮与光标严格共享 clickSec）
  const target1 = isPortrait
    ? { x: stageW * 0.72, y: stageH * 0.44 }
    : { x: stageW * 0.75, y: stageH * 0.48 };
  const target2 = isPortrait
    ? { x: stageW * 0.52, y: stageH * 0.77 }
    : { x: stageW * 0.64, y: stageH * 0.78 };

  const seg1: CursorSegment = {
    from: { x: stageW + 60, y: stageH * 0.68 },
    to: target1,
    startSec: 0.35,
    durationSec: 0.48,
    curve: 'approach',
    arcBias: -0.16,
  };
  const click1Sec = seg1.startSec + seg1.durationSec + 0.04; // 0.87s
  const seg2: CursorSegment = {
    from: target1,
    to: target2,
    startSec: click1Sec + 0.48,
    durationSec: 0.56,
    curve: 'strike',
    arcBias: 0.16,
  };
  const click2Sec = seg2.startSec + seg2.durationSec + 0.04; // 1.95s
  const exitStart = Math.max(click2Sec + 0.85, totalSec - 0.55);
  const segExit: CursorSegment = {
    from: target2,
    to: { x: stageW + 90, y: stageH * 0.9 },
    startSec: exitStart,
    durationSec: 0.36,
    curve: 'exit',
    arcBias: -0.14,
  };

  const poseAt = (t: number) => {
    if (t < seg2.startSec) return sampleCursorSegment(seg1, t);
    if (t < exitStart) return sampleCursorSegment(seg2, t);
    return sampleCursorSegment(segExit, t);
  };

  const btn1Scale = evalClickScale(tSec - click1Sec);
  const btn1Done = tSec >= click1Sec + 0.05;
  const btn2Scale = evalClickScale(tSec - click2Sec);
  const btn2Done = tSec >= click2Sec + 0.05;

  // SRT 音频波形 + 缓动曲线进度扫掠（复刻派大鑫 01:38 经典图解）
  const waveProgress = CURSOR_CURVES.snap.progress(
    Math.min(1, Math.max(0, (tSec - 0.15) / Math.max(1.2, totalSec * 0.72)))
  );
  const bars = 28;
  const isLightDesktop = !theme.isDark || theme.id === 'mist-editorial' || theme.id === 'apple-whiteboard';

  const desktopBg = isLightDesktop
    ? 'linear-gradient(150deg, #E8F2FF 0%, #F7FAFF 52%, #DCEBFF 100%)'
    : 'linear-gradient(155deg, #0D182D 0%, #09101E 58%, #111F3B 100%)';
  const cardBg = isLightDesktop ? 'rgba(255,255,255,0.92)' : 'rgba(13, 19, 34, 0.92)';
  const cardBorder = isLightDesktop ? 'rgba(37, 99, 235, 0.22)' : 'rgba(56, 189, 248, 0.28)';
  const inkMain = isLightDesktop ? '#0F172A' : '#F8FAFC';
  const inkSub = isLightDesktop ? '#475569' : '#94A3B8';

  return (
    <div
      style={{
        position: 'relative',
        width: stageW,
        height: stageH,
        borderRadius: 30,
        overflow: 'hidden',
        background: desktopBg,
        border: `2px solid ${cardBorder}`,
        boxShadow: '0 28px 70px rgba(0,0,0,0.42)',
        transform: `scale(${interpolate(winEnter, [0, 1], [0.94, 1]).toFixed(4)})`,
        opacity: winEnter,
        marginTop: isPortrait ? 210 : 16,
        marginBottom: isPortrait ? 20 : 12,
        marginLeft: isPortrait ? 0 : 168,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* macOS 顶部菜单栏 */}
      <div
        style={{
          height: 44,
          padding: '0 22px',
          background: isLightDesktop ? 'rgba(255,255,255,0.72)' : 'rgba(7,11,20,0.72)',
          borderBottom: `1px solid ${cardBorder}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontFamily: FONT_STACK_MONO,
          fontSize: 16,
          fontWeight: 700,
          color: inkSub,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <span style={{ color: '#2F81F7', fontWeight: 900 }}>✦ iPanStudio</span>
          <span>文件</span>
          <span>分镜</span>
          <span>鼠标轨迹</span>
          <span>审片批注</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ color: '#10B981' }}>● 实时工程</span>
          <span>60FPS</span>
        </div>
      </div>

      {/* 主应用窗口 */}
      <div
        style={{
          flex: 1,
          padding: isPortrait ? '22px 24px 18px' : '22px 32px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          minHeight: 0,
        }}
      >
        {/* 窗口容器 */}
        <div
          style={{
            flex: 1,
            borderRadius: 22,
            background: cardBg,
            border: `1.5px solid ${cardBorder}`,
            boxShadow: '0 18px 42px rgba(15, 23, 42, 0.16)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* 窗口标题栏 */}
          <div
            style={{
              height: 52,
              padding: '0 20px',
              borderBottom: `1px solid ${cardBorder}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#FF5F56' }} />
              <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#FFBD2E' }} />
              <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#27C93F' }} />
              <span
                style={{
                  marginLeft: 12,
                  fontFamily: FONT_STACK_MONO,
                  fontSize: 17,
                  fontWeight: 800,
                  color: inkSub,
                }}
              >
                VibeMotion Editor · {scene.kicker || '实时工程'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  padding: '5px 14px',
                  borderRadius: 10,
                  background: 'rgba(47,129,247,0.14)',
                  color: '#2F81F7',
                  fontFamily: FONT_STACK_MONO,
                  fontSize: 15,
                  fontWeight: 800,
                }}
              >
                左右对比
              </span>
              <span
                style={{
                  padding: '5px 14px',
                  borderRadius: 10,
                  background: btn2Done ? '#10B981' : 'rgba(16,185,129,0.16)',
                  color: btn2Done ? '#052E16' : '#10B981',
                  fontFamily: FONT_STACK_MONO,
                  fontSize: 15,
                  fontWeight: 800,
                }}
              >
                {btn2Done ? '✓ 已发给 AI' : '批注 3'}
              </span>
            </div>
          </div>

          {/* 窗口主画布内容 */}
          <div
            style={{
              flex: 1,
              padding: isPortrait ? 26 : 30,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 18,
            }}
          >
            {/* 标题 + 主交互触发按钮（与鼠标共享 click1Sec） */}
            <div
              style={{
                display: 'flex',
                flexDirection: isPortrait ? 'column' : 'row',
                alignItems: isPortrait ? 'flex-start' : 'center',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <h2
                  style={{
                    margin: 0,
                    fontFamily: FONT_STACK_DISPLAY,
                    fontSize: isPortrait ? 44 : 46,
                    fontWeight: 900,
                    lineHeight: 1.15,
                    color: inkMain,
                  }}
                >
                  {scene.title}
                </h2>
                {scene.subtitle && (
                  <p
                    style={{
                      margin: '8px 0 0',
                      fontFamily: FONT_STACK_BODY,
                      fontSize: isPortrait ? 23 : 22,
                      fontWeight: 600,
                      color: inkSub,
                    }}
                  >
                    {scene.subtitle}
                  </p>
                )}
              </div>

              <div
                style={{
                  transform: `scale(${btn1Scale.toFixed(4)})`,
                  padding: '14px 26px',
                  borderRadius: 16,
                  background: btn1Done
                    ? 'linear-gradient(135deg, #10B981, #059669)'
                    : 'linear-gradient(135deg, #2F81F7, #2563EB)',
                  color: '#FFFFFF',
                  fontFamily: FONT_STACK_BODY,
                  fontSize: 22,
                  fontWeight: 900,
                  boxShadow: btn1Done
                    ? '0 10px 28px rgba(16,185,129,0.38)'
                    : '0 10px 28px rgba(47,129,247,0.38)',
                  whiteSpace: 'nowrap',
                  alignSelf: isPortrait ? 'flex-end' : 'center',
                }}
              >
                {btn1Done ? '✓ 曲线已对齐 SRT' : '▶ 对齐真实语速'}
              </div>
            </div>

            {/* 音频波形 + 贝塞尔缓动曲线锚点同步图（派大鑫核心视觉图解） */}
            <div
              style={{
                position: 'relative',
                height: isPortrait ? 200 : 180,
                borderRadius: 18,
                background: isLightDesktop ? '#F1F5F9' : '#080D18',
                border: `1px solid ${cardBorder}`,
                padding: '16px 22px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontFamily: FONT_STACK_MONO,
                  fontSize: 15,
                  fontWeight: 700,
                  color: inkSub,
                }}
              >
                <span>SRT VOICE WAVEFORM × EASING CURVE</span>
                <span style={{ color: '#2F81F7' }}>cubic-bezier(0.16, 1, 0.3, 1)</span>
              </div>

              {/* 实时波形柱 + 同步贝塞尔曲线叠加 */}
              <div
                style={{
                  position: 'relative',
                  height: isPortrait ? 124 : 112,
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: 6,
                }}
              >
                {Array.from({ length: bars }, (_, idx) => {
                  const ratio = idx / (bars - 1);
                  const active = ratio <= waveProgress;
                  const hPct = 22 + Math.abs(Math.sin(idx * 0.72 + 0.5) * 58 + Math.cos(idx * 1.4) * 18);
                  return (
                    <div
                      key={idx}
                      style={{
                        flex: 1,
                        height: `${Math.min(96, Math.round(hPct))}%`,
                        borderRadius: 6,
                        background: active
                          ? 'linear-gradient(180deg, #38BDF8 0%, #2F81F7 100%)'
                          : isLightDesktop
                            ? 'rgba(15, 23, 42, 0.14)'
                            : 'rgba(148, 163, 184, 0.22)',
                      }}
                    />
                  );
                })}

                {/* 缓动曲线与关键帧锚点 SVG */}
                <svg
                  viewBox="0 0 800 120"
                  preserveAspectRatio="none"
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
                >
                  <path
                    d="M 10 105 C 140 102, 220 20, 400 22 C 560 24, 650 85, 790 16"
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  {[
                    [160, 58],
                    [400, 22],
                    [640, 54],
                  ].map(([cx, cy], k) => (
                    <g key={k}>
                      <line x1={cx} y1={0} x2={cx} y2={120} stroke="rgba(245,158,11,0.45)" strokeDasharray="5 5" strokeWidth="2" />
                      <circle cx={cx} cy={cy} r="7" fill="#FACC15" stroke="#0F172A" strokeWidth="2.5" />
                    </g>
                  ))}
                </svg>
              </div>
            </div>

            {/* 底部要点卡片 + 二次交互点击目标（共享 click2Sec） */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isPortrait ? '1fr' : 'repeat(3, 1fr)',
                gap: 14,
              }}
            >
              {bullets.map((item, idx) => {
                const isTarget = idx === (isPortrait ? bullets.length - 1 : 1);
                const cardScale = isTarget ? btn2Scale : 1;
                const lit = isTarget && btn2Done;
                return (
                  <div
                    key={idx}
                    style={{
                      transform: `scale(${cardScale.toFixed(4)})`,
                      padding: isPortrait ? '16px 20px' : '18px 20px',
                      borderRadius: 16,
                      background: lit
                        ? 'rgba(47, 129, 247, 0.16)'
                        : isLightDesktop
                          ? '#F8FAFC'
                          : 'rgba(15, 23, 42, 0.72)',
                      border: lit ? '2px solid #2F81F7' : `1.5px solid ${cardBorder}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                    }}
                  >
                    <span
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: lit ? '#2F81F7' : 'rgba(47,129,247,0.16)',
                        color: lit ? '#FFFFFF' : '#2F81F7',
                        fontFamily: FONT_STACK_MONO,
                        fontSize: 17,
                        fontWeight: 900,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {lit ? '✓' : `0${idx + 1}`}
                    </span>
                    <span
                      style={{
                        fontFamily: FONT_STACK_BODY,
                        fontSize: isPortrait ? 24 : 22,
                        fontWeight: 800,
                        color: inkMain,
                        lineHeight: 1.25,
                      }}
                    >
                      {item}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 底部极简 macOS Dock 条 */}
        <div
          style={{
            alignSelf: 'center',
            padding: '8px 20px',
            borderRadius: 20,
            background: isLightDesktop ? 'rgba(255,255,255,0.68)' : 'rgba(15,23,42,0.72)',
            border: `1px solid ${cardBorder}`,
            display: 'flex',
            alignItems: 'center',
            gap: 14,
          }}
        >
          {['#2F81F7', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6'].map((col, idx) => (
            <div
              key={idx}
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                background: col,
                opacity: idx === 0 ? 1 : 0.72,
              }}
            />
          ))}
        </div>
      </div>

      {/* 守拙物理鼠标表演层（微弧入画 -> 点击按压 -> 转向直击 -> 弹簧水平名牌） */}
      <ShouzhuoCursorSVG
        width={stageW}
        height={stageH}
        poseAt={poseAt}
        tSec={tSec}
        startSec={seg1.startSec}
        clickSecs={[click1Sec, click2Sec]}
        size={isPortrait ? 86 : 74}
        themeId={scene.cursorCue?.theme || 'shouzhuo'}
        showTag={scene.cursorCue?.showTag !== false}
        tagLabel={scene.cursorCue?.label || 'iPan AI'}
      />
    </div>
  );
};
