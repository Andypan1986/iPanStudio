import React, { useEffect, useState } from 'react';
import { AudioWaveform, CheckCircle2, Cpu, Mic, Play, ShieldCheck, Volume2 } from 'lucide-react';
import { api } from '../lib/api';
import { DropZone } from '../components/DropZone';

export const VoiceLabView: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const [env, setEnv] = useState<any>(null);
  const [rawText, setRawText] = useState(
    '大家好，现在你听到的声音，正是用我十五秒原声在本地免费克隆出来的专属音色，支持自动去气口、-16 LUFS 响度与 8 音素精准对口型。'
  );
  const [normalized, setNormalized] = useState('');
  const [engine, setEngine] = useState<'local-clone' | 'edge' | 'auto'>('local-clone');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [voiceName, setVoiceName] = useState('我的专属克隆声纹');
  const [busy, setBusy] = useState(false);

  const loadEnv = async () => {
    try {
      const r = await api.voiceDetect();
      setEnv(r.data);
      if (r.data && !r.data.engines?.['local-clone']?.has_ref_audio) {
        setEngine('edge');
      }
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
      const label = r.data.engine_used === 'local-clone' ? '本地 OpenVoice V2 克隆原声' : 'Edge-TTS 免费主播';
      onNotify(`✅ 合成完成（${label} · 响度 ${r.data.lufs} LUFS）`);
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
      fd.append('name', voiceName.trim() || '我的专属克隆声纹');
      await api.enrollVoice(fd);
      await loadEnv();
      setEngine('local-clone');
      onNotify(`✅ 原声「${file.name}」已洗噪至 -16 LUFS 并绑定为你的默认本地克隆声纹！`);
    } catch (err: any) {
      onNotify(`❌ ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const localEngine = env?.engines?.['local-clone'];
  const refProfile = localEngine?.ref_profile;

  return (
    <div className="space-y-5">
      {/* 顶部双免费引擎状态看板（100% 零收费） */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-gradient-to-br from-emerald-500/10 to-[#10131D] border border-emerald-400/35 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-emerald-400">
            <span>主引擎 · 100% 本地零费用 CPU 克隆</span>
            <span className="font-bold">
              {localEngine?.available && localEngine?.has_ref_audio ? '● 专属声纹已就绪' : localEngine?.available ? '● 模型就绪 · 待传原声' : '○ 未就绪'}
            </span>
          </div>
          <div className="text-base font-black text-white">OpenVoice V2 ONNX 本地克隆</div>
          <div className="text-xs text-slate-300 leading-relaxed">
            无需独显、无需充值、纯本地 CPU 推理。自动分析你原声的中位基频，智能匹配同音域底嗓，完整保留毫秒词级字幕与 Rhubarb 8 音素对口型。
          </div>
          {refProfile && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                原声基频 {refProfile.ref_f0_hz} Hz
              </span>
              <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">
                智能底嗓 {refProfile.matched_base_voice} ({refProfile.matched_base_pitch})
              </span>
              <span className="px-2 py-0.5 rounded bg-white/5 text-slate-300">
                有效人声 {refProfile.effective_sec}s
              </span>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#10131D] border border-white/10 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-sky-400">
            <span>极速引擎 · 零成本旗舰主播</span>
            <span className="text-emerald-400 font-bold">● READY</span>
          </div>
          <div className="text-base font-black text-white">Edge-TTS 免费播音主持声库</div>
          <div className="text-xs text-slate-400 leading-relaxed">
            永久免费、秒级生成、原生自带毫秒级词边界时间戳。适合想快速出草稿、或需要切换不同主播声线时随时一键选用。
          </div>
        </div>
      </div>

      {env?.reason && (
        <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 px-4 py-2.5 text-xs text-sky-200 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-sky-400 shrink-0" />
          <span>当前诊断：{env.reason}</span>
        </div>
      )}

      {/* 两步极简声纹工坊：左 10秒原声建库 / 右 实时克隆试听 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 第一步：10 秒原声建库 */}
        <div className="lg:col-span-5 rounded-2xl bg-[#10131D] border border-white/10 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-black text-white">
            <Mic className="w-4 h-4 text-emerald-400" />
            第一步：上传 10~15 秒干净原声（建库 / 更新）
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">给你的声纹起个名字</label>
            <input
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              className="w-full bg-[#080A10] border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            />
          </div>

          <DropZone
            compact
            accept="audio/*,video/*"
            badge="WAV / MP3 / M4A / MP4"
            title="拖入你的 10~15 秒原声录音或口播视频"
            subtitle="自动降噪高通滤波 → 广播级 -16 LUFS 归一 → 提取 256 维专属声纹"
            onFile={handleLocalEnrollFile}
            disabled={busy}
            icon={<Mic className="w-4 h-4" />}
          />

          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="text-xs font-bold text-slate-300 flex items-center justify-between">
              <span>已入库的本地专属声纹</span>
              <span className="text-[11px] font-mono text-emerald-400">{(env?.voices || []).length} 条记录</span>
            </div>
            {(env?.voices || []).length === 0 ? (
              <div className="text-xs text-slate-500 py-2">暂未上传原声，拖入一段清晰说话录音即可开启免费克隆。</div>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {(env?.voices || []).slice(0, 5).map((v: any, idx: number) => (
                  <div
                    key={v.id || idx}
                    className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                      idx === 0
                        ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200'
                        : 'bg-black/30 border-white/5 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${idx === 0 ? 'text-emerald-400' : 'text-slate-500'}`} />
                      <span className="font-semibold truncate">{v.name}</span>
                    </div>
                    <span className="text-[10px] font-mono shrink-0 text-slate-400">
                      {idx === 0 ? '当前激活 · ' : ''}
                      {Number(v.duration_sec || 0).toFixed(1)}s
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 第二步：实时克隆试听与发音清洗护城河 */}
        <div className="lg:col-span-7 rounded-2xl bg-[#10131D] border border-white/10 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-black text-white">
            <AudioWaveform className="w-4 h-4 text-sky-400" />
            第二步：输入任意文案 · 实时克隆试听（广播级 -16 LUFS）
          </div>

          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            className="w-full bg-[#080A10] border border-white/10 focus:border-sky-400 rounded-xl p-3.5 text-sm text-white leading-relaxed focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex bg-[#080A10] p-1 rounded-xl border border-white/10">
              <button
                onClick={() => setEngine('local-clone')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                  engine === 'local-clone' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" /> 我的本地克隆声纹
              </button>
              <button
                onClick={() => setEngine('edge')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  engine === 'edge' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                免费主播声库
              </button>
            </div>

            <button
              onClick={handleNormalize}
              className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> 预览发音清洗
            </button>

            <button
              onClick={handleSpeak}
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-400 to-emerald-400 hover:brightness-110 text-slate-950 text-xs font-black flex items-center gap-1.5 disabled:opacity-50 ml-auto"
            >
              <Play className="w-3.5 h-3.5" /> {busy ? '本地克隆合成中...' : '立即克隆并试听'}
            </button>
          </div>

          {normalized && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/25 space-y-1">
              <div className="text-[11px] font-mono text-emerald-400 font-bold">
                ✓ 发音清洗结果（版本号/画幅/小数/英文 0 念错）：
              </div>
              <div className="text-xs text-emerald-100 leading-relaxed">{normalized}</div>
            </div>
          )}

          {audioUrl && (
            <div className="p-3.5 rounded-xl bg-[#080A10] border border-emerald-400/30 space-y-2">
              <div className="text-[11px] font-mono text-emerald-300 font-bold">🎧 试听生成音频（-16 LUFS 广播级响度）</div>
              <audio src={audioUrl} controls autoPlay className="w-full" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
