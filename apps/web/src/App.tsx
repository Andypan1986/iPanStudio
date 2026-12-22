import React, { useEffect, useState } from 'react';
import {
  AspectRatioKey,
  DEFAULT_DEMO_STORYBOARD,
  STUDIO_THEMES,
  StoryboardData,
  ThemeId,
} from '@ipanstudio/remotion-engine';
import {
  Clapperboard,
  Flame,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Mic,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { api } from './lib/api';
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
      name: 'iPan AI',
    },
  });
  const [qaReport, setQaReport] = useState<any>(null);
  const [toast, setToast] = useState<string | null>(null);

  // 一键开片表单
  const [topic, setTopic] = useState('扔一段口播全自动出60fps爆款视频，我搭建的iPanStudio开源工作台');
  const [aspect, setAspect] = useState<AspectRatioKey>('9:16');
  const [theme, setTheme] = useState<ThemeId>('obsidian-cyber');
  const [fps, setFps] = useState<number>(60);
  const [creating, setCreating] = useState(false);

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
    // 若本地存在 demo-welcome 工程，自动载入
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

  const handleQuickCreate = async (customTopic?: string, transcript = '') => {
    const t = (customTopic || topic).trim();
    if (!t) return;
    setCreating(true);
    try {
      const r = await api.createFromTopic({ topic: t, transcript, aspect, theme, fps });
      setStoryboard(r.storyboard);
      setQaReport(null);
      await refreshProjects();
      setNav('editor');
      notify('🚀 爆款分镜与封面配方已生成！点击「一键克隆配音」即可出片');
    } catch (e: any) {
      notify(`❌ 创建失败: ${e.message}`);
    } finally {
      setCreating(false);
    }
  };

  const navItems: Array<{ key: NavKey; label: string; icon: any; badge?: string }> = [
    { key: 'home', label: '一键开片驾驶舱', icon: Sparkles },
    { key: 'viral', label: '爆款雷达 & 蒸馏', icon: Flame, badge: 'HOT' },
    { key: 'editor', label: '分镜剪辑 & 60fps预览', icon: Clapperboard },
    { key: 'cover', label: '大字艺术封面工厂', icon: ImageIcon },
    { key: 'voice', label: '声纹克隆 & 口播实验室', icon: Mic },
    { key: 'vault', label: '动效 / 技能 / 记忆库', icon: Layers },
  ];

  return (
    <div className="min-h-screen flex">
      {/* 左侧精工侧边栏 */}
      <aside className="w-64 shrink-0 border-r border-white/10 bg-[#090D16]/95 backdrop-blur-xl flex flex-col justify-between p-4 sticky top-0 h-screen">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2 pt-1">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/30 font-black text-slate-950 text-lg">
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
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                    active
                      ? 'bg-gradient-to-r from-sky-500/20 to-indigo-500/15 text-white border border-sky-400/35 shadow-sm'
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

        {/* 底部专属 3D 博主名片 */}
        <div className="glass-card rounded-2xl p-3 flex items-center gap-3">
          <img
            src="/static/brand/ip_avatar.png"
            alt="IP"
            className="w-11 h-11 rounded-full object-cover border-2 border-sky-400 bg-slate-900"
          />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">3D 主形象已锁定</div>
            <div className="text-[10px] font-mono text-emerald-400">● 60fps · -16 LUFS</div>
          </div>
        </div>
      </aside>

      {/* 主工作区 */}
      <main className="flex-1 p-6 max-w-[1600px] mx-auto w-full space-y-5">
        {toast && (
          <div className="fixed top-5 right-6 z-50 px-5 py-3 rounded-2xl bg-slate-900/95 border border-sky-400/50 text-sm font-semibold text-white shadow-2xl shadow-sky-500/20">
            {toast}
          </div>
        )}

        {nav === 'home' && (
          <div className="space-y-6">
            {/* Hero 一键开片巨幕卡片 */}
            <div className="glass-panel rounded-3xl p-7 relative overflow-hidden">
              <div className="absolute -right-12 -bottom-16 w-72 h-72 rounded-full bg-sky-500/20 blur-3xl pointer-events-none" />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative z-10">
                <div className="lg:col-span-8 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 text-xs font-mono font-bold">
                    ✨ ALL-IN-ONE AI VIDEO STUDIO · OPEN SOURCE
                  </div>
                  <h1 className="text-3xl md:text-4xl font-black text-white leading-tight">
                    扔一段想法或口播，<span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300">一键自动剪出全平台 60fps 大片</span>
                  </h1>
                  <p className="text-sm text-slate-400 max-w-2xl">
                    集成全网爆款抓取拆解、声音克隆（CosyVoice / IndexTTS / Edge-TTS）、发音防错清洗、auto-editor 去气口、16 套电影级 Remotion 动效积木、统一风格 2K 大字封面与 6 项 Auto-QA 质检。
                  </p>

                  <div className="space-y-3 pt-2">
                    <textarea
                      rows={2}
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="输入你的视频选题、一句话灵感，或粘贴一段口播大纲..."
                      className="w-full bg-slate-950/90 border border-white/15 focus:border-sky-400 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2.5">
                      <select
                        value={aspect}
                        onChange={(e) => setAspect(e.target.value as AspectRatioKey)}
                        className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white font-mono"
                      >
                        <option value="9:16">9:16 竖屏 (抖音/视频号/小红书)</option>
                        <option value="16:9">16:9 横屏 (B站/YouTube)</option>
                        <option value="3:4">3:4 竖卡 (小红书)</option>
                        <option value="1:1">1:1 方形</option>
                      </select>
                      <select
                        value={theme}
                        onChange={(e) => setTheme(e.target.value as ThemeId)}
                        className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white"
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
                        className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-amber-300 font-mono font-bold"
                      >
                        <option value={60}>60fps 旗舰流畅</option>
                        <option value={30}>30fps 极速预览</option>
                      </select>
                      <button
                        onClick={() => handleQuickCreate()}
                        disabled={creating}
                        className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white text-sm font-black flex items-center gap-2 shadow-xl shadow-sky-500/30 disabled:opacity-50"
                      >
                        <Wand2 className="w-4 h-4" /> {creating ? 'AI 导演拆镜中...' : '一键生成分镜并开片'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-4 flex justify-center">
                  <img
                    src="/static/brand/ip_bust.png"
                    alt="3D IP"
                    className="h-72 object-contain drop-shadow-[0_20px_45px_rgba(56,189,248,0.35)]"
                  />
                </div>
              </div>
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
                  直接进入当前编排台 →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => openProject(p.id)}
                    className="glass-card rounded-2xl p-4 cursor-pointer space-y-2.5"
                  >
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
