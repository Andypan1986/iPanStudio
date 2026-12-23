import React from 'react';
import { SceneItem, SubtitleItem } from '@ipanstudio/remotion-engine';
import { Volume2 } from 'lucide-react';

interface MiniTimelineProps {
  scenes: SceneItem[];
  subtitles: SubtitleItem[];
  totalSec: number;
  selectedIdx: number;
  onSelectScene: (idx: number) => void;
  onSeekSec: (sec: number) => void;
}

const SCENE_COLORS = [
  'from-sky-500/80 to-cyan-500/80 border-sky-300/60',
  'from-indigo-500/80 to-violet-500/80 border-indigo-300/60',
  'from-emerald-500/80 to-teal-500/80 border-emerald-300/60',
  'from-amber-500/80 to-orange-500/80 border-amber-300/60',
  'from-rose-500/80 to-pink-500/80 border-rose-300/60',
  'from-blue-500/80 to-sky-500/80 border-blue-300/60',
];

export const MiniTimeline: React.FC<MiniTimelineProps> = ({
  scenes,
  subtitles,
  totalSec,
  selectedIdx,
  onSelectScene,
  onSeekSec,
}) => {
  const safeTotal = Math.max(1, totalSec);

  return (
    <div className="w-full mt-3 pt-3 border-t border-white/10 space-y-2">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span className="font-mono font-bold text-slate-300">可视时间轴轨道（点任意镜头直跳）</span>
        <span className="font-mono text-sky-400">{safeTotal.toFixed(1)}s · {scenes.length} 镜 · {subtitles.length} 字幕</span>
      </div>

      {/* 分镜彩色主轨 */}
      <div className="flex items-center gap-1 w-full h-9 rounded-xl bg-slate-950/90 p-1 border border-white/10 overflow-hidden">
        {scenes.map((sc, idx) => {
          const pct = Math.max(6, ((sc.durationSec || 4) / safeTotal) * 100);
          const isSel = idx === selectedIdx;
          const color = SCENE_COLORS[idx % SCENE_COLORS.length];
          return (
            <button
              key={sc.id || idx}
              onClick={() => onSelectScene(idx)}
              style={{ width: `${pct}%` }}
              title={`第 ${idx + 1} 镜 · ${sc.title} (${sc.durationSec?.toFixed(1)}s)`}
              className={`h-full rounded-lg bg-gradient-to-r ${color} border transition-all flex items-center justify-center px-1.5 overflow-hidden ${
                isSel
                  ? 'ring-2 ring-white brightness-110 scale-[1.01]'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              <span className="text-[10px] font-black text-white truncate drop-shadow">
                {idx + 1}.{sc.block.slice(0, 4)}
              </span>
              {sc.sfx !== 'none' && <Volume2 className="w-2.5 h-2.5 text-white/90 shrink-0 ml-0.5" />}
            </button>
          );
        })}
      </div>

      {/* 字幕覆盖密度微轨 */}
      {subtitles.length > 0 && (
        <div className="relative w-full h-3 rounded-md bg-slate-950/80 border border-white/5 overflow-hidden">
          {subtitles.map((sub, i) => {
            const left = Math.max(0, Math.min(98, (sub.start / safeTotal) * 100));
            const width = Math.max(1.5, Math.min(100 - left, ((sub.end - sub.start) / safeTotal) * 100));
            return (
              <button
                key={i}
                onClick={() => onSeekSec(sub.start)}
                style={{ left: `${left}%`, width: `${width}%` }}
                title={`${sub.start.toFixed(1)}s: ${sub.text}`}
                className="absolute top-0.5 bottom-0.5 rounded-sm bg-amber-400/75 hover:bg-amber-300 transition"
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
