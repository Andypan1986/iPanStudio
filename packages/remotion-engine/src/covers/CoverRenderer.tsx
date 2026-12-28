import React from 'react';
import { Img } from 'remotion';
import { CoverConfig } from '../types/storyboard';
import { FONT_STACK_BODY, FONT_STACK_DISPLAY, FONT_STACK_MONO, STUDIO_THEMES } from '../themes/presets';

export const CoverRenderer: React.FC<{ config: CoverConfig }> = ({ config }) => {
  const theme = STUDIO_THEMES[config.theme] || STUDIO_THEMES['obsidian-cyber'];
  const isPortrait = config.aspect === '9:16' || config.aspect === '3:4';
  const isSquare = config.aspect === '1:1';
  const avatarScale = config.avatarScale ?? 1;

  // 针对不同模板强化爆款视觉层次
  const isEditorial = config.template === 'C02_AppleEditorial';
  const isVersus = config.template === 'C04_VersusConflict';
  const isPoster = config.template === 'C05_HeadlinePoster';
  const isSeries = config.template === 'C06_SeriesColumn';
  const isCyber = config.template === 'C03_CyberHud';

  const bigFontSize = isPortrait
    ? Math.min(110, Math.floor(880 / Math.max(4, config.headlineTop.length)))
    : isSquare
      ? 98
      : Math.min(126, Math.floor(1080 / Math.max(4, config.headlineTop.length)));
  const focusFontSize = isPortrait
    ? Math.min(120, Math.floor(840 / Math.max(4, config.headlineFocus.length)))
    : isSquare
      ? Math.min(108, Math.floor(820 / Math.max(4, config.headlineFocus.length)))
      : Math.min(142, Math.floor(1060 / Math.max(4, config.headlineFocus.length)));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: theme.bgBase,
        fontFamily: FONT_STACK_DISPLAY,
      }}
    >
      {/* 主视觉底图与氛围光 */}
      <div style={{ position: 'absolute', inset: 0, background: theme.bgGradient }} />

      {/* 可选高清电影剧照背景（如火柴人高潮剧照海报封面） */}
      {config.backgroundImageUrl && (
        <>
          <Img
            src={config.backgroundImageUrl}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: 0.88,
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: isPortrait
                ? 'linear-gradient(180deg, rgba(3,6,12,0.82) 0%, rgba(3,6,12,0.22) 38%, rgba(3,6,12,0.30) 68%, rgba(3,6,12,0.90) 100%)'
                : 'linear-gradient(95deg, rgba(3,6,12,0.90) 0%, rgba(3,6,12,0.56) 46%, rgba(3,6,12,0.14) 100%)',
            }}
          />
        </>
      )}

      {/* 撞色冲突斜切底块（C04 专用） */}
      {isVersus && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `linear-gradient(112deg, rgba(244,63,94,0.30) 0%, rgba(244,63,94,0.08) 48%, rgba(56,189,248,0.12) 52%, rgba(56,189,248,0.34) 100%)`,
          }}
        />
      )}

      {/* 网格与高定暗纹 */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `linear-gradient(${theme.gridColor} 1.5px, transparent 1.5px), linear-gradient(90deg, ${theme.gridColor} 1.5px, transparent 1.5px)`,
          backgroundSize: '54px 54px',
        }}
      />

      {/* 背后超巨型暗印品牌字（破框景深核心秘诀！） */}
      <div
        style={{
          position: 'absolute',
          top: isPortrait ? '12%' : '6%',
          left: -20,
          right: -20,
          fontSize: isPortrait ? 230 : 300,
          fontWeight: 900,
          letterSpacing: -6,
          lineHeight: 0.9,
          color: theme.textPrimary,
          opacity: theme.isDark ? 0.05 : 0.055,
          whiteSpace: 'nowrap',
          userSelect: 'none',
        }}
      >
        {config.brandName.toUpperCase()} STUDIO
      </div>

      {/* 强背光光环（托起 3D IP 人物立体感） */}
      <div
        style={{
          position: 'absolute',
          right: isPortrait ? '-10%' : '-2%',
          bottom: isPortrait ? '-6%' : '-12%',
          width: isPortrait ? 860 : 940,
          height: isPortrait ? 860 : 940,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${theme.glowPrimary} 0%, ${theme.glowSecondary} 45%, transparent 72%)`,
          filter: 'blur(70px)',
          opacity: 0.85,
        }}
      />

      {/* C06 系列专栏顶部品牌统一色带（主页九宫格刷屏高级整齐） */}
      {isSeries && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: isPortrait ? 110 : 92,
            background: theme.accent,
            color: theme.accentText,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 56px',
            zIndex: 30,
          }}
        >
          <span style={{ fontFamily: FONT_STACK_MONO, fontSize: 34, fontWeight: 900, letterSpacing: 3 }}>
            {config.brandName.toUpperCase()} · SERIES
          </span>
          <span style={{ fontFamily: FONT_STACK_MONO, fontSize: 38, fontWeight: 900 }}>
            {config.episodeTag}
          </span>
        </div>
      )}

      {/* 3D IP 透明底人物（位于中景层，与大字形成破框景深！竖版精确避让大字绝不挡脸） */}
      {config.showAvatar && config.avatarUrl && (
        <div
          style={{
            position: 'absolute',
            right: isPortrait ? -10 : 28,
            bottom: 0,
            height: config.aspect === '3:4' ? '53%' : config.aspect === '9:16' ? '55%' : '94%',
            width: isPortrait ? '64%' : '45%',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'flex-end',
            zIndex: 15,
            pointerEvents: 'none',
          }}
        >
          <Img
            src={config.avatarUrl}
            style={{
              height: `${100 * avatarScale}%`,
              width: 'auto',
              maxWidth: '100%',
              objectFit: 'contain',
              objectPosition: 'bottom right',
              filter: theme.isDark
                ? `drop-shadow(-14px 10px 42px rgba(0,0,0,0.75)) drop-shadow(0 0 36px ${theme.glowPrimary})`
                : 'drop-shadow(-12px 16px 36px rgba(15,23,42,0.28))',
            }}
          />
        </div>
      )}

      {/* 主文案排版层（艺术大字核心区域） */}
      <div
        style={{
          position: 'relative',
          zIndex: 25,
          width: isPortrait ? '100%' : config.showAvatar ? '66%' : '100%',
          height: '100%',
          padding: isSeries
            ? isPortrait
              ? '160px 56px 90px'
              : '132px 74px 66px'
            : isPortrait
              ? '96px 56px 90px'
              : '72px 74px 66px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: isPortrait ? 'flex-start' : 'space-between',
          gap: isPortrait ? 34 : 20,
        }}
      >
        {/* 顶部期号 + 胶囊角标 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          <div
            style={{
              padding: '12px 26px',
              borderRadius: 14,
              background: theme.accent,
              color: theme.accentText,
              fontFamily: FONT_STACK_MONO,
              fontSize: 30,
              fontWeight: 900,
              letterSpacing: 2,
              boxShadow: `0 10px 28px ${theme.glowPrimary}`,
            }}
          >
            {config.episodeTag}
          </div>
          <div
            style={{
              padding: '12px 26px',
              borderRadius: 14,
              background: theme.surfaceElevated,
              border: `2px solid ${theme.borderStrong}`,
              color: theme.textPrimary,
              fontFamily: FONT_STACK_BODY,
              fontSize: 30,
              fontWeight: 800,
            }}
          >
            {config.badge}
          </div>
        </div>

        {/* 核心艺术大字三行阶梯构图 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: isPortrait ? 18 : 0 }}>
          {/* 第1行主标 */}
          <div
            style={{
              fontSize: bigFontSize,
              fontWeight: 900,
              lineHeight: 1.06,
              letterSpacing: -2,
              color: theme.textPrimary,
              textShadow: theme.isDark ? '0 8px 28px rgba(0,0,0,0.8)' : 'none',
            }}
          >
            {config.headlineTop}
          </div>

          {/* 第2行超大焦点撞色大字 */}
          <div style={{ display: 'inline-flex', alignSelf: 'flex-start', position: 'relative' }}>
            <div
              style={{
                padding: isEditorial ? '6px 0' : '14px 32px',
                borderRadius: isEditorial ? 0 : 22,
                background: isEditorial
                  ? 'transparent'
                  : `linear-gradient(105deg, ${theme.highlightBg}, ${theme.accentSecondary})`,
                borderBottom: isEditorial ? `12px solid ${theme.accent}` : 'none',
                color: isEditorial ? theme.accent : theme.highlightText,
                fontSize: focusFontSize,
                fontWeight: 900,
                lineHeight: 1.08,
                letterSpacing: -2,
                whiteSpace: 'nowrap',
                transform: isPoster ? 'rotate(-2deg)' : 'none',
                boxShadow: isEditorial ? 'none' : `0 20px 52px ${theme.glowSecondary}`,
              }}
            >
              {config.headlineFocus}
            </div>
          </div>

          {/* 第3行副标冲击 */}
          <div
            style={{
              marginTop: 8,
              fontSize: isPortrait ? 44 : 50,
              fontWeight: 800,
              lineHeight: 1.28,
              color: theme.textSecondary,
              maxWidth: isPortrait ? '96%' : '92%',
              textShadow: theme.isDark ? '0 4px 18px rgba(0,0,0,0.75)' : 'none',
            }}
          >
            {config.headlineBottom}
          </div>
        </div>

        {/* 底部卖点标签 / 赛博 HUD 仪表 */}
        <div
          style={{
            display: 'flex',
            flexDirection: isPortrait ? 'column' : 'row',
            alignItems: isPortrait ? 'flex-start' : 'center',
            flexWrap: 'wrap',
            gap: 14,
            marginTop: isPortrait ? 'auto' : 0,
            maxWidth: isPortrait ? '48%' : '100%',
          }}
        >
          {(config.subTags || ['60FPS', '声音克隆', '全自动出片']).slice(0, 3).map((tag, idx) => (
            <div
              key={idx}
              style={{
                padding: isCyber ? '14px 26px' : '12px 24px',
                borderRadius: isCyber ? 14 : 99,
                background: theme.surfaceElevated,
                border: `2px solid ${idx === 0 ? theme.accent : theme.borderStrong}`,
                color: idx === 0 ? theme.accent : theme.textPrimary,
                fontFamily: isCyber ? FONT_STACK_MONO : FONT_STACK_BODY,
                fontSize: 28,
                fontWeight: 800,
                boxShadow: '0 10px 26px rgba(0,0,0,0.28)',
              }}
            >
              {isCyber ? `▸ ${tag}` : tag}
            </div>
          ))}
        </div>
      </div>

      {/* C05 悬念海报倾斜爆款贴纸印章（电影剧照海报模式自动隐藏以保持高级电影感） */}
      {isPoster && !config.backgroundImageUrl && (
        <div
          style={{
            position: 'absolute',
            top: isPortrait ? 86 : 62,
            right: isPortrait ? 46 : 62,
            padding: '14px 30px',
            borderRadius: 16,
            background: '#F43F5E',
            color: '#FFFFFF',
            fontSize: 34,
            fontWeight: 900,
            transform: 'rotate(9deg)',
            boxShadow: '0 14px 36px rgba(244,63,94,0.55)',
            border: '3px solid #FACC15',
            zIndex: 35,
          }}
        >
          干货必看 🔥
        </div>
      )}

      {/* C04 VS 巨型徽章 */}
      {isVersus && (
        <div
          style={{
            position: 'absolute',
            right: isPortrait ? 52 : '40%',
            top: isPortrait ? '44%' : '42%',
            width: 124,
            height: 124,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #F43F5E, #F59E0B)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: FONT_STACK_MONO,
            fontSize: 52,
            fontWeight: 900,
            border: '6px solid #fff',
            boxShadow: '0 18px 46px rgba(0,0,0,0.55)',
            zIndex: 35,
          }}
        >
          VS
        </div>
      )}
    </div>
  );
};
