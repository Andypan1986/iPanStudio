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
  Clapperboard,
  Film,
  Flame,
  FolderOpen,
  Layers,
  Mic,
  Palette,
  PenLine,
  Rocket,
  Scissors,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { api } from './lib/api';
import { DropZone } from './components/DropZone';
import { OneClickPipelineModal } from './components/OneClickPipelineModal';
import { EditorView } from './pages/EditorView';
import { ViralRadarView } from './pages/ViralRadarView';
import { FrameAtlasView, FrameAtlasItem } from './pages/FrameAtlasView';
import { BrandCenterView } from './pages/BrandCenterView';

type NavKey = 'home' | 'editor' | 'viral' | 'atlas' | 'brand';
type HomeInputMode = 'narration' | 'topic' | 'autoclip';

export default function App() {
  const [nav, setNav] = useState<NavKey>('home');
  const [projects, setProjects] = useState<any[]>([]);
  const [storyboard, setStoryboard] = useState<StoryboardData>({
    ...DEFAULT_DEMO_STORYBOARD,
    avatar: {
      enabled: true,
      bustUrl: '/static/brand/ip_bust.png',
      avatarUrl: '/static/brand/ip_avatar.png',
      fullUrl: '/static/brand/ip_full.png',
      mouthFrames: [
        '/static/brand/mouth/mouth_0_closed.png',
        '/static/brand/mouth/mouth_1_slight.png',
        '/static/brand/mouth/mouth_2_open.png',
        '/static/brand/mouth/mouth_3_wide.png',
      ],
      name: 'iPan AI',
    },
  });
  const [qaReport, setQaReport] = useState<any>(null);
  const [projectMeta, setProjectMeta] = useState<{ renders: string[]; covers: any[]; publishKit: any }>({
    renders: [],
    covers: [],
    publishKit: null,
  });
  const [toast, setToast] = useState<string | null>(null);

  // 极简三合一创作舱状态
  const [inputMode, setInputMode] = useState<HomeInputMode>('narration');
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [topic, setTopic] = useState('');
  const [aspect, setAspect] = useState<AspectRatioKey>('9:16');
  const [theme, setTheme] = useState<ThemeId>('obsidian-cyber');
  const [fps, setFps] = useState<number>(60);
  const [captionStyle, setCaptionStyle] = useState<CaptionStyleId>('tiktok-bounce');
  const [defaultTransition, setDefaultTransition] = useState<TransitionId>('smooth-slide');
  const [activeTemplateId, setActiveTemplateId] = useState<string>('ai-tool-review');
  const [cutSilence, setCutSilence] = useState<boolean>(true);
  const [aiTalkingAvatar, setAiTalkingAvatar] = useState<boolean>(true);
  const [creatingMsg, setCreatingMsg] = useState<string | null>(null);
  const [autoClipResult, setAutoClipResult] = useState<any>(null);

  // 全局 5 步一键出片监视器任务 ID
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

  const loadProject = async (id: string, switchToEditor = true) => {
    try {
      const r = await api.getProject(id);
      if (r.storyboard) setStoryboard(r.storyboard);
      setQaReport(r.qa || null);
      setProjectMeta({
        renders: r.renders || [],
        covers: r.covers || [],
        publishKit: r.publishKit || null,
      });
      if (switchToEditor) setNav('editor');
    } catch (e: any) {
      notify(`❌ ${e.message}`);
    }
  };

  useEffect(() => {
    refreshProjects();
    loadProject('demo-welcome', false);
  }, []);

  const selectTemplate = (tpl: SceneTemplatePreset) => {
    setActiveTemplateId(tpl.id);
    setAspect(tpl.aspect);
    setTheme(tpl.theme);
    setCaptionStyle(tpl.captionStyle);
    setDefaultTransition(tpl.defaultTransition);
  };

  /** 真正的「一键全自动出片」：点 1 次按钮，5 步流水线直出 MP4 + 2K封面 + QA + 4平台文案 + 剪映草稿 */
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
        fps: mode === 'existing' ? storyboard.fps || 60 : fps,
        captionStyle: mode === 'existing' ? storyboard.captionStyle : captionStyle,
        defaultTransition: mode === 'existing' ? storyboard.defaultTransition : defaultTransition,
        cutSilence,
        aiTalkingAvatar,
        featuredBlocks: tpl?.featuredBlocks,
      });
      setActiveJobId(res.jobId);
    } catch (e: any) {
      notify(`❌ 启动一键出片失败: ${e.message}`);
    }
  };

  /** 仅生成分镜草稿先进入专业精剪台微调 */
  const handleDraftOnly = async (customTopic?: string, transcript = '') => {
    const tpl = SCENE_TEMPLATES.find((x) => x.id === activeTemplateId);
    if (inputMode === 'narration' && stagedFile && !customTopic) {
      setCreatingMsg(`正在预处理口播「${stagedFile.name}」并生成可编辑分镜...`);
      try {
        const r = await api.createFromNarration(stagedFile, { aspect, theme, fps, cutSilence });
        setStoryboard(r.storyboard);
        setQaReport(null);
        await refreshProjects();
        setNav('editor');
        notify('✅ 分镜与词级字幕已就绪，精修后点右上角「一键全自动出片」即可导出');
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
    setCreatingMsg('正在生成爆款分镜脚本...');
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
      setNav('editor');
      notify('✅ 分镜草稿已生成，精修后点右上角「一键全自动出片」即可出成片');
    } catch (e: any) {
      notify(`❌ 创建失败: ${e.message}`);
    } finally {
      setCreatingMsg(null);
    }
  };

  const handleDropAutoClip = async (file: File) => {
    setCreatingMsg(`正在扫描长视频「${file.name}」字幕并挑出爆款高能切片...`);
    try {
      const r = await api.autoClipAnalyze(file, 4);
      setAutoClipResult(r);
      notify(`🔥 已甄选 ${r.clips?.length || 0} 段高能爆款片段`);
    } catch (e: any) {
      notify(`❌ 长视频分析失败: ${e.message}`);
    } finally {
      setCreatingMsg(null);
    }
  };

  const handleCreateFromClip = async (clip: any) => {
    if (!autoClipResult?.sourcePath) return;
    setCreatingMsg(`正在无损裁出「${clip.title}」并生成 60fps 精剪工程...`);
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
      setNav('editor');
      notify(`🎉 切片工程「${clip.title}」已创建，点右上角「一键全自动出片」即可渲染交付`);
    } catch (e: any) {
      notify(`❌ 切片建片失败: ${e.message}`);
    } finally {
      setCreatingMsg(null);
    }
  };

  const handleApplyStyleToScene = async (item: FrameAtlasItem, imageIndex: number) => {
    const img = item.images?.[imageIndex] || item.images?.[0];
    const currentScenes = [...(storyboard.scenes || [])];
    const lastEnd = currentScenes.reduce((acc, s) => acc + (Number(s.durationSec) || 4), 0);
    const newScene: any = {
      id: `fa_${item.id}_${Date.now().toString(36).slice(-4)}`,
      block: 'IP24_StyleSpotlight',
      kicker: `画风志 / ${item.id}`,
      styleCode: String(item.id),
      badgeText: `${item.category} · ${item.volume}`,
      title: item.name,
      subtitle: item.en,
      mediaUrl: img?.url || '/static/brand/ip_bust.png',
      mediaType: 'image',
      palette: (item.colors || []).slice(0, 6),
      bullets: (item.keys || []).slice(0, 3),
      promptPreview: (item.style || '').slice(0, 120),
      narration: `这套「${item.name}」的核心是${(item.keys || []).join('、')}。`,
      startSec: Number(lastEnd.toFixed(3)),
      durationSec: 5.5,
      emotion: 'explain',
    };
    const nextSb: StoryboardData = {
      ...storyboard,
      scenes: [...currentScenes, newScene],
      totalDurationSec: Number((lastEnd + 5.5).toFixed(3)),
    };
    setStoryboard(nextSb);
    setNav('editor');
    if (storyboard.projectId) {
      api.saveStoryboard(storyboard.projectId, nextSb).catch(() => {});
    }
    notify(`🎨 已将「${item.name}」以 IP24 聚光灯镜头插入当前工程！`);
  };

  // 左侧精简主导航（集成画风志 Frame Atlas）
  const navItems: Array<{ key: NavKey; label: string; sub: string; icon: any }> = [
    { key: 'home', label: '一键出片', sub: '极速成片入口', icon: Rocket },
    { key: 'editor', label: '专业工作台', sub: '精剪 · 封面 · 交付', icon: Clapperboard },
    { key: 'viral', label: '爆款拆解', sub: '热榜与公式复刻', icon: Flame },
    { key: 'atlas', label: '画风志', sub: '32种画风 · 103词', icon: Palette },
    { key: 'brand', label: '品牌资产', sub: '声纹 · IP · 动效库', icon: Layers },
  ];

  return (
    <div className="min-h-screen flex bg-[#080A10] text-slate-100">
      {/* 全局 5 步一键出片实时监视器 + 全套成品交付台 */}
      <OneClickPipelineModal
        jobId={activeJobId}
        onClose={() => setActiveJobId(null)}
        onOpenEditor={(pid) => {
          setActiveJobId(null);
          loadProject(pid, true);
        }}
        onCompleted={(job) => {
          refreshProjects();
          if (job?.projectId) {
            loadProject(job.projectId, false);
          }
        }}
      />

      {/* 左侧克制专业侧边栏 */}
      <aside className="w-56 shrink-0 border-r border-white/10 bg-[#0B0E16] flex flex-col justify-between p-3.5 sticky top-0 h-screen">
        <div className="space-y-6">
          <div onClick={() => setNav('home')} className="flex items-center gap-2.5 px-2 pt-1 cursor-pointer group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/25 font-black text-slate-950 text-base">
              iP
            </div>
            <div>
              <div className="font-black text-sm tracking-tight text-white">iPanStudio</div>
              <div className="text-[10px] font-mono text-sky-400 tracking-wider">PRO WORKBENCH 3.0</div>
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
                      ? 'bg-sky-500/15 text-white border border-sky-400/35'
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

        {/* 底部专属 3D 主播状态 */}
        <div
          onClick={() => setNav('brand')}
          className="rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 p-2.5 flex items-center gap-2.5 cursor-pointer transition"
        >
          <img
            src="/static/brand/mouth/mouth_0_closed.png"
            alt="IP"
            className="w-9 h-9 rounded-full object-cover border border-sky-400/60 bg-slate-900"
          />
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-white truncate">3D 主播已就绪</div>
            <div className="text-[10px] font-mono text-emerald-400">● 流畅口型 · 24动效</div>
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

        {/* ==================== 页面 1：极简聚焦「一键出片」创作舱 ==================== */}
        {nav === 'home' && (
          <div className="max-w-5xl mx-auto py-4 space-y-8">
            {/* 顶部品牌标题：克制留白，一眼聚焦 */}
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-400/25 text-sky-300 text-[11px] font-mono font-semibold">
                <Sparkles className="w-3.5 h-3.5" /> 放入口播或写一句话 → 自动配音 · 字幕 · 60fps 动效 · 2K 封面 · 发布文案一步到位
              </div>
              <h1 className="text-3xl font-black text-white tracking-tight">
                只需一步，<span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-300">一键全自动出大片</span>
              </h1>
            </div>

            {/* 聚焦三合一极简创作舱（同一时间只展示 1 种输入方式，绝不堆叠！） */}
            <div className="rounded-3xl bg-[#10131D] border border-white/10 shadow-2xl overflow-hidden">
              {/* 3 个清爽模式标签 */}
              <div className="grid grid-cols-3 border-b border-white/10 bg-[#0B0E16]">
                {[
                  { id: 'narration', label: '扔口播一键出片', desc: '拖入 MP4 / 录音直接成片', icon: Mic },
                  { id: 'topic', label: '写选题一键出片', desc: '输入一句话 AI 写镜配音出片', icon: PenLine },
                  { id: 'autoclip', label: '长视频自动切片', desc: '长录屏 AI 挑高能片段', icon: Scissors },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = inputMode === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setInputMode(m.id as HomeInputMode)}
                      className={`py-4 px-4 flex items-center justify-center gap-2.5 border-b-2 transition ${
                        active
                          ? 'border-sky-400 bg-sky-500/[0.07] text-white'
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
                              {(stagedFile.size / 1024 / 1024).toFixed(2)} MB · 已就绪，点击下方主按钮即刻全自动出片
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
                        subtitle="自动去气口 → -16 LUFS 归一 → 精准字幕纠错 → 60fps 动效 + 流畅对口型 → 2K 封面 + 发布文案"
                        onFile={(f) => setStagedFile(f)}
                        disabled={!!creatingMsg}
                        icon={<Mic className="w-5 h-5" />}
                      />
                    )}
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cutSilence}
                          onChange={(e) => setCutSilence(e.target.checked)}
                          className="accent-emerald-400"
                        />
                        自动剪除停顿气口与死静音
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer text-cyan-300 font-semibold">
                        <input
                          type="checkbox"
                          checked={aiTalkingAvatar}
                          onChange={(e) => setAiTalkingAvatar(e.target.checked)}
                          className="accent-cyan-400"
                        />
                        🎬 启用 AI 电影级活体对口型（Wan2.2-S2V 真实唇形+眨眼+手势+随场景缩放变形）
                      </label>
                    </div>
                  </div>
                )}

                {/* 模式 B：写选题一键出片 */}
                {inputMode === 'topic' && (
                  <div className="space-y-3">
                    <textarea
                      rows={3}
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="输入你的视频主题，例如：普通人如何用免费开源 AI 工作台，3 分钟全自动剪出 60fps 爆款视频..."
                      className="w-full bg-[#080A10] border border-white/15 focus:border-sky-400 rounded-2xl px-4 py-3.5 text-sm text-white focus:outline-none leading-relaxed"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-500 mr-1">风格母版：</span>
                      {SCENE_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          onClick={() => selectTemplate(tpl)}
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition ${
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
                )}

                {/* 模式 C：长视频自动切爆款 */}
                {inputMode === 'autoclip' && (
                  <div className="space-y-4">
                    <DropZone
                      accept="video/*"
                      badge="AutoClip 长视频转竖屏爆款"
                      title="把长视频 / 录屏 / 播客拖到这里，AI 自动挑出 3~4 段高能爆款切片"
                      subtitle="全片字幕通读打分 → 给出起止时间与爆款理由 → 点一下直接转独立 60fps 工程"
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

                {/* 统一底部行动栏：平台规格 + 唯一醒目的一键全自动出片主按钮 */}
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
                              aspect === p.id ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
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
                      >
                        <option value={60}>60fps 旗舰</option>
                        <option value={30}>30fps 极速</option>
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

            {/* 作品画廊（干净有序，点击直进专业工作台） */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-sky-400" /> 我的视频工程 ({projects.length})
                </h2>
                <button
                  onClick={() => setNav('editor')}
                  className="text-xs text-sky-400 hover:text-sky-300 font-semibold"
                >
                  打开当前专业工作台 →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => loadProject(p.id, true)}
                    className="rounded-2xl bg-[#10131D] hover:bg-[#141826] border border-white/10 hover:border-sky-400/40 p-4 cursor-pointer transition space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-sky-300 font-bold">
                          {p.aspect} · {p.fps}fps
                        </span>
                        {p.qaScore !== null ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">
                            QA {p.qaScore}分
                          </span>
                        ) : (
                          <span className="text-slate-500">草稿</span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-white line-clamp-1">{p.title}</div>
                      <div className="text-[11px] text-slate-400">
                        {p.sceneCount} 镜 · {Number(p.totalDurationSec || 0).toFixed(1)}s · {p.renders?.length || 0} 成片 ·{' '}
                        {p.covers?.length || 0} 封面
                      </div>
                    </div>
                    {p.covers?.[0] && (
                      <img
                        src={p.covers[0]}
                        alt="封面"
                        className="w-full h-28 object-cover rounded-xl border border-white/10"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== 页面 2：专业三栏工作台（精剪 + 封面 + 交付一体化） ==================== */}
        {nav === 'editor' && (
          <EditorView
            storyboard={storyboard}
            qaReport={qaReport}
            renders={projectMeta.renders}
            covers={projectMeta.covers}
            publishKit={projectMeta.publishKit}
            onChange={setStoryboard}
            onBackHome={() => {
              refreshProjects();
              setNav('home');
            }}
            onTriggerOneClick={() => handleStartOneClick('existing')}
            onNotify={notify}
          />
        )}

        {/* ==================== 页面 3：爆款拆解（拆完直接直送一键出片或精剪台） ==================== */}
        {nav === 'viral' && (
          <ViralRadarView
            onCreateProject={(t, tr) => handleDraftOnly(t, tr)}
            onNotify={notify}
          />
        )}

        {/* ==================== 页面 4：画风志 Frame Atlas（32 种画风离线图鉴） ==================== */}
        {nav === 'atlas' && (
          <FrameAtlasView
            aspect={aspect}
            theme={theme}
            fps={fps}
            onApplyStyleToScene={handleApplyStyleToScene}
            onProjectCreated={async (_sb, projectId) => {
              await refreshProjects();
              await loadProject(projectId, true);
            }}
            onNotify={notify}
          />
        )}

        {/* ==================== 页面 5：统一品牌资产中心（声纹克隆 + IP + 动效 + SFX + 记忆） ==================== */}
        {nav === 'brand' && <BrandCenterView onNotify={notify} />}
      </main>
    </div>
  );
}
