import React from 'react';
import { MOTION_BLOCK_CATALOG, SceneItem, SubtitleItem } from '@ipanstudio/remotion-engine';
import { Film, Mic, Plus, Type, Volume2 } from 'lucide-react';

interface ProTimelineProps {
  scenes: SceneItem[];
  subtitles: SubtitleItem[];
  totalSec: number;
  selectedIdx: number;
  hasAudio: boolean;
  bgmName?: string;
  lufs?: number;
  onSelectScene: (idx: number) => void;
  onSeekSec: (sec: number) => void;
  onAddScene: () => void;
}

const CLIP_PALETTE = [
  'bg-sky-500/25 border-sky-400/50 text-sky-100',
  'bg-indigo-500/25 border-indigo-400/50 text-indigo-100',
  'bg-teal-500/25 border-teal-400/50 text-teal-100',
  'bg-violet-500/25 border-violet-400/50 text-violet-100',
  'bg-blue-500/25 border-blue-400/50 text-blue-100',
  'bg-cyan-500/25 border-cyan-400/50 text-cyan-100',
];

/**
 * 剪映专业版 / Final Cut Pro 风格三层多轨可视化时间轴：
 * - 顶部时间标尺 (00:00 ~ 总时长)
 * - V1 画面分镜轨（按真实秒数占比排布，标注积木、素材与切镜 SFX）
 * - T1 动态字幕轨（精确按时间戳映射，点任意句定位预览）
 * - A1 主干音轨 / BGM 轨（展示响度与混音状态）
 */
export const ProTimeline: React.FC<ProTimelineProps> = ({
  scenes,
  subtitles,
  totalSec,
  selectedIdx,
  hasAudio,
  bgmName,
  lufs,
  onSelectScene,
  onSeekSec,
  onAddScene,
}) => {
  const safeTotal = Math.max(1, totalSec);
  const tickCount = Math.min(12, Math.max(4, Math.ceil(safeTotal / 5)));
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => (safeTotal * i) / tickCount);

  const fmtTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="bg-[#0D1018] border-t border-white/10 px-4 py-3 select-none">
      {/* 时间轴顶栏：标尺 + 新增镜头 */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400">
          <span className="text-slate-200 font-bold">多轨时间轴 TIMELINE</span>
          <span>总长 {fmtTime(safeTotal)} ({safeTotal.toFixed(1)}s)</span>
          <span>· {scenes.length} 镜</span>
          <span>· {subtitles.length} 条字幕</span>
        </div>
        <button
          onClick={onAddScene}
          className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-sky-500/20 border border-white/10 hover:border-sky-400/40 text-[11px] text-slate-200 hover:text-sky-300 font-semibold flex items-center gap-1 transition"
        >
          <Plus className="w-3 h-3" /> 追加镜头
        </button>
      </div>

      {/* 时间刻度尺 */}
      <div className="flex items-center pl-[88px] pr-1 mb-1.5">
        <div className="relative flex-1 h-4 border-b border-white/10">
          {ticks.map((t, i) => (
            <button
              key={i}
              onClick={() => onSeekSec(t)}
              style={{ left: `${(t / safeTotal) * 100}%` }}
              className="absolute top-0 -translate-x-1/2 text-[10px] font-mono text-slate-500 hover:text-sky-400 transition"
            >
              {fmtTime(t)}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        {/* V1 画面与分镜轨 */}
        <div className="flex items-center gap-2">
          <div className="w-20 shrink-0 flex items-center gap-1.5 text-[11px] font-mono text-slate-400 px-1">
            <Film className="w-3.5 h-3.5 text-sky-400" />
            <span>V1 画面</span>
          </div>
          <div className="flex-1 flex items-center gap-1 h-12 rounded-lg bg-[#080A10] p-1 border border-white/5 overflow-hidden">
            {scenes.map((sc, idx) => {
              const pct = Math.max(5, ((sc.durationSec || 4) / safeTotal) * 100);
              const isSel = idx === selectedIdx;
              const meta = MOTION_BLOCK_CATALOG.find((b) => b.id === sc.block);
              const palette = CLIP_PALETTE[idx % CLIP_PALETTE.length];
              return (
                <button
                  key={sc.id || idx}
                  onClick={() => onSelectScene(idx)}
                  style={{ width: `${pct}%` }}
                  title={`第 ${idx + 1} 镜 · ${meta?.name || sc.block} · ${sc.title} (${sc.durationSec?.toFixed(1)}s)`}
                  className={`h-full rounded-md border px-2 flex flex-col justify-center text-left overflow-hidden transition-all ${palette} ${
                    isSel
                      ? 'ring-2 ring-sky-400 brightness-125 bg-sky-500/35'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono font-bold">
                    <span className="truncate">
                      {idx + 1}. {meta?.code || 'IP'}
                    </span>
                    <span className="shrink-0 opacity-75">{sc.durationSec?.toFixed(1)}s</span>
                  </div>
                  <div className="text-[11px] font-semibold truncate text-white/95">{sc.title}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* T1 词级动态字幕轨 */}
        <div className="flex items-center gap-2">
          <div className="w-20 shrink-0 flex items-center gap-1.5 text-[11px] font-mono text-slate-400 px-1">
            <Type className="w-3.5 h-3.5 text-amber-400" />
            <span>T1 字幕</span>
          </div>
          <div className="relative flex-1 h-7 rounded-lg bg-[#080A10] border border-white/5 overflow-hidden">
            {subtitles.length === 0 ? (
              <div className="h-full flex items-center px-3 text-[10px] text-slate-600 font-mono">
                尚未生成字幕（点击右上角「一键出片」自动识别/配音生成词级字幕）
              </div>
            ) : (
              subtitles.map((sub, i) => {
                const left = Math.max(0, Math.min(98, (sub.start / safeTotal) * 100));
                const width = Math.max(1.8, Math.min(100 - left, ((sub.end - sub.start) / safeTotal) * 100));
                return (
                  <button
                    key={i}
                    onClick={() => onSeekSec(sub.start)}
                    style={{ left: `${left}%`, width: `${width}%` }}
                    title={`${sub.start.toFixed(2)}s - ${sub.end.toFixed(2)}s: ${sub.text}`}
                    className="absolute top-1 bottom-1 rounded bg-amber-500/25 hover:bg-amber-400/45 border border-amber-400/40 px-1.5 flex items-center overflow-hidden transition"
                  >
                    <span className="text-[10px] text-amber-200 truncate font-medium">{sub.text}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* A1 人声 / BGM / SFX 音轨 */}
        <div className="flex items-center gap-2">
          <div className="w-20 shrink-0 flex items-center gap-1.5 text-[11px] font-mono text-slate-400 px-1">
            <Mic className="w-3.5 h-3.5 text-emerald-400" />
            <span>A1 音频</span>
          </div>
          <div className="relative flex-1 h-7 rounded-lg bg-[#080A10] border border-white/5 px-2.5 flex items-center justify-between overflow-hidden">
            {hasAudio ? (
              <>
                <div className="flex items-center gap-2 text-[11px] font-mono text-emerald-300 z-10">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>主干人声已就绪</span>
                  {lufs && <span className="text-emerald-400/80">({lufs} LUFS)</span>}
                  {bgmName && <span className="text-purple-300">· 🎵 {bgmName.slice(0, 18)}</span>}
                </div>
                <div className="flex items-center gap-1 text-[10px] font-mono text-amber-300/85 z-10">
                  <Volume2 className="w-3 h-3" />
                  <span>切镜 SFX 自动踩点</span>
                </div>
                <div
                  className="absolute inset-0 opacity-20 pointer-events-none"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(90deg, rgba(16,185,129,0.5) 0 2px, transparent 2px 6px)',
                  }}
                />
              </>
            ) : (
              <span className="text-[10px] text-slate-600 font-mono">
                等待配音或导入原声口播（点右上角「一键全自动出片」自动克隆配音并对齐）
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
