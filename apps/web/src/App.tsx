import React, { useEffect, useState } from 'react';
import {
  AspectRatioKey,
  CaptionStyleId,
  DEFAULT_DEMO_STORYBOARD,
  SCENE_TEMPLATES,
  SceneTemplatePreset,
  StoryboardData,
  ThemeId,
  TransitionId,
} from '@ipanstudio/remotion-engine';
import {
  CheckCircle2,
  Clapperboard,
  Film,
  Flame,
  FolderOpen,
  Layers,
  Mic,
  PackageCheck,
  PenLine,
  Rocket,
  Scissors,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { api } from './lib/api';
import { DropZone } from './components/DropZone';
import { OneClickPipelineModal } from './components/OneClickPipelineModal';
import { EditorView, StageKey } from './pages/EditorView';
import { ViralRadarView } from './pages/ViralRadarView';
import { BrandCenterView } from './pages/BrandCenterView';

type NavKey = 'home' | 'editor' | 'viral' | 'brand';
type HomeInputMode = 'narration' | 'topic' | 'autoclip';

export default function App() {
  const [nav, setNav] = useState<NavKey>('home');
  const [editorInitialStage, setEditorInitialStage] = useState<StageKey>('edit');
  const [projects, setProjects] = useState<any[]>([]);
  const [health, setHealth] = useState<any>(null);
  const [storyboard, setStoryboard] = useState<StoryboardData>({
    ...DEFAULT_DEMO_STORYBOARD,
    avatar: {
      enabled: true,
      bustUrl: '/static/brand/ip_bust.png',
      avatarUrl: '/static/brand/ip_avatar.png',
      fullUrl: '/static/brand/ip_full.png',
      lipSyncMode: 'phoneme-viseme',
      name: 'iPan 主播',
    },
  });
  const [qaReport, setQaReport] = useState<any>(null);
  const [projectMeta, setProjectMeta] = useState<{
    renders: string[];
    covers: any[];
    publishKit: any;
    projectDir?: string;
  }>({
    renders: [],
    covers: [],
    publishKit: null,
  });
  const [toast, setToast] = useState<string | null>(null);

  // 三步极速创作舱状态（100% 纯本地零费用）
  const [inputMode, setInputMode] = useState<HomeInputMode>('narration');
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [topic, setTopic] = useState('');
  const [aspect, setAspect] = useState<AspectRatioKey>('9:16');
  const [theme, setTheme] = useState<ThemeId>('obsidian-cyber');
  const [fps, setFps] = useState<number>(30);
  const [voiceEngine, setVoiceEngine] = useState<'local-clone' | 'voicestudio' | 'edge'>('local-clone');
  const [captionStyle, setCaptionStyle] = useState<CaptionStyleId>('pill');
  const [defaultTransition, setDefaultTransition] = useState<TransitionId>('smooth-slide');
  const [activeTemplateId, setActiveTemplateId] = useState<string>('ai-tool-review');
  const [cutSilence, setCutSilence] = useState<boolean>(true);
  const [creatingMsg, setCreatingMsg] = useState<string | null>(null);
  const [autoClipResult, setAutoClipResult] = useState<any>(null);

  // 全局 5 步一键出片实时监视器任务 ID
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  };

  const refreshProjects = async () => {
    try {
      const r = await api.listProjects();
      setProjects(r.projects || []);
    } catch {}
  };

  const refreshHealth = async () => {
    try {
      const h = await api.health();
      setHealth(h);
      if (h && !h.hasUserVoice) {
        setVoiceEngine('edge');
      }
    } catch {}
  };

  const loadProject = async (id: string, switchToEditor = true, targetStage: StageKey = 'edit') => {
    try {
      const r = await api.getProject(id);
      if (r.storyboard) setStoryboard(r.storyboard);
      setQaReport(r.qa || null);
      setProjectMeta({
        renders: r.renders || [],
        covers: r.covers || [],
        publishKit: r.publishKit || null,
        projectDir: r.projectDir,
      });
      if (switchToEditor) {
        setEditorInitialStage(targetStage);
        setNav('editor');
      }
    } catch (e: any) {
      notify(`❌ ${e.message}`);
    }
  };

  const handleDeleteProject = async (e: React.MouseEvent, proj: any) => {
    e.stopPropagation();
    if (!window.confirm(`确定删除工程「${proj.title}」吗？该工程内的成片与草稿文件会被一并移除。`)) return;
    try {
      await api.deleteProject(proj.id);
      await refreshProjects();
      notify(`🗑️ 已清理工程「${proj.title}」`);
    } catch (err: any) {
      notify(`❌ 删除失败: ${err.message}`);
    }
  };

  useEffect(() => {
    refreshProjects();
    refreshHealth();
    loadProject('demo-welcome', false);
  }, []);

  const selectTemplate = (tpl: SceneTemplatePreset) => {
    setActiveTemplateId(tpl.id);
    setAspect(tpl.aspect);
    setTheme(tpl.theme);
    setCaptionStyle(tpl.captionStyle);
    setDefaultTransition(tpl.defaultTransition);
  };

  /** 纯本地零费用 5 步一键全自动出片 */
  const handleStartOneClick = async (overrideMode?: 'narration' | 'topic' | 'existing', overrideTopic?: string) => {
    const mode = overrideMode || (inputMode === 'narration' ? 'narration' : 'topic');
    const tpl = SCENE_TEMPLATES.find((x) => x.id === activeTemplateId);

    if (mode === 'narration' && !stagedFile) {
      notify('请先拖入或选择一段口播视频/音频文件');
      return;
    }
    if (mode === 'topic' && !(overrideTopic || topic).trim()) {
      notify('请先输入一句话视频主题');
      return;
    }

    try {
      const res = await api.startOneClick({
        mode,
        file: mode === 'narration' ? stagedFile || undefined : undefined,
        topic: mode === 'topic' ? (overrideTopic || topic).trim() : topic.trim() || undefined,
        projectId: mode === 'existing' ? storyboard.projectId : undefined,
        aspect: mode === 'existing' ? storyboard.aspect : aspect,
        theme: mode === 'existing' ? storyboard.theme : theme,
        fps: mode === 'existing' ? storyboard.fps || 30 : fps,
        captionStyle: mode === 'existing' ? storyboard.captionStyle : captionStyle,
        defaultTransition: mode === 'existing' ? storyboard.defaultTransition : defaultTransition,
        cutSilence,
        voiceEngine: mode === 'topic' ? voiceEngine : 'auto',
        featuredBlocks: tpl?.featuredBlocks,
      });
      setActiveJobId(res.jobId);
    } catch (e: any) {
      notify(`❌ 启动一键出片失败: ${e.message}`);
    }
  };

  /** 仅生成分镜草稿进入工作台精剪 */
  const handleDraftOnly = async (customTopic?: string, transcript = '') => {
    const tpl = SCENE_TEMPLATES.find((x) => x.id === activeTemplateId);
    if (inputMode === 'narration' && stagedFile && !customTopic) {
      setCreatingMsg(`正在预处理口播「${stagedFile.name}」：去气口 → 离线字幕 → Rhubarb 8音素口型...`);
      try {
        const r = await api.createFromNarration(stagedFile, { aspect, theme, fps, cutSilence });
        setStoryboard(r.storyboard);
        setQaReport(null);
        await refreshProjects();
        setEditorInitialStage('edit');
        setNav('editor');
        notify('✅ 分镜、字幕与 8 音素口型已就绪，精修后点右上角「一键全自动出片」即可交付');
      } catch (e: any) {
        notify(`❌ 口播处理失败: ${e.message}`);
      } finally {
        setCreatingMsg(null);
      }
      return;
    }

    const t = (customTopic || topic).trim();
    if (!t) {
      notify('请先输入一句视频主题');
      return;
    }
    setCreatingMsg('正在用纯本地爆款公式引擎生成分镜脚本...');
    try {
      const r = await api.createFromTopic({
        topic: t,
        transcript,
        aspect,
        theme,
        fps,
        captionStyle,
        defaultTransition,
        autoSfx: true,
        featuredBlocks: tpl?.featuredBlocks || [],
      });
      setStoryboard(r.storyboard);
      setQaReport(null);
      await refreshProjects();
      setEditorInitialStage('edit');
      setNav('editor');
      notify('✅ 分镜草稿已生成，点左栏「一键克隆配音」或右上角「一键全自动出片」即可成片');
    } catch (e: any) {
      notify(`❌ 创建失败: ${e.message}`);
    } finally {
      setCreatingMsg(null);
    }
  };

  const handleDropAutoClip = async (file: File) => {
    setCreatingMsg(`正在离线识别长视频「${file.name}」字幕并挑出高能爆款切片...`);
    try {
      const r = await api.autoClipAnalyze(file, 4);
      setAutoClipResult(r);
      notify(`🔥 已离线甄选 ${r.clips?.length || 0} 段高能爆款切片`);
    } catch (e: any) {
      notify(`❌ 长视频分析失败: ${e.message}`);
    } finally {
      setCreatingMsg(null);
    }
  };

  const handleCreateFromClip = async (clip: any) => {
    if (!autoClipResult?.sourcePath) return;
    setCreatingMsg(`正在无损裁出「${clip.title}」并生成精剪工程...`);
    try {
      const r = await api.autoClipCreate({
        sourcePath: autoClipResult.sourcePath,
        startSec: clip.startSec,
        endSec: clip.endSec,
        title: clip.title,
        aspect,
        theme,
        fps,
        captionStyle,
      });
      setStoryboard(r.storyboard);
      setQaReport(null);
      await refreshProjects();
      setEditorInitialStage('edit');
      setNav('editor');
      notify(`🎉 切片工程「${clip.title}」已创建，点右上角「一键全自动出片」即可交付`);
    } catch (e: any) {
      notify(`❌ 切片建片失败: ${e.message}`);
    } finally {
      setCreatingMsg(null);
    }
  };

  const navItems: Array<{ key: NavKey; label: string; sub: string; icon: any }> = [
    { key: 'home', label: '开始创作', sub: '三步极速出大片', icon: Rocket },
    { key: 'editor', label: '剪辑工作台', sub: '精剪 · 封面 · 交付', icon: Clapperboard },
    { key: 'viral', label: '爆款灵感', sub: '热榜拆解与复刻', icon: Flame },
    { key: 'brand', label: '我的品牌', sub: '声纹 · 8音素 · 动效库', icon: Layers },
  ];

  return (
    <div className="min-h-screen flex bg-[#080A10] text-slate-100">
      {/* 全局纯本地 5 步一键出片实时监视器 */}
      <OneClickPipelineModal
        jobId={activeJobId}
        onClose={() => setActiveJobId(null)}
        onOpenEditor={(pid) => {
          setActiveJobId(null);
          loadProject(pid, true, 'edit');
        }}
        onCompleted={(job) => {
          refreshProjects();
          if (job?.projectId) {
            loadProject(job.projectId, false);
          }
        }}
      />

      {/* ==================== 左侧克制导航栏 + 纯本地零费就绪卡片 ==================== */}
      <aside className="w-56 shrink-0 border-r border-white/10 bg-[#0B0E16] flex flex-col justify-between p-3.5 sticky top-0 h-screen">
        <div className="space-y-6">
          <div onClick={() => setNav('home')} className="flex items-center gap-2.5 px-2 pt-1 cursor-pointer group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 via-cyan-400 to-emerald-400 flex items-center justify-center shadow-lg shadow-sky-500/25 font-black text-slate-950 text-base">
              iP
            </div>
            <div>
              <div className="font-black text-sm tracking-tight text-white flex items-center gap-1.5">
                iPanStudio
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-mono">FREE</span>
              </div>
              <div className="text-[10px] font-mono text-sky-400 tracking-wider">LOCAL STUDIO 3.5</div>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((it) => {
              const Icon = it.icon;
              const active = nav === it.key;
              return (
                <button
                  key={it.key}
                  onClick={() => setNav(it.key)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                    active
                      ? 'bg-sky-500/15 text-white border border-sky-400/35 shadow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-400' : 'text-slate-500'}`} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold leading-tight">{it.label}</div>
                    <div className="text-[10px] text-slate-500 truncate mt-0.5">{it.sub}</div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* 左下角：100% 本地免费引擎实时就绪状态卡 */}
        <div
          onClick={() => setNav('brand')}
          className="rounded-xl bg-gradient-to-b from-emerald-500/[0.08] to-white/[0.02] hover:bg-white/[0.06] border border-emerald-400/25 p-3 space-y-2.5 cursor-pointer transition"
          title="点击管理专属克隆声纹与 3D 主播资产"
        >
          <div className="flex items-center gap-2.5">
            <img
              src="/static/brand/visemes/viseme_X.png"
              alt="IP"
              className="w-9 h-9 rounded-full object-cover border border-emerald-400/60 bg-slate-900 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-white truncate">100% 纯本地免费</div>
              <div className="text-[10px] font-mono text-emerald-400">零充值 · 离线直出</div>
            </div>
          </div>
          <div className="space-y-1 pt-1.5 border-t border-white/10 text-[10px] font-mono">
            <div className="flex items-center justify-between text-slate-300">
              <span>本地克隆声纹</span>
              <span className={health?.localCloneReady && health?.hasUserVoice ? 'text-emerald-400' : 'text-amber-300'}>
                {health?.localCloneReady && health?.hasUserVoice ? '● 已绑定' : '○ 去录制'}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span>舒缓自然口型</span>
              <span className={health?.rhubarbReady !== false ? 'text-emerald-400' : 'text-slate-400'}>● 就绪</span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span>Frame Atlas 人物库</span>
              <span className={health?.frameAtlasInstalled !== false ? 'text-sky-400' : 'text-slate-400'}>● 32款</span>
            </div>
          </div>
        </div>
      </aside>

      {/* 主内容区 */}
      <main className="flex-1 p-5 min-w-0 overflow-x-hidden">
        {toast && (
          <div className="fixed top-4 right-5 z-50 max-w-md px-4 py-2.5 rounded-xl bg-[#141826]/95 border border-sky-400/40 text-xs font-semibold text-white shadow-2xl backdrop-blur-xl flex items-start gap-3">
            <div className="max-h-28 overflow-y-auto break-words leading-relaxed flex-1">{toast}</div>
            <button onClick={() => setToast(null)} className="text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* ==================== 页面 1：三步极速创作舱（纯净、零收费、一看就会） ==================== */}
        {nav === 'home' && (
          <div className="max-w-5xl mx-auto py-3 space-y-7">
            {/* 顶部品牌标题 + 清晰 3 步流程引导 */}
            <div className="text-center space-y-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-emerald-300 text-[11px] font-mono font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" /> 全链路零收费 · 舒缓自然口型 · 干净自然字幕 · Frame Atlas 32款人物画风
              </div>
              <h1 className="text-3xl font-black text-white tracking-tight">
                三步极速出片，<span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-300">像发微信一样剪大片</span>
              </h1>
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/10 text-slate-200 font-semibold">
                  ① 放口播或写主题
                </span>
                <span>→</span>
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/10 text-slate-200 font-semibold">
                  ② 选声纹与平台画幅
                </span>
                <span>→</span>
                <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-300 font-semibold">
                  ③ 点一键全自动出片
                </span>
              </div>
            </div>

            {/* 聚焦三合一极简创作舱 */}
            <div className="rounded-3xl bg-[#10131D] border border-white/10 shadow-2xl overflow-hidden">
              {/* 3 个清爽模式标签 */}
              <div className="grid grid-cols-3 border-b border-white/10 bg-[#0B0E16]">
                {[
                  { id: 'narration', label: '扔口播直接出片', desc: '拖入视频或录音 · 保留原声成片', icon: Mic },
                  { id: 'topic', label: '写选题克隆出片', desc: '写一句话 · 用我的克隆声配音出片', icon: PenLine },
                  { id: 'autoclip', label: '长视频自动切片', desc: '离线挑出 3~4 段爆款精华', icon: Scissors },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = inputMode === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setInputMode(m.id as HomeInputMode)}
                      className={`py-4 px-4 flex items-center justify-center gap-2.5 border-b-2 transition ${
                        active
                          ? 'border-sky-400 bg-sky-500/[0.08] text-white'
                          : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.02]'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${active ? 'text-sky-400' : 'text-slate-500'}`} />
                      <div className="text-left">
                        <div className="text-xs font-bold">{m.label}</div>
                        <div className="text-[10px] text-slate-500 hidden sm:block">{m.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="p-6 space-y-5">
                {creatingMsg && (
                  <div className="rounded-xl bg-sky-500/15 border border-sky-400/30 px-4 py-3 text-xs text-sky-200 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-sky-400 animate-spin shrink-0" />
                    <span>{creatingMsg}</span>
                  </div>
                )}

                {/* 模式 A：扔口播一键出片 */}
                {inputMode === 'narration' && (
                  <div className="space-y-4">
                    {stagedFile ? (
                      <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/40 p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                            <Film className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">{stagedFile.name}</div>
                            <div className="text-xs text-emerald-300 font-mono">
                              {(stagedFile.size / 1024 / 1024).toFixed(2)} MB · 已就绪，点击下方蓝色主按钮即刻全自动出片
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => setStagedFile(null)}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-slate-200"
                        >
                          更换文件
                        </button>
                      </div>
                    ) : (
                      <DropZone
                        accept="audio/*,video/*"
                        badge="MP4 / MOV / MP3 / WAV / M4A"
                        title="把你的口播视频或干声录音拖到这里（或点击选择）"
                        subtitle="自动去气口 → -16 LUFS 广播响度 → 离线词级字幕 → Rhubarb 8音素精准对口型 → 2K 封面 + 4平台文案"
                        onFile={(f) => setStagedFile(f)}
                        disabled={!!creatingMsg}
                        icon={<Mic className="w-5 h-5" />}
                      />
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                        <input
                          type="checkbox"
                          checked={cutSilence}
                          onChange={(e) => setCutSilence(e.target.checked)}
                          className="accent-emerald-400"
                        />
                        自动剪除停顿气口与死静音（推荐，节奏更紧凑）
                      </label>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-400/25 text-emerald-300 text-[11px] font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 已自动开启 Rhubarb 8 音素精准对口型（免费离线）
                      </span>
                    </div>
                  </div>
                )}

                {/* 模式 B：写选题一键出片（首页直接选克隆声纹！） */}
                {inputMode === 'topic' && (
                  <div className="space-y-4">
                    <textarea
                      rows={3}
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="输入你的视频主题，例如：普通人如何用纯本地免费 AI 工作台，3 分钟全自动剪出爆款短视频..."
                      className="w-full bg-[#080A10] border border-white/15 focus:border-sky-400 rounded-2xl px-4 py-3.5 text-sm text-white focus:outline-none leading-relaxed"
                    />

                    {/* 配音声音直选 + 风格母版 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-[#0B0E16] border border-white/10 p-3 space-y-2">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="font-bold text-slate-200 flex items-center gap-1.5">
                            <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> 配音声音选择（100% 免费）
                          </span>
                          <button
                            onClick={() => setNav('brand')}
                            className="text-sky-400 hover:text-sky-300 text-[10px]"
                          >
                            管理我的声纹 →
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            onClick={() => setVoiceEngine('local-clone')}
                            className={`px-2.5 py-2 rounded-xl border text-left transition ${
                              voiceEngine === 'local-clone'
                                ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                                : 'bg-white/[0.02] border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            <div className="text-[11px] font-bold flex items-center gap-1 truncate">
                              🎙️ 我的克隆声
                            </div>
                            <div className="text-[9px] text-emerald-300/90 mt-0.5 truncate">
                              {health?.hasUserVoice ? 'OpenVoice 就绪' : '需传10秒原声'}
                            </div>
                          </button>
                          <button
                            onClick={() => setVoiceEngine('voicestudio')}
                            className={`px-2.5 py-2 rounded-xl border text-left transition ${
                              voiceEngine === 'voicestudio'
                                ? 'bg-violet-500/20 border-violet-400/60 text-white'
                                : 'bg-white/[0.02] border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            <div className="text-[11px] font-bold truncate">✨ VoiceStudio</div>
                            <div className="text-[9px] text-violet-300/90 mt-0.5 truncate">
                              {health?.voicestudioOnline
                                ? '在线 · 646语言'
                                : health?.voicestudioInstalled
                                ? '已装 · 待启动'
                                : '品牌中心安装'}
                            </div>
                          </button>
                          <button
                            onClick={() => setVoiceEngine('edge')}
                            className={`px-2.5 py-2 rounded-xl border text-left transition ${
                              voiceEngine === 'edge'
                                ? 'bg-sky-500/15 border-sky-400/60 text-white'
                                : 'bg-white/[0.02] border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            <div className="text-[11px] font-bold truncate">🔊 免费主播库</div>
                            <div className="text-[9px] text-slate-400 mt-0.5 truncate">Edge-TTS 秒出</div>
                          </button>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-[#0B0E16] border border-white/10 p-3 space-y-2">
                        <div className="text-[11px] font-bold text-slate-200">画面视觉母版</div>
                        <div className="flex flex-wrap gap-1.5">
                          {SCENE_TEMPLATES.map((tpl) => (
                            <button
                              key={tpl.id}
                              onClick={() => selectTemplate(tpl)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                activeTemplateId === tpl.id
                                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                                  : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                              }`}
                            >
                              {tpl.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 模式 C：长视频离线自动切片 */}
                {inputMode === 'autoclip' && (
                  <div className="space-y-4">
                    <DropZone
                      accept="video/*"
                      badge="纯本地离线 AutoClip 长视频切片"
                      title="把长视频 / 录屏 / 播客拖到这里，离线自动挑出 3~4 段高能爆款切片"
                      subtitle="本地 Whisper 识别全片字幕 → 高能词与语义边界智能打分 → 点一下直接裁出独立精剪工程"
                      onFile={handleDropAutoClip}
                      disabled={!!creatingMsg}
                      icon={<Scissors className="w-5 h-5" />}
                    />
                    {autoClipResult?.clips?.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {autoClipResult.clips.map((c: any) => (
                          <div
                            key={c.id}
                            className="rounded-xl bg-[#0A0C12] border border-amber-400/30 p-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 text-[11px] font-mono">
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                                  {c.score}分
                                </span>
                                <span className="text-slate-400">
                                  {c.startSec}s ~ {c.endSec}s
                                </span>
                              </div>
                              <div className="text-xs font-bold text-white truncate">{c.title}</div>
                              <div className="text-[11px] text-slate-400 line-clamp-1">{c.reason}</div>
                            </div>
                            <button
                              onClick={() => handleCreateFromClip(c)}
                              disabled={!!creatingMsg}
                              className="px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black shrink-0"
                            >
                              生成工程
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 统一底部行动栏：平台画幅 + 帧率 + 唯一醒目的一键全自动出片按钮 */}
                {inputMode !== 'autoclip' && (
                  <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex bg-[#080A10] p-1 rounded-xl border border-white/10">
                        {[
                          { id: '9:16', label: '抖音/视频号 9:16' },
                          { id: '16:9', label: 'B站/YouTube 16:9' },
                          { id: '3:4', label: '小红书 3:4' },
                        ].map((p) => (
                          <button
                            key={p.id}
                            onClick={() => setAspect(p.id as AspectRatioKey)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                              aspect === p.id ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40' : 'text-slate-400 hover:text-white border border-transparent'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                      <select
                        value={fps}
                        onChange={(e) => setFps(Number(e.target.value))}
                        className="bg-[#080A10] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs font-mono text-amber-300"
                        title="纯CPU电脑推荐 30fps 极速高清，速度翻倍"
                      >
                        <option value={30}>30fps 极速高清 (推荐)</option>
                        <option value={60}>60fps 旗舰流畅</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() => handleDraftOnly()}
                        disabled={!!creatingMsg}
                        className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Wand2 className="w-3.5 h-3.5" /> 先建分镜进工作台精剪
                      </button>
                      <button
                        onClick={() => handleStartOneClick()}
                        disabled={!!creatingMsg}
                        className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 text-sm font-black flex items-center gap-2 shadow-xl shadow-sky-500/25 disabled:opacity-50"
                      >
                        <Rocket className="w-4 h-4" /> 一键全自动出片
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 作品画廊（按最近编辑排序，支持直接领成片/封面 & 清理废稿） */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-sky-400" /> 我的视频工程 ({projects.length})
                </h2>
                <button
                  onClick={() => {
                    setEditorInitialStage('edit');
                    setNav('editor');
                  }}
                  className="text-xs text-sky-400 hover:text-sky-300 font-semibold"
                >
                  打开当前剪辑工作台 →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {projects.map((p) => {
                  const hasReadyOutput = (p.renders?.length || 0) > 0 || (p.covers?.length || 0) > 0;
                  return (
                    <div
                      key={p.id}
                      onClick={() => loadProject(p.id, true, 'edit')}
                      className="group rounded-2xl bg-[#10131D] hover:bg-[#141826] border border-white/10 hover:border-sky-400/40 p-4 cursor-pointer transition space-y-2.5 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className="text-sky-300 font-bold">
                            {p.aspect} · {p.fps}fps
                          </span>
                          <div className="flex items-center gap-1.5">
                            {p.qaScore !== null ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">
                                QA {p.qaScore}分
                              </span>
                            ) : (
                              <span className="text-slate-500">草稿</span>
                            )}
                            {p.id !== 'demo-welcome' && (
                              <button
                                onClick={(e) => handleDeleteProject(e, p)}
                                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-400 transition"
                                title="删除该废稿工程"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="text-sm font-bold text-white line-clamp-1" title={p.title}>
                          {p.title}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {p.sceneCount} 镜 · {Number(p.totalDurationSec || 0).toFixed(1)}s · {p.renders?.length || 0} 成片 ·{' '}
                          {p.covers?.length || 0} 封面
                        </div>
                        {p.covers?.[0] && (
                          <img
                            src={p.covers[0]}
                            alt="封面"
                            className="w-full h-28 object-cover rounded-xl border border-white/10"
                          />
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-white/5" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => loadProject(p.id, true, 'edit')}
                          className="flex-1 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 transition"
                        >
                          进入精剪
                        </button>
                        {hasReadyOutput && (
                          <button
                            onClick={() => loadProject(p.id, true, 'deliver')}
                            className="flex-1 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-xs font-bold text-emerald-300 flex items-center justify-center gap-1 transition"
                          >
                            <PackageCheck className="w-3.5 h-3.5" /> 领成片/封面
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== 页面 2：专业三栏剪辑工作台 ==================== */}
        {nav === 'editor' && (
          <EditorView
            storyboard={storyboard}
            initialStage={editorInitialStage}
            qaReport={qaReport}
            renders={projectMeta.renders}
            covers={projectMeta.covers}
            publishKit={projectMeta.publishKit}
            projectDir={projectMeta.projectDir}
            onChange={setStoryboard}
            onBackHome={() => {
              refreshProjects();
              setNav('home');
            }}
            onTriggerOneClick={() => handleStartOneClick('existing')}
            onNotify={notify}
          />
        )}

        {/* ==================== 页面 3：爆款灵感与拆解复刻 ==================== */}
        {nav === 'viral' && (
          <ViralRadarView
            onCreateProject={(t, tr) => handleDraftOnly(t, tr)}
            onNotify={notify}
          />
        )}

        {/* ==================== 页面 4：我的品牌（纯本地声纹 + 8音素主播 + 动效资产） ==================== */}
        {nav === 'brand' && (
          <BrandCenterView
            onNotify={(m) => {
              notify(m);
              refreshHealth();
            }}
          />
        )}
      </main>
    </div>
  );
}
