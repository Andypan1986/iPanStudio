import React, { useState } from 'react';
import { Player } from '@remotion/player';
import {
  ASPECT_PRESETS,
  AspectRatioKey,
  MOTION_BLOCK_CATALOG,
  MotionBlockId,
  STUDIO_THEMES,
  StoryboardData,
  ThemeId,
  VideoComposition,
} from '@ipanstudio/remotion-engine';
import {
  CheckCircle2,
  Download,
  Film,
  Layers,
  Mic,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../lib/api';

interface EditorViewProps {
  storyboard: StoryboardData;
  qaReport: any;
  onChange: (sb: StoryboardData) => void;
  onQaUpdate: (qa: any) => void;
  onNotify: (msg: string) => void;
}

export const EditorView: React.FC<EditorViewProps> = ({
  storyboard,
  qaReport,
  onChange,
  onQaUpdate,
  onNotify,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [voiceEngine, setVoiceEngine] = useState<'auto' | 'cosyvoice' | 'indextts' | 'edge'>('auto');
  const [renderedUrl, setRenderedUrl] = useState<string | null>(null);

  const preset = ASPECT_PRESETS[storyboard.aspect] || ASPECT_PRESETS['9:16'];
  const totalSec =
    storyboard.totalDurationSec ||
    storyboard.scenes.reduce((a, s) => a + (s.durationSec || 4), 0) ||
    15;
  const durationInFrames = Math.max(60, Math.ceil(totalSec * (storyboard.fps || 60)));

  const activeScene = storyboard.scenes[selectedIdx] || storyboard.scenes[0];

  const updateScene = (idx: number, patch: any) => {
    const next = [...storyboard.scenes];
    next[idx] = { ...next[idx], ...patch };
    let cursor = 0;
    const recalc = next.map((s) => {
      const item = { ...s, startSec: Number(cursor.toFixed(2)) };
      cursor += Number(s.durationSec || 4);
      return item;
    });
    onChange({ ...storyboard, scenes: recalc, totalDurationSec: Number(cursor.toFixed(2)) });
  };

  const addScene = () => {
    const last = storyboard.scenes[storyboard.scenes.length - 1];
    const startSec = last ? Number((last.startSec + last.durationSec).toFixed(2)) : 0;
    const next = [
      ...storyboard.scenes,
      {
        id: `s_${Date.now()}`,
        block: 'IP07_StepCards' as MotionBlockId,
        kicker: `0${storyboard.scenes.length + 1} / 新增镜头`,
        title: '高能干货要点拆解',
        subtitle: '3~6 秒清晰节奏，拒绝枯燥 PPT',
        narration: '这里输入这一镜头的口播解说词，工作台会自动清洗发音、克隆配音并精准对齐动态字幕。',
        startSec,
        durationSec: 4.5,
        bullets: ['核心亮点一', '核心亮点二', '核心亮点三'],
      },
    ];
    onChange({ ...storyboard, scenes: next, totalDurationSec: Number((startSec + 4.5).toFixed(2)) });
    setSelectedIdx(next.length - 1);
  };

  const removeScene = (idx: number) => {
    if (storyboard.scenes.length <= 1) return;
    const next = storyboard.scenes.filter((_, i) => i !== idx);
    onChange({ ...storyboard, scenes: next });
    setSelectedIdx(Math.max(0, idx - 1));
  };

  const handleSave = async () => {
    setBusy('保存分镜中...');
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
      onNotify('✅ 分镜工程已保存至本地目录总线');
    } catch (e: any) {
      onNotify(`❌ ${e.message}`);
    } finally {
      setBusy(null);
    }
  };

  const handleAutoVoice = async () => {
    setBusy('正在发音清洗 → 克隆配音 → -16 LUFS 响度对齐 → 生成词级字幕 & RMS 口型包络...');
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
      const res = await api.voiceStoryboard(storyboard.projectId, {
        engine: voiceEngine,
        fps: storyboard.fps || 60,
      });
      if (res.storyboard) {
        const refreshed = await api.getProject(storyboard.projectId);
        onChange(refreshed.storyboard);
      }
      onNotify(`✅ 配音完成（${res.result.engine_used} · ${res.result.lufs} LUFS · ${res.result.caption_count} 条动态字幕）`);
    } catch (e: any) {
      onNotify(`❌ 配音失败: ${e.message}`);
    } finally {
      setBusy(null);
    }
  };

  const handleUploadNarration = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy('正在自动去气口 (auto-editor) → -16 LUFS 归一 → 语音转动态字幕 → 提取口型包络...');
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
      const res = await api.uploadNarration(storyboard.projectId, file, true);
      const refreshed = await api.getProject(storyboard.projectId);
      onChange(refreshed.storyboard);
      onNotify(
        `✅ 口播已接入！自动剪除 ${res.cutReport?.saved_sec || 0}s 死气口，生成 ${res.asrRes?.caption_count || 0} 条词级字幕`
      );
    } catch (err: any) {
      onNotify(`❌ 口播处理失败: ${err.message}`);
    } finally {
      setBusy(null);
    }
  };

  const handleRender = async (fpsOverride?: number) => {
    const targetFps = fpsOverride || storyboard.fps || 60;
    setBusy(`正在用 Remotion 渲染 ${storyboard.aspect} · ${targetFps}fps 高清成片并执行 6 项 QA 质检...`);
    try {
      await api.saveStoryboard(storyboard.projectId, storyboard);
      const res = await api.renderVideo(storyboard.projectId, storyboard.aspect, targetFps);
      setRenderedUrl(res.videoUrl);
      if (res.qaReport) onQaUpdate(res.qaReport);
      onNotify(`🎉 成片渲染与 QA 验收完成！评分 ${res.qaReport?.score ?? 100}/100`);
    } catch (err: any) {
      onNotify(`❌ 渲染失败: ${err.message}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* 顶部专业动作条 */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="text-sm font-semibold text-white px-2">{storyboard.title}</div>
          {/* 画幅切换 */}
          <div className="flex bg-slate-900/90 rounded-xl p-1 border border-white/10">
            {(['9:16', '16:9', '3:4', '1:1'] as AspectRatioKey[]).map((asp) => (
              <button
                key={asp}
                onClick={() => onChange({ ...storyboard, aspect: asp })}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition ${
                  storyboard.aspect === asp ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {asp}
              </button>
            ))}
          </div>
          {/* 帧率切换 */}
          <div className="flex bg-slate-900/90 rounded-xl p-1 border border-white/10">
            {[30, 60].map((f) => (
              <button
                key={f}
                onClick={() => onChange({ ...storyboard, fps: f })}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition ${
                  storyboard.fps === f ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {f}fps
              </button>
            ))}
          </div>
          {/* 主题选择 */}
          <select
            value={storyboard.theme}
            onChange={(e) => onChange({ ...storyboard, theme: e.target.value as ThemeId })}
            className="bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            {Object.values(STUDIO_THEMES).map((t) => (
              <option key={t.id} value={t.id}>
                主题：{t.name}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer px-2">
            <input
              type="checkbox"
              checked={!!storyboard.showSafeZone}
              onChange={(e) => onChange({ ...storyboard, showSafeZone: e.target.checked })}
              className="accent-rose-500"
            />
            安全区线
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSave}
            disabled={!!busy}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> 保存
          </button>

          <select
            value={voiceEngine}
            onChange={(e) => setVoiceEngine(e.target.value as any)}
            className="bg-slate-900 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-sky-300"
          >
            <option value="auto">配音：智能自适应</option>
            <option value="cosyvoice">CosyVoice v3.5 克隆</option>
            <option value="indextts">IndexTTS 本地 GPU</option>
            <option value="edge">Edge-TTS 免费极速</option>
          </select>

          <button
            onClick={handleAutoVoice}
            disabled={!!busy}
            className="px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-indigo-500/25 disabled:opacity-50"
          >
            <Mic className="w-3.5 h-3.5" /> 一键克隆配音 + 字幕
          </button>

          <label className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> 扔一段口播
            <input type="file" accept="audio/*,video/*" onChange={handleUploadNarration} className="hidden" />
          </label>

          <button
            onClick={() => handleRender(storyboard.fps)}
            disabled={!!busy}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-sky-500/30 disabled:opacity-50"
          >
            <Film className="w-3.5 h-3.5" /> 一键导出 {storyboard.fps}fps 成片
          </button>
        </div>
      </div>

      {busy && (
        <div className="rounded-xl bg-sky-500/15 border border-sky-400/30 px-4 py-3 text-sm text-sky-200 flex items-center gap-3 animate-pulse">
          <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
          <span>{busy}</span>
        </div>
      )}

      {/* 双栏主工作区：左侧可视化分镜卡片 + 右侧实时 Remotion Player 预览 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 左侧分镜列表与编辑器 */}
        <div className="lg:col-span-7 space-y-4">
          <div className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Layers className="w-4 h-4 text-sky-400" />
                可视化分镜时间轴 ({storyboard.scenes.length} 镜 · 总长 {totalSec.toFixed(1)}s)
              </div>
              <button
                onClick={addScene}
                className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> 新增镜头
              </button>
            </div>

            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {storyboard.scenes.map((sc, idx) => {
                const isSel = idx === selectedIdx;
                const blockMeta = MOTION_BLOCK_CATALOG.find((b) => b.id === sc.block);
                return (
                  <div
                    key={sc.id || idx}
                    onClick={() => setSelectedIdx(idx)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition ${
                      isSel
                        ? 'bg-sky-500/15 border-sky-400/60 shadow-md shadow-sky-500/10'
                        : 'bg-slate-900/60 border-white/5 hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 text-sky-300 font-mono text-[11px] font-bold">
                          {sc.startSec?.toFixed(1)}s · {sc.durationSec?.toFixed(1)}s
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 font-mono text-[11px] font-bold">
                          {blockMeta?.code} {blockMeta?.name}
                        </span>
                      </div>
                      <button
                        onClick={(ev) => {
                          ev.stopPropagation();
                          removeScene(idx);
                        }}
                        className="text-slate-500 hover:text-rose-400 p-1"
                        title="删除镜头"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-sm font-bold text-white truncate">{sc.title}</div>
                    <div className="text-xs text-slate-400 line-clamp-1 mt-0.5">{sc.narration}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 当前选中镜头属性精细编辑 */}
          {activeScene && (
            <div className="glass-panel rounded-2xl p-4 space-y-3">
              <div className="text-xs font-mono font-bold text-sky-400 uppercase tracking-wider">
                编辑第 {selectedIdx + 1} 镜 · A/B 双层槽位配置
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">动效积木组件 (IP01-IP16)</label>
                  <select
                    value={activeScene.block}
                    onChange={(e) => updateScene(selectedIdx, { block: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white"
                  >
                    {MOTION_BLOCK_CATALOG.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} · {b.name} ({b.category})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">单镜明暗交替主题</label>
                  <select
                    value={activeScene.themeOverride || ''}
                    onChange={(e) =>
                      updateScene(selectedIdx, { themeOverride: e.target.value ? (e.target.value as ThemeId) : undefined })
                    }
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white"
                  >
                    <option value="">跟随全片默认主题</option>
                    {Object.values(STUDIO_THEMES).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">时长 (秒)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1.5"
                    max="15"
                    value={activeScene.durationSec}
                    onChange={(e) => updateScene(selectedIdx, { durationSec: parseFloat(e.target.value) || 4 })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">画面大字主标题</label>
                  <input
                    value={activeScene.title}
                    onChange={(e) => updateScene(selectedIdx, { title: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">副标题 / 补充金句</label>
                  <input
                    value={activeScene.subtitle || ''}
                    onChange={(e) => updateScene(selectedIdx, { subtitle: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">本镜口播解说词（自动发音清洗 + 配音 + 动态字幕）</label>
                <textarea
                  rows={2}
                  value={activeScene.narration}
                  onChange={(e) => updateScene(selectedIdx, { narration: e.target.value })}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white leading-relaxed"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">卡片要点 / 指标项（每行一条，支持「指标 | 说明」）</label>
                <textarea
                  rows={3}
                  value={(activeScene.bullets || []).join('\n')}
                  onChange={(e) =>
                    updateScene(selectedIdx, {
                      bullets: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono"
                />
              </div>
            </div>
          )}
        </div>

        {/* 右侧：所见即所得 Remotion 实时 60fps 播放器 + QA 体检面板 */}
        <div className="lg:col-span-5 space-y-4">
          <div className="glass-panel rounded-2xl p-4 flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3">
              <span className="text-xs font-mono font-bold text-cyan-400">
                ● LIVE PREVIEW · {preset.width}×{preset.height} @ {storyboard.fps}fps
              </span>
              <span className="text-[11px] text-slate-400">{preset.platforms}</span>
            </div>

            <div
              className="rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-black flex items-center justify-center"
              style={{
                width: storyboard.aspect === '16:9' ? '100%' : storyboard.aspect === '1:1' ? 360 : 295,
                aspectRatio: `${preset.width} / ${preset.height}`,
              }}
            >
              <Player
                component={VideoComposition}
                inputProps={{ storyboard }}
                durationInFrames={durationInFrames}
                compositionWidth={preset.width}
                compositionHeight={preset.height}
                fps={storyboard.fps || 60}
                controls
                loop
                style={{ width: '100%', height: '100%' }}
              />
            </div>

            {renderedUrl && (
              <div className="w-full mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30 flex items-center justify-between">
                <div className="text-xs text-emerald-300 font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> 最新高清 MP4 已导出就绪
                </div>
                <a
                  href={renderedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> 下载/播放
                </a>
              </div>
            )}
          </div>

          {/* Auto-QA 全面质检面板 */}
          {qaReport && (
            <div className="glass-panel rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> Auto-QA 全面质检报告
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-xs font-black">
                  {qaReport.score} 分 · {qaReport.grade}
                </span>
              </div>
              <div className="space-y-1.5">
                {(qaReport.checks || []).map((c: any) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-900/70"
                  >
                    <span className="text-slate-300 font-medium">{c.name}</span>
                    <span
                      className={
                        c.status === 'pass'
                          ? 'text-emerald-400 font-mono'
                          : c.status === 'warn'
                            ? 'text-amber-400 font-mono'
                            : 'text-rose-400 font-mono'
                      }
                    >
                      {c.status.toUpperCase()} · {c.detail}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
