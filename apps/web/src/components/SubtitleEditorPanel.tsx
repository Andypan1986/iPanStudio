import React from 'react';
import { SubtitleItem } from '@ipanstudio/remotion-engine';
import { Languages, Play, Plus, Sparkles, Trash2, Type } from 'lucide-react';

interface SubtitleEditorPanelProps {
  subtitles: SubtitleItem[];
  busy: boolean;
  onChange: (next: SubtitleItem[]) => void;
  onSeekSec: (sec: number) => void;
  onAiAction: (action: 'polish' | 'bilingual') => void;
}

export const SubtitleEditorPanel: React.FC<SubtitleEditorPanelProps> = ({
  subtitles,
  busy,
  onChange,
  onSeekSec,
  onAiAction,
}) => {
  const updateSub = (idx: number, patch: Partial<SubtitleItem>) => {
    const next = [...subtitles];
    const updated = { ...next[idx], ...patch };
    // 若用户修改了文字，同步刷新 words 使逐词卡点立刻反映新文字
    if (patch.text !== undefined) {
      const clean = patch.text.trim();
      const tokens = clean.match(/[A-Za-z0-9.+-]+|[\u4e00-\u9fff]|[^\s]/g) || [];
      const dur = Math.max(0.15, (updated.end || 1) - (updated.start || 0));
      const step = dur / Math.max(1, tokens.length);
      updated.words = tokens.map((tok, i) => ({
        text: tok,
        start: Number((updated.start + i * step).toFixed(3)),
        end: Number((updated.start + (i + 1) * step).toFixed(3)),
      }));
    }
    next[idx] = updated;
    onChange(next);
  };

  const removeSub = (idx: number) => {
    onChange(subtitles.filter((_, i) => i !== idx));
  };

  const addSub = () => {
    const last = subtitles[subtitles.length - 1];
    const st = last ? Number((last.end + 0.05).toFixed(2)) : 0;
    onChange([
      ...subtitles,
      {
        text: '新增动态高亮字幕',
        start: st,
        end: Number((st + 2.0).toFixed(2)),
        keywords: [],
      },
    ]);
  };

  return (
    <div className="glass-panel rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Type className="w-4 h-4 text-amber-400" />
          字幕逐句精修（点时间戳定位预览 · 共 {subtitles.length} 条）
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => onAiAction('polish')}
            disabled={busy || !subtitles.length}
            className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-xs font-bold flex items-center gap-1 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" /> Qwen 错字精校
          </button>
          <button
            onClick={() => onAiAction('bilingual')}
            disabled={busy || !subtitles.length}
            className="px-2.5 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/30 text-purple-200 text-xs font-bold flex items-center gap-1 disabled:opacity-50"
          >
            <Languages className="w-3.5 h-3.5" /> 一键中英双语
          </button>
          <button
            onClick={addSub}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> 加一句
          </button>
        </div>
      </div>

      {subtitles.length === 0 ? (
        <div className="text-center py-6 text-xs text-slate-500">
          暂无字幕，点击上方「仅配音&字幕」或拖入口播音频自动生成词级字幕
        </div>
      ) : (
        <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
          {subtitles.map((sub, idx) => (
            <div
              key={idx}
              className="p-2.5 rounded-xl bg-slate-900/75 border border-white/5 hover:border-white/15 space-y-1.5"
            >
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onSeekSec(sub.start)}
                  className="px-2 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-mono text-[11px] font-bold flex items-center gap-1 shrink-0"
                  title="点击跳到这句字幕画面"
                >
                  <Play className="w-2.5 h-2.5" />
                  {sub.start.toFixed(2)}s
                </button>
                <input
                  value={sub.text}
                  onChange={(e) => updateSub(idx, { text: e.target.value })}
                  className="flex-1 bg-slate-950/90 border border-white/10 focus:border-sky-400 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none"
                  placeholder="主字幕文案..."
                />
                <input
                  type="number"
                  step="0.1"
                  value={sub.end}
                  onChange={(e) => updateSub(idx, { end: parseFloat(e.target.value) || sub.start + 1 })}
                  className="w-16 bg-slate-950/90 border border-white/10 rounded-lg px-1.5 py-1 text-[11px] text-slate-300 font-mono"
                  title="结束秒数"
                />
                <button
                  onClick={() => removeSub(idx)}
                  className="p-1 text-slate-500 hover:text-rose-400"
                  title="删除此句字幕"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {sub.secondaryText !== undefined && (
                <input
                  value={sub.secondaryText || ''}
                  onChange={(e) => updateSub(idx, { secondaryText: e.target.value })}
                  className="w-full bg-slate-950/60 border border-purple-500/20 rounded-lg px-2.5 py-1 text-[11px] text-purple-200 focus:outline-none"
                  placeholder="英文双语副字幕..."
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
