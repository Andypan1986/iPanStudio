import React, { useEffect, useState } from 'react';
import {
  AudioWaveform,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  Mic,
  Play,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { api } from '../lib/api';
import { DropZone } from '../components/DropZone';

export const VoiceLabView: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const [env, setEnv] = useState<any>(null);
  const [vsStatus, setVsStatus] = useState<any>(null);
  const [vsVoices, setVsVoices] = useState<any[]>([]);
  const [selectedVsVoice, setSelectedVsVoice] = useState<string>('default');
  const [rawText, setRawText] = useState(
    '大家好，现在你听到的声音，正是纯本地免费工作台合成的专属音色，支持 VoiceStudio 六百四十六种语言、自动去气口、-16 LUFS 响度与 8 音素精准对口型。'
  );
  const [normalized, setNormalized] = useState('');
  const [engine, setEngine] = useState<'local-clone' | 'voicestudio' | 'edge' | 'auto'>('local-clone');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [voiceName, setVoiceName] = useState('我的专属克隆声纹');
  const [syncToVs, setSyncToVs] = useState(true);
  const [labTab, setLabTab] = useState<'clone' | 'design'>('clone');
  const [designName, setDesignName] = useState('磁性解说主播');
  const [designDesc, setDesignDesc] = useState('young male, deep warm voice, calm narrator');
  const [designPreview, setDesignPreview] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const loadEnv = async (silent = true) => {
    try {
      const r = await api.voiceDetect();
      setEnv(r.data);
      const vs = r.data?.engines?.voicestudio;
      if (vs?.available) {
        setVsStatus({ ...vs, online: true });
        api
          .voicestudioVoices()
          .then((vr) => {
            const list = vr.voices || [];
            setVsVoices(list);
            const firstProfile = list.find((v: any) => v.type === 'profile');
            if (firstProfile && selectedVsVoice === 'default') {
              setSelectedVsVoice(firstProfile.voice_id);
            }
          })
          .catch(() => {});
      } else {
        setVsStatus(vs ? { ...vs, online: false } : null);
        if (r.data && !r.data.engines?.['local-clone']?.has_ref_audio && engine === 'local-clone') {
          setEngine('edge');
        }
      }
      if (!silent) onNotify('✅ 已刷新本地三大免费语音引擎状态');
    } catch {}
  };

  useEffect(() => {
    loadEnv(true);
  }, []);

  const handleNormalize = async () => {
    const r = await api.normalizePreview(rawText);
    setNormalized(r.normalized);
  };

  const handleSpeak = async () => {
    setBusy(true);
    try {
      const r = await api.previewSpeak({
        text: rawText,
        engine,
        voiceId: engine === 'voicestudio' ? selectedVsVoice : undefined,
      });
      setNormalized(r.data.normalized_text);
      setAudioUrl(r.audioUrl);
      const labelMap: Record<string, string> = {
        'local-clone': '本地 OpenVoice V2 克隆原声',
        voicestudio: 'VoiceStudio 本地工作台 (:3900)',
        edge: 'Edge-TTS 免费主播',
      };
      const label = labelMap[r.data.engine_used] || r.data.engine_used;
      const fb = r.data.fallback_note ? `（${r.data.fallback_note}）` : '';
      onNotify(`✅ 合成完成（${label} · 响度 ${r.data.lufs} LUFS）${fb}`);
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

      let vsSynced = false;
      if (syncToVs && vsStatus?.online) {
        try {
          const vsFd = new FormData();
          vsFd.append('audio', file);
          vsFd.append('name', voiceName.trim() || 'iPan VoiceStudio 克隆');
          vsFd.append('language', 'zh');
          const vr = await api.voicestudioEnroll(vsFd);
          if (vr.data?.voice_id) setSelectedVsVoice(vr.data.voice_id);
          vsSynced = true;
        } catch {}
      }

      await loadEnv(true);
      setEngine('local-clone');
      onNotify(
        vsSynced
          ? `✅ 原声「${file.name}」已同时入库 OpenVoice V2 与 VoiceStudio！`
          : `✅ 原声「${file.name}」已洗噪至 -16 LUFS 并绑定为你的默认本地克隆声纹！`
      );
    } catch (err: any) {
      onNotify(`❌ ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleInstallVs = async () => {
    setBusy(true);
    try {
      const r = await api.voicestudioInstall();
      onNotify(`🚀 ${r.message}`);
    } catch (e: any) {
      onNotify(`❌ 安装启动失败: ${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleLaunchVs = async () => {
    setBusy(true);
    try {
      const r = await api.voicestudioLaunch();
      onNotify(r.alreadyOnline ? '✅ VoiceStudio 已在线 (:3900)' : `🚀 ${r.message}`);
      setTimeout(() => loadEnv(true), 3000);
    } catch (e: any) {
      onNotify(`❌ ${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDescribeVoice = async () => {
    setBusy(true);
    try {
      const r = await api.voicestudioDescribe(designDesc);
      setDesignPreview(r.data);
      onNotify('✨ 已解析声音设计属性');
    } catch (e: any) {
      onNotify(`❌ 请先启动 VoiceStudio (:3900)：${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDesignVoice = async () => {
    setBusy(true);
    try {
      const r = await api.voicestudioDesign({
        name: designName.trim() || 'VoiceStudio 设计音色',
        description: designDesc,
        language: 'zh',
        seed: 42,
      });
      const newId = r.data?.profile?.id;
      if (newId) setSelectedVsVoice(newId);
      await loadEnv(true);
      setEngine('voicestudio');
      onNotify(`🎨 已在 VoiceStudio 创建设计音色「${designName}」并选中试听！`);
    } catch (e: any) {
      onNotify(`❌ 声音设计失败: ${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const localEngine = env?.engines?.['local-clone'];
  const refProfile = localEngine?.ref_profile;
  const vsOnline = Boolean(vsStatus?.online || vsStatus?.available);
  const vsInstalled = Boolean(vsStatus?.installed);
  const vsProfiles = vsVoices.filter((v) => v.type === 'profile');

  return (
    <div className="space-y-5">
      {/* 顶部三大免费本地引擎状态看板（100% 零收费） */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-gradient-to-br from-emerald-500/10 to-[#10131D] border border-emerald-400/35 p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-emerald-400">
            <span>内置主引擎 · CPU 克隆</span>
            <span className="font-bold">
              {localEngine?.available && localEngine?.has_ref_audio
                ? '● 已就绪'
                : localEngine?.available
                ? '● 待传原声'
                : '○ 未就绪'}
            </span>
          </div>
          <div className="text-base font-black text-white">OpenVoice V2 ONNX</div>
          <div className="text-xs text-slate-300 leading-relaxed">
            无需独显、纯本地 CPU 推理，自动分析基频匹配同音域底嗓，完整保留毫秒词级字幕与 8 音素口型。
          </div>
          {refProfile && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-mono">
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                基频 {refProfile.ref_f0_hz}Hz
              </span>
              <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">
                {refProfile.matched_base_voice}
              </span>
            </div>
          )}
        </div>

        {/* 新增：VoiceStudio (debpalash/VoiceStudio v0.6.3) 侧车工作台卡片 */}
        <div
          className={`rounded-2xl bg-gradient-to-br p-4 space-y-2.5 border ${
            vsOnline
              ? 'from-violet-500/15 to-[#10131D] border-violet-400/50'
              : 'from-violet-500/[0.06] to-[#10131D] border-violet-400/25'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-mono text-violet-300">
            <span className="flex items-center gap-1">
              VoiceStudio v0.6.3
              <a
                href="https://github.com/debpalash/VoiceStudio"
                target="_blank"
                rel="noreferrer"
                className="opacity-70 hover:opacity-100"
                title="查看官方仓库 debpalash/VoiceStudio"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            </span>
            <span className={`font-bold ${vsOnline ? 'text-emerald-400' : 'text-amber-300'}`}>
              {vsOnline ? '● 在线 :3900' : vsInstalled ? '● 已装未启' : '○ 待安装'}
            </span>
          </div>
          <div className="text-base font-black text-white">VoiceStudio 本地工作台</div>
          <div className="text-[11px] text-slate-300 leading-relaxed">
            646 语言声音克隆、文字捏音色、视频配音与 ASR 转写。通过本地 :3900 API 零费用接入本工作台。
          </div>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {vsOnline ? (
              <span className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-mono text-emerald-300">
                已连入 · {vsProfiles.length} 个音色
              </span>
            ) : vsInstalled ? (
              <button
                onClick={handleLaunchVs}
                disabled={busy}
                className="px-2.5 py-1 rounded-lg bg-violet-500 hover:bg-violet-400 text-white text-[11px] font-bold flex items-center gap-1 disabled:opacity-50"
              >
                <Rocket className="w-3 h-3" /> 启动服务
              </button>
            ) : (
              <button
                onClick={handleInstallVs}
                disabled={busy}
                className="px-2.5 py-1 rounded-lg bg-violet-500 hover:bg-violet-400 text-white text-[11px] font-bold flex items-center gap-1 disabled:opacity-50"
              >
                <Download className="w-3 h-3" /> 一键安装
              </button>
            )}
            <button
              onClick={() => loadEnv(false)}
              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-[11px] flex items-center gap-1"
              title="刷新连接状态"
            >
              <RefreshCw className="w-3 h-3" /> 刷新
            </button>
          </div>
          <div className="text-[9px] text-slate-500 leading-snug">
            AGPL-3.0 独立侧车 · 默认 OmniVoice 权重 CC-BY-NC（商用请选允许商用的模型）
          </div>
        </div>

        <div className="rounded-2xl bg-[#10131D] border border-white/10 p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-sky-400">
            <span>极速兜底 · 免配置</span>
            <span className="text-emerald-400 font-bold">● READY</span>
          </div>
          <div className="text-base font-black text-white">Edge-TTS 免费主播库</div>
          <div className="text-xs text-slate-400 leading-relaxed">
            永久免费、秒级生成、原生自带毫秒级词边界时间戳。任何本地克隆服务未启动时均自动无缝兜底。
          </div>
        </div>
      </div>

      {env?.reason && (
        <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 px-4 py-2.5 text-xs text-sky-200 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-sky-400 shrink-0" />
          <span>当前诊断：{env.reason}</span>
        </div>
      )}

      {/* 两步极简声纹工坊：左 原声克隆 / 声音设计 · 右 实时试听 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 第一步：10 秒原声建库 或 VoiceStudio 文字描述捏音色 */}
        <div className="lg:col-span-5 rounded-2xl bg-[#10131D] border border-white/10 p-5 space-y-4">
          <div className="grid grid-cols-2 bg-[#080A10] p-1 rounded-xl border border-white/10 gap-1">
            <button
              onClick={() => setLabTab('clone')}
              className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition ${
                labTab === 'clone' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Mic className="w-3.5 h-3.5" /> 10秒原声克隆
            </button>
            <button
              onClick={() => setLabTab('design')}
              className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition ${
                labTab === 'design' ? 'bg-violet-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> VoiceStudio 捏音色
            </button>
          </div>

          {labTab === 'clone' ? (
            <>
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
                subtitle="自动降噪高通滤波 → 广播级 -16 LUFS 归一 → 提取专属声纹"
                onFile={handleLocalEnrollFile}
                disabled={busy}
                icon={<Mic className="w-4 h-4" />}
              />

              <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncToVs}
                  onChange={(e) => setSyncToVs(e.target.checked)}
                  className="accent-violet-400"
                />
                VoiceStudio 在线时同步创建一份 646 语言克隆音色
              </label>

              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="text-xs font-bold text-slate-300 flex items-center justify-between">
                  <span>已入库的本地专属声纹</span>
                  <span className="text-[11px] font-mono text-emerald-400">{(env?.voices || []).length} 条记录</span>
                </div>
                {(env?.voices || []).length === 0 ? (
                  <div className="text-xs text-slate-500 py-2">暂未上传原声，拖入一段清晰说话录音即可开启免费克隆。</div>
                ) : (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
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
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 ${idx === 0 ? 'text-emerald-400' : 'text-slate-500'}`}
                          />
                          <span className="font-semibold truncate">{v.name}</span>
                        </div>
                        <span className="text-[10px] font-mono shrink-0 text-slate-400">
                          {idx === 0 ? '默认 · ' : ''}
                          {Number(v.duration_sec || 0).toFixed(1)}s
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="text-xs text-slate-400 leading-relaxed">
                使用 VoiceStudio 本地 Voice Design 能力，用一句英文特征描述直接捏造稳定专属播音色（无需录音！）。
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">音色名称</label>
                <input
                  value={designName}
                  onChange={(e) => setDesignName(e.target.value)}
                  className="w-full bg-[#080A10] border border-white/10 focus:border-violet-400 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">声音描述词（性别 / 年龄 / 音调 / 风格 / 口音）</label>
                <textarea
                  rows={3}
                  value={designDesc}
                  onChange={(e) => setDesignDesc(e.target.value)}
                  placeholder="例如：young female, bright energetic tone, slight british accent"
                  className="w-full bg-[#080A10] border border-white/10 focus:border-violet-400 rounded-xl p-2.5 text-xs text-white focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleDescribeVoice}
                  disabled={busy || !vsOnline}
                  className="py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 disabled:opacity-40"
                >
                  预览属性解析
                </button>
                <button
                  onClick={handleDesignVoice}
                  disabled={busy || !vsOnline}
                  className="py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-xs font-black disabled:opacity-40"
                >
                  生成并入库
                </button>
              </div>
              {!vsOnline && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-2.5 text-[11px] text-amber-200">
                  请先点击上方卡片「{vsInstalled ? '启动服务' : '一键安装'}」，待 VoiceStudio 在线 (`:3900`) 后即可直接捏音色。
                </div>
              )}
              {designPreview?.instruct && (
                <div className="rounded-xl bg-violet-500/10 border border-violet-400/25 p-2.5 text-[11px] font-mono text-violet-200">
                  解析指令：{designPreview.instruct}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 第二步：实时克隆试听与发音清洗护城河 */}
        <div className="lg:col-span-7 rounded-2xl bg-[#10131D] border border-white/10 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-black text-white">
            <AudioWaveform className="w-4 h-4 text-sky-400" />
            第二步：输入任意文案 · 实时合成试听（广播级 -16 LUFS）
          </div>

          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            className="w-full bg-[#080A10] border border-white/10 focus:border-sky-400 rounded-xl p-3.5 text-sm text-white leading-relaxed focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-[#080A10] p-1 rounded-xl border border-white/10 gap-0.5">
              <button
                onClick={() => setEngine('local-clone')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition ${
                  engine === 'local-clone' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" /> OpenVoice
              </button>
              <button
                onClick={() => setEngine('voicestudio')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition ${
                  engine === 'voicestudio' ? 'bg-violet-500 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" /> VoiceStudio
              </button>
              <button
                onClick={() => setEngine('edge')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  engine === 'edge' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Edge-TTS
              </button>
            </div>

            {engine === 'voicestudio' && vsVoices.length > 0 && (
              <select
                value={selectedVsVoice}
                onChange={(e) => setSelectedVsVoice(e.target.value)}
                className="bg-[#080A10] border border-violet-400/35 rounded-xl px-2.5 py-1.5 text-xs text-violet-200 max-w-[190px]"
              >
                <option value="default">默认引擎音色</option>
                {vsVoices.map((v) => (
                  <option key={v.voice_id} value={v.voice_id}>
                    {v.type === 'profile' ? '★ ' : ''}
                    {v.name}
                  </option>
                ))}
              </select>
            )}

            <button
              onClick={handleNormalize}
              className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> 预览发音清洗
            </button>

            <button
              onClick={handleSpeak}
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-400 via-violet-400 to-emerald-400 hover:brightness-110 text-slate-950 text-xs font-black flex items-center gap-1.5 disabled:opacity-50 ml-auto"
            >
              <Play className="w-3.5 h-3.5" /> {busy ? '本地合成中...' : '立即合成试听'}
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
