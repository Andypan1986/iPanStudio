import React from 'react';
import { Composition, Still } from 'remotion';
import { VideoComposition } from './VideoComposition';
import { CoverRenderer } from './covers/CoverRenderer';
import { ASPECT_PRESETS, CoverConfig, StoryboardData } from './types/storyboard';

export const DEFAULT_DEMO_STORYBOARD: StoryboardData = {
  projectId: 'demo-welcome',
  title: 'iPanStudio 全平台一键出片演示',
  brandName: 'iPanStudio',
  episodeTag: 'EP.01',
  theme: 'obsidian-cyber',
  aspect: '9:16',
  fps: 60,
  totalDurationSec: 24,
  captionStyle: 'pill',
  avatar: {
    enabled: true,
    bustUrl: '/brand/ip_bust.png',
    avatarUrl: '/brand/ip_avatar.png',
    fullUrl: '/brand/ip_full.png',
    name: 'iPan AI',
  },
  scenes: [
    {
      id: 's1',
      block: 'IP01_HeroTitle',
      kicker: '01 / 成果前置',
      title: '扔一段口播 一键出大片',
      subtitle: 'iPanStudio 全平台 60fps AI 自动剪辑工作台',
      narration: '你现在看到的这条60fps电影级视频，只需要扔进一段口播，就能全自动克隆声音、配字幕、直接成片！',
      startSec: 0,
      durationSec: 4.5,
      emotion: 'welcome',
      bullets: ['60fps 代码动效', '专属声音克隆', '全平台画幅自适应'],
    },
    {
      id: 's2',
      block: 'IP03_FlowPipeline',
      kicker: '02 / 全自动管线',
      title: '后台自动跑完 4 大核心工序',
      narration: '从全网爆款拆解、文本发音防错清洗，到声音克隆配音与代码级动效合成，全程无需来回复制粘贴。',
      startSec: 4.5,
      durationSec: 4.5,
      themeOverride: 'mist-editorial',
      emotion: 'explain',
      bullets: ['01 爆款拆解分镜', '02 克隆配音字幕', '03 60fps代码动效', '04 QA质检出片'],
    },
    {
      id: 's3',
      block: 'IP05_AudioSpectrum',
      kicker: '03 / 声纹实验室',
      title: '克隆你的声音 · 响度对齐 -16 LUFS',
      narration: '前置发音清洗彻底杜绝版本号念错，人声统一对齐负十六 LUFS，角落3D形象还能跟着真实音量张嘴解说！',
      startSec: 9,
      durationSec: 5.0,
      themeOverride: 'obsidian-cyber',
      emotion: 'focus',
      bullets: ['声纹还原 | 零样本克隆', '响度标准 | -16.0 LUFS', '发音护城河 | 0 错读'],
    },
    {
      id: 's4',
      block: 'IP14_ChecklistQA',
      kicker: '04 / 全面质检',
      title: '出片前自动跑完 6 项硬核 QA',
      narration: '成片前自动校验音画同步、违禁词、抠图白边与全平台安全区，同步导出统一风格的大字艺术封面！',
      startSec: 14,
      durationSec: 5.0,
      themeOverride: 'emerald-matrix',
      emotion: 'approve',
      bullets: ['音画同步毫秒校准 · PASS', '广播级 -16 LUFS 响度 · PASS', 'IP 抠图零白边检测 · PASS', '三端 2K 大字艺术封面 · PASS'],
    },
    {
      id: 's5',
      block: 'IP16_OutroCTA',
      kicker: '05 / 开源共创',
      title: 'iPanStudio 现已开源就绪',
      subtitle: '点赞收藏 · 打造你的超级 AI 个人频道',
      narration: '这就是为你打造的 iPanStudio 超级视频工作台，记得点赞收藏，下一条爆款现在就开始！',
      startSec: 19,
      durationSec: 5.0,
      themeOverride: 'gold-noir',
      emotion: 'laugh',
    },
  ],
  subtitles: [
    { text: '扔进一段口播 全自动 60fps 出大片', start: 0, end: 4.3, keywords: ['60fps', '全自动'] },
    { text: '后台自动跑完 4 大核心剪辑工序', start: 4.5, end: 8.8, keywords: ['4', '自动'] },
    { text: '克隆你的声音 对齐 -16 LUFS 响度', start: 9.0, end: 13.8, keywords: ['克隆', '-16 LUFS'] },
    { text: '全自动 6 项硬核 QA 质检直接验收', start: 14.0, end: 18.8, keywords: ['QA', '全自动'] },
    { text: '点赞收藏 iPanStudio 开启爆款之路', start: 19.0, end: 23.8, keywords: ['iPanStudio', '爆款'] },
  ],
};

export const DEFAULT_COVER_CONFIG: CoverConfig = {
  template: 'C01_ImpactBold',
  theme: 'obsidian-cyber',
  aspect: '16:9',
  episodeTag: 'EP.01',
  badge: 'AI 全自动工作台 · 开源',
  headlineTop: '扔一段口播',
  headlineFocus: '一键出爆款大片',
  headlineBottom: '声音克隆 · 60fps 动效 · 自动配字幕',
  subTags: ['60FPS 电影质感', '全平台画幅', 'GitHub 开源'],
  showAvatar: true,
  avatarUrl: '/brand/ip_bust.png',
  avatarScale: 1.0,
  brandName: 'iPanStudio',
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="iPanVideo"
        component={VideoComposition}
        durationInFrames={DEFAULT_DEMO_STORYBOARD.totalDurationSec * DEFAULT_DEMO_STORYBOARD.fps}
        fps={DEFAULT_DEMO_STORYBOARD.fps}
        width={1080}
        height={1920}
        defaultProps={{ storyboard: DEFAULT_DEMO_STORYBOARD }}
        calculateMetadata={({ props }) => {
          const sb = props.storyboard || DEFAULT_DEMO_STORYBOARD;
          const preset = ASPECT_PRESETS[sb.aspect] || ASPECT_PRESETS['9:16'];
          const fps = sb.fps || 60;
          const totalSec =
            sb.totalDurationSec ||
            sb.scenes.reduce((acc, s) => acc + (s.durationSec || 4), 0) ||
            15;
          return {
            width: preset.width,
            height: preset.height,
            fps,
            durationInFrames: Math.max(60, Math.ceil(totalSec * fps)),
          };
        }}
      />

      <Still
        id="iPanCover"
        component={CoverRenderer}
        width={1920}
        height={1080}
        defaultProps={{ config: DEFAULT_COVER_CONFIG }}
        calculateMetadata={({ props }) => {
          const cfg = props.config || DEFAULT_COVER_CONFIG;
          const preset = ASPECT_PRESETS[cfg.aspect] || ASPECT_PRESETS['16:9'];
          return {
            width: preset.width,
            height: preset.height,
          };
        }}
      />
    </>
  );
};
