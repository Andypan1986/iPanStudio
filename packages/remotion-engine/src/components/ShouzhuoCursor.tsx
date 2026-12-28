import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { CursorCueConfig, CursorThemeId } from '../types/storyboard';
import { FONT_STACK_MONO } from '../themes/presets';

/**
 * 守拙物理鼠标动效引擎 (Shouzhuo Cursor Physics for Remotion 60fps)
 * Adapted from Shouzhuo-Cursor-Skill © 2026 @守拙Shouzhuo (MIT License).
 *
 * 核心物理法则：
 *  - 三档贝塞尔曲线：approach (0.48s 画外切入) / strike (0.56s 画内直击) / exit (0.36s 加速甩出)
 *  - 二次贝塞尔微弧轨迹：默认 arcBias = 0.16，绝不走机械直线
 *  - 方向自适应速度倾角：subtle 22° / approach 28° / strike 48° / exit 52°
 *  - 4 帧零过冲点击回弹：4/30s (0.1333s) 压至 0.82× 复原，与目标按钮共享精确 clickSec
 *  - 120Hz 二阶弹簧水平名牌滞后：stiffness = 280, damping = 26，锁定 0° 水平
 */

export const CURSOR_VIEWBOX = 512;

export const CURSOR_HOTSPOTS = {
  arrow: [122, 70] as const,
  grab: [256, 300] as const,
};

const ARROW_OUTER_D =
  'M130.22 65.50C133.25 62.43 136.12 60.27 139.50 58.07C142.88 55.87 146.83 53.79 150.50 52.29C154.17 50.80 157.33 49.81 161.50 49.11C165.67 48.41 171.67 48.08 175.50 48.08C179.33 48.08 180.83 48.28 184.50 49.13C188.17 49.97 193.83 51.65 197.50 53.15C201.17 54.65 202.67 55.46 206.50 58.14C210.33 60.81 180.83 36.52 220.50 69.20C260.17 101.88 406.12 222.35 444.50 254.23C482.88 286.11 448.91 258.29 450.81 260.50C452.70 262.71 454.21 264.67 455.86 267.50C457.50 270.33 459.50 274.50 460.68 277.50C461.85 280.50 462.36 282.67 462.90 285.50C463.44 288.33 463.90 291.00 463.90 294.50C463.91 298.00 463.45 303.17 462.93 306.50C462.41 309.83 461.66 312.00 460.79 314.50C459.92 317.00 459.19 318.83 457.70 321.50C456.20 324.17 453.75 328.00 451.81 330.50C449.88 333.00 448.13 334.62 446.07 336.50C444.02 338.38 442.10 340.08 439.50 341.77C436.90 343.45 433.67 345.28 430.50 346.62C427.33 347.96 424.00 349.07 420.50 349.80C417.00 350.52 426.00 350.75 409.50 350.96C393.00 351.17 337.67 350.83 321.50 351.05C305.33 351.27 315.67 351.57 312.50 352.28C309.33 353.00 305.50 354.19 302.50 355.33C299.50 356.48 296.83 357.86 294.50 359.15C292.17 360.45 291.20 360.87 288.50 363.10C285.80 365.32 289.09 358.93 278.30 372.50C267.51 386.07 233.87 431.45 223.74 444.50C213.60 457.55 219.71 448.92 217.50 450.83C215.29 452.73 213.33 454.25 210.50 455.92C207.67 457.58 203.33 459.65 200.50 460.80C197.67 461.95 195.83 462.31 193.50 462.81C191.17 463.32 189.17 463.68 186.50 463.86C183.83 464.04 180.33 464.09 177.50 463.89C174.67 463.69 172.33 463.33 169.50 462.65C166.67 461.97 163.33 460.98 160.50 459.84C157.67 458.69 155.00 457.32 152.50 455.79C150.00 454.26 147.55 452.35 145.50 450.64C143.45 448.92 142.28 448.02 140.22 445.50C138.17 442.98 135.00 438.67 133.19 435.50C131.37 432.33 130.34 429.67 129.31 426.50C128.29 423.33 129.90 468.33 127.04 416.50C124.18 364.67 114.62 167.83 112.16 115.50C109.70 63.17 111.77 106.83 112.27 102.50C112.76 98.17 113.61 93.83 115.13 89.50C116.65 85.17 118.86 80.50 121.37 76.50C123.89 72.50 127.20 68.57 130.22 65.50Z';

const ARROW_INNER_D =
  'M152.28 88.50C153.65 87.09 154.46 86.29 156.50 85.07C158.54 83.85 162.33 82.03 164.50 81.20C166.67 80.38 167.83 80.31 169.50 80.12C171.17 79.92 172.00 79.63 174.50 80.01C177.00 80.38 182.00 81.49 184.50 82.36C187.00 83.22 187.83 84.05 189.50 85.19C191.17 86.34 155.17 56.74 194.50 89.23C233.83 121.72 386.26 247.29 425.50 280.16C464.74 313.04 428.88 284.28 429.96 286.50C431.03 288.72 431.63 291.33 431.93 293.50C432.23 295.67 431.96 297.83 431.76 299.50C431.56 301.17 431.55 301.67 430.73 303.50C429.91 305.33 428.55 308.44 426.84 310.50C425.14 312.56 422.89 314.52 420.50 315.89C418.11 317.26 429.50 318.18 412.50 318.71C395.50 319.25 336.50 318.70 318.50 319.11C300.50 319.53 309.50 319.99 304.50 321.22C299.50 322.44 292.83 324.78 288.50 326.48C284.17 328.19 281.67 329.65 278.50 331.45C275.33 333.25 272.33 335.18 269.50 337.26C266.67 339.35 264.06 341.59 261.50 343.96C258.94 346.33 264.06 338.74 254.11 351.50C244.17 364.26 211.42 408.00 201.82 420.50C192.22 433.00 198.55 424.80 196.50 426.50C194.44 428.20 192.00 429.76 189.50 430.68C187.00 431.59 183.33 431.80 181.50 432.00C179.67 432.19 180.17 432.22 178.50 431.84C176.83 431.47 173.67 430.79 171.50 429.75C169.33 428.71 167.06 426.98 165.50 425.61C163.94 424.23 163.03 422.85 162.12 421.50C161.22 420.15 160.57 418.67 160.07 417.50C159.57 416.33 159.42 416.33 159.14 414.50C158.86 412.67 160.88 456.50 158.38 406.50C155.88 356.50 146.53 164.67 144.15 114.50C141.76 64.33 143.92 107.83 144.07 105.50C144.23 103.17 144.38 102.50 145.08 100.50C145.78 98.50 147.07 95.50 148.27 93.50C149.47 91.50 150.91 89.91 152.28 88.50Z';

export const SHOUZHUO_CURSOR_THEMES: Record<
  CursorThemeId,
  { label: string; accentColor: string; outerColor: string; tagTextColor: string }
> = {
  shouzhuo: { label: 'Cursor', accentColor: '#2f81f7', outerColor: '#ffffff', tagTextColor: '#ffffff' },
  claude: { label: 'Claude', accentColor: '#d97757', outerColor: '#ffffff', tagTextColor: '#ffffff' },
  github: { label: 'GitHub', accentColor: '#2563eb', outerColor: '#ffffff', tagTextColor: '#ffffff' },
  deepseek: { label: 'DeepSeek', accentColor: '#4d6bfe', outerColor: '#ffffff', tagTextColor: '#ffffff' },
};

export const CURSOR_TILT_TIERS = {
  subtle: 22,
  approach: 28,
  strike: 48,
  exit: 52,
} as const;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export function createCubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const ax = 1 - 3 * x2 + 3 * x1;
  const bx = 3 * x2 - 6 * x1;
  const cx = 3 * x1;
  const ay = 1 - 3 * y2 + 3 * y1;
  const by = 3 * y2 - 6 * y1;
  const cy = 3 * y1;

  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  const solveT = (u: number) => {
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    let t = u;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - u;
      if (Math.abs(err) < 1e-7) return t;
      const dx = sampleDX(t);
      if (Math.abs(dx) < 1e-6) break;
      t = clamp(t - err / dx, 0, 1);
    }
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) * 0.5;
      if (sampleX(m) < u) lo = m;
      else hi = m;
    }
    return (lo + hi) * 0.5;
  };

  return {
    progress: (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : sampleY(solveT(u))),
  };
}

export const CURSOR_CURVES = {
  approach: createCubicBezier(0.18, 0.88, 0.28, 1.0),
  strike: createCubicBezier(0.45, 0.0, 0.22, 1.0),
  exit: createCubicBezier(0.42, 0.0, 1.0, 0.6),
  snap: createCubicBezier(0.16, 1.0, 0.3, 1.0),
};

export function makeArcControlPoint(
  from: { x: number; y: number },
  to: { x: number; y: number },
  arcBias = 0.16
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) return { x: from.x, y: from.y };
  const nx = -dy / dist;
  const ny = dx / dist;
  return {
    x: (from.x + to.x) * 0.5 + nx * dist * arcBias,
    y: (from.y + to.y) * 0.5 + ny * dist * arcBias,
  };
}

export function evalQuadBezier(
  p0: { x: number; y: number },
  ctrl: { x: number; y: number },
  p1: { x: number; y: number },
  u: number
) {
  const inv = 1 - u;
  return {
    x: inv * inv * p0.x + 2 * inv * u * ctrl.x + u * u * p1.x,
    y: inv * inv * p0.y + 2 * inv * u * ctrl.y + u * u * p1.y,
    dxdu: 2 * inv * (ctrl.x - p0.x) + 2 * u * (p1.x - ctrl.x),
    dydu: 2 * inv * (ctrl.y - p0.y) + 2 * u * (p1.y - ctrl.y),
  };
}

/** 方向自适应 + 动作分级上限的动态倾角（Canvas2D/SVG Y 向下坐标系） */
export function computeAdaptiveTiltDeg(
  vx: number,
  vy: number,
  refSpeed: number,
  tier: keyof typeof CURSOR_TILT_TIERS = 'strike',
  maxTiltDeg?: number
): number {
  const speed = Math.hypot(vx, vy);
  if (speed < 1e-5 || refSpeed <= 1e-5) return 0;
  const cap = maxTiltDeg ?? CURSOR_TILT_TIERS[tier];
  const speedNorm = clamp(speed / refSpeed, 0, 1);
  const dirX = Math.tanh(vx / (0.35 * refSpeed));
  const dirFallback = (1 - Math.abs(dirX)) * Math.tanh(vy / (1.2 * refSpeed)) * 0.25;
  const dirFactor = clamp(dirX + dirFallback, -1, 1);
  return cap * Math.pow(speedNorm, 0.85) * dirFactor;
}

/** 点击按压回弹缩放：4/30s (0.1333s) 压至 0.82× 零过冲复原 */
export function evalClickScale(elapsedSec: number, clickDurSec = 4 / 30): number {
  if (elapsedSec <= 0 || elapsedSec >= clickDurSec) return 1;
  const u = clamp(elapsedSec / clickDurSec, 0, 1);
  return 1 - 0.18 * Math.sin(Math.PI * Math.pow(u, 0.75));
}

/** 二阶弹簧跟随名牌锚点求解器（按绝对时间回溯积分，锁定 0° 水平） */
export function evaluateLaggedTagAnchor(
  targetAnchorAt: (tSec: number) => { x: number; y: number },
  tSec: number,
  startSec = 0,
  stiffness = 280,
  damping = 26,
  lookbackSec = 0.55,
  subHz = 120
): { x: number; y: number; rotationDeg: 0 } {
  const tStart = Math.max(startSec, tSec - lookbackSec);
  const span = Math.max(0, tSec - tStart);
  const initPos = targetAnchorAt(tStart);
  if (span < 1e-5) return { x: initPos.x, y: initPos.y, rotationDeg: 0 };

  const eps = 1 / subHz;
  const pNext = targetAnchorAt(tStart + eps);
  let x = initPos.x;
  let y = initPos.y;
  let vx = (pNext.x - initPos.x) / eps;
  let vy = (pNext.y - initPos.y) / eps;

  const steps = Math.max(1, Math.round(span * subHz));
  const dt = span / steps;
  for (let i = 1; i <= steps; i++) {
    const target = targetAnchorAt(tStart + i * dt);
    const ax = stiffness * (target.x - x) - damping * vx;
    const ay = stiffness * (target.y - y) - damping * vy;
    vx += ax * dt;
    vy += ay * dt;
    x += vx * dt;
    y += vy * dt;
  }
  return { x, y, rotationDeg: 0 };
}

export interface CursorSegment {
  from: { x: number; y: number };
  to: { x: number; y: number };
  startSec: number;
  durationSec: number;
  curve: 'approach' | 'strike' | 'exit';
  arcBias?: number;
  maxTiltDeg?: number;
}

export function sampleCursorSegment(seg: CursorSegment, tSec: number) {
  const curveObj = CURSOR_CURVES[seg.curve] || CURSOR_CURVES.strike;
  const ctrl = makeArcControlPoint(seg.from, seg.to, seg.arcBias ?? 0.16);
  const uRaw = clamp((tSec - seg.startSec) / Math.max(0.05, seg.durationSec), 0, 1);
  const u = curveObj.progress(uRaw);
  const pt = evalQuadBezier(seg.from, ctrl, seg.to, u);

  if (uRaw <= 0 || uRaw >= 1) {
    return { x: pt.x, y: pt.y, tiltDeg: 0 };
  }

  const dt = 0.004;
  const uPrev = curveObj.progress(clamp(uRaw - dt, 0, 1));
  const uNext = curveObj.progress(clamp(uRaw + dt, 0, 1));
  const pPrev = evalQuadBezier(seg.from, ctrl, seg.to, uPrev);
  const pNext = evalQuadBezier(seg.from, ctrl, seg.to, uNext);
  const spanSec = Math.max(1e-4, (Math.min(1, uRaw + dt) - Math.max(0, uRaw - dt)) * seg.durationSec);
  const vx = (pNext.x - pPrev.x) / spanSec;
  const vy = (pNext.y - pPrev.y) / spanSec;
  const refSpeed = Math.max(200, (Math.hypot(seg.to.x - seg.from.x, seg.to.y - seg.from.y) / seg.durationSec) * 1.9);
  const tiltDeg = computeAdaptiveTiltDeg(vx, vy, refSpeed, seg.curve, seg.maxTiltDeg);
  return { x: pt.x, y: pt.y, tiltDeg };
}

/** 纯矢量 Remotion 守拙光标 + 二阶弹簧跟随名牌 + 点击涟漪 */
export const ShouzhuoCursorSVG: React.FC<{
  width: number;
  height: number;
  poseAt: (tSec: number) => { x: number; y: number; tiltDeg: number };
  tSec: number;
  startSec?: number;
  clickSecs?: number[];
  size?: number;
  themeId?: CursorThemeId;
  showTag?: boolean;
  tagLabel?: string;
  opacity?: number;
}> = ({
  width,
  height,
  poseAt,
  tSec,
  startSec = 0,
  clickSecs = [],
  size = Math.round(height * 0.068),
  themeId = 'shouzhuo',
  showTag = true,
  tagLabel,
  opacity = 1,
}) => {
  if (opacity <= 0.01) return null;

  const theme = SHOUZHUO_CURSOR_THEMES[themeId] || SHOUZHUO_CURSOR_THEMES.shouzhuo;
  const pose = poseAt(tSec);

  // 点击按压回弹缩放 + 涟漪扩散
  let clickScale = 1;
  let rippleEl: React.ReactNode = null;
  for (const cSec of clickSecs) {
    const dt = tSec - cSec;
    if (dt >= 0 && dt < 4 / 30) {
      clickScale = Math.min(clickScale, evalClickScale(dt));
    }
    if (dt >= 0 && dt < 0.42) {
      const rp = clamp(dt / 0.42, 0, 1);
      const r = 10 + rp * (size * 0.85);
      const rop = (1 - rp) * 0.72;
      rippleEl = (
        <circle
          cx={pose.x}
          cy={pose.y}
          r={r}
          fill="none"
          stroke={theme.accentColor}
          strokeWidth={Math.max(2, (1 - rp) * 5)}
          opacity={rop}
        />
      );
    }
  }

  const label = (tagLabel || theme.label || 'Cursor').trim();
  const tagAnchor = showTag
    ? evaluateLaggedTagAnchor((t) => {
        const p = poseAt(t);
        return { x: p.x + 0.52 * size, y: p.y + 0.54 * size };
      }, tSec, startSec)
    : null;

  const [hx, hy] = CURSOR_HOTSPOTS.arrow;
  const k = (size * clickScale) / CURSOR_VIEWBOX;
  const cursorTransform = `translate(${pose.x.toFixed(2)}, ${pose.y.toFixed(2)}) rotate(${pose.tiltDeg.toFixed(2)}) scale(${k.toFixed(5)}) translate(${-hx}, ${-hy})`;

  const tagFontSize = Math.max(15, Math.round(size * 0.25));
  const tagPadX = Math.round(tagFontSize * 0.72);
  const tagH = Math.round(tagFontSize * 1.72);
  const estCharW = (ch: string) => (/[\u4e00-\u9fa5]/.test(ch) ? tagFontSize * 1.02 : tagFontSize * 0.62);
  const tagW = Math.max(
    Math.round(size * 0.85),
    Math.round(Array.from(label).reduce((acc, ch) => acc + estCharW(ch), 0) + tagPadX * 2)
  );
  const clampedTagX = tagAnchor ? clamp(tagAnchor.x, 12, width - tagW - 12) : 0;
  const clampedTagY = tagAnchor ? clamp(tagAnchor.y, 12, height - tagH - 12) : 0;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 55,
        opacity,
        overflow: 'visible',
      }}
    >
      {rippleEl}

      {/* 名牌严格置于光标下方，且锁定 0° 水平（守拙 followTag 铁律） */}
      {showTag && tagAnchor && (
        <g transform={`translate(${clampedTagX.toFixed(2)}, ${clampedTagY.toFixed(2)})`}>
          <rect
            x={0}
            y={0}
            width={tagW}
            height={tagH}
            rx={tagH * 0.42}
            fill={theme.accentColor}
            stroke="rgba(255,255,255,0.45)"
            strokeWidth={1.8}
          />
          <text
            x={tagW / 2}
            y={tagH * 0.65}
            textAnchor="middle"
            fill={theme.tagTextColor}
            fontFamily={FONT_STACK_MONO}
            fontSize={tagFontSize}
            fontWeight={800}
            letterSpacing={0.6}
          >
            {label}
          </text>
        </g>
      )}

      {/* 守拙经典白边高亮箭头光标（热点严格锁定 (122, 70)） */}
      <g transform={cursorTransform}>
        <path d={ARROW_OUTER_D} fill={theme.outerColor} />
        <path d={ARROW_INNER_D} fill={theme.accentColor} />
      </g>
    </svg>
  );
};

/** 通用场景级守拙物理鼠标覆层（任意分镜开启 scene.cursorCue 即可叠加灵动鼠标） */
export const ShouzhuoCursorOverlay: React.FC<{
  cue?: CursorCueConfig;
}> = ({ cue }) => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  if (!cue?.enabled) return null;

  const tSec = frame / fps;
  const totalSec = durationInFrames / fps;
  const from = {
    x: ((cue.fromX ?? 88) / 100) * width,
    y: ((cue.fromY ?? 78) / 100) * height,
  };
  const to = {
    x: ((cue.toX ?? 52) / 100) * width,
    y: ((cue.toY ?? 44) / 100) * height,
  };

  const enterStart = Math.max(0.12, cue.startSec ?? 0.22);
  const moveDur = cue.durationSec ?? 0.56;
  const clickSec = enterStart + moveDur + 0.04;
  const exitStart = Math.max(clickSec + 0.45, totalSec - 0.52);

  const isOffscreenStart = from.x > width * 0.92 || from.x < width * 0.08 || from.y > height * 0.92;
  const segIn: CursorSegment = {
    from,
    to,
    startSec: enterStart,
    durationSec: isOffscreenStart ? 0.48 : moveDur,
    curve: isOffscreenStart ? 'approach' : 'strike',
    arcBias: cue.arcBias ?? 0.16,
  };
  const segOut: CursorSegment = {
    from: to,
    to: { x: width + 90, y: Math.min(height - 120, to.y + 140) },
    startSec: exitStart,
    durationSec: 0.36,
    curve: 'exit',
    arcBias: -0.14,
  };

  const poseAt = (t: number) => {
    if (t < exitStart) return sampleCursorSegment(segIn, t);
    return sampleCursorSegment(segOut, t);
  };

  const fadeIn = clamp((tSec - (enterStart - 0.08)) / 0.12, 0, 1);
  const fadeOut = tSec > exitStart + 0.24 ? clamp(1 - (tSec - (exitStart + 0.24)) / 0.14, 0, 1) : 1;

  return (
    <ShouzhuoCursorSVG
      width={width}
      height={height}
      poseAt={poseAt}
      tSec={tSec}
      startSec={enterStart}
      clickSecs={cue.click === false ? [] : [clickSec]}
      size={Math.round(Math.min(width, height) * (height > width ? 0.092 : 0.085))}
      themeId={cue.theme || 'shouzhuo'}
      showTag={cue.showTag !== false}
      tagLabel={cue.label}
      opacity={Math.min(fadeIn, fadeOut)}
    />
  );
};
