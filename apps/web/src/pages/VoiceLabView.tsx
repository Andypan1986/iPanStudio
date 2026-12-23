import React, { useEffect, useState } from 'react';
import { AudioWaveform, Cpu, Mic, Play, ShieldCheck, Upload } from 'lucide-react';
import { api } from '../lib/api';
import { DropZone } from '../components/DropZone';

export const VoiceLabView: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const [env, setEnv] = useState<any>(null);
  const [rawText, setRawText] = useState(
    '2026年，特斯拉FSD v14.3.8配合Agent Loop，把延迟压低了12.5%，直接降维打击GPT-4o！iPanStudio支持9:16与16:9全平台60fps出片，响度严格对齐-16 LUFS。'
  );
  const [normalized, setNormalized] = useState('');
  const [engine, setEngine] = useState<'auto' | 'local-clone' | 'cosyvoice' | 'indextts' | 'edge'>('auto');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [cosyUrl, setCosyUrl] = useState('');
  const [voiceName, setVoiceName] = useState('我的专属克隆声纹');
  const [busy, setBusy] = useState(false);

  const loadEnv = async () => {
    try {
      const r = await api.voiceDetect();
      setEnv(r.data);
    } catch {}
  };

  useEffect(() => {
    loadEnv();
  }, []);

  const handleNormalize = async () => {
    const r = await api.normalizePreview(rawText);
    setNormalized(r.normalized);
  };

  const handleSpeak = async () => {
    setBusy(true);
    try {
      const r = await api.previewSpeak({ text: rawText, engine });
      setNormalized(r.data.normalized_text);
      setAudioUrl(r.audioUrl);
      onNotify(`✅ 合成完成（引擎：${r.data.engine_used} · 响度：${r.data.lufs} LUFS）`);
    } catch (e: any) {
      onNotify(`❌ ${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleLocalEnrollFile = async (file: File) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('audio', file);
      fd.append('engine', 'local');
      fd.append('name', voiceName);
      await api.enrollVoice(fd);
      await loadEnv();
      onNotify(`✅ 原声「${file.name}」已清洗至 -16 LUFS 并入库！`);
    } catch (err: any) {
      onNotify(`❌ ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleCosyEnroll = async () => {
    if (!cosyUrl.trim()) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('engine', 'cosyvoice');
      fd.append('audioUrl', cosyUrl.trim());
      fd.append('name', voiceName);
      const res = await api.enrollVoice(fd);
      await loadEnv();
      onNotify(`✅ 阿里云 CosyVoice v3.5 声音克隆成功！voice_id = ${res.data.voice_id}`);
    } catch (err: any) {
      onNotify(`❌ ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 硬件与多引擎矩阵看板 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="glass-panel rounded-2xl p-4 space-y-1.5 border border-emerald-400/30">
          <div className="flex items-center justify-between text-xs font-mono text-emerald-400">
            <span>ENGINE 00 · 本地零费克隆</span>
            <span className={env?.engines?.['local-clone']?.available ? 'text-emerald-400' : 'text-slate-500'}>
              {env?.engines?.['local-clone']?.available ? '● READY' : '○ 待装模型'}
            </span>
          </div>
          <div className="text-sm font-black text-white">OpenVoice V2 CPU 免费克隆</div>
          <div className="text-xs text-slate-400">纯 CPU 零显存、零费用，自动匹配音域 + 保留毫秒级词边界</div>
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-sky-400">
            <span>ENGINE 01 · 云端零显存克隆</span>
            <span className={env?.engines?.cosyvoice?.available ? 'text-emerald-400' : 'text-slate-500'}>
              {env?.engines?.cosyvoice?.available ? '● READY' : '○ 需配置 KEY'}
            </span>
          </div>
          <div className="text-sm font-black text-white">阿里云 CosyVoice v3.5</div>
          <div className="text-xs text-slate-400">云端 10 秒原声极速复刻，零本地算力占用</div>
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-amber-400">
            <span>ENGINE 02 · 本地 GPU 开源</span>
            <span className={env?.engines?.indextts?.available ? 'text-emerald-400' : 'text-slate-400'}>
              {env?.engines?.indextts?.available ? '● ONLINE' : env?.gpu?.has_nvidia ? '○ 待启动服务' : '○ 无 NVIDIA 独显'}
            </span>
          </div>
          <div className="text-sm font-black text-white">IndexTTS 1.5 / 2.0 + 8维情绪</div>
          <div className="text-xs text-slate-400">有 4GB+/8GB+ 显卡用户可一键本地高保真克隆</div>
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-cyan-400">
            <span>ENGINE 03 · 零成本旗舰兜底</span>
            <span className="text-emerald-400">● READY</span>
          </div>
          <div className="text-sm font-black text-white">Edge-TTS 词级同步声库</div>
          <div className="text-xs text-slate-400">免费极速、自带毫秒级词边界，保障任何机器 100% 出片</div>
        </div>
      </div>

      {env?.reason && (
        <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 px-4 py-3 text-xs text-sky-200 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-sky-400 shrink-0" />
          <span>智能硬件诊断：{env.reason}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 左侧：文本发音清洗护城河 + 克隆试听 */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <AudioWaveform className="w-5 h-5 text-sky-400" />
            口播发音规范化护城河 & 广播级 (-16 LUFS) 试听
          </div>
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            className="w-full bg-slate-900 border border-white/10 rounded-xl p-3 text-sm text-white leading-relaxed"
          />
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={engine}
              onChange={(e) => setEngine(e.target.value as any)}
              className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="auto">智能自适应引擎</option>
              <option value="local-clone">本地免费声音克隆 (OpenVoice V2 CPU)</option>
              <option value="cosyvoice">阿里云 CosyVoice v3.5</option>
              <option value="indextts">本地 IndexTTS</option>
              <option value="edge">Edge-TTS 免费主播</option>
            </select>
            <button
              onClick={handleNormalize}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> 仅预览发音清洗
            </button>
            <button
              onClick={handleSpeak}
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" /> {busy ? '合成中...' : '清洗并合成试听 (-16 LUFS)'}
            </button>
          </div>

          {normalized && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/25 space-y-1">
              <div className="text-[11px] font-mono text-emerald-400 font-bold">
                ✔ normalize_speak_text 发音清洗结果（0 翻车送入引擎）：
              </div>
              <div className="text-sm text-emerald-100 leading-relaxed">{normalized}</div>
            </div>
          )}

          {audioUrl && (
            <div className="p-3 rounded-xl bg-slate-900/90 border border-white/10">
              <audio src={audioUrl} controls className="w-full" />
            </div>
          )}
        </div>

        {/* 右侧：10 秒原声克隆入库 */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <Mic className="w-5 h-5 text-amber-400" />
            10 秒原声克隆建库
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">音色名称</label>
            <input
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/70 border border-white/10 space-y-2">
            <div className="text-xs font-bold text-sky-300">方式 A：拖入或选择 8~15 秒本地干净原声</div>
            <DropZone
              compact
              accept="audio/*,video/*"
              title="拖拽原声录音 / 口播视频到这里，或点击选择"
              subtitle="自动抽离人声并归一至 -16 LUFS 存入声纹库"
              onFile={handleLocalEnrollFile}
              disabled={busy}
              icon={<Upload className="w-4 h-4" />}
            />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/70 border border-white/10 space-y-2">
            <div className="text-xs font-bold text-amber-300">方式 B：阿里云 CosyVoice v3.5 云端声纹注册</div>
            <input
              value={cosyUrl}
              onChange={(e) => setCosyUrl(e.target.value)}
              placeholder="填入公网可访问的 10 秒干声直链 (https://...wav)"
              className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            />
            <button
              onClick={handleCosyEnroll}
              disabled={busy || !cosyUrl.trim()}
              className="w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black disabled:opacity-50"
            >
              一键注册 CosyVoice v3.5 专属 voice_id
            </button>
          </div>

          {(env?.voices || []).length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-300">已保存音色 ({env.voices.length})</div>
              {env.voices.map((v: any) => (
                <div key={v.id} className="p-2.5 rounded-lg bg-slate-900/80 text-xs flex justify-between items-center">
                  <span className="text-white font-semibold">{v.name}</span>
                  <span className="font-mono text-[10px] text-sky-400">{v.engine}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
