import React from 'react';
import { SubtitleItem } from '@ipanstudio/remotion-engine';
import { AlignLeft, Languages, Play, Plus, Sparkles, Trash2, Type } from 'lucide-react';

interface SubtitleEditorPanelProps {
  subtitles: SubtitleItem[];
  busy: boolean;
  onChange: (next: SubtitleItem[]) => void;
  onSeekSec: (sec: number) => void;
  onLocalAction: (action: 'polish' | 'reflow' | 'bilingual') => void;
}

export const SubtitleEditorPanel: React.FC<SubtitleEditorPanelProps> = ({
  subtitles,
  busy,
  onChange,
  onSeekSec,
  onLocalAction,
}) => {
  const updateSub = (idx: number, patch: Partial<SubtitleItem>) => {
    const next = [...subtitles];
    const updated = { ...next[idx], ...patch };
    // 修改文字后同步刷新逐词时间轴，确保卡拉OK高亮严丝合缝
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
    <div className="space-y-3">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-white">
          <span className="flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-amber-400" />
            字幕逐句精修 ({subtitles.length} 条)
          </span>
          <button
            onClick={addSub}
            className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/15 text-slate-200 text-[11px] font-semibold flex items-center gap-1"
          >
            <Plus className="w-3 h-3" /> 加一句
          </button>
        </div>

        {/* 纯本地零费用 3 个一键整理动作 */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            onClick={() => onLocalAction('polish')}
            disabled={busy || !subtitles.length}
            className="py-1.5 px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
            title="纯本地词典毫秒清洗同音错词与英文术语规范"
          >
            <Sparkles className="w-3 h-3" /> 错词清洗
          </button>
          <button
            onClick={() => onLocalAction('reflow')}
            disabled={busy || !subtitles.length}
            className="py-1.5 px-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
            title="按横竖屏最佳单行字数自动规范重排断句"
          >
            <AlignLeft className="w-3 h-3" /> 规范断句
          </button>
          <button
            onClick={() => onLocalAction('bilingual')}
            disabled={busy || !subtitles.length}
            className="py-1.5 px-2 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/30 text-purple-200 text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
            title="开启电影感双语副行编辑"
          >
            <Languages className="w-3 h-3" /> 双语副行
          </button>
        </div>
      </div>

      {subtitles.length === 0 ? (
        <div className="rounded-xl bg-[#121622] border border-dashed border-white/10 text-center py-8 px-3 text-xs text-slate-400 leading-relaxed">
          暂无字幕。点分镜栏顶部的「一键克隆配音」或在「声画全局」拖入口播，即可自动生成毫秒词级字幕。
        </div>
      ) : (
        <div className="space-y-2">
          {subtitles.map((sub, idx) => (
            <div
              key={idx}
              className="p-2 rounded-xl bg-[#121622] border border-white/5 hover:border-white/15 space-y-1.5"
            >
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onSeekSec(sub.start)}
                  className="px-1.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-mono text-[10px] font-bold flex items-center gap-1 shrink-0"
                  title="点击跳到这句字幕画面"
                >
                  <Play className="w-2.5 h-2.5" />
                  {sub.start.toFixed(1)}s
                </button>
                <input
                  value={sub.text}
                  onChange={(e) => updateSub(idx, { text: e.target.value })}
                  className="flex-1 min-w-0 bg-[#080A10] border border-white/10 focus:border-sky-400 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
                  placeholder="主字幕文案..."
                />
                <button
                  onClick={() => removeSub(idx)}
                  className="p-1 text-slate-500 hover:text-rose-400 shrink-0"
                  title="删除此句字幕"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
              {sub.secondaryText !== undefined && (
                <input
                  value={sub.secondaryText || ''}
                  onChange={(e) => updateSub(idx, { secondaryText: e.target.value })}
                  className="w-full bg-[#080A10]/80 border border-purple-500/25 rounded-lg px-2 py-1 text-[11px] text-purple-200 focus:outline-none"
                  placeholder="输入英文双语副字幕..."
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
