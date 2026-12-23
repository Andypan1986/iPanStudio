export type AspectRatioKey = '9:16' | '16:9' | '3:4' | '1:1';

export type ThemeId =
  | 'obsidian-cyber'
  | 'mist-editorial'
  | 'apple-whiteboard'
  | 'gold-noir'
  | 'crimson-viral'
  | 'blueprint-lab'
  | 'warm-paper'
  | 'emerald-matrix';

export type MotionBlockId =
  | 'IP01_HeroTitle'
  | 'IP02_MythStrike'
  | 'IP03_FlowPipeline'
  | 'IP04_CompareDeck'
  | 'IP05_AudioSpectrum'
  | 'IP06_KpiMetrics'
  | 'IP07_StepCards'
  | 'IP08_BeforeAfter'
  | 'IP09_CodeTerminal'
  | 'IP10_ScreenFocus'
  | 'IP11_PaperNote'
  | 'IP12_QuoteImpact'
  | 'IP13_ChartBars'
  | 'IP14_ChecklistQA'
  | 'IP15_SplitShowcase'
  | 'IP16_OutroCTA';

export type CoverTemplateId =
  | 'C01_ImpactBold'
  | 'C02_AppleEditorial'
  | 'C03_CyberHud'
  | 'C04_VersusConflict'
  | 'C05_HeadlinePoster'
  | 'C06_SeriesColumn';

export type AvatarEmotion =
  | 'welcome'
  | 'explain'
  | 'think'
  | 'amazed'
  | 'laugh'
  | 'focus'
  | 'approve';

export interface SceneItem {
  id: string;
  block: MotionBlockId;
  kicker: string;
  title: string;
  subtitle?: string;
  highlightWord?: string;
  narration: string;
  startSec: number;
  durationSec: number;
  themeOverride?: ThemeId;
  emotion?: AvatarEmotion;
  bullets?: string[];
  metrics?: Array<{ label: string; value: string; delta?: string; highlight?: boolean }>;
  compare?: {
    leftTitle: string;
    leftTag?: string;
    leftPoints: string[];
    rightTitle: string;
    rightTag?: string;
    rightPoints: string[];
  };
  codeLines?: string[];
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  focusPoint?: { x: number; y: number; zoom: number; label?: string };
  showAvatar?: boolean;
}

export interface SubtitleWord {
  text: string;
  start: number;
  end: number;
}

export interface SubtitleItem {
  text: string;
  start: number;
  end: number;
  keywords?: string[];
  words?: SubtitleWord[];
}

export interface CoverConfig {
  template: CoverTemplateId;
  theme: ThemeId;
  aspect: AspectRatioKey;
  episodeTag: string;
  badge: string;
  headlineTop: string;
  headlineFocus: string;
  headlineBottom: string;
  subTags: string[];
  showAvatar: boolean;
  avatarUrl?: string;
  avatarScale?: number;
  brandName: string;
}

export interface StoryboardData {
  projectId: string;
  title: string;
  brandName: string;
  episodeTag: string;
  theme: ThemeId;
  aspect: AspectRatioKey;
  fps: number;
  totalDurationSec: number;
  showSafeZone?: boolean;
  captionStyle?: 'pill' | 'cinematic' | 'bold-stroke';
  avatar?: {
    enabled: boolean;
    bustUrl: string;
    avatarUrl: string;
    fullUrl?: string;
    turnaroundUrl?: string;
    mouthFrames?: [string, string, string, string];
    expressions?: Record<string, string>;
    name: string;
  };
  audio?: {
    masterUrl?: string;
    masterPath?: string;
    bgmPath?: string;
    bgmName?: string;
    rmsUrl?: string;
    rmsData?: number[];
    mouthData?: number[];
    mouthOpenData?: number[];
    prosodyData?: number[];
    lufs?: number;
    engine?: string;
  };
  scenes: SceneItem[];
  subtitles: SubtitleItem[];
  cover?: CoverConfig;
}

export const ASPECT_PRESETS: Record<
  AspectRatioKey,
  { width: number; height: number; label: string; platforms: string }
> = {
  '9:16': {
    width: 1080,
    height: 1920,
    label: '9:16 竖屏旗舰',
    platforms: '抖音 · 视频号 · 小红书 · 快手 · Shorts',
  },
  '16:9': {
    width: 1920,
    height: 1080,
    label: '16:9 横屏电影',
    platforms: 'B站 · YouTube · 西瓜视频',
  },
  '3:4': {
    width: 1080,
    height: 1440,
    label: '3:4 图文竖卡',
    platforms: '小红书首图 · 抖音主页封面',
  },
  '1:1': {
    width: 1080,
    height: 1080,
    label: '1:1 信息流方屏',
    platforms: '公众号视频 · 社交动态',
  },
};

export interface BlockMeta {
  id: MotionBlockId;
  code: string;
  name: string;
  category: string;
  description: string;
}

export const MOTION_BLOCK_CATALOG: BlockMeta[] = [
  { id: 'IP01_HeroTitle', code: 'IP01', name: '震撼大字开场', category: '开场钩子', description: '发光焦点词 + 底部能力胶囊 + 期号角标，黄金3秒吸睛' },
  { id: 'IP02_MythStrike', code: 'IP02', name: '误区红线划除', category: '痛点反转', description: '旧痛点动态手绘红线划除 + 底部破局真相高光卡' },
  { id: 'IP03_FlowPipeline', code: 'IP03', name: '自动流水线流程图', category: '流程架构', description: '4节点连线按进度实时推进 QUEUED → RUNNING → DONE' },
  { id: 'IP04_CompareDeck', code: 'IP04', name: '硬核双栏对比评测板', category: '评测对决', description: '玻璃拟态双栏评测卡，胜出方电光描边 + 星标勋章' },
  { id: 'IP05_AudioSpectrum', code: 'IP05', name: '多轨音频频谱仪', category: '声音实测', description: '实时 60fps RMS 驱动频谱柱波 + 响度/声纹 HUD 仪表' },
  { id: 'IP06_KpiMetrics', code: 'IP06', name: '动态KPI硬核数据卡', category: '数据说服', description: '大号数字弹簧递增 + 倍率徽章，一眼看懂差距' },
  { id: 'IP07_StepCards', code: 'IP07', name: '焦点递增三步法卡', category: '方法拆解', description: '按时间轴逐条高亮 FOCUS，逻辑通透不僵硬' },
  { id: 'IP08_BeforeAfter', code: 'IP08', name: '剧烈反差分屏对比', category: '前后对比', description: 'BEFORE 暗淡划线 vs NOW 高亮爽点，视觉冲击极强' },
  { id: 'IP09_CodeTerminal', code: 'IP09', name: '极客代码终端实演', category: '技术实操', description: 'macOS 拟态终端逐行打字机输出 + 执行成功状态条' },
  { id: 'IP10_ScreenFocus', code: 'IP10', name: '智能录屏局部放大聚焦', category: '软件演示', description: '自动缩放聚焦录屏关键操作区 + 脉冲定位标注气泡' },
  { id: 'IP11_PaperNote', code: 'IP11', name: '社论纸感荧光批注卡', category: '观点沉淀', description: '温暖书刊纸感 + 彩色荧光笔扫过动画，适合法则与记忆' },
  { id: 'IP12_QuoteImpact', code: 'IP12', name: '满屏巨型金句冲击', category: '情绪爆点', description: '巨型大字动能弹簧砸字 + 背景光晕爆发，直击人心' },
  { id: 'IP13_ChartBars', code: 'IP13', name: '动态横向数据柱状图', category: '量化可视', description: '平滑增长数据进度条 + 最高分项霓虹高亮' },
  { id: 'IP14_ChecklistQA', code: 'IP14', name: '全自动质检盖章清单', category: '质检验收', description: '逐项检测打勾 + 结尾震撼弹出「验收通过 PASSED」印章' },
  { id: 'IP15_SplitShowcase', code: 'IP15', name: '人景一体双层展台', category: '素材展示', description: 'A-Roll 图片/实景大屏 + B-Roll 精致解说卡片联动' },
  { id: 'IP16_OutroCTA', code: 'IP16', name: '爆款三连引导结尾卡', category: '转化互动', description: '脉冲点赞收藏引导 + 下期预告 + 3D IP 微笑出镜' },
];
