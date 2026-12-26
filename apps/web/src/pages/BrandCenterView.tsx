import React, { useState } from 'react';
import { Layers, Mic } from 'lucide-react';
import { VoiceLabView } from './VoiceLabView';
import { VaultView } from './VaultView';

export const BrandCenterView: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const [subTab, setSubTab] = useState<'voice' | 'vault'>('voice');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h1 className="text-lg font-black text-white tracking-tight">品牌资产与声纹中心</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            统一管理你的专属克隆声纹、3D 口型主播形象、24 款代码动效、10 款 SFX 音效库与常驻审美记忆
          </p>
        </div>

        <div className="flex bg-[#0D1018] p-1 rounded-xl border border-white/10">
          <button
            onClick={() => setSubTab('voice')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              subTab === 'voice' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Mic className="w-3.5 h-3.5" /> 专属声纹克隆 & 发音护城河
          </button>
          <button
            onClick={() => setSubTab('vault')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              subTab === 'vault' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> 3D形象 / 动效 / SFX / 记忆库
          </button>
        </div>
      </div>

      {subTab === 'voice' ? <VoiceLabView onNotify={onNotify} /> : <VaultView onNotify={onNotify} />}
    </div>
  );
};
