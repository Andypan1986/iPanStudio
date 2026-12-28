import React, { useEffect, useRef, useState } from 'react';
import { Player, PlayerRef } from '@remotion/player';
import {
  ASPECT_PRESETS,
  AVATAR_POSITIONS,
  AVATAR_SHAPES,
  AspectRatioKey,
  AvatarPosition,
  AvatarShape,
  CaptionStyleId,
  MOTION_BLOCK_CATALOG,
  MotionBlockId,
  SFX_CATALOG,
  STUDIO_THEMES,
  SfxId,
  StoryboardData,
  ThemeId,
  TRANSITION_PRESETS,
  TransitionId,
  VideoComposition,
} from '@ipanstudio/remotion-engine';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  FolderOpen,
  FolderOutput,
  Image as ImageIcon,
  Layers,
  Mic,
  Music,
  PackageCheck,
  Palette,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  UserCheck,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { DropZone } from '../components/DropZone';
import { MediaPickerModal, VaultMediaItem } from '../components/MediaPickerModal';
import { FrameAtlasPanel, FrameAtlasSelection } from '../components/FrameAtlasModal';
import { SubtitleEditorPanel } from '../components/SubtitleEditorPanel';
import { ProTimeline } from '../components/ProTimeline';
import { CoverStudioView } from './CoverStudioView';

export type StageKey = 'edit' | 'cover' | 'deliver';
type LeftPanelTab = 'scenes' | 'subtitles' | 'global';
type InspectorTab = 'text' | 'motion' | 'avatar';
type PlatformKey = 'douyin' | 'xiaohongshu' | 'bilibili' | 'channels';

interface EditorViewProps {
  storyboard: StoryboardData;
  initialStage?: StageKey;
  qaReport: any;
  renders?: string[];
  covers?: Array<{ aspect: string; url: string }>;
  publishKit?: any;
  projectDir?: string;
  onChange: (sb: StoryboardData) => void;
  onBackHome: () => void;
  onTriggerOneClick: () => void;
  onNotify: (msg: string) => void;
}

const SHAPE_VISUAL_CARDS: Array<{ id: '' | Exclude<AvatarShape, 'auto'>; label: string; hint: string }> = [
  { id: '', label: '自动随场景', hint: '沉稳导演编排' },
  { id: 'cutout', label: '无框破框', hint: '开场/结尾大片感' },
  { id: 'squircle', label: '超椭圆框', hint: '录屏解说稳健' },
  { id: 'portrait-card', label: '竖版人物卡', hint: '金句要点精致' },
  { id: 'hexagon', label: '六边形框', hint: '数据科技感' },
  { id: 'circle', label: '经典圆框', hint: '小巧不遮画面' },
  { id: 'cinema-hero', label: 'C位大特写', hint: '重磅结论居中' },
];

const POSITION_GRID: Array<{ id: Exclude<AvatarPosition, 'auto'>; label: string; col: number; row: number }> = [
  { id: 'top-right', label: '右上', col: 3, row: 1 },
  { id: 'center-left', label: '左中', col: 1, row: 2 },
  { id: 'center-stage', label: '中央C位', col: 2, row: 2 },
  { id: 'center-right', label: '右中', col: 3, row: 2 },
  { id: 'bottom-left', label: '左下', col: 1, row: 3 },
  { id: 'bottom-right', label: '右下', col: 3, row: 3 },
];

export const EditorView: React.FC<EditorViewProps> = ({
  storyboard,
  initialStage = 'edit',
  qaReport,
  renders = [],
  covers = [],
  publishKit: initialPublishKit,
  projectDir,
  onChange,
  onBackHome,
  onTriggerOneClick,
  onNotify,
}) => {
  const playerRef = useRef<PlayerRef>(null);
  const [stage, setStage] = useState<StageKey>(initialStage);
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('scenes');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('text');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [pickerMode, setPickerMode] = useState<'visual' | 'bgm' | null>(null);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [voiceEngine, setVoiceEngine] = useState<'auto' | 'local-clone' | 'edge'>('auto');
  const [analyzeScreenOnDrop, setAnalyzeScreenOnDrop] = useState(true);

  // 交付台状态
  const [publishKit, setPublishKit] = useState<any>(initialPublishKit || null);
  const [platformTab, setPlatformTab] = useState<PlatformKey>('douyin');
  const [draftRes, setDraftRes] = useState<any>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setStage(initialStage);
  }, [initialStage, storyboard.projectId]);

  useEffect(() => {
    setPublishKit(initialPublishKit || null);
  }, [initialPublishKit, storyboard.projectId]);

  useEffect(() => {
    if (selectedIdx >= storyboard.scenes.length) {
      setSelectedIdx(Math.max(0, storyboard.scenes.length - 1));
    }
  }, [storyboard.scenes.length, selectedIdx]);

  const fps = storyboard.fps || 30;
  const preset = ASPECT_PRESETS[storyboard.aspect] || ASPECT_PRESETS['9:16'];
  const totalSec =
    storyboard.totalDurationSec ||
    storyboard.scenes.reduce((acc, s) => acc + (s.durationSec || 4), 0) ||
    10;
  const durationInFrames = Math.max(fps * 2, Math.round(totalSec * fps));
  const activeScene = storyboard.scenes[selectedIdx] || storyboard.scenes[0];
  const hasAudio = Boolean(storyboard.audio?.masterUrl || storyboard.audio?.masterPath);

  const seekToSec = (sec: number) => {
    const f = Math.max(0, Math.min(durationInFrames - 1, Math.round(sec * fps)));
    playerRef.current?.seekTo(f);
  };

  const selectAndSeekScene = (idx: number) => {
    setSelectedIdx(idx);
    const sc = storyboard.scenes[idx];
    if (!sc) return;
    let startSec = sc.startSec;
    if (startSec === undefined) {
      startSec = storyboard.scenes.slice(0, idx).reduce((a, b) => a + (b.durationSec || 4), 0);
    }
    seekToSec(startSec + 0.08);
  };

  // 快捷键支持：Space 播放/暂停 · Ctrl+S 保存 · Alt+←/→ 切镜
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
        return;
      }
      if (stage !== 'edit') return;
      if (e.code === 'Space' && !inInput) {
        e.preventDefault();
        playerRef.current?.toggle();
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        selectAndSeekScene(Math.max(0, selectedIdx - 1));
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        selectAndSeekScene(Math.min(storyboard.scenes.length - 1, selectedIdx + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [storyboard, stage, selectedIdx]);

  const recalcTimeline = (scenes: StoryboardData['scenes']) => {
    let cursor = 0;
    const updated = scenes.map((s) => {
      const dur = Math.max(1.5, Number(s.durationSec) || 4);
      const next = { ...s, startSec: Number(cursor.toFixed(3)), durationSec: dur };
      cursor += dur;
      return next;
    });
    return { scenes: updated, totalDurationSec: Number(cursor.toFixed(3)) };
  };

  const updateScene = (idx: number, patch: Record<string, any>) => {
    const next = storyboard.scenes.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    if (patch.durationSec !== undefined) {
      onChange({ ...storyboard, ...recalcTimeline(next) });
    } else {
      onChange({ ...storyboard, scenes: next });
    }
  };

  const applyAvatarStyleToAll = () => {
    if (!activeScene) return;
    const next = storyboard.scenes.map((s) => ({
      ...s,
      avatarShape: activeScene.avatarShape,
      avatarPosition: activeScene.avatarPosition,
      avatarScale: activeScene.avatarScale,
    }));
    onChange({ ...storyboard, scenes: next });
    onNotify('✅ 已将本镜的人物形状、站位与缩放一键同步至全部镜头');
  };

  const addScene = () => {
    const nextIdx = storyboard.scenes.length;
    const newScene = {
      id: `s${Date.now().toString(36)}`,
      block: 'IP17_KineticType' as MotionBlockId,
      kicker: `${String(nextIdx + 1).padStart(2, '0')} / 新增镜头`,
      title: '在这里写下你的吸睛观点',
      subtitle: '简洁有力的副标题补充说明',
      narration: '这是一段新增镜头的口播解说词，改完后点克隆配音即可自动对齐字幕与 8 音素口型。',
      durationSec: 4.5,
      emotion: 'explain',
      sfx: 'auto' as SfxId,
      bullets: ['核心要点 01', '核心要点 02', '核心要点 03'],
    };
    const next = [...storyboard.scenes, newScene];
    onChange({ ...storyboard, ...recalcTimeline(next) });
    setSelectedIdx(nextIdx);
    onNotify(`✅ 已在末尾新增第 ${nextIdx + 1} 镜`);
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= storyboard.scenes.length) return;
    const next = [...storyboard.scenes];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChange({ ...storyboard, ...recalcTimeline(next) });
    setSelectedIdx(target);
  };

  const duplicateScene = (idx: number) => {
    const src = storyboard.scenes[idx];
    if (!src) return;
    const copy = { ...src, id: `s${Date.now().toString(36)}` };
    const next = [...storyboard.scenes];
    next.splice(idx + 1, 0, copy);
    onChange({ ...storyboard, ...recalcTimeline(next) });
    setSelectedIdx(idx + 1);
  };

  const removeScene = (idx: number) => {
    if (storyboard.scenes.length <= 1) return;
    const next = storyboard.scenes.filter((_, i) => i !== idx);
    onChange({ ...storyboard, ...recalcTimeline(next) });
    setSelectedIdx(Math.max(0, idx - 1));
  };

  const handleSave = async () => {
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
      onNotify('✅ 工程进度已保存 (Ctrl+S)');
    } catch (e: any) {
      onNotify(`❌ 保存失败: ${e.message}`);
    }
  };

  const handleSaveAndOneClick = async () => {
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
    } catch {}
    onTriggerOneClick();
  };

  const handleQuickVoiceOnly = async () => {
    setBusyMsg('正在执行发音清洗 → 本地免费克隆配音 → -16 LUFS 响度归一 → Rhubarb 8 音素精准口型与词级字幕...');
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
      const res = await api.voiceStoryboard(storyboard.projectId, { engine: voiceEngine, fps });
      const ref = await api.getProject(storyboard.projectId);
      onChange(ref.storyboard);
      const engLabel = res.result.engine_used === 'local-clone' ? '本地克隆原声' : res.result.engine_used;
      onNotify(`✅ 配音与 8 音素精准口型已同步（${engLabel} · ${res.result.lufs} LUFS）`);
    } catch (e: any) {
      onNotify(`❌ 配音失败: ${e.message}`);
    } finally {
      setBusyMsg(null);
    }
  };

  const handleRefreshPhonemes = async () => {
    setBusyMsg('正在用本地 Rhubarb v1.14.0 + pypinyin 重算全片 8 音素精准嘴型与自然眨眼曲线...');
    try {
      const r = await api.refreshPhonemes(storyboard.projectId);
      const ref = await api.getProject(storyboard.projectId);
      onChange(ref.storyboard);
      onNotify(`✅ 8 音素精准对口型重算完成（识别 ${r.result?.rhubarb_cues_count || 0} 个声学口型关键帧）`);
    } catch (e: any) {
      onNotify(`❌ 音素重算失败: ${e.message}`);
    } finally {
      setBusyMsg(null);
    }
  };

  const handleDropNarration = async (file: File) => {
    setBusyMsg(`正在导入新口播「${file.name}」：自动去气口 → -16 LUFS → 离线词级字幕 → Rhubarb 8 音素口型...`);
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
      const res = await api.uploadNarration(storyboard.projectId, file, true);
      const ref = await api.getProject(storyboard.projectId);
      onChange(ref.storyboard);
      onNotify(`✅ 口播「${file.name}」已替换并同步（剪除 ${res.cutReport?.saved_sec || 0}s 静音）`);
    } catch (e: any) {
      onNotify(`❌ 口播导入失败: ${e.message}`);
    } finally {
      setBusyMsg(null);
    }
  };

  const handleDropSceneMedia = async (file: File) => {
    setBusyMsg(`正在绑定镜头素材「${file.name}」并同步归档到本地素材库...`);
    try {
      const res = await api.uploadSceneMedia(storyboard.projectId, file, analyzeScreenOnDrop);
      const visualBlocks: MotionBlockId[] = ['IP10_ScreenFocus', 'IP15_SplitShowcase', 'IP18_BrowserShowcase', 'IP22_FullBleedBroll'];
      const patch: any = { mediaUrl: res.url, mediaType: res.mediaType };
      if (activeScene && !visualBlocks.includes(activeScene.block)) {
        patch.block = res.mediaType === 'video' ? 'IP18_BrowserShowcase' : 'IP22_FullBleedBroll';
      }
      if (res.focusPoint) patch.focusPoint = res.focusPoint;
      updateScene(selectedIdx, patch);
      onNotify(`🎬 已绑定素材「${file.name}」到第 ${selectedIdx + 1} 镜`);
    } catch (e: any) {
      onNotify(`❌ 素材绑定失败: ${e.message}`);
    } finally {
      setBusyMsg(null);
    }
  };

  const handleSelectVaultItem = async (item: VaultMediaItem) => {
    if (pickerMode === 'bgm') {
      setBusyMsg(`正在以 -19dB 侧链闪避混入 BGM「${item.name}」...`);
      try {
        const res = await api.mixBgm(storyboard.projectId, item.filePath, item.name, -19);
        const ref = await api.getProject(storyboard.projectId);
        onChange({
          ...ref.storyboard,
          audio: { ...(ref.storyboard.audio || {}), masterUrl: res.masterUrl, bgmName: item.name },
        });
        onNotify(`🎵 BGM「${item.name}」已闪避混音完成`);
      } catch (e: any) {
        onNotify(`❌ BGM 混音失败: ${e.message}`);
      } finally {
        setBusyMsg(null);
      }
    } else {
      const visualBlocks: MotionBlockId[] = ['IP10_ScreenFocus', 'IP15_SplitShowcase', 'IP18_BrowserShowcase', 'IP22_FullBleedBroll'];
      const patch: any = { mediaUrl: item.url, mediaType: item.type === 'video' ? 'video' : 'image' };
      if (activeScene && !visualBlocks.includes(activeScene.block)) {
        patch.block = item.type === 'video' ? 'IP18_BrowserShowcase' : 'IP22_FullBleedBroll';
      }
      updateScene(selectedIdx, patch);
      onNotify(`✅ 已绑定本地素材「${item.name}」到第 ${selectedIdx + 1} 镜`);
    }
  };

  const handleSubtitleLocalAction = async (action: 'polish' | 'reflow' | 'bilingual') => {
    const msgMap = {
      polish: '正在用纯本地科技词典毫秒清洗字幕错词...',
      reflow: '正在按当前画幅最佳字数自动规范重排断句...',
      bilingual: '正在为全片字幕开启电影双语副行编辑模式...',
    };
    setBusyMsg(msgMap[action]);
    try {
      const res = await api.subtitleAction(storyboard.projectId, action, storyboard.subtitles || []);
      onChange({
        ...storyboard,
        subtitles: res.subtitles || storyboard.subtitles,
        captionStyle: (res.captionStyle as CaptionStyleId) || storyboard.captionStyle,
      });
      const okMap = {
        polish: '✨ 本地错词清洗与专有名词规范化完成',
        reflow: `📏 字幕已按爆款节奏重排（共 ${res.subtitles?.length || 0} 条）`,
        bilingual: '🌐 双语副行已开启，可直接逐条填写英文副字幕',
      };
      onNotify(okMap[action]);
    } catch (e: any) {
      onNotify(`❌ 字幕处理失败: ${e.message}`);
    } finally {
      setBusyMsg(null);
    }
  };

  const playSfxPreview = (sfxId: SfxId | undefined) => {
    const id = !sfxId || sfxId === 'auto' ? 'whoosh_fast' : sfxId;
    if (id === 'none') return;
    try {
      const a = new window.Audio(`/static/vault/assets/sfx/${id}.wav`);
      a.volume = 0.55;
      a.play().catch(() => {});
    } catch {}
  };

  const handleExportJianying = async () => {
    setBusyMsg('正在打包剪映专业版标准草稿（视频 + 音频 + 微秒级字幕轨）...');
    try {
      const res = await api.exportJianying(storyboard.projectId, true);
      setDraftRes(res);
      onNotify(res.syncedToJianying ? '✅ 已直连同步至剪映草稿箱！' : `✅ 剪映草稿包已生成：${res.draftName}`);
    } catch (e: any) {
      onNotify(`❌ 导出失败: ${e.message}`);
    } finally {
      setBusyMsg(null);
    }
  };

  const handleGenPublishKit = async () => {
    setBusyMsg('正在基于真实分镜与章节时间轴即时生成 4 平台爆款文案...');
    try {
      const res = await api.generatePublishKit(storyboard.projectId);
      setPublishKit(res.kit);
      onNotify('✅ 4 平台爆款发布文案已即时生成（100% 免费本地）');
    } catch (e: any) {
      onNotify(`❌ 生成失败: ${e.message}`);
    } finally {
      setBusyMsg(null);
    }
  };

  const handleOpenFolder = async (sub: 'renders' | 'cover' | 'exports' | '' = 'renders') => {
    try {
      const res = await api.openProjectFolder(storyboard.projectId, sub);
      onNotify(`📂 已打开本地文件夹：${res.folderPath}`);
    } catch (e: any) {
      onNotify(`❌ 打开失败: ${e.message}`);
    }
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {}
  };

  // 计算防遮挡字数提示：开场/结尾破框且横屏时主标题 > 15 字给予贴心提醒
  const isCutoutScene =
    activeScene?.avatarShape === 'cutout' ||
    (!activeScene?.avatarShape && (selectedIdx === 0 || activeScene?.block === 'IP01_HeroTitle' || activeScene?.block === 'IP16_OutroCTA'));
  const titleTooLong = Boolean(isCutoutScene && (activeScene?.title?.length || 0) > 15);
  const estSpeakSec = activeScene?.narration ? Math.max(1.5, activeScene.narration.replace(/\s+/g, '').length / 4.2) : 0;

  const handlePickAtlasAvatar = (sel: FrameAtlasSelection) => {
    onChange({
      ...storyboard,
      avatar: {
        ...(storyboard.avatar || {
          enabled: true,
          bustUrl: '/static/brand/ip_bust.png',
          avatarUrl: '/static/brand/ip_avatar.png',
          name: 'iPan 主播',
        }),
        enabled: true,
        useCustomAvatar: sel.useCustomAvatar,
        customImageUrl: sel.customImageUrl,
        customImageLabel: sel.customImageLabel,
        // 选用宽画幅画风图时若当前是破框态，默认切到超椭圆/竖卡更自然精致
        shape: sel.useCustomAvatar && (!storyboard.avatar?.shape || storyboard.avatar?.shape === 'auto') ? 'squircle' : storyboard.avatar?.shape,
      },
    });
  };

  const handlePickAtlasSceneMedia = (url: string, label: string) => {
    const visualBlocks: MotionBlockId[] = ['IP10_ScreenFocus', 'IP15_SplitShowcase', 'IP18_BrowserShowcase', 'IP22_FullBleedBroll'];
    const patch: any = { mediaUrl: url, mediaType: 'image' };
    if (activeScene && !visualBlocks.includes(activeScene.block)) {
      patch.block = 'IP22_FullBleedBroll';
    }
    updateScene(selectedIdx, patch);
    onNotify(`🎨 已将 Frame Atlas「${label}」绑定到第 ${selectedIdx + 1} 镜画面`);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-1rem)] -m-5 bg-[#0A0C12] text-slate-100 overflow-hidden">
      <MediaPickerModal
        open={pickerMode !== null}
        mode={pickerMode || 'visual'}
        onClose={() => setPickerMode(null)}
        onSelect={handleSelectVaultItem}
      />
      <FrameAtlasPanel
        asModal
        open={atlasOpen}
        useCustomAvatar={storyboard.avatar?.useCustomAvatar}
        currentAvatarUrl={storyboard.avatar?.customImageUrl}
        onClose={() => setAtlasOpen(false)}
        onPickAvatar={handlePickAtlasAvatar}
        onPickSceneMedia={handlePickAtlasSceneMedia}
        onNotify={onNotify}
      />

      {/* ==================== 顶部极简单行工作流主线 ==================== */}
      <header className="h-14 shrink-0 px-4 border-b border-white/10 bg-[#0D1018] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBackHome}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            title="返回开始创作"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate max-w-[260px]" title={storyboard.title}>
              {storyboard.title}
            </div>
            <div className="text-[10px] font-mono text-slate-500">
              {storyboard.aspect} · {fps}fps · {storyboard.scenes.length} 镜 · {totalSec.toFixed(1)}s
            </div>
          </div>
        </div>

        {/* 3 阶段同工程无缝切换 */}
        <div className="flex items-center bg-[#080A10] p-1 rounded-xl border border-white/10">
          {[
            { id: 'edit', step: '01', label: '精剪工作台' },
            { id: 'cover', step: '02', label: '2K 大字封面' },
            { id: 'deliver', step: '03', label: '成品交付 & 剪映' },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setStage(s.id as StageKey)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                stage === s.id ? 'bg-sky-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className={`font-mono text-[10px] ${stage === s.id ? 'text-slate-900' : 'text-slate-500'}`}>
                {s.step}
              </span>
              {s.label}
            </button>
          ))}
        </div>

        {/* 右侧 2 个清爽主动作 */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleSave}
            disabled={!!busyMsg}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> 保存
          </button>
          <button
            onClick={handleSaveAndOneClick}
            disabled={!!busyMsg}
            className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-lg shadow-sky-500/25 disabled:opacity-50"
          >
            <Rocket className="w-3.5 h-3.5" /> 一键全自动出片
          </button>
        </div>
      </header>

      {busyMsg && (
        <div className="px-4 py-2 bg-sky-500/15 border-b border-sky-400/30 text-xs text-sky-200 flex items-center gap-2 shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-sky-400 animate-spin shrink-0" />
          <span>{busyMsg}</span>
        </div>
      )}

      {/* ==================== 阶段 01：三栏非编精剪台 + 底部三层多轨时间轴 ==================== */}
      {stage === 'edit' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* 左栏：分镜 / 字幕 / 声画全局 (310px) */}
            <aside className="w-[310px] shrink-0 border-r border-white/10 bg-[#0D1018] flex flex-col min-h-0">
              <div className="grid grid-cols-3 border-b border-white/10 p-1.5 gap-1 bg-[#0A0C12]">
                {[
                  { id: 'scenes', label: '分镜', icon: Layers },
                  { id: 'subtitles', label: '字幕', icon: Type },
                  { id: 'global', label: '声画全局', icon: Music },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setLeftTab(t.id as LeftPanelTab)}
                      className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition ${
                        leftTab === t.id ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" /> {t.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {/* Tab 1: 分镜大纲（自带一键加镜与一键克隆配音快捷栏） */}
                {leftTab === 'scenes' && (
                  <>
                    <div className="grid grid-cols-2 gap-1.5 pb-1">
                      <button
                        onClick={addScene}
                        className="py-1.5 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5 text-sky-400" /> 新增镜头
                      </button>
                      <button
                        onClick={handleQuickVoiceOnly}
                        disabled={!!busyMsg}
                        className="py-1.5 px-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-bold text-emerald-300 flex items-center justify-center gap-1 disabled:opacity-50"
                        title="用你的本地克隆声纹为全部镜头重新配音、对齐词级字幕与 Rhubarb 8音素口型"
                      >
                        <Mic className="w-3.5 h-3.5" /> 克隆配音
                      </button>
                    </div>

                    {storyboard.scenes.map((sc, idx) => {
                      const isSel = idx === selectedIdx;
                      const meta = MOTION_BLOCK_CATALOG.find((b) => b.id === sc.block);
                      return (
                        <div
                          key={sc.id || idx}
                          onClick={() => selectAndSeekScene(idx)}
                          className={`p-2.5 rounded-xl border cursor-pointer transition ${
                            isSel
                              ? 'bg-sky-500/15 border-sky-400/60 shadow-sm'
                              : 'bg-[#121622] border-white/5 hover:border-white/15'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="text-[10px] font-mono font-bold text-sky-300 flex items-center gap-1">
                              <Play className="w-2.5 h-2.5" />#{idx + 1} · {meta?.code} · {sc.durationSec?.toFixed(1)}s
                              {sc.mediaUrl && <span className="text-emerald-400 ml-0.5">●图</span>}
                            </span>
                            <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                              <button onClick={() => moveScene(idx, -1)} className="p-0.5 text-slate-500 hover:text-white" title="上移">
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button onClick={() => moveScene(idx, 1)} className="p-0.5 text-slate-500 hover:text-white" title="下移">
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button onClick={() => duplicateScene(idx)} className="p-0.5 text-slate-500 hover:text-sky-400" title="复制">
                                <Copy className="w-3 h-3" />
                              </button>
                              <button onClick={() => removeScene(idx)} className="p-0.5 text-slate-500 hover:text-rose-400" title="删除">
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <div className="text-xs font-bold text-white truncate">{sc.title}</div>
                          <div className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{sc.narration}</div>
                        </div>
                      );
                    })}
                  </>
                )}

                {/* Tab 2: 字幕逐句精修（100% 纯本地免费） */}
                {leftTab === 'subtitles' && (
                  <SubtitleEditorPanel
                    subtitles={storyboard.subtitles || []}
                    busy={!!busyMsg}
                    onChange={(nextSubs) => onChange({ ...storyboard, subtitles: nextSubs })}
                    onSeekSec={seekToSec}
                    onLocalAction={handleSubtitleLocalAction}
                  />
                )}

                {/* Tab 3: 声画全局控制（已彻底清除所有收费项！） */}
                {leftTab === 'global' && (
                  <div className="space-y-4">
                    {/* 板块 1：全片人声与本地克隆 */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-mono font-bold text-slate-400">全片人声与免费克隆</div>
                      <DropZone
                        compact
                        accept="audio/*,video/*"
                        title="拖入口播视频/录音替换全片原声"
                        subtitle="自动去气口 + -16 LUFS + 8音素对口型"
                        onFile={handleDropNarration}
                        disabled={!!busyMsg}
                        icon={<Mic className="w-4 h-4" />}
                      />
                      <div className="flex items-center gap-1.5">
                        <select
                          value={voiceEngine}
                          onChange={(e) => setVoiceEngine(e.target.value as any)}
                          className="flex-1 bg-[#141824] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200"
                        >
                          <option value="auto">智能免费声源（优先我的克隆声）</option>
                          <option value="local-clone">我的本地克隆声纹 (OpenVoice)</option>
                          <option value="edge">免费主播声库 (Edge-TTS)</option>
                        </select>
                        <button
                          onClick={handleQuickVoiceOnly}
                          disabled={!!busyMsg}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black shrink-0 disabled:opacity-50"
                        >
                          重新配音
                        </button>
                      </div>
                    </div>

                    {/* 板块 2：Rhubarb 本地 8 音素精准口型总控 */}
                    <div className="rounded-xl bg-emerald-500/[0.07] border border-emerald-400/25 p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> 8 音素 + 自然眨眼精准口型
                        </span>
                        <span className="text-[10px] font-mono text-emerald-400">免费离线</span>
                      </div>
                      <button
                        onClick={handleRefreshPhonemes}
                        disabled={!!busyMsg || !hasAudio}
                        className="w-full py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center justify-center gap-1.5 disabled:opacity-40"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-emerald-400" /> 重算 Rhubarb 8 音素口型曲线
                      </button>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={storyboard.avatar?.shape || 'auto'}
                          onChange={(e) =>
                            onChange({
                              ...storyboard,
                              avatar: {
                                ...(storyboard.avatar || {
                                  enabled: true,
                                  bustUrl: '/static/brand/ip_bust.png',
                                  avatarUrl: '/static/brand/ip_avatar.png',
                                  name: 'iPan 主播',
                                }),
                                shape: e.target.value as AvatarShape,
                              },
                            })
                          }
                          className="bg-[#0B0E16] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-cyan-200"
                        >
                          {AVATAR_SHAPES.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={storyboard.avatar?.position || 'auto'}
                          onChange={(e) =>
                            onChange({
                              ...storyboard,
                              avatar: {
                                ...(storyboard.avatar || {
                                  enabled: true,
                                  bustUrl: '/static/brand/ip_bust.png',
                                  avatarUrl: '/static/brand/ip_avatar.png',
                                  name: 'iPan 主播',
                                }),
                                position: e.target.value as AvatarPosition,
                              },
                            })
                          }
                          className="bg-[#0B0E16] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-emerald-200"
                        >
                          {AVATAR_POSITIONS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* 板块 3：BGM 与全局画幅/视觉基调 */}
                    <div className="space-y-2.5 pt-3 border-t border-white/10">
                      <div className="text-[11px] font-mono font-bold text-slate-400">背景音乐 & 全局规格</div>
                      <button
                        onClick={() => setPickerMode('bgm')}
                        disabled={!!busyMsg}
                        className="w-full py-2 px-3 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/30 text-purple-200 text-xs font-bold flex items-center justify-center gap-2"
                      >
                        <Music className="w-3.5 h-3.5" />
                        {storyboard.audio?.bgmName ? `已选：${storyboard.audio.bgmName.slice(0, 14)}` : '从本地曲库挑一首 BGM（自动闪避）'}
                      </button>

                      <div className="grid grid-cols-4 gap-1 bg-[#080A10] p-1 rounded-lg border border-white/10">
                        {(['9:16', '16:9', '3:4', '1:1'] as AspectRatioKey[]).map((asp) => (
                          <button
                            key={asp}
                            onClick={() => onChange({ ...storyboard, aspect: asp })}
                            className={`py-1 rounded text-[11px] font-mono font-bold ${
                              storyboard.aspect === asp ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {asp}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={fps}
                          onChange={(e) => onChange({ ...storyboard, fps: Number(e.target.value) })}
                          className="bg-[#141824] border border-white/10 rounded-lg px-2 py-1.5 text-xs font-mono text-amber-300"
                        >
                          <option value={30}>30fps 极速</option>
                          <option value={60}>60fps 旗舰</option>
                        </select>
                        <select
                          value={storyboard.theme}
                          onChange={(e) => onChange({ ...storyboard, theme: e.target.value as ThemeId })}
                          className="bg-[#141824] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200"
                        >
                          {Object.values(STUDIO_THEMES).map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <select
                        value={storyboard.defaultTransition || 'smooth-slide'}
                        onChange={(e) => onChange({ ...storyboard, defaultTransition: e.target.value as TransitionId })}
                        className="w-full bg-[#141824] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-cyan-200"
                      >
                        {TRANSITION_PRESETS.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            全片默认转场：{tr.name}
                          </option>
                        ))}
                      </select>

                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={storyboard.autoSfx !== false}
                          onChange={(e) => onChange({ ...storyboard, autoSfx: e.target.checked })}
                          className="accent-amber-400"
                        />
                        开启切镜广播级 SFX 自动踩点
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </aside>

            {/* 中栏：绝对视觉主角 · 中央大屏实时监视器 */}
            <section className="flex-1 flex flex-col items-center justify-between p-4 bg-[#07090E] min-w-0 overflow-hidden">
              <div className="w-full max-w-2xl flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-mono font-bold text-cyan-400 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  MONITOR · {preset.width}×{preset.height} @ {fps}fps
                </span>
                <div className="flex items-center gap-3">
                  <select
                    value={storyboard.captionStyle === 'tiktok-bounce' ? 'clean-bar' : storyboard.captionStyle || 'pill'}
                    onChange={(e) => onChange({ ...storyboard, captionStyle: e.target.value as CaptionStyleId })}
                    className="bg-[#121622] border border-white/10 rounded-md px-2 py-1 text-[11px] text-slate-200"
                  >
                    <option value="pill">自然字幕：简约磨砂</option>
                    <option value="bold-stroke">自然字幕：无框粗描边</option>
                    <option value="clean-bar">自然字幕：极简底部条</option>
                    <option value="bilingual-cinema">自然字幕：电影双语</option>
                  </select>
                  <label className="flex items-center gap-1 cursor-pointer hover:text-white">
                    <input
                      type="checkbox"
                      checked={storyboard.avatar?.enabled !== false}
                      onChange={(e) =>
                        onChange({
                          ...storyboard,
                          avatar: {
                            ...(storyboard.avatar || {
                              bustUrl: '/static/brand/ip_bust.png',
                              avatarUrl: '/static/brand/ip_avatar.png',
                              name: 'iPan 主播',
                            }),
                            enabled: e.target.checked,
                          },
                        })
                      }
                      className="accent-sky-400"
                    />
                    3D主播
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer hover:text-white">
                    <input
                      type="checkbox"
                      checked={!!storyboard.showSafeZone}
                      onChange={(e) => onChange({ ...storyboard, showSafeZone: e.target.checked })}
                      className="accent-rose-500"
                    />
                    安全区
                  </label>
                </div>
              </div>

              {/* 居中大屏播放器 */}
              <div className="flex-1 w-full flex items-center justify-center py-2 min-h-0">
                <div
                  className="rounded-xl overflow-hidden border border-white/15 shadow-2xl bg-black max-h-full"
                  style={{
                    height: storyboard.aspect === '16:9' ? 'auto' : '100%',
                    width: storyboard.aspect === '16:9' ? 'min(100%, 760px)' : 'auto',
                    aspectRatio: `${preset.width} / ${preset.height}`,
                  }}
                >
                  <Player
                    ref={playerRef}
                    component={VideoComposition}
                    inputProps={{ storyboard }}
                    durationInFrames={durationInFrames}
                    compositionWidth={preset.width}
                    compositionHeight={preset.height}
                    fps={fps}
                    controls
                    loop
                    style={{ width: '100%', height: '100%' }}
                  />
                </div>
              </div>

              {/* 底部镜头快跳条 + 快捷键提示 */}
              <div className="w-full max-w-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {storyboard.scenes.map((sc, idx) => (
                    <button
                      key={sc.id || idx}
                      onClick={() => selectAndSeekScene(idx)}
                      className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold shrink-0 transition ${
                        idx === selectedIdx
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
                      }`}
                      title={`跳至第 ${idx + 1} 镜：${sc.title}`}
                    >
                      #{idx + 1}
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-slate-500 font-mono shrink-0 hidden md:inline">
                  Space 播放 · Ctrl+S 保存 · Alt+←/→ 切镜 · 舒缓自然口型（零雪花）
                </span>
              </div>
            </section>

            {/* 右栏：分段式专业属性检查器 Inspector (340px — 3 Tab 清爽零拥挤！) */}
            <aside className="w-[340px] shrink-0 border-l border-white/10 bg-[#0D1018] flex flex-col min-h-0">
              <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between bg-[#0A0C12]">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                  第 {selectedIdx + 1} 镜 · 属性精修
                </span>
                <span className="text-[10px] font-mono text-sky-400">{activeScene?.block.slice(0, 4)}</span>
              </div>

              {/* 3 个清爽分段选项卡，告别一长串滚到底！ */}
              <div className="grid grid-cols-3 border-b border-white/10 p-1.5 gap-1 bg-[#0A0C12]">
                {[
                  { id: 'text', label: '文案口播', icon: FileText },
                  { id: 'motion', label: '素材/动效', icon: Wand2 },
                  { id: 'avatar', label: '3D主播', icon: UserCheck },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setInspectorTab(t.id as InspectorTab)}
                      className={`py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition ${
                        inspectorTab === t.id
                          ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                          : 'text-slate-400 hover:text-white border border-transparent'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" /> {t.label}
                    </button>
                  );
                })}
              </div>

              {activeScene && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {/* 分段 A：文案与口播（带防遮挡字数提示 & 语速时长估算） */}
                  {inspectorTab === 'text' && (
                    <div className="space-y-3.5">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] text-slate-400 font-semibold">画面主标题</label>
                          <span className={`text-[10px] font-mono ${titleTooLong ? 'text-amber-400' : 'text-slate-500'}`}>
                            {activeScene.title.length} 字
                          </span>
                        </div>
                        <input
                          value={activeScene.title}
                          onChange={(e) => updateScene(selectedIdx, { title: e.target.value })}
                          className="w-full bg-[#141824] border border-white/10 focus:border-sky-400 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none"
                        />
                        {titleTooLong && (
                          <div className="mt-1.5 p-2 rounded-lg bg-amber-500/10 border border-amber-400/30 text-[10px] text-amber-300 flex items-start gap-1.5 leading-snug">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>当前为破框大主播构图，建议主标题控制在 14 字以内，防止右侧人物头部轻微遮挡末尾文字。</span>
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-400 font-semibold block mb-1">副标题 / 补充金句</label>
                        <input
                          value={activeScene.subtitle || ''}
                          onChange={(e) => updateScene(selectedIdx, { subtitle: e.target.value })}
                          className="w-full bg-[#141824] border border-white/10 focus:border-sky-400 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] text-slate-400 font-semibold">本镜口播解说词</label>
                          <span className="text-[10px] font-mono text-emerald-400">
                            预计播报约 {estSpeakSec.toFixed(1)}s
                          </span>
                        </div>
                        <textarea
                          rows={4}
                          value={activeScene.narration}
                          onChange={(e) => updateScene(selectedIdx, { narration: e.target.value })}
                          className="w-full bg-[#141824] border border-white/10 focus:border-sky-400 rounded-lg px-2.5 py-2 text-xs text-white leading-relaxed focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-400 font-semibold block mb-1">画面要点列表（每行 1 条）</label>
                        <textarea
                          rows={4}
                          value={(activeScene.bullets || []).join('\n')}
                          onChange={(e) =>
                            updateScene(selectedIdx, {
                              bullets: e.target.value
                                .split('\n')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                          className="w-full bg-[#141824] border border-white/10 focus:border-sky-400 rounded-lg px-2.5 py-2 text-xs text-white font-mono focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* 分段 B：本地画面素材、22款动效积木、转场与 SFX */}
                  {inspectorTab === 'motion' && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-semibold text-slate-300">画面素材（可选）</span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => setAtlasOpen(true)}
                              className="px-2 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 text-[10px] font-bold flex items-center gap-1"
                              title="从 Frame Atlas 画风库选高清参考图"
                            >
                              <Palette className="w-3 h-3" /> 画风志
                            </button>
                            <button
                              onClick={() => setPickerMode('visual')}
                              className="px-2 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-[10px] font-bold flex items-center gap-1"
                            >
                              <FolderOpen className="w-3 h-3" /> 本地库
                            </button>
                          </div>
                        </div>

                        {activeScene.mediaUrl ? (
                          <div className="relative rounded-xl overflow-hidden border border-emerald-400/40 bg-black h-32">
                            {activeScene.mediaType === 'video' ? (
                              <video src={activeScene.mediaUrl} muted autoPlay loop className="w-full h-full object-cover" />
                            ) : (
                              <img src={activeScene.mediaUrl} alt="素材" className="w-full h-full object-cover" />
                            )}
                            <button
                              onClick={() => updateScene(selectedIdx, { mediaUrl: undefined, mediaType: undefined })}
                              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 text-rose-300 hover:text-white flex items-center justify-center"
                              title="移除素材"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <DropZone
                            compact
                            accept="image/*,video/*"
                            title="拖入本地图片 / 视频 / 软件录屏"
                            onFile={handleDropSceneMedia}
                            disabled={!!busyMsg}
                            icon={<ImageIcon className="w-4 h-4" />}
                          />
                        )}
                        <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={analyzeScreenOnDrop}
                            onChange={(e) => setAnalyzeScreenOnDrop(e.target.checked)}
                            className="accent-sky-400"
                          />
                          录屏拖入时自动识别画面放大焦点
                        </label>
                      </div>

                      <div className="space-y-3 pt-3 border-t border-white/10">
                        <div>
                          <label className="text-[11px] text-slate-400 font-semibold block mb-1">动效积木 (22款免费代码级)</label>
                          <select
                            value={activeScene.block}
                            onChange={(e) => updateScene(selectedIdx, { block: e.target.value })}
                            className="w-full bg-[#141824] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white"
                          >
                            {MOTION_BLOCK_CATALOG.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.isPro ? '★ ' : ''}
                                {b.code} · {b.name}（{b.category}）
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] text-slate-400 font-semibold block mb-1">切镜转场</label>
                            <select
                              value={activeScene.transition || ''}
                              onChange={(e) =>
                                updateScene(selectedIdx, {
                                  transition: e.target.value ? (e.target.value as TransitionId) : undefined,
                                })
                              }
                              className="w-full bg-[#141824] border border-white/10 rounded-lg px-2 py-2 text-xs text-cyan-200"
                            >
                              <option value="">跟随全片默认</option>
                              {TRANSITION_PRESETS.map((tr) => (
                                <option key={tr.id} value={tr.id}>
                                  {tr.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] text-slate-400 font-semibold block mb-1">镜头时长 (秒)</label>
                            <input
                              type="number"
                              step="0.5"
                              min="1.5"
                              max="30"
                              value={activeScene.durationSec}
                              onChange={(e) => updateScene(selectedIdx, { durationSec: parseFloat(e.target.value) || 4 })}
                              className="w-full bg-[#141824] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white font-mono"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-[11px] text-slate-400 font-semibold block mb-1">切镜踩点 SFX（点喇叭试听）</label>
                          <div className="flex items-center gap-1.5">
                            <select
                              value={activeScene.sfx || 'auto'}
                              onChange={(e) => updateScene(selectedIdx, { sfx: e.target.value as SfxId })}
                              className="flex-1 min-w-0 bg-[#141824] border border-white/10 rounded-lg px-2 py-2 text-xs text-amber-200"
                            >
                              {SFX_CATALOG.map((sx) => (
                                <option key={sx.id} value={sx.id}>
                                  {sx.name}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => playSfxPreview(activeScene.sfx)}
                              className="p-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/30 text-amber-300"
                              title="试听该音效"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 分段 C：可视化 3D 主播舞台导演 + Frame Atlas 一键换人物素材 */}
                  {inspectorTab === 'avatar' && (
                    <div className="space-y-4">
                      {/* 当前人物形象卡片 + 一键更换 Frame Atlas / 本地人物素材 */}
                      <div className="rounded-xl bg-gradient-to-br from-sky-500/10 to-[#141824] border border-sky-400/30 p-3 space-y-2.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={
                              storyboard.avatar?.useCustomAvatar && storyboard.avatar?.customImageUrl
                                ? storyboard.avatar.customImageUrl
                                : '/static/brand/visemes/viseme_X.png'
                            }
                            alt="当前主播"
                            className="w-12 h-12 rounded-xl object-cover bg-slate-950 border border-white/15 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-white truncate">
                              {storyboard.avatar?.useCustomAvatar
                                ? storyboard.avatar.customImageLabel || '自定义人物素材'
                                : '默认 3D 舒缓口型主播'}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {storyboard.avatar?.useCustomAvatar ? 'Frame Atlas / 自定义素材' : '舒缓自然口型 · 零雪花单图层'}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => setAtlasOpen(true)}
                          className="w-full py-1.5 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5"
                        >
                          <Palette className="w-3.5 h-3.5" /> 更换人物素材 (Frame Atlas / 上传)
                        </button>
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#141824] border border-white/10">
                        <span className="text-xs font-bold text-white">本镜显示人物出镜</span>
                        <input
                          type="checkbox"
                          checked={activeScene.showAvatar !== false}
                          onChange={(e) => updateScene(selectedIdx, { showAvatar: e.target.checked })}
                          className="accent-sky-400 w-4 h-4 cursor-pointer"
                        />
                      </div>

                      {/* 形态可视化点选卡片 */}
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-semibold text-slate-300 block">选择人物外形（点选实时变形）</label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {SHAPE_VISUAL_CARDS.map((card) => {
                            const active = (activeScene.avatarShape || '') === card.id;
                            return (
                              <button
                                key={card.id || 'auto'}
                                onClick={() =>
                                  updateScene(selectedIdx, {
                                    avatarShape: card.id ? (card.id as AvatarShape) : undefined,
                                  })
                                }
                                className={`p-2 rounded-xl border text-left transition ${
                                  active
                                    ? 'bg-cyan-500/20 border-cyan-400/60 text-white'
                                    : 'bg-[#141824] border-white/5 text-slate-300 hover:border-white/20'
                                }`}
                              >
                                <div className="text-xs font-bold">{card.label}</div>
                                <div className="text-[10px] text-slate-400 mt-0.5">{card.hint}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 舞台站位九宫格直观点击 */}
                      <div className="space-y-1.5 pt-2 border-t border-white/10">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-semibold text-slate-300">点击选择舞台站位（高阻尼沉稳过渡）</label>
                          <button
                            onClick={() => updateScene(selectedIdx, { avatarPosition: undefined })}
                            className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                              !activeScene.avatarPosition
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            自动导演
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-[#080A10] border border-white/10">
                          {[1, 2, 3].map((row) =>
                            [1, 2, 3].map((col) => {
                              const cell = POSITION_GRID.find((c) => c.row === row && c.col === col);
                              if (!cell) {
                                return <div key={`${row}-${col}`} className="h-9 rounded-lg bg-white/[0.02]" />;
                              }
                              const active = activeScene.avatarPosition === cell.id;
                              return (
                                <button
                                  key={cell.id}
                                  onClick={() => updateScene(selectedIdx, { avatarPosition: cell.id })}
                                  className={`h-9 rounded-lg text-[11px] font-bold border transition ${
                                    active
                                      ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow'
                                      : 'bg-[#141824] text-slate-300 border-white/10 hover:border-emerald-400/50'
                                  }`}
                                >
                                  {cell.label}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* 大小缩放 + 快捷档位 */}
                      <div className="space-y-2 pt-2 border-t border-white/10">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-300 font-semibold">大小缩放</span>
                          <span className="font-mono text-cyan-300 font-bold">
                            {(activeScene.avatarScale ?? 1.05).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0.6"
                          max="1.8"
                          step="0.05"
                          value={activeScene.avatarScale ?? 1.05}
                          onChange={(e) => updateScene(selectedIdx, { avatarScale: parseFloat(e.target.value) })}
                          className="w-full accent-cyan-400"
                        />
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { v: 0.92, l: '紧凑 0.92x' },
                            { v: 1.08, l: '标准 1.08x' },
                            { v: 1.32, l: '大主播 1.32x' },
                          ].map((p) => (
                            <button
                              key={p.v}
                              onClick={() => updateScene(selectedIdx, { avatarScale: p.v })}
                              className="py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-mono text-slate-300"
                            >
                              {p.l}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={applyAvatarStyleToAll}
                        className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition"
                      >
                        将本镜形状与站位一键同步到全部镜头
                      </button>
                    </div>
                  )}
                </div>
              )}
            </aside>
          </div>

          {/* 底部通栏：三层多轨时间轴 */}
          <ProTimeline
            scenes={storyboard.scenes}
            subtitles={storyboard.subtitles || []}
            totalSec={totalSec}
            selectedIdx={selectedIdx}
            hasAudio={hasAudio}
            bgmName={storyboard.audio?.bgmName}
            lufs={storyboard.audio?.lufs}
            onSelectScene={selectAndSeekScene}
            onSeekSec={seekToSec}
            onAddScene={addScene}
          />
        </div>
      )}

      {/* ==================== 阶段 02：同工程无缝内嵌 2K 大字封面工厂 ==================== */}
      {stage === 'cover' && (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-6xl mx-auto">
            <CoverStudioView
              projectId={storyboard.projectId}
              initialConfig={storyboard.cover}
              onNotify={onNotify}
            />
          </div>
        </div>
      )}

      {/* ==================== 阶段 03：成品全套交付验收台（一键开文件夹 + 封面 + 剪映 + 4平台文案） ==================== */}
      {stage === 'deliver' && (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 左列：成片交付监视器 + Auto-QA */}
            <div className="lg:col-span-5 space-y-4 min-w-0">
              <div className="rounded-2xl bg-[#11141E] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white flex items-center gap-2">
                    <PackageCheck className="w-4 h-4 text-emerald-400" /> 成片交付监视器
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenFolder('renders')}
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold flex items-center gap-1"
                      title={projectDir ? `打开 ${projectDir}\\renders` : '在资源管理器中打开成片目录'}
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-sky-400" /> 打开目录
                    </button>
                    {renders[0] && (
                      <a
                        href={renders[0]}
                        download
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> 下载 MP4
                      </a>
                    )}
                  </div>
                </div>
                {renders[0] ? (
                  <video src={renders[0]} controls className="w-full max-h-[380px] rounded-xl bg-black object-contain" />
                ) : (
                  <div className="h-56 rounded-xl bg-black/50 border border-dashed border-white/10 flex flex-col items-center justify-center gap-3 text-xs text-slate-400">
                    <span>当前工程尚未渲染最终 MP4 成片</span>
                    <button
                      onClick={handleSaveAndOneClick}
                      className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-black flex items-center gap-1.5"
                    >
                      <Rocket className="w-3.5 h-3.5" /> 立即一键全自动出片
                    </button>
                  </div>
                )}
              </div>

              {qaReport && (
                <div className="rounded-2xl bg-[#11141E] border border-white/10 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" /> Auto-QA 严苛体检
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-xs font-black">
                      {qaReport.score} 分 · {qaReport.grade}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {(qaReport.checks || []).map((c: any) => (
                      <div key={c.id} className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg bg-black/30">
                        <span className="text-slate-300 shrink-0">{c.name}</span>
                        <span className={`truncate font-mono ${c.status === 'pass' ? 'text-emerald-400' : 'text-amber-400'}`}>
                          {c.detail}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 右列：2K封面 + 剪映草稿 + 4平台发布文案 */}
            <div className="lg:col-span-7 space-y-4 min-w-0">
              <div className="rounded-2xl bg-[#11141E] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">2K 大字艺术封面 ({covers.length})</span>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleOpenFolder('cover')}
                      className="text-xs text-slate-300 hover:text-white flex items-center gap-1"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-sky-400" /> 打开封面目录
                    </button>
                    <button
                      onClick={() => setStage('cover')}
                      className="text-xs text-sky-400 hover:text-sky-300 font-semibold"
                    >
                      微调封面文案/模板 →
                    </button>
                  </div>
                </div>
                {covers.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    {covers.map((c, idx) => (
                      <div key={idx} className="rounded-xl bg-black/30 border border-white/10 p-2 space-y-2">
                        <img src={c.url} alt={c.aspect} className="w-full h-36 object-contain rounded-lg" />
                        <div className="flex items-center justify-between text-xs px-1">
                          <span className="font-mono text-sky-300">{c.aspect}</span>
                          <a href={c.url} download className="text-white hover:text-sky-300 font-semibold">
                            下载 PNG
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 py-3">点右上角「一键全自动出片」会自动配齐横竖双版 2K 封面。</div>
                )}
              </div>

              <div className="rounded-2xl bg-[#11141E] border border-white/10 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white flex items-center gap-2">
                    <FolderOutput className="w-4 h-4 text-emerald-400" /> 剪映专业版草稿联动
                  </span>
                  <button
                    onClick={handleExportJianying}
                    disabled={!!busyMsg}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 text-xs font-bold"
                  >
                    一键导出剪映草稿
                  </button>
                </div>
                {draftRes && (
                  <div className="p-2.5 rounded-xl bg-black/40 border border-emerald-400/20 text-[11px] font-mono text-emerald-200 break-all">
                    ✅ 已导出：{draftRes.draftDir}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#11141E] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-amber-400" /> 4 平台爆款发布文案包（本地零费用）
                  </span>
                  <button
                    onClick={handleGenPublishKit}
                    disabled={!!busyMsg}
                    className="px-3.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-300 text-xs font-bold"
                  >
                    {publishKit ? '刷新 4 平台文案' : '即时生成 4 平台文案'}
                  </button>
                </div>

                {publishKit && (
                  <div className="space-y-3">
                    <div className="flex gap-1.5">
                      {(
                        [
                          { k: 'douyin', l: '抖音' },
                          { k: 'xiaohongshu', l: '小红书' },
                          { k: 'bilibili', l: 'B站' },
                          { k: 'channels', l: '微信视频号' },
                        ] as Array<{ k: PlatformKey; l: string }>
                      ).map((p) => (
                        <button
                          key={p.k}
                          onClick={() => setPlatformTab(p.k)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                            platformTab === p.k
                              ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                              : 'border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          {p.l}
                        </button>
                      ))}
                    </div>

                    {publishKit[platformTab] && (
                      <div className="space-y-2 text-xs">
                        {[
                          { k: 'title', label: '爆款标题', val: publishKit[platformTab].title },
                          {
                            k: 'cap',
                            label: '正文 + 话题标签',
                            val: `${publishKit[platformTab].caption}\n\n${(publishKit[platformTab].hashtags || []).join(' ')}`,
                          },
                          { k: 'cmt', label: '置顶互动首评', val: publishKit[platformTab].pinnedComment },
                        ].map((row) => (
                          <div key={row.k} className="p-2.5 rounded-xl bg-black/35 border border-white/5 space-y-1">
                            <div className="flex items-center justify-between text-[11px] text-slate-400">
                              <span>{row.label}</span>
                              <button
                                onClick={() => copyText(`${platformTab}_${row.k}`, row.val || '')}
                                className="text-sky-400 hover:text-sky-300 flex items-center gap-1"
                              >
                                {copiedKey === `${platformTab}_${row.k}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                {copiedKey === `${platformTab}_${row.k}` ? '已复制' : '复制'}
                              </button>
                            </div>
                            <div className="text-slate-100 whitespace-pre-wrap leading-relaxed">{row.val}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
