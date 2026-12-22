import React, { useEffect, useState } from 'react';
import { Flame, Link2, RefreshCw, Sparkles, Wand2 } from 'lucide-react';
import { api } from '../lib/api';

export const ViralRadarView: React.FC<{
  onCreateProject: (topic: string, transcript?: string) => void;
  onNotify: (msg: string) => void;
}> = ({ onCreateProject, onNotify }) => {
  const [feed, setFeed] = useState<any>({ items: [], counts: { douyin: 0, bilibili: 0 } });
  const [formulas, setFormulas] = useState<any[]>([]);
  const [customUrl, setCustomUrl] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [selectedDistill, setSelectedDistill] = useState<any>(null);

  const load = async () => {
    try {
      const data = await api.viralFeed();
      setFeed(data.feed || { items: [] });
      setFormulas(data.formulas || []);
    } catch {}
  };

  useEffect(() => {
    load();
  }, []);

  const handleCollect = async () => {
    setBusy('正在实时抓取抖音热榜 + B站热门爆款...');
    try {
      await api.viralCollect(10);
      await load();
      onNotify('🔥 全网行业最新爆款抓取完成！');
    } catch (e: any) {
      onNotify(`❌ ${e.message}`);
    } finally {
      setBusy(null);
    }
  };

  const handleInspectUrl = async () => {
    if (!customUrl.trim()) return;
    setBusy('正在用 yt-dlp 抓取该链接元数据并自动拆解蒸馏...');
    try {
      const meta = await api.viralInspectUrl(customUrl.trim());
      const dist = await api.viralDistill({
        title: meta.data.title,
        transcript: meta.data.description || '',
        url: meta.data.link,
        platform: meta.data.platform,
      });
      setSelectedDistill(dist.data);
      await load();
      setCustomUrl('');
      onNotify('⚡ 爆款链接拆解并沉淀进公式库！');
    } catch (e: any) {
      onNotify(`❌ 解析失败: ${e.message}`);
    } finally {
      setBusy(null);
    }
  };

  const handleDistillItem = async (item: any) => {
    setBusy(`正在深度拆解蒸馏「${item.title}」的钩子、节奏与动效手法...`);
    try {
      const res = await api.viralDistill({
        title: item.title,
        url: item.link,
        platform: item.platform,
      });
      setSelectedDistill(res.data);
      await load();
      onNotify('✅ 已拆解蒸馏并自动沉淀至 Vault 爆款公式库！');
    } catch (e: any) {
      onNotify(`❌ ${e.message}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* 顶部雷达控制栏 */}
      <div className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Flame className="w-5 h-5 text-rose-500" />
            全网爆款雷达 & 自动拆解蒸馏飞轮
          </div>
          <p className="text-xs text-slate-400 mt-1">
            自动收集抖音热榜 / B站科技热门 / 任意视频链接，拆解出前3秒钩子、节奏、动效积木与封面公式并永久沉淀。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 gap-2">
            <Link2 className="w-4 h-4 text-slate-400" />
            <input
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="粘贴 B站 / YouTube / 抖音视频链接..."
              className="bg-transparent text-xs text-white w-64 focus:outline-none"
            />
            <button
              onClick={handleInspectUrl}
              disabled={!!busy}
              className="px-2.5 py-1 rounded-lg bg-sky-500 text-slate-950 text-xs font-bold"
            >
              抓取拆解
            </button>
          </div>
          <button
            onClick={handleCollect}
            disabled={!!busy}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white text-xs font-black flex items-center gap-1.5 shadow-lg shadow-rose-500/25"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> 一键抓取全网实时爆款
          </button>
        </div>
      </div>

      {busy && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
          <Sparkles className="w-4 h-4 animate-pulse" /> {busy}
        </div>
      )}

      {/* 拆解蒸馏结果预览卡 */}
      {selectedDistill && (
        <div className="glass-panel rounded-2xl p-5 border-sky-400/40 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-mono text-sky-400 uppercase">DISTILLED VIRAL FORMULA</span>
              <h3 className="text-base font-black text-white mt-0.5">
                {selectedDistill.distilled?.formula_name} · 原题《{selectedDistill.source_title}》
              </h3>
            </div>
            <button
              onClick={() => onCreateProject(selectedDistill.source_title)}
              className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black flex items-center gap-1.5"
            >
              <Wand2 className="w-3.5 h-3.5" /> 一键套用此配方开新片
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-900/80">
              <div className="text-amber-300 font-bold mb-1">黄金 3 秒钩子模板</div>
              <div className="text-slate-200 leading-relaxed">{selectedDistill.distilled?.hook_template}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/80">
              <div className="text-emerald-300 font-bold mb-1">推荐动效积木组合</div>
              <div className="flex flex-wrap gap-1 mt-1">
                {(selectedDistill.distilled?.recommended_blocks || []).map((b: string) => (
                  <span key={b} className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono text-[11px]">
                    {b.split('_')[0]}
                  </span>
                ))}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/80">
              <div className="text-sky-300 font-bold mb-1">提炼出的爆款手法</div>
              <ul className="space-y-1 text-slate-300 list-disc pl-4">
                {(selectedDistill.distilled?.skills_extracted || []).slice(0, 2).map((s: string, i: number) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 双栏：实时爆款榜 + 已蒸馏爆款公式库 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-white">全网实时高热爆款 ({feed.items?.length || 0} 条)</span>
            <span className="text-[11px] font-mono text-slate-400">
              抖音 {feed.counts?.douyin || 0} · B站 {feed.counts?.bilibili || 0}
            </span>
          </div>
          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {(feed.items || []).map((item: any) => (
              <div key={item.id} className="glass-card rounded-xl p-3.5 flex items-start justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 text-[11px] font-bold">
                      {item.platform_label}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 font-mono text-[11px] font-bold">
                      爆款分 {item.viral_score}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {item.author} · {item.views} 播放
                    </span>
                  </div>
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-sm font-bold text-white hover:text-sky-400 truncate"
                  >
                    {item.title}
                  </a>
                  <div className="text-[11px] text-slate-400">{item.hook_tip}</div>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <button
                    onClick={() => handleDistillItem(item)}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-[11px] font-bold"
                  >
                    拆解蒸馏
                  </button>
                  <button
                    onClick={() => onCreateProject(item.title)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold"
                  >
                    直接复刻
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 glass-panel rounded-2xl p-4 space-y-3">
          <div className="text-sm font-bold text-white">已蒸馏沉淀的爆款公式库 ({formulas.length})</div>
          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {formulas.map((f: any) => (
              <div
                key={f.id}
                onClick={() => setSelectedDistill(f)}
                className="glass-card rounded-xl p-3.5 cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-sky-300">{f.distilled?.formula_name}</span>
                  <span className="text-[10px] font-mono text-slate-400">{f.source_platform}</span>
                </div>
                <div className="text-xs text-white font-semibold line-clamp-1">{f.source_title}</div>
                <div className="text-[11px] text-slate-400 line-clamp-2">{f.distilled?.hook_template}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
