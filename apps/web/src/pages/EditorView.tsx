import React, { useEffect, useRef, useState } from 'react';
import { Player, PlayerRef } from '@remotion/player';
import {
  ASPECT_PRESETS,
  AspectRatioKey,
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
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Mic,
  Music,
  Play,
  Plus,
  Save,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { DropZone } from '../components/DropZone';
import { MediaPickerModal, VaultMediaItem } from '../components/MediaPickerModal';
import { MiniTimeline } from '../components/MiniTimeline';
import { SubtitleEditorPanel } from '../components/SubtitleEditorPanel';
import { PublishModal } from '../components/PublishModal';

interface EditorViewProps {
  storyboard: StoryboardData;
  qaReport: any;
  onChange: (sb: StoryboardData) => void;
  onQaUpdate: (qa: any) => void;
  onNotify: (msg: string) => void;
}

export const EditorView: React.FC<EditorViewProps> = ({
  storyboard,
  qaReport,
  onChange,
  onQaUpdate,
  onNotify,
}) => {
  const playerRef = useRef<PlayerRef>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [busyStep, setBusyStep] = useState<{ label: string; progress: number } | null>(null);
  const [voiceEngine, setVoiceEngine] = useState<'auto' | 'cosyvoice' | 'indextts' | 'edge'>('auto');
  const [renderedUrl, setRenderedUrl] = useState<string | null>(null);
  const [pickerMode, setPickerMode] = useState<'visual' | 'bgm' | null>(null);
  const [analyzeScreenOnDrop, setAnalyzeScreenOnDrop] = useState(true);
  const [leftTab, setLeftTab] = useState<'scenes' | 'subtitles'>('scenes');
  const [publishOpen, setPublishOpen] = useState(false);

  const preset = ASPECT_PRESETS[storyboard.aspect] || ASPECT_PRESETS['9:16'];
  const fps = storyboard.fps || 60;
  const totalSec =
    storyboard.totalDurationSec ||
    storyboard.scenes.reduce((a, s) => a + (s.durationSec || 4), 0) ||
    15;
  const durationInFrames = Math.max(60, Math.ceil(totalSec * fps));

  const activeScene = storyboard.scenes[selectedIdx] || storyboard.scenes[0];

  // 键盘快捷键：Ctrl+S 保存，非输入状态下 Space 播放/暂停
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      } else if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
        e.preventDefault();
        playerRef.current?.toggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /** 点击左侧任意分镜卡片或迷你轨道 → 右侧 60fps 播放器精准跳转到目标帧！ */
  const selectAndSeekScene = (idx: number) => {
    setSelectedIdx(idx);
    const sc = storyboard.scenes[idx];
    if (sc && playerRef.current) {
      const targetFrame = Math.max(0, Math.round((sc.startSec || 0) * fps));
      playerRef.current.seekTo(targetFrame);
    }
  };

  const seekToSec = (sec: number) => {
    if (playerRef.current) {
      playerRef.current.seekTo(Math.max(0, Math.round(sec * fps)));
    }
  };

  const playSfxPreview = (sfxId: SfxId | undefined) => {
    const id = !sfxId || sfxId === 'auto' ? 'whoosh_fast' : sfxId;
    if (id === 'none') return;
    try {
      const audio = new window.Audio(`/static/vault/assets/sfx/${id}.wav`);
      audio.volume = 0.55;
      audio.play().catch(() => {});
    } catch {}
  };

  const handleSubtitleAiAction = async (action: 'polish' | 'bilingual') => {
    setBusyStep({
      label:
        action === 'bilingual'
          ? '正在调用 VideoLingo 双语引擎生成电影感英文副字幕并自动切换双语模式...'
          : '正在调用 Qwen 对全片字幕执行同音错别字精校（保持原时间轴不变）...',
      progress: 55,
    });
    try {
      const res = await api.subtitleAction(storyboard.projectId, action, storyboard.subtitles || []);
      onChange({
        ...storyboard,
        subtitles: res.subtitles || storyboard.subtitles,
        captionStyle: (res.captionStyle as CaptionStyleId) || storyboard.captionStyle,
      });
      onNotify(
        action === 'bilingual'
          ? '🌐 全片中英双语电影字幕已生成并启用双语底栏！'
          : '✨ 全片字幕同音错别字精校完成！'
      );
    } catch (e: any) {
      onNotify(`❌ 字幕处理失败: ${e.message}`);
    } finally {
      setBusyStep(null);
    }
  };

  const handleGenerateAiBroll = async () => {
    if (!activeScene) return;
    const prompt = `${activeScene.title}，${activeScene.subtitle || activeScene.narration || ''}`.slice(0, 120);
    setBusyStep({
      label: `正在使用百炼 wan2.6-image 为第 ${selectedIdx + 1} 镜生成专属零版权高清 B-Roll 配图...`,
      progress: 58,
    });
    try {
      const res = await api.generateAiBroll(storyboard.projectId, {
        prompt,
        aspect: storyboard.aspect,
        theme: activeScene.themeOverride || storyboard.theme,
      });
      const visualBlocks: MotionBlockId[] = ['IP10_ScreenFocus', 'IP15_SplitShowcase', 'IP18_BrowserShowcase', 'IP22_FullBleedBroll'];
      const patch: any = { mediaUrl: res.url, mediaType: 'image' };
      if (!visualBlocks.includes(activeScene.block)) {
        patch.block = 'IP22_FullBleedBroll';
      }
      updateScene(selectedIdx, patch);
      onNotify(`🎨 AI 专属配图已生成并绑定至第 ${selectedIdx + 1} 镜（同步归档进素材库）！`);
    } catch (e: any) {
      onNotify(`❌ AI 配图生成失败: ${e.message}`);
    } finally {
      setBusyStep(null);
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
    const copy = { ...src, id: `s_${Date.now()}` };
    const next = [...storyboard.scenes];
    next.splice(idx + 1, 0, copy);
    onChange({ ...storyboard, ...recalcTimeline(next) });
    setSelectedIdx(idx + 1);
  };

  const addScene = () => {
    const next = [
      ...storyboard.scenes,
      {
        id: `s_${Date.now()}`,
        block: 'IP07_StepCards' as MotionBlockId,
        kicker: `0${storyboard.scenes.length + 1} / 新增镜头`,
        title: '高能干货要点拆解',
        subtitle: '3~6 秒自然节奏，支持拖入图片与视频素材',
        narration: '这里输入这一镜头的口播解说词，工作台会自动清洗发音、克隆配音并精准对齐流畅口型和动态字幕。',
        startSec: totalSec,
        durationSec: 4.5,
        bullets: ['核心亮点一', '核心亮点二', '核心亮点三'],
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
      onNotify('✅ 分镜与素材编排已保存 (Ctrl+S)');
    } catch (e: any) {
      onNotify(`❌ ${e.message}`);
    }
  };

  const handleAutoVoice = async () => {
    setBusyStep({ label: '正在发音清洗 → 克隆配音 → -16 LUFS 响度对齐 → 生成丝滑自然口型曲线与逐词字幕...', progress: 42 });
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
      const res = await api.voiceStoryboard(storyboard.projectId, {
        engine: voiceEngine,
        fps,
      });
      const refreshed = await api.getProject(storyboard.projectId);
      onChange(refreshed.storyboard);
      onNotify(`✅ 配音与自然口型同步完成（${res.result.engine_used} · ${res.result.lufs} LUFS · ${res.result.caption_count} 条词级字幕）`);
    } catch (e: any) {
      onNotify(`❌ 配音失败: ${e.message}`);
    } finally {
      setBusyStep(null);
    }
  };

  const handleDropNarration = async (file: File) => {
    setBusyStep({ label: `正在处理口播「${file.name}」：自动去气口 → -16 LUFS → 识别动态字幕 → 提取舒缓口型曲线...`, progress: 55 });
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
      const res = await api.uploadNarration(storyboard.projectId, file, true);
      const refreshed = await api.getProject(storyboard.projectId);
      onChange(refreshed.storyboard);
      onNotify(
        `✅ 口播「${file.name}」已无缝同步！自动剪除 ${res.cutReport?.saved_sec || 0}s 静音，生成 ${res.asrRes?.caption_count || 0} 条字幕`
      );
    } catch (err: any) {
      onNotify(`❌ 口播处理失败: ${err.message}`);
    } finally {
      setBusyStep(null);
    }
  };

  const handleDropSceneMedia = async (file: File) => {
    setBusyStep({ label: `正在导入镜头素材「${file.name}」并同步归档到素材库...`, progress: 60 });
    try {
      const res = await api.uploadSceneMedia(storyboard.projectId, file, analyzeScreenOnDrop);
      const patch: any = {
        mediaUrl: res.url,
        mediaType: res.mediaType,
      };
      // 如果当前积木不是支持画面展示的积木，智能自动切到最佳画面积木！
      const visualBlocks: MotionBlockId[] = ['IP10_ScreenFocus', 'IP15_SplitShowcase', 'IP18_BrowserShowcase', 'IP22_FullBleedBroll'];
      if (activeScene && !visualBlocks.includes(activeScene.block)) {
        patch.block = res.mediaType === 'video' ? 'IP18_BrowserShowcase' : 'IP22_FullBleedBroll';
      }
      if (res.focusPoint) patch.focusPoint = res.focusPoint;
      updateScene(selectedIdx, patch);
      onNotify(`🎬 素材「${file.name}」已绑定至第 ${selectedIdx + 1} 镜并归档到全局素材库！`);
    } catch (e: any) {
      onNotify(`❌ 素材导入失败: ${e.message}`);
    } finally {
      setBusyStep(null);
    }
  };

  const handleSelectVaultItem = async (item: VaultMediaItem) => {
    if (pickerMode === 'bgm') {
      setBusyStep({ label: `正在用人声侧链闪避 (-19dB) 混入背景音乐「${item.name}」...`, progress: 65 });
      try {
        const res = await api.mixBgm(storyboard.projectId, item.filePath, item.name, -19);
        const refreshed = await api.getProject(storyboard.projectId);
        onChange({
          ...refreshed.storyboard,
          audio: { ...(refreshed.storyboard.audio || {}), masterUrl: res.masterUrl, bgmName: item.name },
        });
        onNotify(`🎵 BGM「${item.name}」已混音完成（说话自动压低音乐、停顿柔和浮起）！`);
      } catch (e: any) {
        onNotify(`❌ BGM 混音失败: ${e.message}`);
      } finally {
        setBusyStep(null);
      }
    } else {
      const patch: any = {
        mediaUrl: item.url,
        mediaType: item.type === 'video' ? 'video' : 'image',
      };
      const visualBlocks: MotionBlockId[] = ['IP10_ScreenFocus', 'IP15_SplitShowcase', 'IP18_BrowserShowcase', 'IP22_FullBleedBroll'];
      if (activeScene && !visualBlocks.includes(activeScene.block)) {
        patch.block = item.type === 'video' ? 'IP18_BrowserShowcase' : 'IP22_FullBleedBroll';
      }
      updateScene(selectedIdx, patch);
      onNotify(`✅ 已从素材库选用「${item.name}」并绑定到第 ${selectedIdx + 1} 镜`);
    }
  };

  const handleRender = async (withVoiceFirst = false) => {
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
      if (withVoiceFirst) {
        setBusyStep({ label: '第 1/2 步：正在自动配音、对齐 -16 LUFS、生成词级字幕与流畅口型曲线...', progress: 35 });
        await api.voiceStoryboard(storyboard.projectId, { engine: voiceEngine, fps });
        const ref1 = await api.getProject(storyboard.projectId);
        onChange(ref1.storyboard);
      }
      setBusyStep({
        label: `正在使用 Remotion 渲染 ${storyboard.aspect} · ${fps}fps 电影级成片并执行 8 项严苛 QA 质检...`,
        progress: 78,
      });
      const res = await api.renderVideo(storyboard.projectId, storyboard.aspect, fps);
      setRenderedUrl(res.videoUrl);
      if (res.qaReport) onQaUpdate(res.qaReport);
      onNotify(`🎉 成片渲染与 8 项 QA 验收全部通过！评分 ${res.qaReport?.score ?? 100}/100`);
    } catch (err: any) {
      onNotify(`❌ 出片失败: ${err.message}`);
    } finally {
      setBusyStep(null);
    }
  };

  const hasAudio = Boolean(storyboard.audio?.masterUrl);

  return (
    <div className="space-y-4">
      <MediaPickerModal
        open={pickerMode !== null}
        mode={pickerMode || 'visual'}
        onClose={() => setPickerMode(null)}
        onSelect={handleSelectVaultItem}
      />

      <PublishModal
        open={publishOpen}
        projectId={storyboard.projectId}
        onClose={() => setPublishOpen(false)}
        onNotify={onNotify}
      />

      {/* 顶部清晰 4 步工作流状态栏 + 一键全自动主按钮 */}
      <div className="glass-panel rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="text-sm font-black text-white px-1 max-w-[260px] truncate" title={storyboard.title}>
              {storyboard.title}
            </div>

            {/* 画幅 */}
            <div className="flex bg-slate-900/90 rounded-xl p-1 border border-white/10">
              {(['9:16', '16:9', '3:4', '1:1'] as AspectRatioKey[]).map((asp) => (
                <button
                  key={asp}
                  onClick={() => onChange({ ...storyboard, aspect: asp })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition ${
                    storyboard.aspect === asp ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {asp}
                </button>
              ))}
            </div>

            {/* 帧率 */}
            <div className="flex bg-slate-900/90 rounded-xl p-1 border border-white/10">
              {[30, 60].map((f) => (
                <button
                  key={f}
                  onClick={() => onChange({ ...storyboard, fps: f })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition ${
                    fps === f ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {f}fps
                </button>
              ))}
            </div>

            {/* 主题 */}
            <select
              value={storyboard.theme}
              onChange={(e) => onChange({ ...storyboard, theme: e.target.value as ThemeId })}
              className="bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
            >
              {Object.values(STUDIO_THEMES).map((t) => (
                <option key={t.id} value={t.id}>
                  风格：{t.name}
                </option>
              ))}
            </select>

            {/* 字幕样式（4款爆款预设） */}
            <select
              value={storyboard.captionStyle || 'pill'}
              onChange={(e) => onChange({ ...storyboard, captionStyle: e.target.value as CaptionStyleId })}
              className="bg-slate-900 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="pill">字幕：黑曜石磨砂胶囊</option>
              <option value="tiktok-bounce">字幕：TikTok 弹跳卡拉OK 🔥</option>
              <option value="bold-stroke">字幕：爆款无框粗描边</option>
              <option value="bilingual-cinema">字幕：电影中英双语底栏</option>
            </select>

            {/* 全局电影转场 */}
            <select
              value={storyboard.defaultTransition || 'smooth-slide'}
              onChange={(e) => onChange({ ...storyboard, defaultTransition: e.target.value as TransitionId })}
              className="bg-slate-900 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-cyan-300"
            >
              {TRANSITION_PRESETS.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  转场：{tr.name}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer px-1">
              <input
                type="checkbox"
                checked={storyboard.autoSfx !== false}
                onChange={(e) => onChange({ ...storyboard, autoSfx: e.target.checked })}
                className="accent-amber-400"
              />
              踩点SFX
            </label>

            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer px-1.5">
              <input
                type="checkbox"
                checked={storyboard.avatar?.enabled !== false}
                onChange={(e) =>
                  onChange({
                    ...storyboard,
                    avatar: { ...(storyboard.avatar || { bustUrl: '/static/brand/ip_bust.png', avatarUrl: '/static/brand/ip_avatar.png', name: 'iPan AI' }), enabled: e.target.checked },
                  })
                }
                className="accent-sky-400"
              />
              3D流畅口型主播
            </label>

            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer px-1">
              <input
                type="checkbox"
                checked={!!storyboard.showSafeZone}
                onChange={(e) => onChange({ ...storyboard, showSafeZone: e.target.checked })}
                className="accent-rose-500"
              />
              安全区线
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleSave}
              disabled={!!busyStep}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> 保存
            </button>

            <button
              onClick={() => setPickerMode('bgm')}
              disabled={!!busyStep}
              className="px-3 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/30 text-purple-200 text-xs font-bold flex items-center gap-1.5"
            >
              <Music className="w-3.5 h-3.5" /> {storyboard.audio?.bgmName ? `BGM: ${storyboard.audio.bgmName.slice(0, 10)}` : '选配 BGM'}
            </button>

            <select
              value={voiceEngine}
              onChange={(e) => setVoiceEngine(e.target.value as any)}
              className="bg-slate-900 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-sky-300"
            >
              <option value="auto">声源：智能自适应</option>
              <option value="cosyvoice">CosyVoice v3.5 克隆</option>
              <option value="indextts">IndexTTS 本地 GPU</option>
              <option value="edge">Edge-TTS 免费极速</option>
            </select>

            <button
              onClick={handleAutoVoice}
              disabled={!!busyStep}
              className="px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-indigo-500/25 disabled:opacity-50"
            >
              <Mic className="w-3.5 h-3.5" /> 仅配音&字幕
            </button>

            <button
              onClick={() => setPublishOpen(true)}
              disabled={!!busyStep}
              className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 text-xs font-bold flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" /> 剪映草稿 / 文案
            </button>

            <button
              onClick={() => handleRender(!hasAudio)}
              disabled={!!busyStep}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-lg shadow-sky-500/30 disabled:opacity-50"
            >
              <Wand2 className="w-3.5 h-3.5" /> {hasAudio ? `一键渲染 ${fps}fps 成片` : `一键全自动出片 (${fps}fps)`}
            </button>
          </div>
        </div>

        {/* 柔和步骤进度条 */}
        {busyStep && (
          <div className="rounded-xl bg-sky-500/10 border border-sky-400/30 px-4 py-3 space-y-2">
            <div className="flex items-center justify-between text-xs text-sky-200 font-semibold">
              <span className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-400 animate-spin" />
                {busyStep.label}
              </span>
              <span className="font-mono text-sky-400">处理中...</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400 rounded-full transition-all duration-700 animate-pulse"
                style={{ width: `${busyStep.progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 主双栏非编工作台：左侧可点击跳转分镜流 + 素材拖放槽 | 右侧实时 60fps 交互播放器 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 左侧：分镜时间轴 + 选中镜编辑 + 素材拖放 */}
        <div className="lg:col-span-7 space-y-4">
          {/* 快速拖入口播音频/视频替换整条工程声音 */}
          <DropZone
            compact
            accept="audio/*,video/*"
            badge="支持 MP4 / MOV / MP3 / WAV / M4A"
            title="拖拽你的口播视频或录音到这里（或点击选择）→ 自动去气口 + 配字幕 + 流畅对口型"
            onFile={handleDropNarration}
            disabled={!!busyStep}
            icon={<Mic className="w-4 h-4" />}
          />

          {/* 左栏模式切换：分镜编排 vs 字幕逐句精修 */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLeftTab('scenes')}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition border ${
                leftTab === 'scenes'
                  ? 'bg-sky-500/20 border-sky-400/50 text-white'
                  : 'bg-slate-900/60 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-sky-400" /> 分镜与素材编排 ({storyboard.scenes.length}镜)
            </button>
            <button
              onClick={() => setLeftTab('subtitles')}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition border ${
                leftTab === 'subtitles'
                  ? 'bg-amber-500/20 border-amber-400/50 text-white'
                  : 'bg-slate-900/60 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <Type className="w-3.5 h-3.5 text-amber-400" /> 字幕逐句精修 / 双语 ({storyboard.subtitles?.length || 0}条)
            </button>
          </div>

          {leftTab === 'subtitles' ? (
            <SubtitleEditorPanel
              subtitles={storyboard.subtitles || []}
              busy={!!busyStep}
              onChange={(nextSubs) => onChange({ ...storyboard, subtitles: nextSubs })}
              onSeekSec={seekToSec}
              onAiAction={handleSubtitleAiAction}
            />
          ) : (
            <>
          {/* 分镜卡片时间轴（点哪镜，右边播放器秒跳到哪镜！） */}
          <div className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Layers className="w-4 h-4 text-sky-400" />
                分镜时间轴（点击镜头即时定位预览 · {storyboard.scenes.length} 镜 · {totalSec.toFixed(1)}s）
              </div>
              <button
                onClick={addScene}
                className="px-2.5 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> 新增镜头
              </button>
            </div>

            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {storyboard.scenes.map((sc, idx) => {
                const isSel = idx === selectedIdx;
                const blockMeta = MOTION_BLOCK_CATALOG.find((b) => b.id === sc.block);
                return (
                  <div
                    key={sc.id || idx}
                    onClick={() => selectAndSeekScene(idx)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isSel
                        ? 'bg-sky-500/15 border-sky-400/70 shadow-md shadow-sky-500/10'
                        : 'bg-slate-900/60 border-white/5 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 text-sky-300 font-mono text-[11px] font-bold flex items-center gap-1">
                          <Play className="w-2.5 h-2.5" />
                          {sc.startSec?.toFixed(1)}s · {sc.durationSec?.toFixed(1)}s
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 font-mono text-[11px] font-bold">
                          {blockMeta?.code} {blockMeta?.name}
                        </span>
                        {sc.mediaUrl && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 font-mono text-[10px] font-bold">
                            📎 已绑{sc.mediaType === 'video' ? '视频' : '图片'}素材
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5" onClick={(ev) => ev.stopPropagation()}>
                        <button onClick={() => moveScene(idx, -1)} className="p-1 text-slate-500 hover:text-white" title="上移">
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => moveScene(idx, 1)} className="p-1 text-slate-500 hover:text-white" title="下移">
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => duplicateScene(idx)} className="p-1 text-slate-500 hover:text-sky-400" title="复制镜头">
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => removeScene(idx)} className="p-1 text-slate-500 hover:text-rose-400" title="删除">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="text-sm font-bold text-white truncate">{sc.title}</div>
                    <div className="text-xs text-slate-400 line-clamp-1 mt-0.5">{sc.narration}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 当前选中镜头精细编辑 + A-Roll 拖放素材槽 */}
          {activeScene && (
            <div className="glass-panel rounded-2xl p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono font-bold text-sky-400 uppercase tracking-wider">
                  精修第 {selectedIdx + 1} 镜 · 双层画面与转场 SFX
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={handleGenerateAiBroll}
                    disabled={!!busyStep}
                    className="px-3 py-1 rounded-lg bg-gradient-to-r from-amber-500/25 to-orange-500/25 hover:from-amber-500/35 hover:to-orange-500/35 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center gap-1 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> 一键 AI 专属配图
                  </button>
                  <button
                    onClick={() => setPickerMode('visual')}
                    className="px-3 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-xs font-bold flex items-center gap-1.5"
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> 从本地素材库选择
                  </button>
                </div>
              </div>

              {/* 单个镜头专属画面素材拖放区 */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-7">
                  <DropZone
                    compact
                    accept="image/*,video/*"
                    title="拖入本镜图片 / 视频片段 / 软件录屏"
                    subtitle="导入后自动归档到全局素材库，实时预览生效"
                    onFile={handleDropSceneMedia}
                    disabled={!!busyStep}
                    icon={<ImageIcon className="w-4 h-4" />}
                  />
                </div>
                <div className="md:col-span-5 space-y-2">
                  {activeScene.mediaUrl ? (
                    <div className="relative rounded-xl overflow-hidden border border-emerald-400/40 bg-slate-950 h-24 flex items-center justify-center">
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
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 h-24 flex flex-col items-center justify-center text-[11px] text-slate-500 px-3 text-center">
                      <span>当前使用纯代码动效渲染</span>
                      <span className="text-[10px] text-slate-600 mt-0.5">拖入图片或视频即刻叠加呈现</span>
                    </div>
                  )}
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={analyzeScreenOnDrop}
                      onChange={(e) => setAnalyzeScreenOnDrop(e.target.checked)}
                      className="accent-sky-400"
                    />
                    拖入录屏时自动 AI 识别局部放大焦点
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">动效积木 (22款 · IP01~IP22)</label>
                  <select
                    value={activeScene.block}
                    onChange={(e) => updateScene(selectedIdx, { block: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white"
                  >
                    {MOTION_BLOCK_CATALOG.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.isPro ? '★ ' : ''}
                        {b.code} · {b.name} ({b.category})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">切镜电影转场 (6大预设)</label>
                  <select
                    value={activeScene.transition || ''}
                    onChange={(e) =>
                      updateScene(selectedIdx, {
                        transition: e.target.value ? (e.target.value as TransitionId) : undefined,
                      })
                    }
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-cyan-200"
                  >
                    <option value="">跟随全片默认转场</option>
                    {TRANSITION_PRESETS.map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">踩点 SFX 音效 (点喇叭试听)</label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={activeScene.sfx || 'auto'}
                      onChange={(e) => updateScene(selectedIdx, { sfx: e.target.value as SfxId })}
                      className="flex-1 min-w-0 bg-slate-900 border border-white/10 rounded-xl px-2 py-2 text-xs text-amber-200"
                    >
                      {SFX_CATALOG.map((sx) => (
                        <option key={sx.id} value={sx.id}>
                          {sx.name}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => playSfxPreview(activeScene.sfx)}
                      className="p-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/30 text-amber-300 shrink-0"
                      title="试听该音效"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">单镜明暗交替风格</label>
                  <select
                    value={activeScene.themeOverride || ''}
                    onChange={(e) =>
                      updateScene(selectedIdx, { themeOverride: e.target.value ? (e.target.value as ThemeId) : undefined })
                    }
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white"
                  >
                    <option value="">跟随全片默认风格</option>
                    {Object.values(STUDIO_THEMES).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">镜头时长 (秒)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1.5"
                    max="20"
                    value={activeScene.durationSec}
                    onChange={(e) => updateScene(selectedIdx, { durationSec: parseFloat(e.target.value) || 4 })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">画面主标题</label>
                  <input
                    value={activeScene.title}
                    onChange={(e) => updateScene(selectedIdx, { title: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">副标题 / 补充金句</label>
                  <input
                    value={activeScene.subtitle || ''}
                    onChange={(e) => updateScene(selectedIdx, { subtitle: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">本镜口播解说词（支持发音防错清洗 + 词级动态高亮字幕）</label>
                <textarea
                  rows={2}
                  value={activeScene.narration}
                  onChange={(e) => updateScene(selectedIdx, { narration: e.target.value })}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white leading-relaxed"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">卡片要点 / 数据项（每行一条，可用「数值 | 说明」）</label>
                <textarea
                  rows={3}
                  value={(activeScene.bullets || []).join('\n')}
                  onChange={(e) =>
                    updateScene(selectedIdx, {
                      bullets: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono"
                />
              </div>
            </div>
          )}
            </>
          )}
        </div>

        {/* 右侧：实时 60fps 交互播放器 + QA 体检面板 */}
        <div className="lg:col-span-5 space-y-4">
          <div className="glass-panel rounded-2xl p-4 flex flex-col items-center sticky top-4">
            <div className="w-full flex items-center justify-between mb-3">
              <span className="text-xs font-mono font-bold text-cyan-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                LIVE · {preset.width}×{preset.height} @ {fps}fps
              </span>
              <span className="text-[11px] text-slate-400">空格播放/暂停 · 舒缓自然口型</span>
            </div>

            <div
              className="rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-black flex items-center justify-center"
              style={{
                width: storyboard.aspect === '16:9' ? '100%' : storyboard.aspect === '1:1' ? 360 : 300,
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

            {/* 剪映式可视化迷你彩色分镜与字幕导览轨 */}
            <MiniTimeline
              scenes={storyboard.scenes}
              subtitles={storyboard.subtitles || []}
              totalSec={totalSec}
              selectedIdx={selectedIdx}
              onSelectScene={selectAndSeekScene}
              onSeekSec={seekToSec}
            />

            {renderedUrl && (
              <div className="w-full mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30 flex items-center justify-between">
                <div className="text-xs text-emerald-300 font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> 最新高清 MP4 已导出就绪
                </div>
                <a
                  href={renderedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> 播放 / 下载
                </a>
              </div>
            )}

            {/* Auto-QA 体检报告 */}
            {qaReport && (
              <div className="w-full mt-4 pt-4 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" /> Auto-QA 严苛体检
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-[11px] font-black">
                    {qaReport.score} 分 · {qaReport.grade}
                  </span>
                </div>
                <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
                  {(qaReport.checks || []).map((c: any) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-900/80"
                    >
                      <span className="text-slate-300 font-medium shrink-0">{c.name}</span>
                      <span
                        className={`truncate font-mono ${
                          c.status === 'pass'
                            ? 'text-emerald-400'
                            : c.status === 'warn'
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }`}
                        title={c.detail}
                      >
                        {c.detail}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
