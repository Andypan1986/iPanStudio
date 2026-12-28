import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Palette,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { DropZone } from './DropZone';

export interface FrameAtlasSelection {
  useCustomAvatar: boolean;
  customImageUrl?: string;
  customImageLabel?: string;
}

interface FrameAtlasPanelProps {
  /** 作为独立页面嵌入或模态框弹出 */
  asModal?: boolean;
  open?: boolean;
  currentAvatarUrl?: string;
  useCustomAvatar?: boolean;
  onClose?: () => void;
  /** 选用为当前工程主播人物 */
  onPickAvatar?: (sel: FrameAtlasSelection) => void;
  /** 可选：将所选 Frame Atlas 高清图设为当前镜头画面背景素材 */
  onPickSceneMedia?: (url: string, label: string) => void;
  onNotify: (msg: string) => void;
}

export const FrameAtlasPanel: React.FC<FrameAtlasPanelProps> = ({
  asModal = false,
  open = true,
  currentAvatarUrl,
  useCustomAvatar,
  onClose,
  onPickAvatar,
  onPickSceneMedia,
  onNotify,
}) => {
  const [data, setData] = useState<any>(null);
  const [category, setCategory] = useState<string>('全部');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    try {
      const r = await api.getFrameAtlas();
      setData(r);
    } catch {}
  };

  useEffect(() => {
    if (!asModal || open) load();
  }, [asModal, open]);

  if (asModal && !open) return null;

  const items: any[] = data?.items || [];
  const categories: string[] = ['全部', ...(data?.categories || [])];
  const customAvatars: Array<{ id: string; label: string; url: string }> = data?.customAvatars || [];

  const filtered = items.filter((it) => {
    if (category !== '全部' && it.category !== category) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const hay = `${it.name} ${it.en || ''} ${it.caption || ''} ${(it.keys || []).join(' ')} ${it.category || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleCopyPrompt = async (id: string, prompt: string, kind: string) => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedId(`${id}_${kind}`);
      onNotify(`✅ 已复制「${kind}」提示词`);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {}
  };

  const handleUploadLocal = async (file: File) => {
    setUploading(true);
    try {
      const res = await api.uploadCustomAvatar(file);
      await load();
      const av = res.avatar;
      onNotify(`✅ 人物素材「${av.label}」已入库，可直接一键换用！`);
      if (onPickAvatar) {
        onPickAvatar({ useCustomAvatar: true, customImageUrl: av.url, customImageLabel: av.label });
        onClose?.();
      }
    } catch (e: any) {
      onNotify(`❌ 上传失败: ${e.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleApplyAvatar = async (sel: FrameAtlasSelection) => {
    if (onPickAvatar) {
      onPickAvatar(sel);
      onNotify(sel.useCustomAvatar ? `🎭 已切换主播人物素材为「${sel.customImageLabel}」` : '🎭 已切回默认 3D 口型主播');
      onClose?.();
    } else {
      try {
        await api.setActiveAvatar(sel);
        await load();
        onNotify(sel.useCustomAvatar ? `✅ 已将「${sel.customImageLabel}」设为全局默认主播` : '✅ 已恢复默认 3D 口型主播');
      } catch (e: any) {
        onNotify(`❌ 设置失败: ${e.message}`);
      }
    }
  };

  const body = (
    <div className="space-y-5">
      {/* 顶栏：Frame Atlas 介绍 + 打开原生态画风志全页 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-base font-black text-white flex items-center gap-2">
            <Palette className="w-5 h-5 text-sky-400" />
            Frame Atlas 画风志 · 人物与画风素材库 ({items.length} 款精选画风)
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            支持一键切换 Frame Atlas 高清人物/画风素材，或上传你的本地人物图片作为主播；也可复制风格提示词。
          </div>
        </div>
        <div className="flex items-center gap-2">
          {data?.viewerUrl && (
            <a
              href={data.viewerUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-sky-300 flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" /> 打开完整版画风志
            </a>
          )}
          {asModal && onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 快捷区：恢复默认 3D 口型主播 + 上传自定义人物图片 + 已上传人物条 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div
          onClick={() => handleApplyAvatar({ useCustomAvatar: false, customImageLabel: '默认 3D 口型主播' })}
          className={`lg:col-span-4 rounded-2xl p-3.5 border cursor-pointer flex items-center gap-3 transition ${
            !useCustomAvatar
              ? 'bg-emerald-500/15 border-emerald-400/50'
              : 'bg-[#121622] border-white/10 hover:border-sky-400/40'
          }`}
        >
          <img
            src="/static/brand/visemes/viseme_X.png"
            alt="默认3D主播"
            className="w-14 h-14 rounded-xl object-contain bg-slate-950 border border-white/10 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-black text-white flex items-center gap-1.5">
              默认 3D 舒缓口型主播
              {!useCustomAvatar && <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-300 text-[10px]">当前</span>}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">支持 Rhubarb 舒缓自然口型 + 自然眨眼</div>
          </div>
          <RotateCcw className="w-4 h-4 text-slate-400 shrink-0" />
        </div>

        <div className="lg:col-span-8 rounded-2xl bg-[#121622] border border-white/10 p-3 flex flex-col sm:flex-row items-center gap-3">
          <div className="w-full sm:w-64 shrink-0">
            <DropZone
              compact
              accept="image/*"
              title={uploading ? '正在入库...' : '拖入或选择你自己的本地人物图'}
              subtitle="PNG 透明立绘 / 个人照片 / 卡通头像"
              onFile={handleUploadLocal}
              disabled={uploading}
              icon={<Upload className="w-4 h-4" />}
            />
          </div>
          <div className="flex-1 min-w-0 w-full">
            <div className="text-[11px] font-bold text-slate-400 mb-1.5">我上传的自定义人物 ({customAvatars.length})</div>
            {customAvatars.length === 0 ? (
              <div className="text-[11px] text-slate-500">暂无自定义人物，在左侧拖入任意本地图片即可秒换主播。</div>
            ) : (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {customAvatars.map((av) => {
                  const active = useCustomAvatar && currentAvatarUrl === av.url;
                  return (
                    <button
                      key={av.id}
                      onClick={() => handleApplyAvatar({ useCustomAvatar: true, customImageUrl: av.url, customImageLabel: av.label })}
                      className={`shrink-0 w-20 p-1.5 rounded-xl border text-center transition ${
                        active ? 'bg-sky-500/20 border-sky-400' : 'bg-black/30 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <img src={av.url} alt={av.label} className="w-16 h-12 object-cover rounded-lg mx-auto" />
                      <div className="text-[10px] text-white truncate mt-1">{av.label}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 分类筛选 + 搜索栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                category === cat ? 'bg-sky-500 text-slate-950' : 'bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="flex items-center bg-[#0A0C12] border border-white/10 rounded-xl px-3 py-1.5 gap-2 w-60">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索画风 / 黏土 / 3D / 插画..."
            className="bg-transparent text-xs text-white focus:outline-none w-full"
          />
        </div>
      </div>

      {/* Frame Atlas 32 款画风人物网格 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => {
          const img = item.images?.[0];
          const isPicked = Boolean(useCustomAvatar && img && currentAvatarUrl === img.url);
          return (
            <div
              key={item.id}
              className={`rounded-2xl bg-[#10131D] border overflow-hidden flex flex-col justify-between transition ${
                isPicked ? 'border-emerald-400 shadow-lg shadow-emerald-500/15' : 'border-white/10 hover:border-sky-400/40'
              }`}
            >
              <div>
                <div className="relative h-44 bg-black overflow-hidden group">
                  {img && (
                    <img
                      src={img.thumbUrl || img.url}
                      alt={item.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                  )}
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-[10px] font-mono text-sky-300">
                    #{item.id} · {item.category}
                  </span>
                  {item.caption && (
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-[10px] text-white">
                      《{item.caption}》
                    </span>
                  )}
                </div>

                <div className="p-3.5 space-y-2">
                  <div className="text-sm font-black text-white leading-snug">{item.name}</div>
                  {/* 专属色板条 */}
                  {item.colors?.length > 0 && (
                    <div className="flex items-center gap-1">
                      {item.colors.slice(0, 6).map((c: string, i: number) => (
                        <span
                          key={i}
                          className="w-4 h-4 rounded-full border border-white/20"
                          style={{ background: c }}
                          title={c}
                        />
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1">
                    {(item.keys || []).slice(0, 3).map((k: string, i: number) => (
                      <span key={i} className="px-2 py-0.5 rounded bg-white/5 text-[10px] text-slate-300">
                        {k}
                      </span>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">{item.note}</p>
                </div>
              </div>

              {/* 底部极简实用动作 */}
              <div className="px-3.5 pb-3.5 pt-2 border-t border-white/5 flex flex-wrap items-center gap-1.5">
                {img && (
                  <button
                    onClick={() =>
                      handleApplyAvatar({
                        useCustomAvatar: true,
                        customImageUrl: img.url,
                        customImageLabel: `${item.name} (${item.caption || item.id})`,
                      })
                    }
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1"
                  >
                    <UserCheck className="w-3.5 h-3.5" /> {isPicked ? '当前人物' : '设为人物素材'}
                  </button>
                )}
                {onPickSceneMedia && img && (
                  <button
                    onClick={() => {
                      onPickSceneMedia(img.url, item.name);
                      onClose?.();
                    }}
                    className="py-1.5 px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold flex items-center gap-1"
                    title="直接作为当前镜头全屏画面素材"
                  >
                    <ImageIcon className="w-3 h-3" /> 放画面
                  </button>
                )}
                {item.style && (
                  <button
                    onClick={() => handleCopyPrompt(item.id, item.style, '画风词')}
                    className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 text-[11px] font-semibold flex items-center gap-1"
                    title="复制 Frame Atlas 风格提示词"
                  >
                    {copiedId === `${item.id}_画风词` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    词
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (!asModal) return body;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[88vh] rounded-3xl bg-[#0D1018] border border-white/15 shadow-2xl p-6 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {body}
      </div>
    </div>
  );
};
