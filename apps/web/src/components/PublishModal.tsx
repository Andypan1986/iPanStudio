import React, { useState } from 'react';
import { Check, Copy, FolderOutput, Share2, Sparkles, X } from 'lucide-react';
import { api } from '../lib/api';

interface PublishModalProps {
  open: boolean;
  projectId: string;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type PlatformKey = 'douyin' | 'xiaohongshu' | 'bilibili' | 'channels';

const PLATFORMS: Array<{ key: PlatformKey; label: string; color: string }> = [
  { key: 'douyin', label: '抖音', color: 'text-sky-300 border-sky-400/50 bg-sky-500/15' },
  { key: 'xiaohongshu', label: '小红书', color: 'text-rose-300 border-rose-400/50 bg-rose-500/15' },
  { key: 'bilibili', label: 'B站', color: 'text-cyan-300 border-cyan-400/50 bg-cyan-500/15' },
  { key: 'channels', label: '微信视频号', color: 'text-emerald-300 border-emerald-400/50 bg-emerald-500/15' },
];

export const PublishModal: React.FC<PublishModalProps> = ({ open, projectId, onClose, onNotify }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [draftRes, setDraftRes] = useState<any>(null);
  const [kit, setKit] = useState<Record<PlatformKey, any> | null>(null);
  const [tab, setTab] = useState<PlatformKey>('douyin');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [syncJianying, setSyncJianying] = useState(true);

  if (!open) return null;

  const handleExportJianying = async () => {
    setBusy('正在打包视频轨 + 配音轨 + 微秒级对齐字幕轨为标准剪映草稿...');
    try {
      const res = await api.exportJianying(projectId, syncJianying);
      setDraftRes(res);
      onNotify(
        res.syncedToJianying
          ? `✅ 剪映草稿已直接同步到本机剪映草稿箱！重启剪映即可打开精修`
          : `✅ 剪映标准草稿包已生成：${res.draftName}`
      );
    } catch (e: any) {
      onNotify(`❌ 剪映草稿导出失败: ${e.message}`);
    } finally {
      setBusy(null);
    }
  };

  const handleGenPublishKit = async () => {
    setBusy('AI 运营总监正在生成抖音 / 小红书 / B站 / 视频号 4 平台爆款标题与话题...');
    try {
      const res = await api.generatePublishKit(projectId);
      setKit(res.kit);
      onNotify('✅ 4 平台高点击率发布文案包已生成，点击即可一键复制！');
    } catch (e: any) {
      onNotify(`❌ 文案生成失败: ${e.message}`);
    } finally {
      setBusy(null);
    }
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify('请手动选中复制');
    }
  };

  const activePack = kit?.[tab];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="glass-panel rounded-3xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden border border-sky-400/30 shadow-2xl">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Share2 className="w-4 h-4 text-sky-400" />
              剪映草稿联动 & 全平台爆款发布助手
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              无缝导出剪映专业版草稿二次精修，同步一键生成抖音 / 小红书 / B站 / 视频号发布文案
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {busy && (
            <div className="rounded-xl bg-sky-500/15 border border-sky-400/30 px-4 py-3 text-xs text-sky-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-400 animate-spin" />
              {busy}
            </div>
          )}

          {/* 板块 1：剪映专业版草稿导出 */}
          <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  <FolderOutput className="w-4 h-4 text-emerald-400" />
                  一键导出剪映专业版草稿包（含视频 / 配音 / 微秒级对齐字幕轨）
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  同时附带标准 `subtitles.srt` 与无损素材，兼容剪映、Premiere 与达芬奇
                </div>
              </div>
              <button
                onClick={handleExportJianying}
                disabled={!!busy}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black disabled:opacity-50"
              >
                导出剪映草稿
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={syncJianying}
                onChange={(e) => setSyncJianying(e.target.checked)}
                className="accent-emerald-400"
              />
              若本机已安装剪映专业版，自动复制到剪映草稿箱目录
            </label>
            {draftRes && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 p-3 text-xs text-emerald-200 space-y-1 font-mono break-all">
                <div>✅ 草稿名称：{draftRes.draftName}</div>
                <div>📂 本地路径：{draftRes.draftDir}</div>
                {draftRes.syncedToJianying && <div>🚀 已直连剪映草稿箱：{draftRes.syncedToJianying}</div>}
                <div>
                  🎬 轨道明细：视频轨 {draftRes.tracks?.video || 0} · 音频轨 {draftRes.tracks?.audio || 0} · 字幕轨{' '}
                  {draftRes.tracks?.subtitles || 0} 条
                </div>
              </div>
            )}
          </div>

          {/* 板块 2：4 平台发布文案包 */}
          <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  全平台爆款发布文案包（标题 + 正文 + 话题标签 + 置顶首评）
                </div>
                <div className="text-xs text-slate-400 mt-0.5">针对 4 大平台推荐算法定制差异化吸睛标题与互动话术</div>
              </div>
              <button
                onClick={handleGenPublishKit}
                disabled={!!busy}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:brightness-110 text-white text-xs font-black disabled:opacity-50"
              >
                {kit ? '重新生成 4 平台文案' : '✨ 一键生成 4 平台文案'}
              </button>
            </div>

            {kit && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((p) => (
                    <button
                      key={p.key}
                      onClick={() => setTab(p.key)}
                      className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold transition ${
                        tab === p.key ? p.color : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {activePack && (
                  <div className="space-y-2.5 bg-slate-950/70 rounded-2xl p-4 border border-white/10">
                    {[
                      { k: 'title', label: '爆款标题', val: activePack.title },
                      {
                        k: 'caption',
                        label: '正文 + 话题标签',
                        val: `${activePack.caption}\n\n${(activePack.hashtags || []).join(' ')}`,
                      },
                      { k: 'comment', label: '置顶互动首评', val: activePack.pinnedComment },
                    ].map((row) => (
                      <div key={row.k} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-mono text-slate-400">{row.label}</span>
                          <button
                            onClick={() => copyText(`${tab}_${row.k}`, row.val || '')}
                            className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] text-sky-300 flex items-center gap-1"
                          >
                            {copiedKey === `${tab}_${row.k}` ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" /> 已复制
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> 复制
                              </>
                            )}
                          </button>
                        </div>
                        <div className="text-xs text-slate-100 whitespace-pre-wrap bg-slate-900/90 rounded-xl p-2.5 border border-white/5 leading-relaxed">
                          {row.val}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
