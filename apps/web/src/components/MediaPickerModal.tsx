import React, { useEffect, useState } from 'react';
import { Film, FolderHeart, Image as ImageIcon, Music, Play, Search, X } from 'lucide-react';
import { api } from '../lib/api';

export interface VaultMediaItem {
  id: string;
  name: string;
  type: 'image' | 'video' | 'audio';
  source: string;
  url: string;
  filePath: string;
}

interface MediaPickerModalProps {
  open: boolean;
  mode: 'visual' | 'bgm';
  onClose: () => void;
  onSelect: (item: VaultMediaItem) => void;
}

export const MediaPickerModal: React.FC<MediaPickerModalProps> = ({ open, mode, onClose, onSelect }) => {
  const [items, setItems] = useState<VaultMediaItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'image' | 'video' | 'audio'>(mode === 'bgm' ? 'audio' : 'all');
  const [query, setQuery] = useState('');
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFilter(mode === 'bgm' ? 'audio' : 'all');
    api
      .getVaultMedia()
      .then((r) => setItems(r.items || []))
      .catch(() => {});
  }, [open, mode]);

  if (!open) return null;

  const filtered = items.filter((it) => {
    if (mode === 'bgm' && it.type !== 'audio') return false;
    if (mode === 'visual' && it.type === 'audio') return false;
    if (filter !== 'all' && it.type !== filter) return false;
    if (query.trim() && !it.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel rounded-3xl w-full max-w-4xl max-h-[82vh] flex flex-col overflow-hidden border border-white/15 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶栏 */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FolderHeart className="w-5 h-5 text-sky-400" />
            <div>
              <div className="text-sm font-black text-white">
                {mode === 'bgm' ? '选择背景音乐 BGM（自动开启人声闪避混音）' : '从本地素材库与归档库挑选画面素材'}
              </div>
              <div className="text-[11px] text-slate-400">
                已自动聚合 Vault 资产库、E:\素材、3D 表情包与 F:\iMusic 曲库
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-800/80 hover:bg-slate-700 flex items-center justify-center text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 搜索与筛选条 */}
        <div className="px-6 py-3 border-b border-white/5 flex flex-wrap items-center justify-between gap-3 bg-slate-950/50">
          <div className="flex items-center gap-1.5">
            {mode === 'visual' ? (
              <>
                {[
                  { id: 'all', label: '全部视觉素材' },
                  { id: 'video', label: '视频 / 录屏' },
                  { id: 'image', label: '图片 / 3D表情' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setFilter(t.id as any)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                      filter === t.id ? 'bg-sky-500 text-slate-950' : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </>
            ) : (
              <span className="text-xs font-mono text-emerald-400">共扫描到 {filtered.length} 首可用 BGM</span>
            )}
          </div>

          <div className="flex items-center bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 gap-2 w-64">
            <Search className="w-3.5 h-3.5 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索文件名..."
              className="bg-transparent text-xs text-white focus:outline-none w-full"
            />
          </div>
        </div>

        {/* 内容网格 */}
        <div className="p-5 overflow-y-auto flex-1">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-400">暂无匹配素材，你可以直接拖拽本地文件到工作台上传</div>
          ) : mode === 'bgm' ? (
            <div className="space-y-2">
              {filtered.map((it) => (
                <div
                  key={it.id}
                  className="glass-card rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
                      <Music className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{it.name}</div>
                      <div className="text-[10px] text-slate-400">{it.source}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setPlayingUrl(playingUrl === it.url ? null : it.url)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1"
                    >
                      <Play className="w-3 h-3" /> {playingUrl === it.url ? '收起试听' : '试听'}
                    </button>
                    <button
                      onClick={() => {
                        onSelect(it);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black"
                    >
                      选用并混音
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {filtered.map((it) => (
                <div
                  key={it.id}
                  onClick={() => {
                    onSelect(it);
                    onClose();
                  }}
                  className="glass-card rounded-2xl overflow-hidden cursor-pointer group flex flex-col"
                >
                  <div className="h-32 bg-slate-950 relative flex items-center justify-center overflow-hidden">
                    {it.type === 'image' ? (
                      <img
                        src={it.url}
                        alt={it.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <video
                        src={it.url}
                        muted
                        className="w-full h-full object-cover"
                        onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
                        onMouseLeave={(e) => {
                          e.currentTarget.pause();
                          e.currentTarget.currentTime = 0;
                        }}
                      />
                    )}
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-[10px] font-mono text-sky-300 flex items-center gap-1">
                      {it.type === 'video' ? <Film className="w-2.5 h-2.5" /> : <ImageIcon className="w-2.5 h-2.5" />}
                      {it.type === 'video' ? 'VIDEO' : 'IMG'}
                    </span>
                  </div>
                  <div className="p-2.5">
                    <div className="text-xs font-bold text-white truncate">{it.name}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{it.source}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 底部试听播放器 */}
        {playingUrl && (
          <div className="px-6 py-3 border-t border-white/10 bg-slate-950/90 flex items-center gap-3">
            <span className="text-xs font-mono text-sky-400">正在试听 BGM</span>
            <audio src={playingUrl} controls autoPlay className="flex-1 h-8" />
          </div>
        )}
      </div>
    </div>
  );
};
