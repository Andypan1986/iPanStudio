import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Heart,
  Layers,
  Palette,
  Search,
  Shuffle,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';

export interface FrameAtlasImage {
  src: string;
  thumb: string;
  w: number;
  h: number;
  url: string;
  thumbUrl: string;
}

export interface FrameAtlasItem {
  id: string;
  volume: 'Vol. 01' | 'Vol. 02' | string;
  name: string;
  en: string;
  category: string;
  keys: string[];
  note: string;
  colors: string[];
  images: FrameAtlasImage[];
  caption: string;
  style: string;
  scenes: string[];
  video: string;
  negative: string;
}

interface FrameAtlasViewProps {
  aspect: string;
  theme: string;
  fps: number;
  onApplyStyleToScene: (item: FrameAtlasItem, imageIndex: number) => void;
  onProjectCreated: (storyboard: any, projectId: string) => void;
  onNotify: (msg: string) => void;
}

const FAV_KEY = 'ipan_frame_atlas_favs';

export const FrameAtlasView: React.FC<FrameAtlasViewProps> = ({
  aspect,
  theme,
  fps,
  onApplyStyleToScene,
  onProjectCreated,
  onNotify,
}) => {
  const [meta, setMeta] = useState<any>(null);
  const [items, setItems] = useState<FrameAtlasItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [volumeFilter, setVolumeFilter] = useState<'all' | 'Vol. 01' | 'Vol. 02' | 'fav'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [favs, setFavs] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAV_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [selected, setSelected] = useState<FrameAtlasItem | null>(null);
  const [selectedImgIdx, setSelectedImgIdx] = useState(0);
  const [promptTab, setPromptTab] = useState<'style' | 'scene' | 'video' | 'negative'>('style');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .getFrameAtlas()
      .then((res) => {
        setMeta(res.meta || null);
        setItems(res.items || []);
      })
      .catch((err) => onNotify(`❌ 加载画风志失败: ${err.message}`))
      .finally(() => setLoading(false));
  }, []);

  const toggleFav = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const copyText = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(`✅ 已复制${label}`);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify(`⚠️ 复制失败，请手动选中文本复制`);
    }
  };

  const categories = useMemo(() => {
    const s = new Set<string>();
    items.forEach((it) => {
      if (it.category) s.add(it.category);
    });
    return ['all', ...Array.from(s)];
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (volumeFilter === 'fav' && !favs.includes(it.id)) return false;
      if ((volumeFilter === 'Vol. 01' || volumeFilter === 'Vol. 02') && it.volume !== volumeFilter) return false;
      if (categoryFilter !== 'all' && it.category !== categoryFilter) return false;
      if (q) {
        const hay = `${it.id} ${it.name} ${it.en} ${it.category} ${it.keys.join(' ')} ${it.note} ${it.caption}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, query, volumeFilter, categoryFilter, favs]);

  const openDetail = (it: FrameAtlasItem) => {
    setSelected(it);
    setSelectedImgIdx(0);
    setPromptTab('style');
  };

  const handleRandom = () => {
    if (!items.length) return;
    const pick = items[Math.floor(Math.random() * items.length)];
    openDetail(pick);
  };

  const handleCreateProject = async (it: FrameAtlasItem) => {
    setCreating(true);
    try {
      const res = await api.createFromFrameAtlas({ styleId: it.id, aspect, theme, fps });
      onNotify(`🚀 已用「${it.name}」生成 5 镜口播工程，已进入分镜剪辑台！`);
      setSelected(null);
      onProjectCreated(res.storyboard, res.projectId);
    } catch (e: any) {
      onNotify(`❌ 创建工程失败: ${e.message}`);
    } finally {
      setCreating(false);
    }
  };

  const activePromptContent = (it: FrameAtlasItem) => {
    if (promptTab === 'style') return it.style || '暂无通用风格词';
    if (promptTab === 'scene') return it.scenes?.[selectedImgIdx] || it.scenes?.[0] || '暂无画面复现词';
    if (promptTab === 'video') return it.video || '暂无视频动态建议';
    return it.negative || '（Vol. 01 未单列负面词；推荐通用避坑：廉价塑料3D、过度磨皮、文字水印、五官漂移、闪烁抖动）';
  };

  return (
    <div className="space-y-5">
      {/* 顶部品牌统计横幅 */}
      <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-60 h-60 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
        <div className="space-y-1.5 relative z-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[11px] font-mono font-bold">
              <Palette className="w-3.5 h-3.5" /> FRAME ATLAS · 离线已集成
            </span>
            <span className="text-[11px] text-slate-400">
              图鉴策划：Hailey ({meta?.curator || '@HaileyAILabs'})
            </span>
          </div>
          <h1 className="text-xl md:text-2xl font-black text-white">
            画风志 · AI 视频审美图鉴
          </h1>
          <p className="text-xs text-slate-300">
            <span className="font-mono text-sky-300 font-bold">{meta?.styleCount || 32}</span> 种精选画风 ·{' '}
            <span className="font-mono text-emerald-300 font-bold">{meta?.imageCount || 33}</span> 张参考图 ·{' '}
            <span className="font-mono text-amber-300 font-bold">{meta?.promptCount || 103}</span> 组提示词 ·{' '}
            <span className="font-mono text-rose-300 font-bold">{meta?.videoTipCount || 13}</span> 条动态建议
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 relative z-10">
          <button
            onClick={handleRandom}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5"
          >
            <Shuffle className="w-3.5 h-3.5 text-amber-300" /> 随机探索
          </button>
          <a
            href="/static/frame-atlas/index.html"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-bold text-sky-200 flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" /> 打开原版离线画风志
          </a>
        </div>
      </div>

      {/* 搜索与筛选工具栏 */}
      <div className="glass-panel rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索画风名称、英文、材质、关键词（如：工笔、毛毡、赛璐璐、3D）..."
              className="w-full bg-slate-950/90 border border-white/15 focus:border-sky-400 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { id: 'all', label: `全部 (${items.length})` },
              { id: 'Vol. 01', label: `Vol. 01 (${meta?.vol1Count || 13})` },
              { id: 'Vol. 02', label: `Vol. 02 (${meta?.vol2Count || 19})` },
              { id: 'fav', label: `我的收藏 (${favs.length})` },
            ] as const).map((v) => (
              <button
                key={v.id}
                onClick={() => setVolumeFilter(v.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  volumeFilter === v.id
                    ? 'bg-sky-500 text-slate-950 shadow-sm'
                    : 'bg-slate-900/70 text-slate-300 hover:bg-white/10 border border-white/10'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                categoryFilter === cat
                  ? 'bg-amber-400/20 text-amber-200 border border-amber-400/50'
                  : 'bg-white/5 text-slate-400 hover:text-white border border-white/5'
              }`}
            >
              {cat === 'all' ? '全部分类' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* 画风卡片网格 */}
      {loading ? (
        <div className="glass-panel rounded-2xl p-12 text-center text-xs text-slate-400">正在加载 32 种动画画风图鉴...</div>
      ) : filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center text-xs text-slate-400">
          未找到匹配画风，试试搜索「剪纸」「水粉」「工笔」或重置筛选。
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((it) => {
            const thumb = it.images?.[0]?.thumbUrl || it.images?.[0]?.url;
            const isFav = favs.includes(it.id);
            return (
              <div
                key={it.id}
                onClick={() => openDetail(it)}
                className="glass-card rounded-2xl overflow-hidden cursor-pointer group flex flex-col border border-white/10 hover:border-sky-400/50 transition"
              >
                <div className="relative h-44 bg-slate-950 overflow-hidden">
                  {thumb && (
                    <img
                      src={thumb}
                      alt={it.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  )}
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-slate-950/80 border border-white/15 text-[10px] font-mono font-bold text-white backdrop-blur-md">
                      {it.volume} · {it.id}
                    </span>
                    {it.images?.length > 1 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-500/90 text-[10px] font-bold text-slate-950">
                        双图
                      </span>
                    )}
                  </div>
                  <button
                    onClick={(e) => toggleFav(it.id, e)}
                    title={isFav ? '取消收藏' : '收藏画风'}
                    className={`absolute top-2.5 right-2.5 w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
                      isFav
                        ? 'bg-rose-500/90 border-rose-300 text-white'
                        : 'bg-slate-950/65 border-white/15 text-slate-200 hover:bg-slate-900'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-white line-clamp-1">{it.name}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 line-clamp-1">{it.en}</div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {it.keys.slice(0, 3).map((k, idx) => (
                        <span
                          key={idx}
                          className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] text-slate-300"
                        >
                          {k}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <div className="flex items-center gap-1">
                      {it.colors.slice(0, 6).map((hex, idx) => (
                        <span
                          key={idx}
                          title={hex}
                          className="w-3.5 h-3.5 rounded-full border border-white/25"
                          style={{ background: hex }}
                        />
                      ))}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        copyText(it.style, `style_${it.id}`, `「${it.name}」风格词`);
                      }}
                      className="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-[10px] font-bold flex items-center gap-1"
                    >
                      {copiedKey === `style_${it.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      复制词
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 画风详情弹窗 */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-5xl max-h-[90vh] overflow-y-auto glass-panel rounded-3xl border border-white/15 p-5 md:p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-mono font-bold">
                    {selected.volume} · #{selected.id}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 text-xs font-bold">
                    {selected.category}
                  </span>
                  <span className="text-xs text-slate-400">《{selected.caption}》</span>
                </div>
                <h2 className="text-xl md:text-2xl font-black text-white">{selected.name}</h2>
                <div className="text-xs text-slate-400">{selected.en}</div>
              </div>

              <button
                onClick={() => setSelected(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* 左：高清参考图 + 实测色板 */}
              <div className="lg:col-span-6 space-y-3">
                <div className="rounded-2xl overflow-hidden border border-white/15 bg-slate-950">
                  {selected.images?.[selectedImgIdx] && (
                    <img
                      src={selected.images[selectedImgIdx].url}
                      alt={selected.name}
                      className="w-full max-h-[340px] object-contain mx-auto"
                    />
                  )}
                </div>

                {selected.images?.length > 1 && (
                  <div className="flex items-center gap-2">
                    {selected.images.map((im, idx) => (
                      <button
                        key={idx}
                        onClick={() => setSelectedImgIdx(idx)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                          selectedImgIdx === idx
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-white/5 border-white/10 text-slate-400'
                        }`}
                      >
                        参考图 {idx + 1}
                      </button>
                    ))}
                  </div>
                )}

                <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2">
                  <div className="text-[11px] font-mono text-slate-400 font-bold">实测色板（点击色块复制 Hex）</div>
                  <div className="flex flex-wrap gap-2">
                    {selected.colors.map((hex, i) => (
                      <button
                        key={i}
                        onClick={() => copyText(hex, `hex_${i}`, `色值 ${hex}`)}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-white/10 hover:border-sky-400/50 text-[11px] font-mono text-slate-200"
                      >
                        <span className="w-4 h-4 rounded border border-white/20" style={{ background: hex }} />
                        {hex}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 text-xs text-slate-300 leading-relaxed">
                  <span className="font-bold text-amber-300">美术拆解：</span>
                  {selected.note}
                </div>
              </div>

              {/* 右：4 维提示词与一键套用 */}
              <div className="lg:col-span-6 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {([
                      { id: 'style', label: '通用风格词' },
                      { id: 'scene', label: '画面复现词' },
                      { id: 'video', label: '视频动态词' },
                      { id: 'negative', label: '负面避坑词' },
                    ] as const).map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setPromptTab(t.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                          promptTab === t.id
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-slate-900/70 text-slate-300 border border-white/10 hover:bg-white/10'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-950/90 border border-white/10 space-y-3">
                    <div className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap max-h-[260px] overflow-y-auto font-mono">
                      {activePromptContent(selected)}
                    </div>
                    <div className="flex justify-end">
                      <button
                        onClick={() =>
                          copyText(activePromptContent(selected), `tab_${promptTab}`, '当前提示词')
                        }
                        className="px-3.5 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-bold flex items-center gap-1.5"
                      >
                        {copiedKey === `tab_${promptTab}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        一键复制
                      </button>
                    </div>
                  </div>
                </div>

                {/* 一键联动分镜台 */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-sky-500/15 to-amber-500/10 border border-sky-400/35 space-y-2.5">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-300" /> 直接送入 iPanStudio 60fps 动效引擎
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      onClick={() => {
                        onApplyStyleToScene(selected, selectedImgIdx);
                        setSelected(null);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                    >
                      <Layers className="w-4 h-4 text-sky-300" /> 套用到当前工程分镜 (IP24)
                    </button>
                    <button
                      disabled={creating}
                      onClick={() => handleCreateProject(selected)}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:brightness-110 text-xs font-black text-white flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Wand2 className="w-4 h-4" /> {creating ? '正在建工程...' : '以此画风新建口播工程'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
