import React, { useState } from 'react';
import { Thumbnail } from '@remotion/player';
import {
  ASPECT_PRESETS,
  AspectRatioKey,
  CoverConfig,
  CoverRenderer,
  CoverTemplateId,
  DEFAULT_COVER_CONFIG,
  STUDIO_THEMES,
  ThemeId,
} from '@ipanstudio/remotion-engine';
import { Download, Image as ImageIcon, Sparkles } from 'lucide-react';
import { api } from '../lib/api';

const COVER_TEMPLATES: Array<{ id: CoverTemplateId; name: string; desc: string }> = [
  { id: 'C01_ImpactBold', name: 'C01 粗体撞色冲击', desc: '抖音/B站高点击爆款大字' },
  { id: 'C02_AppleEditorial', name: 'C02 苹果极简杂志', desc: '高级感留白 + 底部焦线' },
  { id: 'C03_CyberHud', name: 'C03 赛博数据评测', desc: '极客科技感 HUD 指标' },
  { id: 'C04_VersusConflict', name: 'C04 冲突对决 VS', desc: '双色斜切 + 巨大 VS 徽章' },
  { id: 'C05_HeadlinePoster', name: 'C05 悬念大字报', desc: '倾斜大字 + 荧光贴纸印章' },
  { id: 'C06_SeriesColumn', name: 'C06 系列专栏统一', desc: '主页九宫格超整齐品牌带' },
];

export const CoverStudioView: React.FC<{
  projectId: string;
  initialConfig?: CoverConfig;
  onNotify: (msg: string) => void;
}> = ({ projectId, initialConfig, onNotify }) => {
  const normalizeAvatar = (u?: string) => {
    if (!u) return '/static/brand/ip_bust.png';
    if (u.startsWith('/brand/')) return `/static${u}`;
    return u;
  };
  const [config, setConfig] = useState<CoverConfig>({
    ...DEFAULT_COVER_CONFIG,
    ...(initialConfig || {}),
    avatarUrl: normalizeAvatar(initialConfig?.avatarUrl),
  });
  const [busy, setBusy] = useState(false);
  const [exported, setExported] = useState<Array<{ aspect: string; url: string }>>([]);

  const preset = ASPECT_PRESETS[config.aspect] || ASPECT_PRESETS['16:9'];
  const previewScale = config.aspect === '16:9' ? 0.34 : config.aspect === '3:4' ? 0.34 : config.aspect === '9:16' ? 0.28 : 0.42;

  const handleExport = async (aspects: string[]) => {
    setBusy(true);
    try {
      const res = await api.renderCover(projectId, config, aspects);
      setExported(res.covers || []);
      onNotify(`🎨 已渲染导出 ${res.covers?.length || 0} 张高清 2K 大字艺术封面！`);
    } catch (e: any) {
      onNotify(`❌ 封面渲染失败: ${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* 左侧控制台 */}
      <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-base font-bold text-white">
          <ImageIcon className="w-5 h-5 text-amber-400" />
          大字艺术封面工厂 · 统一品牌风格
        </div>

        {/* 模板选择 */}
        <div>
          <label className="text-xs text-slate-400 block mb-2">选择爆款封面模板 (6 套统一品牌风格)</label>
          <div className="grid grid-cols-2 gap-2">
            {COVER_TEMPLATES.map((t) => (
              <button
                key={t.id}
                onClick={() => setConfig({ ...config, template: t.id })}
                className={`text-left p-2.5 rounded-xl border transition ${
                  config.template === t.id
                    ? 'bg-sky-500/20 border-sky-400 text-white'
                    : 'bg-slate-900/70 border-white/5 text-slate-300 hover:border-white/15'
                }`}
              >
                <div className="text-xs font-bold">{t.name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{t.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* 画幅与配色 */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-slate-400 block mb-1">预览画幅</label>
            <div className="flex gap-1 bg-slate-900 rounded-xl p-1 border border-white/10">
              {(['16:9', '3:4', '9:16', '1:1'] as AspectRatioKey[]).map((a) => (
                <button
                  key={a}
                  onClick={() => setConfig({ ...config, aspect: a })}
                  className={`flex-1 py-1 rounded-lg text-[11px] font-mono font-bold ${
                    config.aspect === a ? 'bg-amber-400 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">品牌主题配色</label>
            <select
              value={config.theme}
              onChange={(e) => setConfig({ ...config, theme: e.target.value as ThemeId })}
              className="w-full bg-slate-900 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white"
            >
              {Object.values(STUDIO_THEMES).map((th) => (
                <option key={th.id} value={th.id}>
                  {th.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 大字文案编辑 */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-slate-400 block mb-1">期号徽章</label>
            <input
              value={config.episodeTag}
              onChange={(e) => setConfig({ ...config, episodeTag: e.target.value })}
              className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">顶部小角标</label>
            <input
              value={config.badge}
              onChange={(e) => setConfig({ ...config, badge: e.target.value })}
              className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-slate-400 block mb-1">主标题第 1 行</label>
          <input
            value={config.headlineTop}
            onChange={(e) => setConfig({ ...config, headlineTop: e.target.value })}
            className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-sm font-bold text-white"
          />
        </div>
        <div>
          <label className="text-xs text-amber-300 block mb-1">超大撞色焦点词（视觉核心爆点）</label>
          <input
            value={config.headlineFocus}
            onChange={(e) => setConfig({ ...config, headlineFocus: e.target.value })}
            className="w-full bg-slate-900 border border-amber-400/40 rounded-xl px-3 py-2 text-sm font-black text-amber-300"
          />
        </div>
        <div>
          <label className="text-xs text-slate-400 block mb-1">第 3 行副标冲击</label>
          <input
            value={config.headlineBottom}
            onChange={(e) => setConfig({ ...config, headlineBottom: e.target.value })}
            className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={config.showAvatar}
              onChange={(e) => setConfig({ ...config, showAvatar: e.target.checked })}
              className="accent-sky-400"
            />
            叠放 3D 卡通 IP 破框立绘
          </label>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            缩放
            <input
              type="range"
              min="0.7"
              max="1.25"
              step="0.05"
              value={config.avatarScale ?? 1}
              onChange={(e) => setConfig({ ...config, avatarScale: parseFloat(e.target.value) })}
              className="w-24 accent-sky-400"
            />
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          <button
            onClick={() => handleExport([config.aspect])}
            disabled={busy}
            className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white disabled:opacity-50"
          >
            导出当前 {config.aspect} PNG
          </button>
          <button
            onClick={() => handleExport(['16:9', '3:4', '9:16'])}
            disabled={busy}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/25 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" /> 一键导出全平台三端 2K 封面
          </button>
        </div>
      </div>

      {/* 右侧实时大字封面画布 */}
      <div className="lg:col-span-7 glass-panel rounded-2xl p-5 flex flex-col items-center justify-center space-y-4">
        <div className="w-full flex items-center justify-between text-xs text-slate-400 font-mono">
          <span>LIVE 2K TYPOGRAPHY CANVAS · {preset.width}×{preset.height}</span>
          <span>零乱码矢量级中文字体渲染</span>
        </div>

        <div
          className="rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-black relative"
          style={{
            width: Math.round(preset.width * previewScale),
            height: Math.round(preset.height * previewScale),
          }}
        >
          <Thumbnail
            component={CoverRenderer}
            compositionWidth={preset.width}
            compositionHeight={preset.height}
            frameToDisplay={0}
            durationInFrames={1}
            fps={30}
            inputProps={{ config }}
            style={{ width: '100%', height: '100%' }}
          />
        </div>

        {exported.length > 0 && (
          <div className="w-full pt-3 border-t border-white/10">
            <div className="text-xs font-bold text-emerald-400 mb-2">已导出高清封面：</div>
            <div className="flex flex-wrap gap-2">
              {exported.map((c, i) => (
                <a
                  key={i}
                  href={c.url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> {c.aspect} 高清 PNG
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
