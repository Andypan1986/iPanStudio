import React, { useEffect, useState } from 'react';
import { MOTION_BLOCK_CATALOG, SFX_CATALOG, STUDIO_THEMES, TRANSITION_PRESETS } from '@ipanstudio/remotion-engine';
import { BookOpen, Box, Cpu, Music, Save, Sparkles, Volume2 } from 'lucide-react';
import { api } from '../lib/api';

export const VaultView: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const [tab, setTab] = useState<'effects' | 'skills' | 'assets' | 'agents'>('effects');
  const [vault, setVault] = useState<any>(null);
  const [agentsMd, setAgentsMd] = useState('');

  useEffect(() => {
    api.getVault().then(setVault).catch(() => {});
    api.getAgentsMd().then((r) => setAgentsMd(r.content || '')).catch(() => {});
  }, []);

  const handleSaveAgents = async () => {
    await api.saveAgentsMd(agentsMd);
    onNotify('✅ AGENTS.md 审美常驻规则已更新，下次开片自动生效！');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'effects', label: `动效积木库 (${MOTION_BLOCK_CATALOG.length})`, icon: Box },
          { id: 'skills', label: `技能与手法库 (${vault?.skills?.length || 0})`, icon: Cpu },
          { id: 'assets', label: `品牌IP & 本地曲库 (${vault?.bgmCount || 0})`, icon: Music },
          { id: 'agents', label: 'AGENTS.md 常驻审美记忆', icon: BookOpen },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                tab === t.id
                  ? 'bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/25'
                  : 'glass-panel text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'effects' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {MOTION_BLOCK_CATALOG.map((b) => (
              <div key={b.id} className="glass-card rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`px-2 py-0.5 rounded-md font-mono text-xs font-black ${b.isPro ? 'bg-amber-500/20 text-amber-300' : 'bg-sky-500/20 text-sky-300'}`}>
                    {b.isPro ? '★ ' : ''}{b.code}
                  </span>
                  <span className="text-[11px] text-slate-400">{b.category}</span>
                </div>
                <div className="text-sm font-bold text-white">{b.name}</div>
                <div className="text-xs text-slate-400 leading-relaxed">{b.description}</div>
              </div>
            ))}
          </div>

          <div className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-amber-400" />
              10 款广播级零版权 SFX 音效库（点一下实时试听） & 6 大电影转场
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
              {SFX_CATALOG.filter((s) => s.id !== 'auto' && s.id !== 'none').map((sx) => (
                <button
                  key={sx.id}
                  onClick={() => {
                    const a = new window.Audio(`/static/vault/assets/sfx/${sx.id}.wav`);
                    a.volume = 0.6;
                    a.play().catch(() => {});
                  }}
                  className="p-3 rounded-xl bg-slate-900/80 hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/40 text-left transition group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-amber-300">{sx.category}</span>
                    <Volume2 className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-300" />
                  </div>
                  <div className="text-xs font-bold text-white mt-1">{sx.name}</div>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
              {TRANSITION_PRESETS.filter((t) => t.id !== 'none').map((tr) => (
                <span key={tr.id} className="px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 text-[11px] font-semibold">
                  🎬 {tr.name}：{tr.desc}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'skills' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {(vault?.skills || []).map((sk: any) => (
            <div key={sk.id} className="glass-card rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-amber-300">{sk.category}</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">{sk.origin}</span>
              </div>
              <div className="text-sm font-bold text-white">{sk.name}</div>
              <div className="text-xs text-slate-400 leading-relaxed">{sk.summary}</div>
              <div className="flex flex-wrap gap-1 pt-1">
                {(sk.tags || []).map((tg: string) => (
                  <span key={tg} className="px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-300 text-[10px]">
                    #{tg}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'assets' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-4">
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-400" /> 3D 卡通博主 IP & 4 档严丝合缝口型资产
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3 flex flex-col items-center">
                  <img src="/static/brand/ip_bust.png" alt="半身立绘" className="h-40 object-contain" />
                  <span className="text-[11px] text-slate-400 mt-2">半身破框立绘</span>
                </div>
                <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3 flex flex-col items-center justify-center">
                  <img src="/static/brand/03_九宫格表情图.jpg" alt="九宫格表情" className="h-40 rounded-lg object-cover" />
                  <span className="text-[11px] text-slate-400 mt-2">3×3 九宫格表情图</span>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { file: 'mouth_0_closed.png', label: '0 闭嘴' },
                  { file: 'mouth_1_slight.png', label: '1 微张' },
                  { file: 'mouth_2_open.png', label: '2 说话' },
                  { file: 'mouth_3_wide.png', label: '3 大张' },
                ].map((m) => (
                  <div key={m.file} className="rounded-xl bg-slate-950/90 border border-sky-400/20 p-2 flex flex-col items-center">
                    <img src={`/static/brand/mouth/${m.file}`} alt={m.label} className="w-16 h-16 object-contain" />
                    <span className="text-[10px] font-mono text-sky-300 mt-1">{m.label}</span>
                  </div>
                ))}
              </div>
              <div className="text-xs text-slate-400">
                已固化 {Object.keys(STUDIO_THEMES).length} 套品牌色板 · 全部口型/表情均已亚像素对齐至 512×512
              </div>
            </div>

            <div className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-4">
              <div className="space-y-2">
                <div className="text-sm font-bold text-white">3D 人物四视图设定稿 (Turnaround Sheet)</div>
                <div className="rounded-xl bg-slate-950/90 border border-white/10 p-2 flex items-center justify-center min-h-[160px]">
                  <img
                    src="/static/brand/02_人物四视图.png"
                    alt="人物四视图"
                    className="max-h-56 rounded-lg object-contain"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <div className="text-sm font-bold text-white">已自动挂载本地曲库 ({vault?.bgmDir})</div>
                <span className="text-xs font-mono text-emerald-400">{vault?.bgmCount || 0} 首可用 BGM</span>
              </div>
              <div className="space-y-1.5 max-h-[180px] overflow-y-auto">
                {(vault?.bgmSample || []).map((b: any, i: number) => (
                  <div key={i} className="px-3 py-2 rounded-lg bg-slate-900/70 text-xs text-slate-300 flex items-center gap-2">
                    <Music className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span className="truncate">{b.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'agents' && (
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-bold text-white">AGENTS.md — 多 Agent 协作与审美常驻规则</div>
              <div className="text-xs text-slate-400">每次审片发现喜欢的节奏、镜头偏好或禁用风格，直接写在这里，AI 越用越懂你。</div>
            </div>
            <button
              onClick={handleSaveAgents}
              className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 text-xs font-black flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" /> 保存常驻规则
            </button>
          </div>
          <textarea
            rows={18}
            value={agentsMd}
            onChange={(e) => setAgentsMd(e.target.value)}
            className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-xs font-mono text-slate-200 leading-relaxed"
          />
        </div>
      )}
    </div>
  );
};
