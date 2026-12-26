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
  LipSyncMode,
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
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FolderOpen,
  FolderOutput,
  Image as ImageIcon,
  Layers,
  Mic,
  Music,
  PackageCheck,
  Play,
  Rocket,
  Save,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { DropZone } from '../components/DropZone';
import { MediaPickerModal, VaultMediaItem } from '../components/MediaPickerModal';
import { SubtitleEditorPanel } from '../components/SubtitleEditorPanel';
import { ProTimeline } from '../components/ProTimeline';
import { CoverStudioView } from './CoverStudioView';

interface EditorViewProps {
  storyboard: StoryboardData;
  qaReport: any;
  renders?: string[];
  covers?: Array<{ aspect: string; url: string }>;
  publishKit?: any;
  onChange: (sb: StoryboardData) => void;
  onBackHome: () => void;
  onTriggerOneClick: () => void;
  onNotify: (msg: string) => void;
}

type StageKey = 'edit' | 'cover' | 'deliver';
type LeftPanelTab = 'scenes' | 'media' | 'subtitles';
type PlatformKey = 'douyin' | 'xiaohongshu' | 'bilibili' | 'channels';

export const EditorView: React.FC<EditorViewProps> = ({
  storyboard,
  qaReport,
  renders = [],
  covers = [],
  publishKit: initialPublishKit,
  onChange,
  onBackHome,
  onTriggerOneClick,
  onNotify,
}) => {
  const playerRef = useRef<PlayerRef>(null);
  const [stage, setStage] = useState<StageKey>('edit');
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('scenes');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [pickerMode, setPickerMode] = useState<'visual' | 'bgm' | null>(null);
  const [voiceEngine, setVoiceEngine] = useState<'auto' | 'local-clone' | 'cosyvoice' | 'indextts' | 'edge'>('auto');
  const [analyzeScreenOnDrop, setAnalyzeScreenOnDrop] = useState(true);
  const [s2vRes, setS2vRes] = useState<'480P' | '720P'>('480P');

  // 交付台状态
  const [publishKit, setPublishKit] = useState<any>(initialPublishKit || null);
  const [platformTab, setPlatformTab] = useState<PlatformKey>('douyin');
  const [draftRes, setDraftRes] = useState<any>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setPublishKit(initialPublishKit || null);
  }, [initialPublishKit, storyboard.projectId]);

  const preset = ASPECT_PRESETS[storyboard.aspect] || ASPECT_PRESETS['9:16'];
  const fps = storyboard.fps || 60;
  const totalSec =
    storyboard.totalDurationSec ||
    storyboard.scenes.reduce((a, s) => a + (s.durationSec || 4), 0) ||
    15;
  const durationInFrames = Math.max(60, Math.ceil(totalSec * fps));
  const activeScene = storyboard.scenes[selectedIdx] || storyboard.scenes[0];
  const hasAudio = Boolean(storyboard.audio?.masterUrl);

  // 键盘快捷键：Ctrl+S 保存，非输入状态下 Space 播放/暂停
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      } else if (stage === 'edit' && e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
        e.preventDefault();
        playerRef.current?.toggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const selectAndSeekScene = (idx: number) => {
    setSelectedIdx(idx);
    const sc = storyboard.scenes[idx];
    if (sc && playerRef.current) {
      playerRef.current.seekTo(Math.max(0, Math.round((sc.startSec || 0) * fps)));
    }
  };

  const seekToSec = (sec: number) => {
    if (playerRef.current) {
      playerRef.current.seekTo(Math.max(0, Math.round(sec * fps)));
    }
  };

  const recalcTimeline = (scenes: StoryboardData['scenes']) => {
    let cursor = 0;
    const recalc = scenes.map((s) => {
      const item = { ...s, startSec: Number(cursor.toFixed(3)) };
      cursor += Number(s.durationSec || 4);
      return item;
    });
    return { scenes: recalc, totalDurationSec: Number(cursor.toFixed(3)) };
  };

  const updateScene = (idx: number, patch: any) => {
    const next = [...storyboard.scenes];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...storyboard, ...recalcTimeline(next) });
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
    const next = [...storyboard.scenes];
    next.splice(idx + 1, 0, { ...src, id: `s_${Date.now()}` });
    onChange({ ...storyboard, ...recalcTimeline(next) });
    setSelectedIdx(idx + 1);
  };

  const addScene = () => {
    const next = [
      ...storyboard.scenes,
      {
        id: `s_${Date.now()}`,
        block: 'IP17_KineticType' as MotionBlockId,
        kicker: `0${storyboard.scenes.length + 1} / 新增镜头`,
        title: '核心亮点暴击拆解',
        subtitle: '3~5 秒高完播节奏，可直接拖入素材或一键 AI 配图',
        narration: '这里写本镜口播文案，点右上角「一键全自动出片」自动克隆配音、配字幕并渲染成片。',
        startSec: totalSec,
        durationSec: 4.5,
        transition: storyboard.defaultTransition || 'smooth-slide',
        sfx: 'auto' as SfxId,
        bullets: ['亮点一', '亮点二', '亮点三'],
      },
    ];
    onChange({ ...storyboard, ...recalcTimeline(next) });
    setSelectedIdx(next.length - 1);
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
    setBusyMsg('正在执行发音清洗 → 克隆配音 → -16 LUFS 响度对齐 → 生成 8 音素精准口型与词级字幕...');
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
      const res = await api.voiceStoryboard(storyboard.projectId, { engine: voiceEngine, fps });
      const ref = await api.getProject(storyboard.projectId);
      onChange(ref.storyboard);
      onNotify(`✅ 配音与 8 音素精准口型已同步（${res.result.engine_used} · ${res.result.lufs} LUFS）`);
    } catch (e: any) {
      onNotify(`❌ 配音失败: ${e.message}`);
    } finally {
      setBusyMsg(null);
    }
  };

  const handleGenerateAiTalkingAvatar = async () => {
    setBusyMsg(`正在调用阿里通义 Wan2.2-S2V (${s2vRes}) 生成电影级 AI 活体对口型视频（真实唇形 + 眨眼 + 手势 + 绿幕透明抠像）...`);
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
      await api.generateTalkingAvatar(storyboard.projectId, s2vRes, Math.min(30, fps));
      const ref = await api.getProject(storyboard.projectId);
      onChange(ref.storyboard);
      onNotify('🎬 电影级 AI 活体对口型视频已激活！点击空格播放立享真实皮克斯级唇形、眨眼与手势！');
    } catch (e: any) {
      onNotify(`❌ AI 活体对口型生成失败: ${e.message}`);
    } finally {
      setBusyMsg(null);
    }
  };

  const handleRefreshPhonemes = async () => {
    setBusyMsg('正在用 pypinyin + Rhubarb 声学音素对齐器重算 8 大精准嘴型与自然眨眼曲线...');
    try {
      const r = await api.refreshPhonemes(storyboard.projectId);
      const ref = await api.getProject(storyboard.projectId);
      onChange(ref.storyboard);
      onNotify(`✅ 8 音素精准对口型重算完成（引擎：${r.result?.engine}）`);
    } catch (e: any) {
      onNotify(`❌ 音素对齐失败: ${e.message}`);
    } finally {
      setBusyMsg(null);
    }
  };

  const handleDropNarration = async (file: File) => {
    setBusyMsg(`正在导入新口播「${file.name}」：去气口 → -16 LUFS → 识别精校字幕 → 提取自然口型...`);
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
    setBusyMsg(`正在绑定镜头素材「${file.name}」并同步归档到素材库...`);
    try {
      const res = await api.uploadSceneMedia(storyboard.projectId, file, analyzeScreenOnDrop);
      const visualBlocks: MotionBlockId[] = ['IP10_ScreenFocus', 'IP15_SplitShowcase', 'IP18_BrowserShowcase', 'IP22_FullBleedBroll', 'IP23_StyleWallGrid', 'IP24_StyleSpotlight'];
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

  const handleGenerateAiBroll = async () => {
    if (!activeScene) return;
    const prompt = `${activeScene.title}，${activeScene.subtitle || activeScene.narration || ''}`.slice(0, 120);
    setBusyMsg(`正在调用百炼 wan2.6-image 为第 ${selectedIdx + 1} 镜生成专属高清配图...`);
    try {
      const res = await api.generateAiBroll(storyboard.projectId, {
        prompt,
        aspect: storyboard.aspect,
        theme: activeScene.themeOverride || storyboard.theme,
      });
      const visualBlocks: MotionBlockId[] = ['IP10_ScreenFocus', 'IP15_SplitShowcase', 'IP18_BrowserShowcase', 'IP22_FullBleedBroll', 'IP23_StyleWallGrid', 'IP24_StyleSpotlight'];
      const patch: any = { mediaUrl: res.url, mediaType: 'image' };
      if (!visualBlocks.includes(activeScene.block)) {
        patch.block = 'IP22_FullBleedBroll';
      }
      updateScene(selectedIdx, patch);
      onNotify(`🎨 AI 专属配图已生成并绑定至第 ${selectedIdx + 1} 镜`);
    } catch (e: any) {
      onNotify(`❌ AI 配图失败: ${e.message}`);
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
        onNotify(`🎵 BGM「${item.name}」已混音完成`);
      } catch (e: any) {
        onNotify(`❌ BGM 混音失败: ${e.message}`);
      } finally {
        setBusyMsg(null);
      }
    } else {
      const visualBlocks: MotionBlockId[] = ['IP10_ScreenFocus', 'IP15_SplitShowcase', 'IP18_BrowserShowcase', 'IP22_FullBleedBroll', 'IP23_StyleWallGrid', 'IP24_StyleSpotlight'];
      const patch: any = { mediaUrl: item.url, mediaType: item.type === 'video' ? 'video' : 'image' };
      if (activeScene && !visualBlocks.includes(activeScene.block)) {
        patch.block = item.type === 'video' ? 'IP18_BrowserShowcase' : 'IP22_FullBleedBroll';
      }
      updateScene(selectedIdx, patch);
      onNotify(`✅ 已绑定素材「${item.name}」到第 ${selectedIdx + 1} 镜`);
    }
  };

  const handleSubtitleAiAction = async (action: 'polish' | 'bilingual') => {
    setBusyMsg(action === 'bilingual' ? '正在生成电影感中英双语字幕...' : '正在用 Qwen 精校全片同音错别字...');
    try {
      const res = await api.subtitleAction(storyboard.projectId, action, storyboard.subtitles || []);
      onChange({
        ...storyboard,
        subtitles: res.subtitles || storyboard.subtitles,
        captionStyle: (res.captionStyle as CaptionStyleId) || storyboard.captionStyle,
      });
      onNotify(action === 'bilingual' ? '🌐 全片中英双语字幕已启用' : '✨ 字幕错别字精校完成');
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
    setBusyMsg('AI 运营总监正在生成抖音 / 小红书 / B站 / 视频号 4 平台文案...');
    try {
      const res = await api.generatePublishKit(storyboard.projectId);
      setPublishKit(res.kit);
      onNotify('✅ 4 平台爆款发布文案已生成');
    } catch (e: any) {
      onNotify(`❌ 生成失败: ${e.message}`);
    } finally {
      setBusyMsg(null);
    }
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {}
  };

  return (
    <div className="flex flex-col h-[calc(100vh-1rem)] -m-5 bg-[#0A0C12] text-slate-100 overflow-hidden">
      <MediaPickerModal
        open={pickerMode !== null}
        mode={pickerMode || 'visual'}
        onClose={() => setPickerMode(null)}
        onSelect={handleSelectVaultItem}
      />

      {/* ==================== 顶部极简单行专业工具条（干净、克制、有主线） ==================== */}
      <header className="h-14 shrink-0 px-4 border-b border-white/10 bg-[#0D1018] flex items-center justify-between gap-4">
        {/* 左：返回 + 工程名 + 画幅 */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBackHome}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            title="返回首页"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate max-w-[240px]" title={storyboard.title}>
              {storyboard.title}
            </div>
            <div className="text-[10px] font-mono text-slate-500">
              {storyboard.aspect} · {fps}fps · {storyboard.scenes.length} 镜 · {totalSec.toFixed(1)}s
            </div>
          </div>
        </div>

        {/* 中：清晰 3 阶段工作流主线（告别孤岛跳转！） */}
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
                stage === s.id
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className={`font-mono text-[10px] ${stage === s.id ? 'text-slate-900' : 'text-slate-500'}`}>
                {s.step}
              </span>
              {s.label}
            </button>
          ))}
        </div>

        {/* 右：仅留 2 个干净动作（保存 + 唯一醒目的一键全自动出片） */}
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

      {/* 极细内联状态条（仅在局部异步动作时展示） */}
      {busyMsg && (
        <div className="px-4 py-2 bg-sky-500/15 border-b border-sky-400/30 text-xs text-sky-200 flex items-center gap-2 shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-sky-400 animate-spin shrink-0" />
          <span>{busyMsg}</span>
        </div>
      )}

      {/* ==================== 阶段 01：专业三栏非编精剪台 + 底部多轨时间轴 ==================== */}
      {stage === 'edit' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* 左栏：资源与结构抽屉 (300px) */}
            <aside className="w-[310px] shrink-0 border-r border-white/10 bg-[#0D1018] flex flex-col min-h-0">
              <div className="grid grid-cols-3 border-b border-white/10 p-1.5 gap-1 bg-[#0A0C12]">
                {[
                  { id: 'scenes', label: '分镜', icon: Layers },
                  { id: 'media', label: '声音/素材', icon: Music },
                  { id: 'subtitles', label: '字幕', icon: Type },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setLeftTab(t.id as LeftPanelTab)}
                      className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition ${
                        leftTab === t.id
                          ? 'bg-white/10 text-white'
                          : 'text-slate-500 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" /> {t.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {leftTab === 'scenes' && (
                  <>
                    {storyboard.scenes.map((sc, idx) => {
                      const isSel = idx === selectedIdx;
                      const meta = MOTION_BLOCK_CATALOG.find((b) => b.id === sc.block);
                      return (
                        <div
                          key={sc.id || idx}
                          onClick={() => selectAndSeekScene(idx)}
                          className={`p-2.5 rounded-xl border cursor-pointer transition ${
                            isSel
                              ? 'bg-sky-500/15 border-sky-400/60'
                              : 'bg-[#121622] border-white/5 hover:border-white/15'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="text-[10px] font-mono font-bold text-sky-300 flex items-center gap-1">
                              <Play className="w-2.5 h-2.5" />#{idx + 1} · {meta?.code} · {sc.durationSec?.toFixed(1)}s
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

                {leftTab === 'media' && (
                  <div className="space-y-4">
                    {/* 双核精准对口型与灵动人物导演总控 */}
                    <div className="rounded-xl bg-gradient-to-b from-sky-500/10 to-indigo-500/5 border border-sky-400/30 p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono font-bold text-sky-300">🎭 双核精准对口型引擎</span>
                        {storyboard.avatar?.talkingVideoUrl ? (
                          <span className="text-[10px] font-mono text-emerald-400 font-bold">● AI活体已就绪</span>
                        ) : (
                          <span className="text-[10px] font-mono text-amber-300">● 8音素实时中</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={s2vRes}
                          onChange={(e) => setS2vRes(e.target.value as '480P' | '720P')}
                          className="bg-[#0B0E16] border border-white/15 rounded-lg px-2 py-1.5 text-[11px] font-mono text-sky-300"
                        >
                          <option value="480P">480P 极速</option>
                          <option value="720P">720P 高清</option>
                        </select>
                        <button
                          onClick={handleGenerateAiTalkingAvatar}
                          disabled={!!busyMsg}
                          className="flex-1 py-1.5 px-2.5 rounded-lg bg-gradient-to-r from-sky-400 to-cyan-400 hover:brightness-110 text-slate-950 text-[11px] font-black disabled:opacity-50"
                        >
                          🎬 生成 AI 电影活体口型
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={storyboard.avatar?.lipSyncMode || (storyboard.avatar?.talkingVideoUrl ? 'ai-video' : 'phoneme-viseme')}
                          onChange={(e) =>
                            onChange({
                              ...storyboard,
                              avatar: {
                                ...(storyboard.avatar || { enabled: true, bustUrl: '/static/brand/ip_bust.png', avatarUrl: '/static/brand/ip_avatar.png', name: 'iPan AI' }),
                                lipSyncMode: e.target.value as LipSyncMode,
                              },
                            })
                          }
                          className="flex-1 bg-[#0B0E16] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-slate-200"
                        >
                          <option value="ai-video">优先：AI 电影活体视频 (Wan2.2-S2V)</option>
                          <option value="phoneme-viseme">本地：8 音素 Viseme + 眨眼</option>
                        </select>
                        <button
                          onClick={handleRefreshPhonemes}
                          disabled={!!busyMsg}
                          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] text-slate-200 shrink-0"
                          title="重算 8 音素与眨眼曲线"
                        >
                          ⚡ 重算音素
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        <select
                          value={storyboard.avatar?.shape || 'auto'}
                          onChange={(e) =>
                            onChange({
                              ...storyboard,
                              avatar: {
                                ...(storyboard.avatar || { enabled: true, bustUrl: '/static/brand/ip_bust.png', avatarUrl: '/static/brand/ip_avatar.png', name: 'iPan AI' }),
                                shape: e.target.value as AvatarShape,
                              },
                            })
                          }
                          className="bg-[#0B0E16] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-cyan-200"
                        >
                          {AVATAR_SHAPES.map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                        <select
                          value={storyboard.avatar?.position || 'auto'}
                          onChange={(e) =>
                            onChange({
                              ...storyboard,
                              avatar: {
                                ...(storyboard.avatar || { enabled: true, bustUrl: '/static/brand/ip_bust.png', avatarUrl: '/static/brand/ip_avatar.png', name: 'iPan AI' }),
                                position: e.target.value as AvatarPosition,
                              },
                            })
                          }
                          className="bg-[#0B0E16] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-emerald-200"
                        >
                          {AVATAR_POSITIONS.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* 全片口播替换 / 克隆配音 */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-mono font-bold text-slate-400 uppercase">全片人声与配音</div>
                      <DropZone
                        compact
                        accept="audio/*,video/*"
                        title="拖入口播视频/录音替换全片声音"
                        subtitle="自动去气口 + -16 LUFS + 对口型"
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
                          <option value="auto">智能自适应声源</option>
                          <option value="local-clone">本地免费克隆 (OpenVoice V2 CPU)</option>
                          <option value="cosyvoice">CosyVoice 云端克隆</option>
                          <option value="edge">Edge-TTS 极速主播</option>
                          <option value="indextts">IndexTTS 本地 GPU</option>
                        </select>
                        <button
                          onClick={handleQuickVoiceOnly}
                          disabled={!!busyMsg}
                          className="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold shrink-0"
                        >
                          重新配音
                        </button>
                      </div>
                    </div>

                    {/* 背景音乐 BGM */}
                    <div className="space-y-2 pt-3 border-t border-white/10">
                      <div className="text-[11px] font-mono font-bold text-slate-400 uppercase">背景音乐 (侧链闪避)</div>
                      <button
                        onClick={() => setPickerMode('bgm')}
                        disabled={!!busyMsg}
                        className="w-full py-2.5 px-3 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/30 text-purple-200 text-xs font-bold flex items-center justify-center gap-2"
                      >
                        <Music className="w-4 h-4" />
                        {storyboard.audio?.bgmName ? `已选：${storyboard.audio.bgmName.slice(0, 14)}` : '从 F:\\iMusic 挑一首 BGM'}
                      </button>
                    </div>

                    {/* 全局视频规格 */}
                    <div className="space-y-2.5 pt-3 border-t border-white/10">
                      <div className="text-[11px] font-mono font-bold text-slate-400 uppercase">全片画幅与视觉基调</div>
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
                      <select
                        value={storyboard.theme}
                        onChange={(e) => onChange({ ...storyboard, theme: e.target.value as ThemeId })}
                        className="w-full bg-[#141824] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-slate-200"
                      >
                        {Object.values(STUDIO_THEMES).map((t) => (
                          <option key={t.id} value={t.id}>
                            视觉主题：{t.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={storyboard.defaultTransition || 'smooth-slide'}
                        onChange={(e) => onChange({ ...storyboard, defaultTransition: e.target.value as TransitionId })}
                        className="w-full bg-[#141824] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-cyan-200"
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

                {leftTab === 'subtitles' && (
                  <SubtitleEditorPanel
                    subtitles={storyboard.subtitles || []}
                    busy={!!busyMsg}
                    onChange={(nextSubs) => onChange({ ...storyboard, subtitles: nextSubs })}
                    onSeekSec={seekToSec}
                    onAiAction={handleSubtitleAiAction}
                  />
                )}
              </div>
            </aside>

            {/* 中栏：绝对视觉主角 · 电影级 60fps 中央监视器 */}
            <section className="flex-1 flex flex-col items-center justify-between p-4 bg-[#07090E] min-w-0 overflow-hidden">
              {/* 监视器顶部轻质状态条 */}
              <div className="w-full max-w-2xl flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-mono font-bold text-cyan-400 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  MONITOR · {preset.width}×{preset.height} @ {fps}fps
                </span>
                <div className="flex items-center gap-3">
                  <select
                    value={storyboard.captionStyle || 'pill'}
                    onChange={(e) => onChange({ ...storyboard, captionStyle: e.target.value as CaptionStyleId })}
                    className="bg-[#121622] border border-white/10 rounded-md px-2 py-1 text-[11px] text-slate-200"
                  >
                    <option value="pill">字幕：磨砂胶囊</option>
                    <option value="tiktok-bounce">字幕：TikTok 弹跳 🔥</option>
                    <option value="bold-stroke">字幕：无框粗描边</option>
                    <option value="bilingual-cinema">字幕：电影中英双语</option>
                  </select>
                  <label className="flex items-center gap-1 cursor-pointer hover:text-white">
                    <input
                      type="checkbox"
                      checked={storyboard.avatar?.enabled !== false}
                      onChange={(e) =>
                        onChange({
                          ...storyboard,
                          avatar: {
                            ...(storyboard.avatar || { bustUrl: '/static/brand/ip_bust.png', avatarUrl: '/static/brand/ip_avatar.png', name: 'iPan AI' }),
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

              {/* 居中大屏 60fps 播放器 */}
              <div className="flex-1 w-full flex items-center justify-center py-2 min-h-0">
                <div
                  className="rounded-xl overflow-hidden border border-white/15 shadow-2xl bg-black max-h-full"
                  style={{
                    height: storyboard.aspect === '16:9' ? 'auto' : '100%',
                    width: storyboard.aspect === '16:9' ? 'min(100%, 720px)' : 'auto',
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

              <div className="text-[11px] text-slate-500 font-mono">
                空格 Space 播放/暂停 · 人物随场景自动弹簧飞移缩放变形 · {storyboard.avatar?.talkingVideoUrl && storyboard.avatar?.lipSyncMode !== 'phoneme-viseme' ? 'AI 电影活体对口型已激活' : '8 音素 Viseme + 真实眨眼已启用'}
              </div>
            </section>

            {/* 右栏：剪映 / Figma 级专业属性检查器 Inspector (330px) */}
            <aside className="w-[330px] shrink-0 border-l border-white/10 bg-[#0D1018] flex flex-col min-h-0">
              <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between bg-[#0A0C12]">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                  第 {selectedIdx + 1} 镜 · 属性检查器
                </span>
                <span className="text-[10px] font-mono text-slate-500">{activeScene?.block.slice(0, 4)}</span>
              </div>

              {activeScene && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {/* 分组 1：画面与素材绑定 */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono font-bold text-slate-400">画面素材（可选叠加）</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={handleGenerateAiBroll}
                          disabled={!!busyMsg}
                          className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[10px] font-bold"
                        >
                          ✨ AI配图
                        </button>
                        <button
                          onClick={() => setPickerMode('visual')}
                          className="px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-[10px] font-bold flex items-center gap-1"
                        >
                          <FolderOpen className="w-3 h-3" /> 素材库
                        </button>
                      </div>
                    </div>

                    {activeScene.mediaUrl ? (
                      <div className="relative rounded-xl overflow-hidden border border-emerald-400/40 bg-black h-28">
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
                        title="拖入图片 / 视频 / 软件录屏"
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
                      录屏拖入时自动识别放大焦点
                    </label>
                  </div>

                  {/* 分组 1.5：本镜人物灵动舞台运镜（形状 / 站位 / 变大缩放） */}
                  <div className="space-y-2.5 pt-3 border-t border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono font-bold text-cyan-400">🎭 本镜人物形状 · 站位 · 缩放</span>
                      <label className="flex items-center gap-1 text-[10px] text-slate-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={activeScene.showAvatar !== false}
                          onChange={(e) => updateScene(selectedIdx, { showAvatar: e.target.checked })}
                          className="accent-sky-400"
                        />
                        出镜
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-1">人物外形形状</label>
                        <select
                          value={activeScene.avatarShape || ''}
                          onChange={(e) =>
                            updateScene(selectedIdx, {
                              avatarShape: e.target.value ? (e.target.value as AvatarShape) : undefined,
                            })
                          }
                          className="w-full bg-[#141824] border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-cyan-200"
                        >
                          <option value="">✨ 自动随场景变形</option>
                          {AVATAR_SHAPES.filter((s) => s.id !== 'auto').map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-1">舞台站位运镜</label>
                        <select
                          value={activeScene.avatarPosition || ''}
                          onChange={(e) =>
                            updateScene(selectedIdx, {
                              avatarPosition: e.target.value ? (e.target.value as AvatarPosition) : undefined,
                            })
                          }
                          className="w-full bg-[#141824] border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-emerald-200"
                        >
                          <option value="">✨ 自动导演运镜</option>
                          {AVATAR_POSITIONS.filter((p) => p.id !== 'auto').map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <span className="shrink-0">大小缩放</span>
                      <input
                        type="range"
                        min="0.6"
                        max="2.0"
                        step="0.05"
                        value={activeScene.avatarScale ?? 1.1}
                        onChange={(e) => updateScene(selectedIdx, { avatarScale: parseFloat(e.target.value) })}
                        className="flex-1 accent-cyan-400"
                      />
                      <span className="font-mono text-cyan-300 w-10 text-right">
                        {(activeScene.avatarScale ?? 1.1).toFixed(2)}x
                      </span>
                    </div>
                  </div>

                  {/* 分组 2：动效、转场与音效 */}
                  <div className="space-y-2.5 pt-3 border-t border-white/10">
                    <div className="text-[11px] font-mono font-bold text-slate-400">动效积木 · 转场 · 踩点 SFX</div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">动效积木 (22款)</label>
                      <select
                        value={activeScene.block}
                        onChange={(e) => updateScene(selectedIdx, { block: e.target.value })}
                        className="w-full bg-[#141824] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      >
                        {MOTION_BLOCK_CATALOG.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.isPro ? '★ ' : ''}{b.code} · {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-1">切镜转场</label>
                        <select
                          value={activeScene.transition || ''}
                          onChange={(e) =>
                            updateScene(selectedIdx, {
                              transition: e.target.value ? (e.target.value as TransitionId) : undefined,
                            })
                          }
                          className="w-full bg-[#141824] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-cyan-200"
                        >
                          <option value="">默认转场</option>
                          {TRANSITION_PRESETS.map((tr) => (
                            <option key={tr.id} value={tr.id}>{tr.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-1">镜头时长 (秒)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="1.5"
                          max="20"
                          value={activeScene.durationSec}
                          onChange={(e) => updateScene(selectedIdx, { durationSec: parseFloat(e.target.value) || 4 })}
                          className="w-full bg-[#141824] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">切镜踩点 SFX</label>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={activeScene.sfx || 'auto'}
                          onChange={(e) => updateScene(selectedIdx, { sfx: e.target.value as SfxId })}
                          className="flex-1 min-w-0 bg-[#141824] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-amber-200"
                        >
                          {SFX_CATALOG.map((sx) => (
                            <option key={sx.id} value={sx.id}>{sx.name}</option>
                          ))}
                        </select>
                        <button
                          onClick={() => playSfxPreview(activeScene.sfx)}
                          className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/30 text-amber-300"
                          title="试听音效"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 分组 3：标题、口播词与卡片要点 */}
                  <div className="space-y-2.5 pt-3 border-t border-white/10">
                    <div className="text-[11px] font-mono font-bold text-slate-400">画面文案与口播词</div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">画面主标题</label>
                      <input
                        value={activeScene.title}
                        onChange={(e) => updateScene(selectedIdx, { title: e.target.value })}
                        className="w-full bg-[#141824] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">副标题 / 补充金句</label>
                      <input
                        value={activeScene.subtitle || ''}
                        onChange={(e) => updateScene(selectedIdx, { subtitle: e.target.value })}
                        className="w-full bg-[#141824] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">本镜口播解说词</label>
                      <textarea
                        rows={3}
                        value={activeScene.narration}
                        onChange={(e) => updateScene(selectedIdx, { narration: e.target.value })}
                        className="w-full bg-[#141824] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white leading-relaxed"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">要点列表（每行 1 条）</label>
                      <textarea
                        rows={3}
                        value={(activeScene.bullets || []).join('\n')}
                        onChange={(e) =>
                          updateScene(selectedIdx, {
                            bullets: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                          })
                        }
                        className="w-full bg-[#141824] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </div>

          {/* 底部通栏：剪映/FCP 级三层多轨时间轴 */}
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

      {/* ==================== 阶段 03：成品全套交付验收台（成片 + 封面 + QA + 剪映 + 4平台文案） ==================== */}
      {stage === 'deliver' && (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 左列：最新成片 + Auto-QA */}
            <div className="lg:col-span-5 space-y-4 min-w-0">
              <div className="rounded-2xl bg-[#11141E] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white flex items-center gap-2">
                    <PackageCheck className="w-4 h-4 text-emerald-400" /> 成片交付监视器
                  </span>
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
              {/* 2K 封面 */}
              <div className="rounded-2xl bg-[#11141E] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">2K 大字艺术封面 ({covers.length})</span>
                  <button
                    onClick={() => setStage('cover')}
                    className="text-xs text-sky-400 hover:text-sky-300 font-semibold"
                  >
                    去微调封面文案/模板 →
                  </button>
                </div>
                {covers.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    {covers.map((c, idx) => (
                      <div key={idx} className="rounded-xl bg-black/30 border border-white/10 p-2 space-y-2">
                        <img src={c.url} alt={c.aspect} className="w-full h-36 object-contain rounded-lg" />
                        <div className="flex items-center justify-between text-xs px-1">
                          <span className="font-mono text-sky-300">{c.aspect}</span>
                          <a href={c.url} download className="text-white hover:text-sky-300 font-semibold">下载 PNG</a>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 py-3">点右上角「一键全自动出片」会自动配齐横竖双版 2K 封面。</div>
                )}
              </div>

              {/* 剪映专业版草稿 */}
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

              {/* 4平台爆款发布文案 */}
              <div className="rounded-2xl bg-[#11141E] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-amber-400" /> 4 平台爆款发布文案包
                  </span>
                  <button
                    onClick={handleGenPublishKit}
                    disabled={!!busyMsg}
                    className="px-3.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-300 text-xs font-bold"
                  >
                    {publishKit ? '重新生成文案' : '✨ 生成 4 平台文案'}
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
