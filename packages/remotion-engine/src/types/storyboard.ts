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
  | 'IP16_OutroCTA'
  | 'IP17_KineticType'
  | 'IP18_BrowserShowcase'
  | 'IP19_ChatBubbleAI'
  | 'IP20_TimelineMilestone'
  | 'IP21_SocialProofWall'
  | 'IP22_FullBleedBroll'
  | 'IP23_StyleWallGrid'
  | 'IP24_StyleSpotlight'
  | 'IP25_InkCollageCard'
  | 'IP26_VibeDesktopStage'
  | 'IP27_StickmanAwakening';

export type TransitionId =
  | 'none'
  | 'smooth-slide'
  | 'zoom-burst'
  | 'wipe-glass'
  | 'cross-blur'
  | 'flip-card'
  | 'flash-cut';

export type SfxId =
  | 'auto'
  | 'none'
  | 'whoosh_fast'
  | 'whoosh_soft'
  | 'ui_click'
  | 'soft_click'
  | 'paper_slap'
  | 'select_confirm'
  | 'pop_bubble'
  | 'ding_chime'
  | 'shutter_snap'
  | 'glitch_hit'
  | 'riser_whoosh'
  | 'bass_drop'
  | 'type_click'
  | 'success_chord';

export type CursorThemeId = 'shouzhuo' | 'claude' | 'github' | 'deepseek';
export type InkPaletteId = 'navy' | 'cream' | 'kraft' | 'vermilion';
export type InkEntryId = 'slap' | 'snap' | 'slide' | 'unfurl';

export interface CursorCueConfig {
  enabled: boolean;
  theme?: CursorThemeId;
  label?: string;
  showTag?: boolean;
  fromX?: number;
  fromY?: number;
  toX?: number;
  toY?: number;
  startSec?: number;
  durationSec?: number;
  arcBias?: number;
  click?: boolean;
}

export interface FrameReviewComment {
  id: string;
  frame: number;
  timeSec: number;
  sceneIdx: number;
  sceneId?: string;
  sceneTitle?: string;
  text: string;
  resolved?: boolean;
  createdAt: string;
}

export type CaptionStyleId = 'pill' | 'bold-stroke' | 'clean-bar' | 'bilingual-cinema' | 'tiktok-bounce' | 'cinematic';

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

export type AvatarShape =
  | 'auto'
  | 'cutout'
  | 'circle'
  | 'squircle'
  | 'portrait-card'
  | 'hexagon'
  | 'call-pip'
  | 'cinema-hero';

export type AvatarPosition =
  | 'auto'
  | 'bottom-left'
  | 'bottom-right'
  | 'top-left'
  | 'top-right'
  | 'center-right'
  | 'center-left'
  | 'center-stage';

export type LipSyncMode = 'ai-video' | 'phoneme-viseme';

export const AVATAR_SHAPES: Array<{ id: AvatarShape; name: string; desc: string }> = [
  { id: 'auto', name: '✨ 随场景自动变形', desc: '开场破框迎宾 · 桌面通话浮窗 · 金句六边形特写' },
  { id: 'cutout', name: '破框透明立绘（无框）', desc: '彻底去边框，人物像大UP主抠像直接与画面互动' },
  { id: 'call-pip', name: '通话悬浮卡 PiP（派大鑫风）', desc: '深色圆角视频通话浮窗 + 实时计时与麦/摄图标，不挡画面' },
  { id: 'circle', name: '霓虹呼吸圆窗', desc: '经典发光圆框 + 声波环' },
  { id: 'squircle', name: '苹果超椭圆玻璃窗', desc: '柔和圆角磨砂科技画框' },
  { id: 'portrait-card', name: '电影竖卡人物窗', desc: '3:4 电影感半身主持画框' },
  { id: 'hexagon', name: '赛博六边形 HUD 舱', desc: '硬核科技感多边形切框' },
  { id: 'cinema-hero', name: 'C 位大屏主角特写', desc: '大尺寸主角主持视角，视觉拉满' },
];

export const AVATAR_POSITIONS: Array<{ id: AvatarPosition; name: string }> = [
  { id: 'auto', name: '✨ 智能导演自动运镜移位' },
  { id: 'bottom-left', name: '左下角' },
  { id: 'bottom-right', name: '右下角' },
  { id: 'top-left', name: '左上角（派大鑫通话窗经典位）' },
  { id: 'top-right', name: '右上角（避让底部字幕）' },
  { id: 'center-right', name: '右侧中景主持' },
  { id: 'center-left', name: '左侧中景主持' },
  { id: 'center-stage', name: '中央 C 位大屏特写' },
];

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
  transition?: TransitionId;
  sfx?: SfxId;
  sfxVolume?: number;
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
  chatMessages?: Array<{ role: 'user' | 'ai'; text: string }>;
  codeLines?: string[];
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  galleryUrls?: string[];
  palette?: string[];
  styleCode?: string;
  promptPreview?: string;
  badgeText?: string;
  inkPalette?: InkPaletteId;
  inkEntry?: InkEntryId;
  cursorCue?: CursorCueConfig;
  focusPoint?: { x: number; y: number; zoom: number; label?: string };
  showAvatar?: boolean;
  avatarShape?: AvatarShape;
  avatarPosition?: AvatarPosition;
  avatarScale?: number;
}

export interface SubtitleWord {
  text: string;
  start: number;
  end: number;
}

export interface SubtitleItem {
  text: string;
  secondaryText?: string;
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
  backgroundImageUrl?: string;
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
  captionStyle?: CaptionStyleId;
  defaultTransition?: TransitionId;
  autoSfx?: boolean;
  sfxBaseUrl?: string;
  avatar?: {
    enabled: boolean;
    bustUrl: string;
    avatarUrl: string;
    fullUrl?: string;
    turnaroundUrl?: string;
    mouthFrames?: [string, string, string, string];
    visemeFrames?: Record<string, string>;
    expressions?: Record<string, string>;
    talkingVideoUrl?: string;
    talkingAlphaUrl?: string;
    lipSyncMode?: LipSyncMode;
    useCustomAvatar?: boolean;
    customImageUrl?: string;
    customImageLabel?: string;
    shape?: AvatarShape;
    position?: AvatarPosition;
    scale?: number;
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
    visemeData?: string[];
    blinkData?: number[];
    lufs?: number;
    engine?: string;
  };
  scenes: SceneItem[];
  subtitles: SubtitleItem[];
  cover?: CoverConfig;
  reviewComments?: FrameReviewComment[];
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
  isPro?: boolean;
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
  { id: 'IP17_KineticType', code: 'IP17', name: '动能大字排版暴击', category: '爆款新积木', description: '源自 Remotion Scenes：逐词弹性砸字 + 斜切荧光块暴击开场', isPro: true },
  { id: 'IP18_BrowserShowcase', code: 'IP18', name: 'macOS 3D真机浏览器框', category: '爆款新积木', description: '源自 Video Shotcraft：3D透视玻璃浏览器框展示录屏/网站 + 光标聚光灯', isPro: true },
  { id: 'IP19_ChatBubbleAI', code: 'IP19', name: 'AI 对话气泡实演', category: '爆款新积木', description: '拟真 AI 问答流式弹出 + 光标闪烁，极适合教程与提示词演示', isPro: true },
  { id: 'IP20_TimelineMilestone', code: 'IP20', name: '发光演进时间轴', category: '爆款新积木', description: '渐变激光进度线逐节点点亮，梳理发展史与实操步骤', isPro: true },
  { id: 'IP21_SocialProofWall', code: 'IP21', name: '爆款评论与战绩墙', category: '爆款新积木', description: '多张高赞评论/数据卡片斜角悬浮入场，拉满信任背书', isPro: true },
  { id: 'IP22_FullBleedBroll', code: 'IP22', name: '电影 B-Roll 慢推运镜', category: '爆款新积木', description: '源自 MoneyPrinterTurbo：全屏高清配图/视频 Ken Burns 慢推 + 电影暗角大字', isPro: true },
  { id: 'IP23_StyleWallGrid', code: 'IP23', name: '画风志瀑布流矩阵墙', category: '视觉核爆', description: '多列高清画风参考图交错滚动 + 扫描高光 + 倾斜撞色角标，3秒锁屏', isPro: true },
  { id: 'IP24_StyleSpotlight', code: 'IP24', name: '编号聚光灯画风拆解卡', category: '画风拆解', description: '巨型序号角标 + Ken Burns 样图特写 + 6色实测色板 + 提示词打字机', isPro: true },
  { id: 'IP25_InkCollageCard', code: 'IP25', name: '守拙活版油墨剪纸卡', category: '守拙工艺', description: '源自 @守拙Shouzhuo：4套古法色板 + [关键词]剪纸贴片 + 15fps定格入场 + 8fps微颤折角', isPro: true },
  { id: 'IP26_VibeDesktopStage', code: 'IP26', name: 'VibeMotion 桌面鼠标舞台', category: '守拙×派大鑫', description: 'macOS 轻盈桌面画布 + SRT波形缓动曲线图 + 守拙微弧物理鼠标同步点击回弹与名牌跟随', isPro: true },
  { id: 'IP27_StickmanAwakening', code: 'IP27', name: '火柴人悬崖觉醒寓言', category: '微电影动画', description: '2.5D暗夜悬崖骨骼火柴人群像：盲从坠渊 vs 蓝/金围巾对照 + 跨排多米诺金色觉醒浪潮', isPro: true },
];

export const TRANSITION_PRESETS: Array<{ id: TransitionId; name: string; desc: string }> = [
  { id: 'smooth-slide', name: '丝滑推拉 Slide', desc: '苹果发布会级柔和横向滑入 + 阻尼减速' },
  { id: 'zoom-burst', name: '冲焦推进 Zoom', desc: '镜头纵深加速推进 + 微焦聚拢，节奏感极强' },
  { id: 'wipe-glass', name: '玻璃光带擦除 Wipe', desc: '斜角激光幕布扫屏切镜，科技大片质感' },
  { id: 'cross-blur', name: '景深柔化叠化 Blur', desc: '高级电影虚焦到实焦过渡，舒缓不晃眼' },
  { id: 'flip-card', name: '3D 翻转卡片 Flip', desc: '立体透视微翻转入场，适合干货与对比切镜' },
  { id: 'flash-cut', name: '高能闪切 Flash', desc: '极短高光闪帧 + 干脆切镜，适合情绪爆点' },
  { id: 'none', name: '经典淡入切镜', desc: '简洁纯净渐入，不叠加额外转场位移' },
];

export const SFX_CATALOG: Array<{ id: SfxId; name: string; category: string }> = [
  { id: 'auto', name: '✨ 智能双层频段自动踩点 SFX', category: '推荐' },
  { id: 'none', name: '静音（听觉留白）', category: '关闭' },
  { id: 'whoosh_fast', name: '疾风转场 Whoosh', category: '基底·转场' },
  { id: 'whoosh_soft', name: '丝滑空气过渡', category: '基底·转场' },
  { id: 'ui_click', name: '守拙微动点击 Click', category: '基底·触发' },
  { id: 'soft_click', name: '柔和落位轻碰 Soft', category: '基底·触发' },
  { id: 'paper_slap', name: '活版剪纸拍落 Paper', category: '基底·质感' },
  { id: 'select_confirm', name: '焦点锁定提亮 Select', category: '高频·中和' },
  { id: 'pop_bubble', name: '气泡弹出 Pop', category: '提示' },
  { id: 'ding_chime', name: '重点高亮 Ding', category: '高频·强调' },
  { id: 'shutter_snap', name: '相机快门 Snap', category: '基底·转场' },
  { id: 'glitch_hit', name: '赛博脉冲 Glitch', category: '科技' },
  { id: 'riser_whoosh', name: '悬念抬升 Riser', category: '情绪' },
  { id: 'bass_drop', name: '电影重低音 Drop', category: '爆点' },
  { id: 'type_click', name: '机械键盘敲击', category: '基底·实操' },
  { id: 'success_chord', name: '达成和弦 Chime', category: '高频·收尾' },
];

export interface SceneTemplatePreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  aspect: AspectRatioKey;
  theme: ThemeId;
  captionStyle: CaptionStyleId;
  defaultTransition: TransitionId;
  autoSfx: boolean;
  sampleTopic: string;
  featuredBlocks: MotionBlockId[];
}

export const SCENE_TEMPLATES: SceneTemplatePreset[] = [
  {
    id: 'ai-tool-review',
    name: 'AI 神器硬核测评',
    badge: '最火爆款',
    description: '深邃赛博风 + 简约磨砂自然字幕 + 冲焦转场 + 3D浏览器实操框',
    aspect: '9:16',
    theme: 'obsidian-cyber',
    captionStyle: 'pill',
    defaultTransition: 'zoom-burst',
    autoSfx: true,
    sampleTopic: '免费开源！扔一段口播一键出爆款视频的纯本地AI工作台实测',
    featuredBlocks: ['IP17_KineticType', 'IP18_BrowserShowcase', 'IP04_CompareDeck', 'IP16_OutroCTA'],
  },
  {
    id: 'knowledge-card',
    name: '苹果风干货知识卡',
    badge: '小红书高赞',
    description: '轻盈社论浅色 + 简约磨砂自然字幕 + 丝滑推拉 + 发光时间轴',
    aspect: '9:16',
    theme: 'mist-editorial',
    captionStyle: 'pill',
    defaultTransition: 'smooth-slide',
    autoSfx: true,
    sampleTopic: '普通人用AI做自媒体的3个底层逻辑，第2个90%的人都做错了',
    featuredBlocks: ['IP01_HeroTitle', 'IP07_StepCards', 'IP20_TimelineMilestone', 'IP11_PaperNote'],
  },
  {
    id: 'hot-commentary',
    name: '热点评述 · 观点暴击',
    badge: '高完播率',
    description: '高反差暗红撞色 + 电影无框描边自然字幕 + 高能闪切 + 重低音踩点',
    aspect: '9:16',
    theme: 'crimson-viral',
    captionStyle: 'bold-stroke',
    defaultTransition: 'flash-cut',
    autoSfx: true,
    sampleTopic: '别再花冤枉钱买AI剪辑会员了！这套纯本地开源方案把门槛打穿了',
    featuredBlocks: ['IP17_KineticType', 'IP02_MythStrike', 'IP12_QuoteImpact', 'IP21_SocialProofWall'],
  },
  {
    id: 'product-launch',
    name: '软件录屏 · 电影级发布',
    badge: 'B站/YouTube',
    description: '16:9 横屏 + 电影中英双语字幕 + 玻璃光带擦除 + macOS真机框',
    aspect: '16:9',
    theme: 'blueprint-lab',
    captionStyle: 'bilingual-cinema',
    defaultTransition: 'wipe-glass',
    autoSfx: true,
    sampleTopic: '从零搭建纯本地免费 AI 视频剪辑工作台：架构拆解与实战演示',
    featuredBlocks: ['IP18_BrowserShowcase', 'IP03_FlowPipeline', 'IP09_CodeTerminal', 'IP14_ChecklistQA'],
  },
  {
    id: 'ai-prompt-tutorial',
    name: 'AI 对话实操教学',
    badge: '收藏翻倍',
    description: '极客翡翠矩阵 + 极简底部自然字幕 + AI对话气泡实演 + 3D翻卡',
    aspect: '9:16',
    theme: 'emerald-matrix',
    captionStyle: 'clean-bar',
    defaultTransition: 'flip-card',
    autoSfx: true,
    sampleTopic: '一句提示词让本地工作台帮你自动写分镜、配字幕、出大片全实操',
    featuredBlocks: ['IP19_ChatBubbleAI', 'IP10_ScreenFocus', 'IP06_KpiMetrics', 'IP16_OutroCTA'],
  },
  {
    id: 'cinematic-broll',
    name: '电影感 B-Roll 叙事',
    badge: '质感天花板',
    description: '黑金质感 + 景深柔化叠化 + 电影双语字幕 + 全屏慢推运镜',
    aspect: '16:9',
    theme: 'gold-noir',
    captionStyle: 'bilingual-cinema',
    defaultTransition: 'cross-blur',
    autoSfx: true,
    sampleTopic: '为什么2026年顶级个人创作者都在用代码驱动视频工业化？',
    featuredBlocks: ['IP22_FullBleedBroll', 'IP12_QuoteImpact', 'IP20_TimelineMilestone', 'IP16_OutroCTA'],
  },
  {
    id: 'frame-atlas-showcase',
    name: '画风志 · 32种动画拆解',
    badge: '爆款新模',
    description: '12图瀑布流矩阵墙开场 + 编号聚光灯色板拆解 + 弹跳字幕 + 丝滑推拉',
    aspect: '9:16',
    theme: 'obsidian-cyber',
    captionStyle: 'pill',
    defaultTransition: 'smooth-slide',
    autoSfx: true,
    sampleTopic: '32种电影级动画画风连提示词和色板都配好了，我直接焊进了AI剪辑工作台',
    featuredBlocks: ['IP23_StyleWallGrid', 'IP24_StyleSpotlight', 'IP06_KpiMetrics', 'IP03_FlowPipeline'],
  },
  {
    id: 'vibemotion-craft',
    name: '守拙 × 派大鑫 VibeMotion 工作流',
    badge: '新吸收神技',
    description: '活版油墨剪纸拼贴 + macOS 物理鼠标桌面舞台 + 双层频段 SFX + 通话浮窗主播',
    aspect: '9:16',
    theme: 'mist-editorial',
    captionStyle: 'pill',
    defaultTransition: 'smooth-slide',
    autoSfx: true,
    sampleTopic: '我的 VibeMotion 动画工作流：守拙物理鼠标 + 活版剪纸 + 逐帧批注一键改稿',
    featuredBlocks: ['IP26_VibeDesktopStage', 'IP25_InkCollageCard', 'IP03_FlowPipeline', 'IP16_OutroCTA'],
  },
];
