import React, { useEffect, useState } from 'react';
import {
  AspectRatioKey,
  CaptionStyleId,
  DEFAULT_DEMO_STORYBOARD,
  SCENE_TEMPLATES,
  STUDIO_THEMES,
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
  Image as ImageIcon,
  Layers,
  Mic,
  Scissors,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { api } from './lib/api';
import { DropZone } from './components/DropZone';
import { EditorView } from './pages/EditorView';
import { CoverStudioView } from './pages/CoverStudioView';
import { ViralRadarView } from './pages/ViralRadarView';
import { VoiceLabView } from './pages/VoiceLabView';
import { VaultView } from './pages/VaultView';

type NavKey = 'home' | 'editor' | 'cover' | 'viral' | 'voice' | 'vault';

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
  const [toast, setToast] = useState<string | null>(null);

  // 一键开片双模式 + 场景母版 + 长视频切片状态
  const [topic, setTopic] = useState('扔一段口播全自动出60fps爆款视频，我搭建的iPanStudio开源工作台');
  const [aspect, setAspect] = useState<AspectRatioKey>('9:16');
  const [theme, setTheme] = useState<ThemeId>('obsidian-cyber');
  const [fps, setFps] = useState<number>(60);
  const [captionStyle, setCaptionStyle] = useState<CaptionStyleId>('tiktok-bounce');
  const [defaultTransition, setDefaultTransition] = useState<TransitionId>('smooth-slide');
  const [activeTemplateId, setActiveTemplateId] = useState<string>('ai-tool-review');
  const [cutSilence, setCutSilence] = useState<boolean>(true);
  const [creatingMsg, setCreatingMsg] = useState<string | null>(null);
  const [autoClipResult, setAutoClipResult] = useState<any>(null);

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

  useEffect(() => {
    refreshProjects();
    api
      .getProject('demo-welcome')
      .then((r) => {
        if (r.storyboard) setStoryboard(r.storyboard);
        if (r.qa) setQaReport(r.qa);
      })
      .catch(() => {});
  }, []);

  const openProject = async (id: string) => {
    try {
      const r = await api.getProject(id);
      setStoryboard(r.storyboard);
      setQaReport(r.qa);
      setNav('editor');
    } catch (e: any) {
      notify(`❌ ${e.message}`);
    }
  };

  const applySceneTemplate = (tpl: SceneTemplatePreset, launchNow = false) => {
    setActiveTemplateId(tpl.id);
    setAspect(tpl.aspect);
    setTheme(tpl.theme);
    setCaptionStyle(tpl.captionStyle);
    setDefaultTransition(tpl.defaultTransition);
    if (!topic.trim() || launchNow) {
      setTopic(tpl.sampleTopic);
    }
    notify(`✨ 已套用母版「${tpl.name}」：${tpl.aspect} · ${tpl.defaultTransition} 转场 · 自动踩点 SFX`);
    if (launchNow) {
      handleQuickCreate(tpl.sampleTopic, '', tpl);
    }
  };

  const handleQuickCreate = async (customTopic?: string, transcript = '', tplOverride?: SceneTemplatePreset) => {
    const t = (customTopic || topic).trim();
    if (!t) return;
    const tpl = tplOverride || SCENE_TEMPLATES.find((x) => x.id === activeTemplateId);
    setCreatingMsg('AI 总导演正在拆解结构、匹配 22 款爆款动效积木、电影转场、SFX 音效与大字封面...');
    try {
      const r = await api.createFromTopic({
        topic: t,
        transcript,
        aspect: tplOverride ? tplOverride.aspect : aspect,
        theme: tplOverride ? tplOverride.theme : theme,
        fps,
        captionStyle: tplOverride ? tplOverride.captionStyle : captionStyle,
        defaultTransition: tplOverride ? tplOverride.defaultTransition : defaultTransition,
        autoSfx: true,
        featuredBlocks: tpl?.featuredBlocks || [],
      });
      setStoryboard(r.storyboard);
      setQaReport(null);
      await refreshProjects();
      setNav('editor');
      notify('🚀 爆款分镜、电影转场与 SFX 配方已就绪！点击右上角「一键全自动出片」即可渲染');
    } catch (e: any) {
      notify(`❌ 创建失败: ${e.message}`);
    } finally {
      setCreatingMsg(null);
    }
  };

  const handleDropAutoClip = async (file: File) => {
    setCreatingMsg(`正在用 AutoClip 分析长视频「${file.name}」全片字幕并甄选 3~4 段黄金爆款高能切片...`);
    try {
      const r = await api.autoClipAnalyze(file, 4);
      setAutoClipResult(r);
      notify(`🔥 已从「${file.name}」智能挑出 ${r.clips?.length || 0} 段黄金爆款切片！点选即可转独立工程`);
    } catch (e: any) {
      notify(`❌ 长视频切片分析失败: ${e.message}`);
    } finally {
      setCreatingMsg(null);
    }
  };

  const handleCreateFromClip = async (clip: any) => {
    if (!autoClipResult?.sourcePath) return;
    setCreatingMsg(`正在无损裁出高能片段「${clip.title}」并生成 60fps 动态字幕与流畅对口型工程...`);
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
      notify(`🎉 高能切片「${clip.title}」已生成独立 60fps 精剪工程！`);
    } catch (e: any) {
      notify(`❌ 切片建片失败: ${e.message}`);
    } finally {
      setCreatingMsg(null);
    }
  };

  const handleDropCreateFromNarration = async (file: File) => {
    setCreatingMsg(
      `正在对口播素材「${file.name}」执行：去气口 → -16 LUFS 归一 → AI 识别精准字幕 → 提取自然舒缓口型曲线 → 生成配套动效分镜...`
    );
    try {
      const r = await api.createFromNarration(file, { aspect, theme, fps, cutSilence });
      setStoryboard(r.storyboard);
      setQaReport(null);
      await refreshProjects();
      setNav('editor');
      notify(
        `🎉 口播「${file.name}」已自动生成完整工程！剪除 ${r.cutReport?.saved_sec || 0}s 静音，识别 ${r.asrRes?.caption_count || 0} 条字幕`
      );
    } catch (e: any) {
      notify(`❌ 口播自动建片失败: ${e.message}`);
    } finally {
      setCreatingMsg(null);
    }
  };

  const navItems: Array<{ key: NavKey; label: string; icon: any; badge?: string }> = [
    { key: 'home', label: '一键开片驾驶舱', icon: Sparkles },
    { key: 'editor', label: '分镜剪辑 & 实时预览', icon: Clapperboard },
    { key: 'viral', label: '爆款雷达 & 拆解蒸馏', icon: Flame, badge: 'HOT' },
    { key: 'cover', label: '大字艺术封面工厂', icon: ImageIcon },
    { key: 'voice', label: '声纹克隆 & 口播实验', icon: Mic },
    { key: 'vault', label: '动效 / 素材 / 记忆库', icon: Layers },
  ];

  return (
    <div className="min-h-screen flex">
      {/* 左侧精工侧边栏 */}
      <aside className="w-64 shrink-0 border-r border-white/10 bg-[#090D16]/95 backdrop-blur-xl flex flex-col justify-between p-4 sticky top-0 h-screen">
        <div className="space-y-6">
          <div
            onClick={() => setNav('home')}
            className="flex items-center gap-3 px-2 pt-1 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/30 font-black text-slate-950 text-lg group-hover:scale-105 transition">
              iP
            </div>
            <div>
              <div className="font-black text-base tracking-tight text-white">iPanStudio</div>
              <div className="text-[10px] font-mono text-sky-400 tracking-widest">AI VIDEO WORKBENCH</div>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((it) => {
              const Icon = it.icon;
              const active = nav === it.key;
              return (
                <button
                  key={it.key}
                  onClick={() => setNav(it.key)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    active
                      ? 'bg-gradient-to-r from-sky-500/20 to-indigo-500/15 text-white border border-sky-400/40 shadow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 ${active ? 'text-sky-400' : ''}`} />
                    {it.label}
                  </span>
                  {it.badge && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-300 font-mono text-[9px]">
                      {it.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* 底部专属 3D 博主状态名片 */}
        <div
          onClick={() => setNav('vault')}
          className="glass-card rounded-2xl p-3 flex items-center gap-3 cursor-pointer"
        >
          <img
            src="/static/brand/mouth/mouth_0_closed.png"
            alt="IP"
            className="w-11 h-11 rounded-full object-cover border-2 border-sky-400 bg-slate-900"
          />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">3D 舒缓流畅口型</div>
            <div className="text-[10px] font-mono text-emerald-400">● 60fps · 四视图/9表情就绪</div>
          </div>
        </div>
      </aside>

      {/* 主工作区 */}
      <main className="flex-1 p-6 max-w-[1640px] mx-auto w-full space-y-5">
        {toast && (
          <div className="fixed top-5 right-6 z-50 max-w-lg px-4 py-3 rounded-2xl bg-slate-900/95 border border-sky-400/50 text-xs sm:text-sm font-semibold text-white shadow-2xl shadow-sky-500/25 backdrop-blur-xl flex items-start gap-3">
            <div className="max-h-32 overflow-y-auto break-words leading-relaxed flex-1">
              {toast}
            </div>
            <button
              onClick={() => setToast(null)}
              className="shrink-0 text-slate-400 hover:text-white px-1.5 py-0.5 rounded-lg hover:bg-white/10 transition"
              title="关闭提示"
            >
              ✕
            </button>
          </div>
        )}

        {nav === 'home' && (
          <div className="space-y-6">
            {/* 顶部统一参数条 */}
            <div className="glass-panel rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 text-xs font-mono font-bold">
                  ✨ iPanStudio v2 · 流畅自然版
                </span>
                <span className="text-xs text-slate-400 hidden md:inline">
                  选好目标平台画幅与视觉风格，下方支持「一句话开片」或「直接拖入口播视频/录音」
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={aspect}
                  onChange={(e) => setAspect(e.target.value as AspectRatioKey)}
                  className="bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                >
                  <option value="9:16">9:16 竖屏 (抖音/视频号/小红书)</option>
                  <option value="16:9">16:9 横屏 (B站/YouTube)</option>
                  <option value="3:4">3:4 竖卡 (小红书)</option>
                  <option value="1:1">1:1 方形</option>
                </select>
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as ThemeId)}
                  className="bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white"
                >
                  {Object.values(STUDIO_THEMES).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <select
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                  className="bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-amber-300 font-mono font-bold"
                >
                  <option value={60}>60fps 电影流畅</option>
                  <option value={30}>30fps 极速渲染</option>
                </select>
              </div>
            </div>

            {creatingMsg && (
              <div className="rounded-2xl bg-sky-500/15 border border-sky-400/40 px-5 py-4 text-sm text-sky-200 flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-sky-400 animate-spin shrink-0" />
                <span>{creatingMsg}</span>
              </div>
            )}

            {/* 双核极速开片卡片：左翼写选题 | 右翼直接拖入口播视频或音频 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* 左核：一句话 / 爆款想法开片 */}
              <div className="lg:col-span-7 glass-panel rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between space-y-4">
                <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-sky-500/15 blur-3xl pointer-events-none" />
                <div className="space-y-3 relative z-10">
                  <div className="text-xs font-mono font-bold text-sky-400">MODE 01 · AI 策划 + 声音克隆成片</div>
                  <h1 className="text-2xl md:text-3xl font-black text-white leading-tight">
                    输入一个选题，<span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300">全自动写镜、克隆配音、出 60fps 大片</span>
                  </h1>
                  <textarea
                    rows={3}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="输入你的视频主题、爆款灵感或核心观点..."
                    className="w-full bg-slate-950/90 border border-white/15 focus:border-sky-400 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none leading-relaxed"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 relative z-10">
                  <button
                    onClick={() => setNav('viral')}
                    className="px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Flame className="w-3.5 h-3.5" /> 去爆款雷达挑最新热点
                  </button>
                  <button
                    onClick={() => handleQuickCreate()}
                    disabled={!!creatingMsg}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 hover:brightness-110 text-white text-sm font-black flex items-center gap-2 shadow-xl shadow-sky-500/30 disabled:opacity-50"
                  >
                    <Wand2 className="w-4 h-4" /> 一键生成分镜并开片
                  </button>
                </div>
              </div>

              {/* 右核：直接拖入口播视频/录音一键成片 */}
              <div className="lg:col-span-5 glass-panel rounded-3xl p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-1.5">
                  <div className="text-xs font-mono font-bold text-emerald-400">MODE 02 · 拖入口播视频/录音直出大片</div>
                  <h2 className="text-xl font-black text-white">直接拖入你的口播视频或录音</h2>
                  <p className="text-xs text-slate-400">
                    自动剪去停顿气口 → 广播级 -16 LUFS → 识别动态字幕 → 匹配高颜值动效与 3D 流畅对口型
                  </p>
                </div>

                <DropZone
                  accept="audio/*,video/*"
                  badge="MP4 / MOV / MP3 / WAV"
                  title="把口播视频 / 音频拖到这里，或点击选择"
                  subtitle="支持手机录屏、相机 MP4 口播、干声录音，拖入即自动创建工程"
                  onFile={handleDropCreateFromNarration}
                  disabled={!!creatingMsg}
                  icon={<Film className="w-5 h-5" />}
                />

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cutSilence}
                    onChange={(e) => setCutSilence(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  导入后自动用 auto-editor 剪除死静音与多余气口（推荐）
                </label>
              </div>
            </div>

            {/* 6大零门槛爆款场景母版一键开片（源自 Remotion Templates / React Video Editor） */}
            <div className="glass-panel rounded-3xl p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-black text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    6 套爆款场景母版（新手零门槛 · 点一下配齐画幅、风格、转场、字幕与 SFX 音效）
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-sky-400">22 款代码动效 · 6 大转场 · 10 款广播级 SFX</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {SCENE_TEMPLATES.map((tpl) => {
                  const active = activeTemplateId === tpl.id;
                  return (
                    <div
                      key={tpl.id}
                      onClick={() => applySceneTemplate(tpl, false)}
                      className={`rounded-2xl p-3.5 border cursor-pointer transition-all flex flex-col justify-between gap-2.5 ${
                        active
                          ? 'bg-sky-500/15 border-sky-400/70 shadow-lg shadow-sky-500/15'
                          : 'bg-slate-900/65 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white">{tpl.name}</span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                            {tpl.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{tpl.description}</p>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] font-mono text-sky-300">
                          {tpl.aspect} · {tpl.defaultTransition}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            applySceneTemplate(tpl, true);
                          }}
                          disabled={!!creatingMsg}
                          className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500 text-sky-200 hover:text-slate-950 text-[11px] font-bold transition"
                        >
                          一键套用开片 →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* MODE 03: 长视频 AI 爆款高能切片（源自 AutoClip / FunClip） */}
            <div className="glass-panel rounded-3xl p-5 space-y-3.5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-5 space-y-1.5">
                  <div className="text-xs font-mono font-bold text-amber-400 flex items-center gap-1.5">
                    <Scissors className="w-3.5 h-3.5" /> MODE 03 · AUTOCLIP 长视频一键切爆款切片
                  </div>
                  <h2 className="text-lg font-black text-white">扔进长录屏 / 播客 / 教程，AI 自动挑出 3~4 段黄金高能片段</h2>
                  <p className="text-xs text-slate-400">
                    全片字幕通读打分 → 自动标出最具完播潜力的起止时间与爆款理由 → 点一下直接转 9:16 竖屏 60fps 精剪工程
                  </p>
                </div>
                <div className="lg:col-span-7">
                  <DropZone
                    compact
                    accept="video/*"
                    badge="AutoClip 长视频转爆款短片"
                    title="把长视频 / 录屏 / 播客拖到这里（或点击选择），AI 自动甄选爆款片段"
                    onFile={handleDropAutoClip}
                    disabled={!!creatingMsg}
                    icon={<Scissors className="w-4 h-4" />}
                  />
                </div>
              </div>

              {autoClipResult?.clips?.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
                  {autoClipResult.clips.map((c: any) => (
                    <div key={c.id} className="rounded-2xl bg-slate-900/80 border border-amber-400/30 p-3.5 flex flex-col justify-between gap-2.5">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-mono text-[10px] font-black">
                            爆款分 {c.score}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">
                            {c.startSec}s ~ {c.endSec}s
                          </span>
                        </div>
                        <div className="text-xs font-bold text-white">{c.title}</div>
                        <div className="text-[11px] text-slate-400 line-clamp-2">{c.reason}</div>
                      </div>
                      <button
                        onClick={() => handleCreateFromClip(c)}
                        disabled={!!creatingMsg}
                        className="w-full py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 text-xs font-black"
                      >
                        一键转为 60fps 工程
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 本地工程列表 */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-sky-400" /> 我的视频工程 ({projects.length})
                </h2>
                <button
                  onClick={() => setNav('editor')}
                  className="text-xs text-sky-400 hover:text-sky-300 font-semibold"
                >
                  继续编辑当前工程 →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => openProject(p.id)}
                    className="glass-card rounded-2xl p-4 cursor-pointer space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 font-mono text-[11px] font-bold">
                          {p.aspect} · {p.fps}fps
                        </span>
                        {p.qaScore !== null && (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono text-[11px] font-bold">
                            QA {p.qaScore}分
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-white line-clamp-1">{p.title}</div>
                      <div className="text-xs text-slate-400">
                        {p.sceneCount} 镜 · {Number(p.totalDurationSec || 0).toFixed(1)} 秒 · {p.renders?.length || 0} 条成片 · {p.covers?.length || 0} 张封面
                      </div>
                    </div>
                    {p.covers?.[0] && (
                      <img
                        src={p.covers[0]}
                        alt="封面预览"
                        className="w-full h-32 object-cover rounded-xl border border-white/10 mt-1"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {nav === 'editor' && (
          <EditorView
            storyboard={storyboard}
            qaReport={qaReport}
            onChange={setStoryboard}
            onQaUpdate={setQaReport}
            onNotify={notify}
          />
        )}

        {nav === 'cover' && (
          <CoverStudioView
            projectId={storyboard.projectId || 'demo-welcome'}
            initialConfig={storyboard.cover}
            onNotify={notify}
          />
        )}

        {nav === 'viral' && (
          <ViralRadarView
            onCreateProject={(t, tr) => handleQuickCreate(t, tr)}
            onNotify={notify}
          />
        )}

        {nav === 'voice' && <VoiceLabView onNotify={notify} />}

        {nav === 'vault' && <VaultView onNotify={notify} />}
      </main>
    </div>
  );
}
