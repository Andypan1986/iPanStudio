import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clapperboard,
  Copy,
  Download,
  FolderOpen,
  FolderOutput,
  Image as ImageIcon,
  Loader2,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../lib/api';

interface OneClickPipelineModalProps {
  jobId: string | null;
  onClose: () => void;
  onOpenEditor: (projectId: string) => void;
  onCompleted?: (job: any) => void;
}

type DeliveryTab = 'covers' | 'publish' | 'jianying';
type PlatformKey = 'douyin' | 'xiaohongshu' | 'bilibili' | 'channels';

const PLATFORMS: Array<{ key: PlatformKey; label: string }> = [
  { key: 'douyin', label: '抖音' },
  { key: 'xiaohongshu', label: '小红书' },
  { key: 'bilibili', label: 'B站' },
  { key: 'channels', label: '微信视频号' },
];

export const OneClickPipelineModal: React.FC<OneClickPipelineModalProps> = ({
  jobId,
  onClose,
  onOpenEditor,
  onCompleted,
}) => {
  const [job, setJob] = useState<any>(null);
  const [tab, setTab] = useState<DeliveryTab>('covers');
  const [platform, setPlatform] = useState<PlatformKey>('douyin');
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!jobId) {
      setJob(null);
      return;
    }
    let stopped = false;
    let notifiedDone = false;

    const poll = async () => {
      try {
        const res = await api.getJob(jobId);
        if (stopped) return;
        setJob(res.job);
        if (res.job.status === 'done' && !notifiedDone) {
          notifiedDone = true;
          onCompleted?.(res.job);
        }
        if (res.job.status === 'running') {
          setTimeout(poll, 1300);
        }
      } catch {
        if (!stopped) setTimeout(poll, 2000);
      }
    };
    poll();
    return () => {
      stopped = true;
    };
  }, [jobId]);

  if (!jobId) return null;

  const isRunning = !job || job.status === 'running';
  const isDone = job?.status === 'done';
  const isError = job?.status === 'error';

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1600);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[90vh] rounded-2xl bg-[#10131C] border border-white/10 shadow-2xl flex flex-col overflow-hidden">
        {/* 极简顶栏 */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-[#0B0D14]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isDone
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : isError
                    ? 'bg-rose-500/20 text-rose-400'
                    : 'bg-sky-500/20 text-sky-400'
              }`}
            >
              {isDone ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : isError ? (
                <AlertCircle className="w-5 h-5" />
              ) : (
                <Sparkles className="w-5 h-5 animate-pulse" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">
                {isDone
                  ? `一键全自动出片完成 · ${job.title || job.projectId}`
                  : isError
                    ? '全自动出片中断'
                    : `全自动出片流水线运行中 · ${job?.title || '正在初始化...'}`}
              </div>
              <div className="text-xs text-slate-400 font-mono">
                {isDone
                  ? '高清 MP4 成片 + 2K 双版封面 + Auto-QA 质检 + 4 平台文案 + 剪映草稿已全部备齐'
                  : isError
                    ? '请查看下方异常步骤说明'
                    : '100% 纯本地零费用 5 步自动串联（克隆配音 · Rhubarb 8音素口型 · 渲染 · 封面 · 文案）'}
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            title={isRunning ? '转入后台运行（任务不会中断）' : '关闭窗口'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 主体区域 */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* 顶部总进度 + 5步阶段条 */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-semibold">全自动工业级出片进度</span>
              <span className="font-mono font-bold text-sky-400">{job?.percent || 5}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/5 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  isError
                    ? 'bg-rose-500'
                    : isDone
                      ? 'bg-emerald-400'
                      : 'bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400'
                }`}
                style={{ width: `${job?.percent || 5}%` }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 pt-1">
              {(job?.steps || []).map((st: any) => (
                <div
                  key={st.id}
                  className={`rounded-xl p-3 border text-xs space-y-1.5 transition ${
                    st.status === 'done'
                      ? 'bg-emerald-500/10 border-emerald-400/30'
                      : st.status === 'running'
                        ? 'bg-sky-500/15 border-sky-400/50'
                        : st.status === 'error'
                          ? 'bg-rose-500/15 border-rose-400/50'
                          : 'bg-white/[0.02] border-white/5 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-white">
                    {st.status === 'done' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : st.status === 'running' ? (
                      <Loader2 className="w-3.5 h-3.5 text-sky-400 animate-spin shrink-0" />
                    ) : st.status === 'error' ? (
                      <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-slate-600 shrink-0 ml-0.5" />
                    )}
                    <span className="truncate">{st.label}</span>
                  </div>
                  {st.detail && <div className="text-[11px] text-slate-400 leading-snug line-clamp-2">{st.detail}</div>}
                </div>
              ))}
            </div>
          </div>

          {isError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-400/30 p-4 text-xs text-rose-200 font-mono whitespace-pre-wrap">
              ❌ {job?.error}
            </div>
          )}

          {/* 交付验收台：跑完后同屏展示全套成品！ */}
          {isDone && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-white/10">
              {/* 左栏：成片监视器 + QA 徽章 + 主下载 */}
              <div className="lg:col-span-5 space-y-3">
                <div className="rounded-2xl overflow-hidden bg-black border border-white/10 aspect-[9/16] max-h-[420px] mx-auto flex items-center justify-center">
                  {job.videoUrl ? (
                    <video src={job.videoUrl} controls className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-500">暂无视频预览</span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  {job.qaReport && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
                      <ShieldCheck className="w-4 h-4" />
                      Auto-QA {job.qaReport.score} 分 · {job.qaReport.grade}
                    </div>
                  )}
                  {job.videoUrl && (
                    <a
                      href={job.videoUrl}
                      download
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> 下载高清 MP4
                    </a>
                  )}
                </div>
              </div>

              {/* 右栏：2K封面 / 4平台文案 / 剪映草稿 */}
              <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 border-b border-white/10 pb-2.5">
                    {[
                      { id: 'covers', label: `2K 大字封面 (${job.covers?.length || 0})`, icon: ImageIcon },
                      { id: 'publish', label: '4 平台爆款文案', icon: Share2 },
                      { id: 'jianying', label: '剪映草稿包', icon: FolderOutput },
                    ].map((t) => {
                      const Icon = t.icon;
                      return (
                        <button
                          key={t.id}
                          onClick={() => setTab(t.id as DeliveryTab)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                            tab === t.id
                              ? 'bg-sky-500 text-slate-950'
                              : 'text-slate-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  {tab === 'covers' && (
                    <div className="grid grid-cols-2 gap-3">
                      {(job.covers || []).map((c: any, idx: number) => (
                        <div key={idx} className="rounded-xl bg-[#161A26] border border-white/10 p-2.5 space-y-2">
                          <img src={c.url} alt={c.aspect} className="w-full h-44 object-contain rounded-lg bg-black/50" />
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono text-sky-300 font-bold">{c.aspect} 2K 封面</span>
                            <a
                              href={c.url}
                              download
                              className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold"
                            >
                              保存 PNG
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {tab === 'publish' && job.publishKit && (
                    <div className="space-y-3">
                      <div className="flex gap-1.5">
                        {PLATFORMS.map((p) => (
                          <button
                            key={p.key}
                            onClick={() => setPlatform(p.key)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                              platform === p.key
                                ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                                : 'border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                      {job.publishKit[platform] && (
                        <div className="space-y-2 bg-[#161A26] rounded-xl p-3.5 border border-white/10 text-xs">
                          {[
                            { k: 't', label: '爆款标题', val: job.publishKit[platform].title },
                            {
                              k: 'c',
                              label: '正文 + 标签',
                              val: `${job.publishKit[platform].caption}\n\n${(job.publishKit[platform].hashtags || []).join(' ')}`,
                            },
                            { k: 'p', label: '置顶互动首评', val: job.publishKit[platform].pinnedComment },
                          ].map((row) => (
                            <div key={row.k} className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] text-slate-400">
                                <span>{row.label}</span>
                                <button
                                  onClick={() => copyText(`${platform}_${row.k}`, row.val || '')}
                                  className="text-sky-400 hover:text-sky-300 flex items-center gap-1"
                                >
                                  {copied === `${platform}_${row.k}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                  {copied === `${platform}_${row.k}` ? '已复制' : '复制'}
                                </button>
                              </div>
                              <div className="p-2 rounded-lg bg-black/30 text-slate-100 whitespace-pre-wrap leading-relaxed">
                                {row.val}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {tab === 'jianying' && (
                    <div className="rounded-xl bg-[#161A26] border border-white/10 p-4 text-xs space-y-2">
                      {job.jianyingDraft ? (
                        <>
                          <div className="text-emerald-400 font-bold">✅ 标准剪映专业版草稿包已自动生成</div>
                          <div className="font-mono text-slate-300 break-all bg-black/40 p-2.5 rounded-lg">
                            {job.jianyingDraft.draftDir}
                          </div>
                          <div className="text-slate-400">
                            包含视频轨 {job.jianyingDraft.tracks?.video || 0} · 配音轨 {job.jianyingDraft.tracks?.audio || 0} · 字幕轨{' '}
                            {job.jianyingDraft.tracks?.subtitles || 0} 条 + 标准 `subtitles.srt`，拖入剪映草稿目录即可二次精修。
                          </div>
                        </>
                      ) : (
                        <div className="text-slate-400">可在专业工作台「成品交付」中随时一键导出剪映草稿。</div>
                      )}
                    </div>
                  )}
                </div>

                {/* 底部衔接动作：打开文件夹 / 进入专业精剪台 */}
                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10">
                  {job.projectId && (
                    <button
                      onClick={() => api.openProjectFolder(job.projectId, 'renders').catch(() => {})}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-bold text-emerald-300 flex items-center gap-1.5"
                    >
                      <FolderOpen className="w-3.5 h-3.5" /> 打开成片文件夹
                    </button>
                  )}
                  <button
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300"
                  >
                    完成并关闭
                  </button>
                  {job.projectId && (
                    <button
                      onClick={() => onOpenEditor(job.projectId)}
                      className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black flex items-center gap-1.5"
                    >
                      <Clapperboard className="w-3.5 h-3.5" /> 进入工作台精剪 →
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
