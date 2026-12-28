import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { BlockProps } from './MotionBlocks';

/**
 * IP27_StickmanAwakening — 电影级 2.5D 矢量骨骼火柴人寓言动画引擎
 * 精准演绎「悬崖盲从 vs 微光逆行觉醒」史诗寓言：
 *   - 7 排透视梯形暗夜悬崖方阵 + 漆黑深渊坠落物理弧线 + 远景大气消隐雾
 *   - 纯正修长二段关节骨骼火柴人（自然摆臂迈步、悬崖半步扯眼罩、跨排伸手传火、坠崖翻滚）
 *   - 双主角强对照：冷蓝围巾清醒却随波逐流坠渊 vs 暖金围巾悬崖半步自救并逐排破局
 *   - 精确防碰撞运动学：每一排伸手摘眼罩距离与多米诺逆行队列零穿模、零重叠
 *   - 完美自适应 9:16 竖屏高清 (1080×1920) 与 16:9 横屏电影版 (1920×1080)，零 CSS blur 极速渲染
 */

interface Point2D {
  x: number;
  y: number;
  scale: number;
  depthAlpha: number;
}

interface StickmanRenderProps {
  x: number;
  y: number;
  scale: number;
  facing: 1 | -1; // 1 向右走往悬崖，-1 向左逆行觉醒
  walkPhase: number;
  hasBlindfold: boolean;
  scarf?: 'none' | 'blue' | 'gold';
  tone: 'blind' | 'blue-awake' | 'gold-leader' | 'awakened';
  action: 'walk' | 'stop' | 'self-pull' | 'reach' | 'fall';
  actionProgress: number; // 0..1
  fallAngleDeg?: number;
  depthAlpha: number;
  awakenGlow?: number; // 0..1 觉醒瞬间爆发强度
  t: number;
}

/** 飘落红眼罩丝带特效 */
const FallingRibbon: React.FC<{
  x: number;
  y: number;
  scale: number;
  age: number;
  dir: 1 | -1;
}> = ({ x, y, scale, age, dir }) => {
  if (age < 0 || age > 1.85) return null;
  const dx = dir * age * 48 * scale + Math.sin(age * 9.5) * 14 * scale;
  const dy = age * age * 92 * scale - age * 30 * scale;
  const rot = dir * age * 195 + Math.sin(age * 11) * 24;
  const op = interpolate(age, [0, 0.1, 1.25, 1.85], [0, 0.98, 0.82, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <g
      transform={`translate(${(x + dx).toFixed(1)}, ${(y + dy).toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${scale.toFixed(3)})`}
      opacity={op}
    >
      <path
        d="M -17 0 Q -4 -7 9 0 Q 17 5 26 -2"
        fill="none"
        stroke="#EF4444"
        strokeWidth={5.6}
        strokeLinecap="round"
      />
      <path
        d="M -15 2 Q -3 -4 8 2"
        fill="none"
        stroke="#FCA5A5"
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity={0.78}
      />
    </g>
  );
};

/** 觉醒瞬间在眼部绽放的电影级暖金光波 + 柔和放射微光粒子 */
const AwakenBurst: React.FC<{
  x: number;
  y: number;
  scale: number;
  age: number;
}> = ({ x, y, scale, age }) => {
  if (age < 0 || age > 1.05) return null;
  const p = Math.min(1, age / 1.05);
  const easeOut = 1 - (1 - p) * (1 - p);
  const ringR = (10 + easeOut * 58) * scale;
  const ringOp = (1 - p) * (1 - p) * 0.72;
  const flashOp = Math.max(0, 1 - p * 2.4) * 0.85;
  const sparks = [0, 1, 2, 3, 4, 5];

  return (
    <g transform={`translate(${x.toFixed(1)}, ${(y - 84 * scale).toFixed(1)})`}>
      {/* 摘下眼罩瞬间的眼部柔和金光耀斑 */}
      {flashOp > 0.02 && (
        <circle cx={0} cy={0} r={(24 + easeOut * 28) * scale} fill="url(#leaderGlowGrad)" opacity={flashOp} />
      )}
      <circle
        cx={0}
        cy={0}
        r={ringR}
        fill="none"
        stroke="#FDE68A"
        strokeWidth={Math.max(1, 2.6 * (1 - p) * scale)}
        opacity={ringOp}
      />
      {sparks.map((i) => {
        const ang = (i / sparks.length) * Math.PI * 2 + 0.52;
        const dist = (14 + easeOut * (42 + (i % 2) * 16)) * scale;
        const sx = Math.cos(ang) * dist;
        const sy = Math.sin(ang) * dist - easeOut * 18 * scale;
        const sr = Math.max(0.8, (2.6 - p * 2.0) * scale);
        return <circle key={i} cx={sx} cy={sy} r={sr} fill="#FEF3C7" opacity={(1 - p) * 0.9} />;
      })}
    </g>
  );
};

/** 电影级纯正 SVG 二段关节骨骼火柴人 */
const StickmanFigure: React.FC<StickmanRenderProps> = ({
  x,
  y,
  scale,
  facing,
  walkPhase,
  hasBlindfold,
  scarf = 'none',
  tone,
  action,
  actionProgress,
  fallAngleDeg = 0,
  depthAlpha,
  awakenGlow = 0,
  t,
}) => {
  const isBlue = tone === 'blue-awake';
  const isGoldLeader = tone === 'gold-leader';
  const isAwake = tone === 'awakened' || isGoldLeader;
  const isBlindTone = tone === 'blind';

  // 配色体系：冷灰盲从 vs 冷蓝独醒 vs 暖金领路/觉醒
  const strokeColor = isBlindTone
    ? '#94A3B8'
    : isBlue
      ? '#E0F2FE'
      : isGoldLeader
        ? '#FFFBEB'
        : '#FEF3C7';
  const headFill = isBlindTone ? '#CBD5E1' : isBlue ? '#E0F2FE' : '#FFFBEB';
  const outlineDark = '#060A12';
  const glowColor = isBlue ? '#38BDF8' : isAwake ? '#FBBF24' : scarf === 'gold' ? '#F59E0B' : null;

  // 关节运动学（以脚底中点为局部坐标原点 (0, 0)，人物总高约 98px）
  const isWalking = action === 'walk';
  const isFalling = action === 'fall';
  const isReaching = action === 'reach';
  const isSelfPull = action === 'self-pull';

  const stride = isWalking ? Math.sin(walkPhase) : 0;
  const bounce = isWalking ? Math.abs(Math.cos(walkPhase)) * 3.4 : 0;

  // 脊柱前倾角：盲从者略佝偻、觉醒者挺拔、伸手摘眼罩时舒展前倾
  const leanX = isBlindTone
    ? 6.2
    : isReaching
      ? 10.5 * Math.sin(Math.min(1, actionProgress) * Math.PI)
      : isSelfPull
        ? -4.5 * Math.sin(Math.min(1, actionProgress) * Math.PI)
        : 2.2;
  const hipY = -39 - bounce;
  const shoulderX = leanX;
  const shoulderY = -72 - bounce;
  const headX = shoulderX + (isBlindTone ? 3.2 : 1.2);
  const headY = -87 - bounce;

  // 双腿（大腿+小腿真实屈膝步态）
  let lKneeX = -6,
    lKneeY = -20,
    lFootX = -8,
    lFootY = 0;
  let rKneeX = 7,
    rKneeY = -20,
    rFootX = 9,
    rFootY = 0;

  if (isWalking) {
    const s1 = stride;
    const s2 = -stride;
    lKneeX = s1 * 12.5 + 3;
    lKneeY = -20 - Math.max(0, s1) * 4.2;
    lFootX = s1 * 19.5;
    lFootY = -Math.max(0, Math.cos(walkPhase)) * 4.8;

    rKneeX = s2 * 12.5 + 3;
    rKneeY = -20 - Math.max(0, s2) * 4.2;
    rFootX = s2 * 19.5;
    rFootY = -Math.max(0, -Math.cos(walkPhase)) * 4.8;
  } else if (isFalling) {
    const fl = Math.sin(t * 15.5);
    lKneeX = -10 + fl * 9;
    lKneeY = -24;
    lFootX = -19 + fl * 12;
    lFootY = -10;
    rKneeX = 12 - fl * 9;
    rKneeY = -22;
    rFootX = 21 - fl * 11;
    rFootY = -6;
  } else if (isReaching) {
    lKneeX = -7;
    lFootX = -13;
    rKneeX = 10;
    rFootX = 15;
  }

  // 双臂（盲从摆臂 / 伸手精准摘眼罩 / 自己扯眼罩 / 坠崖惊慌挥舞）
  let bElbowX = shoulderX - 8,
    bElbowY = shoulderY + 15,
    bHandX = shoulderX - 10,
    bHandY = shoulderY + 29;
  let fElbowX = shoulderX + 9,
    fElbowY = shoulderY + 15,
    fHandX = shoulderX + 12,
    fHandY = shoulderY + 28;

  if (isWalking) {
    bElbowX = shoulderX - stride * 10.5 - 2;
    bElbowY = shoulderY + 15;
    bHandX = shoulderX - stride * 16.5 + 2;
    bHandY = shoulderY + 28 - Math.abs(stride) * 3;

    fElbowX = shoulderX + stride * 10.5 + 2;
    fElbowY = shoulderY + 15;
    fHandX = shoulderX + stride * 16.5 + 5;
    fHandY = shoulderY + 27 - Math.abs(stride) * 3;
  } else if (isSelfPull) {
    // 双手抬到眼罩处猛然向前扯下！
    const lift = Math.sin(Math.min(1, actionProgress) * Math.PI);
    const pullOut = Math.max(0, (actionProgress - 0.42) / 0.58);
    fElbowX = shoulderX + 13 + pullOut * 9;
    fElbowY = shoulderY + 3 - lift * 15;
    fHandX = headX + 8 + pullOut * 18;
    fHandY = headY + 2 - lift * 4;

    bElbowX = shoulderX + 6;
    bElbowY = shoulderY + 8 - lift * 10;
    bHandX = headX + 4 + pullOut * 9;
    bHandY = headY + 5;
  } else if (isReaching) {
    // 舒展手臂精准摘下对面蒙眼人的红眼罩！
    const reach = Math.sin(Math.min(1, actionProgress) * Math.PI);
    fElbowX = shoulderX + 19 * reach + 6;
    fElbowY = shoulderY - 7 * reach + 4;
    fHandX = shoulderX + 36 * reach + 10;
    fHandY = shoulderY - 13 * reach + 1;

    bElbowX = shoulderX - 8;
    bElbowY = shoulderY + 14;
    bHandX = shoulderX - 12;
    bHandY = shoulderY + 27;
  } else if (isFalling) {
    const fl = Math.cos(t * 16);
    fElbowX = shoulderX + 15;
    fElbowY = shoulderY - 10 + fl * 6;
    fHandX = shoulderX + 25;
    fHandY = shoulderY - 23 + fl * 10;
    bElbowX = shoulderX - 15;
    bElbowY = shoulderY - 8 - fl * 6;
    bHandX = shoulderX - 25;
    bHandY = shoulderY - 21 - fl * 10;
  }

  // 飘扬围巾（冷蓝独醒者 / 暖金领路人）
  const hasScarf = scarf !== 'none';
  const scarfWave1 = Math.sin(t * 7.4 + x * 0.04) * 5.0;
  const scarfWave2 = Math.cos(t * 6.2 + y * 0.04) * 4.2;
  const scarfColor = scarf === 'blue' ? '#38BDF8' : '#F59E0B';
  const scarfHighlight = scarf === 'blue' ? '#BAE6FD' : '#FDE68A';

  // 脑后红眼罩飘带波浪
  const bandWave = Math.sin(t * 6.8 + walkPhase) * 3.4;

  const limbW = 4.9;
  const haloRadius = isGoldLeader ? 78 : isBlue ? 64 : isAwake ? 62 + awakenGlow * 24 : scarf === 'gold' ? 46 : 0;
  const haloOp = isGoldLeader
    ? 0.92
    : isBlue
      ? 0.78
      : isAwake
        ? 0.68 + awakenGlow * 0.32
        : scarf === 'gold'
          ? 0.36
          : 0;
  const haloGradId = isBlue ? 'url(#blueGlowGrad)' : isGoldLeader ? 'url(#leaderGlowGrad)' : 'url(#goldGlowGrad)';

  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${fallAngleDeg.toFixed(1)}) scale(${(scale * facing).toFixed(3)}, ${scale.toFixed(3)})`}
      opacity={depthAlpha}
    >
      {/* 脚底投影 */}
      {!isFalling && (
        <ellipse
          cx={2}
          cy={2}
          rx={isAwake || isBlue ? 20 : 15}
          ry={4.8}
          fill={isAwake ? 'rgba(251,191,36,0.28)' : isBlue ? 'rgba(56,189,248,0.22)' : 'rgba(0,0,0,0.48)'}
        />
      )}

      {/* 柔和电影级体积径向光晕（SVG radialGradient，无硬边、零 CSS blur！） */}
      {glowColor && haloOp > 0.02 && (
        <circle cx={headX} cy={headY + 26} r={haloRadius} fill={haloGradId} opacity={haloOp} />
      )}

      {/* 后臂 */}
      <path
        d={`M ${shoulderX} ${shoulderY} L ${bElbowX} ${bElbowY} L ${bHandX} ${bHandY}`}
        fill="none"
        stroke={outlineDark}
        strokeWidth={limbW + 3.0}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={`M ${shoulderX} ${shoulderY} L ${bElbowX} ${bElbowY} L ${bHandX} ${bHandY}`}
        fill="none"
        stroke={strokeColor}
        strokeWidth={limbW}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.86}
      />

      {/* 后腿 */}
      <path
        d={`M 0 ${hipY} L ${lKneeX} ${lKneeY} L ${lFootX} ${lFootY}`}
        fill="none"
        stroke={outlineDark}
        strokeWidth={limbW + 3.0}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={`M 0 ${hipY} L ${lKneeX} ${lKneeY} L ${lFootX} ${lFootY}`}
        fill="none"
        stroke={strokeColor}
        strokeWidth={limbW}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.88}
      />

      {/* 飘扬围巾后摆 */}
      {hasScarf && (
        <g>
          <path
            d={`M ${shoulderX - 2} ${shoulderY + 2} Q ${shoulderX - 20} ${shoulderY + 4 + scarfWave1} ${shoulderX - 36} ${shoulderY + 10 + scarfWave2}`}
            fill="none"
            stroke={outlineDark}
            strokeWidth={9.2}
            strokeLinecap="round"
          />
          <path
            d={`M ${shoulderX - 2} ${shoulderY + 2} Q ${shoulderX - 20} ${shoulderY + 4 + scarfWave1} ${shoulderX - 36} ${shoulderY + 10 + scarfWave2}`}
            fill="none"
            stroke={scarfColor}
            strokeWidth={6.6}
            strokeLinecap="round"
          />
          <path
            d={`M ${shoulderX - 3} ${shoulderY + 5} Q ${shoulderX - 17} ${shoulderY + 12 - scarfWave2 * 0.7} ${shoulderX - 28} ${shoulderY + 18 + scarfWave1 * 0.6}`}
            fill="none"
            stroke={scarfHighlight}
            strokeWidth={3.6}
            strokeLinecap="round"
            opacity={0.94}
          />
        </g>
      )}

      {/* 躯干脊椎 */}
      <path
        d={`M 0 ${hipY} Q ${(shoulderX * 0.45).toFixed(1)} ${((hipY + shoulderY) * 0.5).toFixed(1)} ${shoulderX} ${shoulderY}`}
        fill="none"
        stroke={outlineDark}
        strokeWidth={limbW + 3.6}
        strokeLinecap="round"
      />
      <path
        d={`M 0 ${hipY} Q ${(shoulderX * 0.45).toFixed(1)} ${((hipY + shoulderY) * 0.5).toFixed(1)} ${shoulderX} ${shoulderY}`}
        fill="none"
        stroke={strokeColor}
        strokeWidth={limbW + 0.7}
        strokeLinecap="round"
      />

      {/* 前腿 */}
      <path
        d={`M 0 ${hipY} L ${rKneeX} ${rKneeY} L ${rFootX} ${rFootY}`}
        fill="none"
        stroke={outlineDark}
        strokeWidth={limbW + 3.0}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={`M 0 ${hipY} L ${rKneeX} ${rKneeY} L ${rFootX} ${rFootY}`}
        fill="none"
        stroke={strokeColor}
        strokeWidth={limbW}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 头部 */}
      <circle cx={headX} cy={headY} r={13.5} fill={headFill} stroke={outlineDark} strokeWidth={2.5} />

      {/* 鲜红眼罩 OR 清澈竖点双眼 */}
      {hasBlindfold ? (
        <g>
          <path
            d={`M ${headX - 11.5} ${headY - 1} Q ${headX - 20} ${headY + 1 + bandWave} ${headX - 26} ${headY + 4.5 - bandWave * 0.5}`}
            fill="none"
            stroke="#DC2626"
            strokeWidth={3.8}
            strokeLinecap="round"
          />
          <path
            d={`M ${headX - 13.3} ${headY - 3.6} Q ${headX + 1} ${headY - 4.8} ${headX + 13.3} ${headY - 2.6} L ${headX + 13.1} ${headY + 3.6} Q ${headX + 1} ${headY + 2.2} ${headX - 13.1} ${headY + 2.8} Z`}
            fill="#EF4444"
            stroke="#7F1D1D"
            strokeWidth={1.2}
          />
          <path
            d={`M ${headX - 9.5} ${headY - 1.8} Q ${headX + 1} ${headY - 2.6} ${headX + 9.5} ${headY - 0.9}`}
            fill="none"
            stroke="#FCA5A5"
            strokeWidth={1.2}
            opacity={0.78}
          />
        </g>
      ) : (
        <g>
          <ellipse cx={headX + 3.5} cy={headY - 1.2} rx={1.8} ry={3.3} fill="#0F172A" />
          <ellipse cx={headX + 9.0} cy={headY - 1.2} rx={1.7} ry={3.2} fill="#0F172A" />
        </g>
      )}

      {/* 颈部围巾结 */}
      {hasScarf && (
        <ellipse
          cx={shoulderX}
          cy={shoulderY + 1}
          rx={7.4}
          ry={3.8}
          fill={scarfColor}
          stroke={outlineDark}
          strokeWidth={1.5}
        />
      )}

      {/* 前臂 */}
      <path
        d={`M ${shoulderX} ${shoulderY} L ${fElbowX} ${fElbowY} L ${fHandX} ${fHandY}`}
        fill="none"
        stroke={outlineDark}
        strokeWidth={limbW + 3.0}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={`M ${shoulderX} ${shoulderY} L ${fElbowX} ${fElbowY} L ${fHandX} ${fHandY}`}
        fill="none"
        stroke={strokeColor}
        strokeWidth={limbW}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
};

// 每排第一位蒙眼者被金围巾领路人亲手摘下眼罩的精确时刻（严格咬合原片 21.66s 配乐情绪鼓点）
const ROW_FIRST_WAKE: Record<number, number> = {
  6: 4.45, // 第6排（最前排）：金围巾 2.35s 自救后转身唤醒第一人
  5: 7.45, // 第5排：冷蓝围巾 3.72s 坠崖后，金围巾跨排截住领头者
  4: 10.95, // 第4排点燃
  3: 14.35, // 第3排点燃
  2: 17.55, // 第2排点燃（终章满屏星火燎原）
};

// 严格校准后的防碰撞队列运动学常量
const WALK_SPEED = 0.52; // 盲从者向右行进速度（列/秒）
const COL_GAP = 1.35; // 同排相邻两人间距（列）
const CHAIN_DT = 1.25; // 多米诺向左传火间隔（秒）
const REVERSE_SPEED = 0.18; // 觉醒后从容向左逆行速度（列/秒）

export const IP27_StickmanAwakening: React.FC<BlockProps> = ({ isPortrait }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;

  // 极其克制的电影慢拉远运镜：开场聚焦前排双主角，高潮舒展全景金色觉醒浪潮！
  const camScale = interpolate(t, [0, 7, 21.6], [1.055, 1.025, 1.0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const camShiftY = interpolate(t, [0, 21.6], [isPortrait ? -18 : -10, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // ==================== 2.5D 透视悬崖投影系统 ====================
  const NUM_ROWS = 7; // 0(远景暗雾排) .. 6(最前排特写)
  const CLIFF_COL = isPortrait ? 5.3 : 8.4; // 悬崖边缘所在列坐标
  const GOLD_EDGE_COL = CLIFF_COL - 0.28; // 金围巾站立守护悬崖边缘的精确列坐标
  const FIRST_WAKE_COL = CLIFF_COL - 0.76; // 每排第一位觉醒者与金围巾手触眼罩的精确相遇列坐标（间距 0.48 列 = 零穿模）

  const project = (rowFloat: number, colFloat: number): Point2D => {
    const rn = rowFloat / (NUM_ROWS - 1);
    const persp = rn >= 0 ? Math.pow(rn, 1.32) : rn * 0.55;

    const topY = isPortrait ? height * 0.13 : height * 0.15;
    const botY = isPortrait ? height * 0.715 : height * 0.785;
    const y = topY + persp * (botY - topY);

    // 悬崖右侧边缘自远及近略向左下斜切（2.5D 高空俯视立体感，与每排坠崖临界点严丝合缝）
    const cliffXFar = isPortrait ? width * 0.81 : width * 0.82;
    const cliffXNear = isPortrait ? width * 0.64 : width * 0.71;
    const cliffX = cliffXFar + persp * (cliffXNear - cliffXFar);

    const colSpacingFar = isPortrait ? 56 : 74;
    const colSpacingNear = isPortrait ? 130 : 138;
    const colSpacing = colSpacingFar + persp * (colSpacingNear - colSpacingFar);

    const x = cliffX - (CLIFF_COL - colFloat) * colSpacing;
    const scale = (isPortrait ? 0.42 : 0.48) + Math.max(0, persp) * (isPortrait ? 0.9 : 0.78);
    const depthAlpha = interpolate(rn, [0, 0.22, 1], [0.28, 0.76, 1.0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    return { x, y, scale, depthAlpha };
  };

  // 悬崖顶面、前侧断崖立面、以及右侧悬崖 3D 石层剖面（左侧无限延展至画面外暗夜地平线）
  const pTopLeft = project(-0.45, -24);
  const pTopRight = project(-0.45, CLIFF_COL + 0.18);
  const pBotRight = project(6.38, CLIFF_COL + 0.18);
  const pBotLeft = project(6.38, -24);

  const cliffPoly = `${pTopLeft.x.toFixed(1)},${pTopLeft.y.toFixed(1)} ${pTopRight.x.toFixed(1)},${pTopRight.y.toFixed(1)} ${pBotRight.x.toFixed(1)},${pBotRight.y.toFixed(1)} ${pBotLeft.x.toFixed(1)},${pBotLeft.y.toFixed(1)}`;
  const cliffFrontWall = `${pBotLeft.x.toFixed(1)},${pBotLeft.y.toFixed(1)} ${pBotRight.x.toFixed(1)},${pBotRight.y.toFixed(1)} ${pBotRight.x.toFixed(1)},${height + 60} ${pBotLeft.x.toFixed(1)},${height + 60}`;
  // 右侧悬崖峭壁薄层剖面（呈现深邃立体石崖厚度，右侧外围则是无尽漆黑深渊）
  const cliffRightLip = `${pBotRight.x.toFixed(1)},${pBotRight.y.toFixed(1)} ${pTopRight.x.toFixed(1)},${pTopRight.y.toFixed(1)} ${(pTopRight.x + 12).toFixed(1)},${(pTopRight.y + 42).toFixed(1)} ${(pBotRight.x + 24).toFixed(1)},${(pBotRight.y + 135).toFixed(1)} ${pBotRight.x.toFixed(1)},${height + 60}`;

  // ==================== 暖金围巾领路人精确运动轨迹 ====================
  const computeGoldLeader = () => {
    const tSelfPull = 2.35; // 悬崖半步停下扯眼罩
    const stopCol = GOLD_EDGE_COL;

    if (t < tSelfPull) {
      // 0..2.35s 戴红眼罩 + 飘扬暖金围巾随第 6 排走向悬崖半步！
      const col = stopCol - (tSelfPull - t) * WALK_SPEED;
      const p = project(6, col);
      return {
        ...p,
        facing: 1 as const,
        hasBlindfold: true,
        tone: 'blind' as const,
        action: 'walk' as const,
        actionProgress: 0,
        walkPhase: t * 6.4,
        awakenGlow: 0,
        showSelfRibbonAge: -1,
      };
    }

    if (t < 3.25) {
      // 2.35..3.25s 悬崖半步骤停，亲手扯下鲜红眼罩，暖金光芒骤然绽放！
      const prog = (t - tSelfPull) / 0.9;
      const pulled = prog > 0.42;
      const p = project(6, stopCol);
      return {
        ...p,
        facing: 1 as const,
        hasBlindfold: !pulled,
        tone: pulled ? ('gold-leader' as const) : ('blind' as const),
        action: 'self-pull' as const,
        actionProgress: prog,
        walkPhase: 0,
        awakenGlow: pulled ? Math.max(0, 1 - (prog - 0.42) / 0.58) : 0,
        showSelfRibbonAge: pulled ? t - (tSelfPull + 0.38) : -1,
      };
    }

    if (t < 3.92) {
      // 3.25..3.92s 转身面向身后即将坠崖的人群，准备迎救！
      const p = project(6, stopCol);
      return {
        ...p,
        facing: -1 as const,
        hasBlindfold: false,
        tone: 'gold-leader' as const,
        action: 'stop' as const,
        actionProgress: 0,
        walkPhase: 0,
        awakenGlow: 0,
        showSelfRibbonAge: t - (tSelfPull + 0.38),
      };
    }

    if (t < 4.92) {
      // 3.92..4.92s（峰值 4.45s）舒展右臂精准摘下 Row 6 身后第一人的红眼罩！
      const prog = (t - 3.92) / 1.0;
      const p = project(6, stopCol);
      return {
        ...p,
        facing: -1 as const,
        hasBlindfold: false,
        tone: 'gold-leader' as const,
        action: 'reach' as const,
        actionProgress: prog,
        walkPhase: 0,
        awakenGlow: 0,
        showSelfRibbonAge: t - (tSelfPull + 0.38),
      };
    }

    // 跨排奔袭序列：沿悬崖边一路向上截住 Row 5(7.45s) -> Row 4(10.95s) -> Row 3(14.35s) -> Row 2(17.55s)
    const climbs = [
      { fromRow: 6, toRow: 5, depart: 5.05, arrive: 6.9, wakeStart: 6.95, wakeEnd: 7.9 },
      { fromRow: 5, toRow: 4, depart: 8.05, arrive: 10.35, wakeStart: 10.45, wakeEnd: 11.4 },
      { fromRow: 4, toRow: 3, depart: 11.55, arrive: 13.75, wakeStart: 13.85, wakeEnd: 14.8 },
      { fromRow: 3, toRow: 2, depart: 14.95, arrive: 16.95, wakeStart: 17.05, wakeEnd: 18.0 },
    ];

    for (const c of climbs) {
      if (t < c.depart) {
        const p = project(c.fromRow, stopCol);
        return {
          ...p,
          facing: -1 as const,
          hasBlindfold: false,
          tone: 'gold-leader' as const,
          action: 'stop' as const,
          actionProgress: 0,
          walkPhase: 0,
          awakenGlow: 0,
          showSelfRibbonAge: -1,
        };
      }
      if (t < c.arrive) {
        const u = (t - c.depart) / (c.arrive - c.depart);
        const smooth = u * u * (3 - 2 * u);
        const curRow = c.fromRow + (c.toRow - c.fromRow) * smooth;
        const p = project(curRow, stopCol);
        return {
          ...p,
          facing: -1 as const,
          hasBlindfold: false,
          tone: 'gold-leader' as const,
          action: 'walk' as const,
          actionProgress: 0,
          walkPhase: t * 8.4,
          awakenGlow: 0,
          showSelfRibbonAge: -1,
        };
      }
      if (t < c.wakeStart) {
        const p = project(c.toRow, stopCol);
        return {
          ...p,
          facing: -1 as const,
          hasBlindfold: false,
          tone: 'gold-leader' as const,
          action: 'stop' as const,
          actionProgress: 0,
          walkPhase: 0,
          awakenGlow: 0,
          showSelfRibbonAge: -1,
        };
      }
      if (t < c.wakeEnd) {
        const prog = (t - c.wakeStart) / (c.wakeEnd - c.wakeStart);
        const p = project(c.toRow, stopCol);
        return {
          ...p,
          facing: -1 as const,
          hasBlindfold: false,
          tone: 'gold-leader' as const,
          action: 'reach' as const,
          actionProgress: prog,
          walkPhase: 0,
          awakenGlow: 0,
          showSelfRibbonAge: -1,
        };
      }
    }

    // 18.0s..21.66s 终章：金围巾领路人继续向远方黑暗深处迈进，永不停歇！
    const uEnd = Math.min(1, (t - 18.1) / 3.4);
    const finalRow = 2 - uEnd * 0.72;
    const pEnd = project(finalRow, stopCol);
    return {
      ...pEnd,
      facing: -1 as const,
      hasBlindfold: false,
      tone: 'gold-leader' as const,
      action: uEnd < 0.92 ? ('walk' as const) : ('stop' as const),
      actionProgress: 0,
      walkPhase: t * 6.8,
      awakenGlow: 0,
      showSelfRibbonAge: -1,
    };
  };

  const goldLeader = computeGoldLeader();

  // ==================== 构造全员 7 排火柴人队列与爆发特效 ====================
  const renderables: Array<{ sortY: number; node: React.ReactNode }> = [];
  const effects: React.ReactNode[] = [];

  if (goldLeader.showSelfRibbonAge >= 0) {
    effects.push(
      <FallingRibbon
        key="gold-self-ribbon"
        x={goldLeader.x + 12 * goldLeader.scale}
        y={goldLeader.y - 86 * goldLeader.scale}
        scale={goldLeader.scale}
        age={goldLeader.showSelfRibbonAge}
        dir={1}
      />
    );
    effects.push(
      <AwakenBurst
        key="gold-self-burst"
        x={goldLeader.x}
        y={goldLeader.y}
        scale={goldLeader.scale}
        age={goldLeader.showSelfRibbonAge}
      />
    );
  }

  renderables.push({
    sortY: goldLeader.y + 4,
    node: (
      <StickmanFigure
        key="gold-leader"
        x={goldLeader.x}
        y={goldLeader.y}
        scale={goldLeader.scale}
        facing={goldLeader.facing}
        walkPhase={goldLeader.walkPhase}
        hasBlindfold={goldLeader.hasBlindfold}
        scarf="gold"
        tone={goldLeader.tone}
        action={goldLeader.action}
        actionProgress={goldLeader.actionProgress}
        depthAlpha={goldLeader.depthAlpha}
        awakenGlow={goldLeader.awakenGlow}
        t={t}
      />
    ),
  });

  // 逐排生成全部盲从队列 / 冷蓝独醒对照者 / 精确无碰撞多米诺觉醒浪潮
  for (let row = 0; row < NUM_ROWS; row++) {
    const firstWake = ROW_FIRST_WAKE[row]; // Row 0、Row 1 为 undefined（始终盲从坠渊，形成终极对照）
    const col0Rank0 =
      firstWake !== undefined
        ? FIRST_WAKE_COL - firstWake * WALK_SPEED
        : CLIFF_COL - 0.5 - ((row * 0.47) % 1.0);

    // k < 0: 领先于 rank 0、将在金围巾抵达前坠崖的人；k >= 0: 被精准唤醒并多米诺逆行的人
    const kMin = firstWake !== undefined ? -10 : -14;
    const kMax = 14;

    for (let k = kMin; k <= kMax; k++) {
      // 第 6 排的 k = -1 位置由金围巾领路人本人占据
      if (row === 6 && k === -1) continue;

      const col0 = col0Rank0 - k * COL_GAP;
      const rawCol = col0 + t * WALK_SPEED;

      // 核心对照角色：第 5 排 k = -2 为「冷蓝围巾清醒者」（无眼罩看清深渊，却麻木随波逐流，3.72s 坠崖！）
      const isBlueAwake = row === 5 && k === -2;

      const awakenAt = firstWake !== undefined && k >= 0 ? firstWake + k * CHAIN_DT : null;

      if (awakenAt === null || t < awakenAt) {
        // 尚未觉醒（或冷蓝围巾独醒坠渊者、或上方未触及远景排）
        if (rawCol < -4.2) continue;

        if (rawCol <= CLIFF_COL) {
          const p = project(row, rawCol);
          renderables.push({
            sortY: p.y,
            node: (
              <StickmanFigure
                key={`r${row}-k${k}`}
                x={p.x}
                y={p.y}
                scale={p.scale}
                facing={1}
                walkPhase={t * 6.2 + row * 1.4 + k * 0.85}
                hasBlindfold={!isBlueAwake}
                scarf={isBlueAwake ? 'blue' : 'none'}
                tone={isBlueAwake ? 'blue-awake' : 'blind'}
                action="walk"
                actionProgress={0}
                depthAlpha={p.depthAlpha}
                t={t}
              />
            ),
          });
        } else {
          // 踏空坠落漆黑深渊！
          const fallSec = (rawCol - CLIFF_COL) / WALK_SPEED;
          if (fallSec > 2.4) continue;
          const edgeP = project(row, CLIFF_COL + 0.14);
          const fallX = edgeP.x + fallSec * 98 * edgeP.scale;
          const fallY = edgeP.y + fallSec * fallSec * 315 * edgeP.scale + fallSec * 24 * edgeP.scale;
          const fallRot = fallSec * (160 + (Math.abs(k) % 3) * 32);
          const fallAlpha =
            edgeP.depthAlpha *
            interpolate(fallSec, [0, 0.95, 2.3], [1, 0.8, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
          renderables.push({
            sortY: edgeP.y - 2,
            node: (
              <StickmanFigure
                key={`r${row}-k${k}-fall`}
                x={fallX}
                y={fallY}
                scale={edgeP.scale}
                facing={1}
                walkPhase={0}
                hasBlindfold={!isBlueAwake}
                scarf={isBlueAwake ? 'blue' : 'none'}
                tone={isBlueAwake ? 'blue-awake' : 'blind'}
                action="fall"
                actionProgress={0}
                fallAngleDeg={fallRot}
                depthAlpha={fallAlpha}
                t={t}
              />
            ),
          });
        }
      } else {
        // 已觉醒！暖金光爆发 → 停步惊愕转身 → 迈步 0.22 列伸手精准摘下身后下一人眼罩 → 整齐逆行离开悬崖！
        const age = t - awakenAt;
        const wakeCol = col0 + awakenAt * WALK_SPEED;

        if (age <= 1.85) {
          const wp = project(row, wakeCol);
          effects.push(
            <FallingRibbon
              key={`rib-${row}-${k}`}
              x={wp.x - 6 * wp.scale}
              y={wp.y - 86 * wp.scale}
              scale={wp.scale}
              age={age}
              dir={-1}
            />
          );
          effects.push(
            <AwakenBurst key={`bst-${row}-${k}`} x={wp.x} y={wp.y} scale={wp.scale} age={age} />
          );
        }

        let curCol = wakeCol;
        let act: 'stop' | 'reach' | 'walk' = 'stop';
        let actProg = 0;

        if (age < 0.36) {
          act = 'stop';
        } else if (age < 0.72) {
          // 短促向前走 0.22 列迎向身后蒙眼者
          const u = (age - 0.36) / 0.36;
          curCol = wakeCol - u * 0.22;
          act = 'walk';
        } else if (age < 1.48) {
          // 精准伸手摘下 k+1 的红眼罩（t = awakenAt + 1.25s 时到达最大伸展！）
          curCol = wakeCol - 0.22;
          act = 'reach';
          actProg = (age - 0.72) / 0.76;
        } else {
          // 稳定从容地向左逆行远离深渊，与前后觉醒者永远保持 0.48 列清晰间距！
          const walkAge = age - 1.48;
          curCol = wakeCol - 0.22 - walkAge * REVERSE_SPEED;
          act = 'walk';
        }

        if (curCol < -4.0) continue;
        const p = project(row, curCol);
        renderables.push({
          sortY: p.y + 1,
          node: (
            <StickmanFigure
              key={`r${row}-k${k}-awake`}
              x={p.x}
              y={p.y}
              scale={p.scale}
              facing={-1}
              walkPhase={t * 5.6 + row * 1.1 + k * 0.7}
              hasBlindfold={false}
              scarf="none"
              tone="awakened"
              action={act}
              actionProgress={actProg}
              depthAlpha={p.depthAlpha}
              awakenGlow={Math.max(0, 1 - age / 0.95)}
              t={t}
            />
          ),
        });
      }
    }
  }

  // 按屏幕 Y 坐标严格由远及近排序
  renderables.sort((a, b) => a.sortY - b.sortY);

  // 随金色浪潮蔓延，左下暖光缓慢亮起 + 漂浮金色微尘
  const warmProgress = interpolate(t, [2.4, 8, 15.5, 21], [0, 0.3, 0.72, 1.0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const mistShift = Math.sin(t * 0.55) * 24;

  // 18 颗缓慢升腾的金色觉醒微尘
  const embers = Array.from({ length: 18 }, (_, i) => {
    const seedX = ((i * 197 + 43) % 100) / 100;
    const baseY = 0.22 + ((i * 73 + 19) % 58) / 100;
    const rise = ((t * (0.022 + (i % 4) * 0.008) + i * 0.13) % 0.55);
    const ex = width * (0.04 + seedX * 0.66) + Math.sin(t * 1.4 + i) * 14;
    const ey = height * (baseY - rise * 0.45);
    const er = 1.6 + (i % 3) * 1.1;
    const eop = warmProgress * (0.28 + 0.42 * Math.sin(t * 2.5 + i * 1.7) ** 2);
    return { ex, ey, er, eop, key: i };
  });

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(155deg, #03060C 0%, #09111E 48%, #04070E 100%)',
        overflow: 'hidden',
      }}
    >
      {/* 1. 深渊冷幽迷雾 */}
      <div
        style={{
          position: 'absolute',
          top: -80 + mistShift,
          right: -120,
          width: isPortrait ? 780 : 1020,
          height: isPortrait ? 1120 : 900,
          background:
            'radial-gradient(ellipse at center, rgba(56, 98, 148, 0.26) 0%, rgba(15, 23, 42, 0.09) 52%, transparent 74%)',
        }}
      />

      {/* 2. 随觉醒浪潮渐起的暖金微光氛围层 */}
      <div
        style={{
          position: 'absolute',
          bottom: isPortrait ? height * 0.18 : height * 0.08,
          left: isPortrait ? width * 0.02 : width * 0.1,
          width: isPortrait ? 760 : 1020,
          height: isPortrait ? 680 : 660,
          background:
            'radial-gradient(circle, rgba(251, 191, 36, 0.22) 0%, rgba(245, 158, 11, 0.06) 48%, transparent 72%)',
          opacity: warmProgress,
        }}
      />

      {/* 3. 核心 2.5D 暗夜悬崖与全员火柴人矢量舞台（附克制电影缓拉镜头） */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          position: 'absolute',
          inset: 0,
          transform: `translateY(${camShiftY.toFixed(1)}px) scale(${camScale.toFixed(4)})`,
          transformOrigin: isPortrait ? '56% 52%' : '54% 55%',
        }}
      >
        <defs>
          <linearGradient id="cliffTopGrad" x1="0%" y1="0%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="#070C15" />
            <stop offset="52%" stopColor="#142033" />
            <stop offset="100%" stopColor="#24344D" />
          </linearGradient>
          <linearGradient id="cliffWallGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0E1728" />
            <stop offset="38%" stopColor="#060A13" />
            <stop offset="100%" stopColor="#020306" />
          </linearGradient>
          <linearGradient id="cliffRightWallGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#121D30" stopOpacity="0.88" />
            <stop offset="55%" stopColor="#070B14" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#020408" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="goldGlowGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.46" />
            <stop offset="42%" stopColor="#FBBF24" stopOpacity="0.20" />
            <stop offset="75%" stopColor="#F59E0B" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="leaderGlowGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.62" />
            <stop offset="38%" stopColor="#FBBF24" stopOpacity="0.28" />
            <stop offset="72%" stopColor="#F59E0B" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="blueGlowGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.48" />
            <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="abyssEdgeGlow" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(148,163,184,0.16)" />
            <stop offset="55%" stopColor="rgba(203,213,225,0.62)" />
            <stop offset="100%" stopColor="rgba(241,245,249,0.88)" />
          </linearGradient>
          <linearGradient id="topFogMask" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#03060C" stopOpacity="0.96" />
            <stop offset="20%" stopColor="#050912" stopOpacity="0.52" />
            <stop offset="40%" stopColor="#050912" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* 右侧悬崖峭壁石层阴影 + 前侧断崖立面 */}
        <polygon points={cliffRightLip} fill="url(#cliffRightWallGrad)" />
        <polygon points={cliffFrontWall} fill="url(#cliffWallGrad)" />
        <line
          x1={pBotRight.x - 16}
          y1={pBotRight.y + 8}
          x2={pBotRight.x - 34}
          y2={pBotRight.y + 220}
          stroke="rgba(148,163,184,0.09)"
          strokeWidth={2}
        />
        <line
          x1={pBotRight.x * 0.42}
          y1={pBotRight.y + 6}
          x2={pBotRight.x * 0.39}
          y2={pBotRight.y + 180}
          stroke="rgba(148,163,184,0.07)"
          strokeWidth={1.6}
        />

        {/* 2.5D 悬崖平台表面 */}
        <polygon points={cliffPoly} fill="url(#cliffTopGrad)" />

        {/* 悬崖右侧锐利石崖边缘线 + 底部平台前沿线 */}
        <line
          x1={pTopRight.x}
          y1={pTopRight.y}
          x2={pBotRight.x}
          y2={pBotRight.y}
          stroke="url(#abyssEdgeGlow)"
          strokeWidth={3.2}
        />
        <line
          x1={pBotLeft.x}
          y1={pBotLeft.y}
          x2={pBotRight.x}
          y2={pBotRight.y}
          stroke="rgba(148, 163, 184, 0.34)"
          strokeWidth={2}
        />

        {/* 全员 7 排火柴人队列 + 坠落深渊人群 + 冷蓝/暖金双主角 */}
        {renderables.map((r) => r.node)}

        {/* 觉醒瞬间飘落红丝带与金色星火爆发层 */}
        {effects}

        {/* 缓慢升腾的金色觉醒微尘 */}
        {warmProgress > 0.05 &&
          embers.map((e) => (
            <circle key={e.key} cx={e.ex} cy={e.ey} r={e.er} fill="#FDE68A" opacity={e.eop} />
          ))}

        {/* 远端深空大气消隐迷雾 */}
        <rect x={0} y={0} width={width} height={height * 0.42} fill="url(#topFogMask)" />
      </svg>

      {/* 4. 电影暗角 Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse at 50% 48%, transparent 56%, rgba(2, 4, 10, 0.72) 100%)',
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};
