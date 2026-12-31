import React, { useState } from 'react';
import { Layers, Mic, Palette } from 'lucide-react';
import { VoiceLabView } from './VoiceLabView';
import { VaultView } from './VaultView';
import { FrameAtlasPanel } from '../components/FrameAtlasModal';

export const BrandCenterView: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const [subTab, setSubTab] = useState<'atlas' | 'voice' | 'vault'>('atlas');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h1 className="text-lg font-black text-white tracking-tight">我的品牌与免费资产中心</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            纯本地零费用：Frame Atlas 32款画风库、VoiceStudio 646语言克隆与声音设计、OpenVoice V2 克隆、27款动效与 14款 SFX 音效
          </p>
        </div>

        <div className="flex flex-wrap bg-[#0D1018] p-1 rounded-xl border border-white/10 gap-1">
          <button
            onClick={() => setSubTab('atlas')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              subTab === 'atlas' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Palette className="w-3.5 h-3.5" /> Frame Atlas 人物与画风库
          </button>
          <button
            onClick={() => setSubTab('voice')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              subTab === 'voice' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Mic className="w-3.5 h-3.5" /> 专属免费声纹工坊
          </button>
          <button
            onClick={() => setSubTab('vault')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              subTab === 'vault' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> 3D资产 / 动效 / SFX / 记忆库
          </button>
        </div>
      </div>

      {subTab === 'atlas' && <FrameAtlasPanel onNotify={onNotify} />}
      {subTab === 'voice' && <VoiceLabView onNotify={onNotify} />}
      {subTab === 'vault' && <VaultView onNotify={onNotify} />}
    </div>
  );
};
