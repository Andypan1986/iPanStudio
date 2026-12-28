#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 纯本地零费用长视频高能自动切片引擎 (Offline AutoClip)
完全不依赖任何云端收费 API：
  1. auto-clip:    离线 faster-whisper 提取全片时间轴字幕 → 按完整语义停顿边界聚合候选段落 →
                   综合高能关键词、信息密度、节奏紧凑度自动打分甄选 Top N 爆款高能切片；
  2. extract-clip: 用本地 FFmpeg 按起止时间精准裁剪高能片段输出高清 MP4。
"""
import argparse
import json
import re
import subprocess
from pathlib import Path
from typing import Dict, List

REPO_ROOT = Path(__file__).resolve().parents[2]

HIGHLIGHT_KEYWORDS = [
    "一键", "免费", "开源", "核心", "关键", "秘诀", "爆款", "直接", "实测", "对比",
    "千万别", "踩坑", "避坑", "降维打击", "提速", "翻倍", "全自动", "最关键", "第一步",
    "总结", "干货", "神器", "震撼", "省掉", "零成本", "精准", "克隆",
]


def _score_segment(text: str, dur: float) -> tuple[int, str]:
    """纯本地高能语段打分器：结合信息密度、数字量化证据与爆款触发词"""
    score = 72
    reasons: List[str] = []

    hit_kws = [k for k in HIGHLIGHT_KEYWORDS if k in text]
    if hit_kws:
        score += min(16, len(hit_kws) * 5)
        reasons.append(f"命中高能词「{'/'.join(hit_kws[:2])}」")

    if re.search(r"\d+(?:\.\d+)?\s*(?:%|倍|秒|分钟|帧|万|元|步|款|大|个)", text):
        score += 7
        reasons.append("含清晰量化数字")

    chars_per_sec = len(text) / max(1.0, dur)
    if 3.2 <= chars_per_sec <= 6.5:
        score += 5
        reasons.append("语速紧凑干货密集")

    if 15.0 <= dur <= 45.0:
        score += 4

    final_score = min(98, max(70, score))
    reason_str = " · ".join(reasons) if reasons else "语段起止完整，适合直接转竖屏快节奏成片"
    return final_score, reason_str


def analyze_long_video_highlights(input_path: str, work_dir: str, max_clips: int = 4) -> Dict:
    """纯本地离线提取长视频字幕并按完整语句停顿边界自动挑选 Top N 高能爆款切片"""
    from subtitle_engine import transcribe_media

    wdir = Path(work_dir)
    wdir.mkdir(parents=True, exist_ok=True)
    sub_json = str(wdir / "full_subtitles.json")
    sub_srt = str(wdir / "full_subtitles.srt")

    asr = transcribe_media(input_path, sub_json, sub_srt, model_size="tiny", language="zh")
    captions = json.loads(Path(sub_json).read_text(encoding="utf-8"))
    total_dur = float(asr.get("duration_sec", 0) or 0)

    if not captions:
        return {
            "ok": True,
            "engine": "local-offline",
            "duration_sec": total_dur,
            "caption_count": 0,
            "clips": [
                {
                    "id": "clip_1",
                    "title": "开场精华片段",
                    "startSec": 0.0,
                    "endSec": round(min(30.0, max(5.0, total_dur)), 2),
                    "durationSec": round(min(30.0, max(5.0, total_dur)), 2),
                    "score": 82,
                    "reason": "未检测到明显人声字幕，已默认截取前段高光画面。",
                    "hook": "高能画面精华直出",
                }
            ],
        }

    # 按自然停顿边界（不拦腰截断任何一句字幕）将长视频划分为若干完整候选切片（目标 18~38s/段）
    target_len = min(36.0, max(16.0, total_dur / max(1, min(max_clips + 1, int(total_dur // 22) + 1))))
    buckets: List[List[Dict]] = []
    cur_bucket: List[Dict] = []

    for cap in captions:
        if not cur_bucket:
            cur_bucket.append(cap)
            continue
        seg_dur = float(cap["end"]) - float(cur_bucket[0]["start"])
        gap = float(cap["start"]) - float(cur_bucket[-1]["end"])
        if (seg_dur >= target_len and gap >= 0.25) or seg_dur >= target_len + 8.0:
            buckets.append(cur_bucket)
            cur_bucket = [cap]
        else:
            cur_bucket.append(cap)
    if cur_bucket:
        if buckets and (float(cur_bucket[-1]["end"]) - float(cur_bucket[0]["start"])) < 6.0:
            buckets[-1].extend(cur_bucket)
        else:
            buckets.append(cur_bucket)

    clips: List[Dict] = []
    for idx, b in enumerate(buckets, 1):
        st = max(0.0, float(b[0]["start"]) - 0.15)
        ed = min(total_dur, float(b[-1]["end"]) + 0.25)
        dur = max(1.0, ed - st)
        joined = "，".join([x["text"] for x in b])
        score, reason = _score_segment(joined, dur)
        # 挑段内最有冲击力的一句当标题与开场钩子
        best_line = max(b, key=lambda x: _score_segment(x["text"], 3.0)[0])["text"]
        clips.append(
            {
                "id": f"clip_{idx}",
                "title": best_line[:16] or f"高能精选片段 #{idx}",
                "startSec": round(st, 2),
                "endSec": round(ed, 2),
                "durationSec": round(dur, 2),
                "score": score,
                "hook": b[0]["text"],
                "reason": reason,
            }
        )

    clips.sort(key=lambda x: x["score"], reverse=True)
    clips = clips[:max_clips]
    clips.sort(key=lambda x: x["startSec"])

    return {
        "ok": True,
        "engine": "local-offline",
        "input": input_path,
        "duration_sec": total_dur,
        "caption_count": len(captions),
        "clips": clips,
    }


def extract_video_clip(input_path: str, output_path: str, start_sec: float, end_sec: float) -> Dict:
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    dur = max(1.0, float(end_sec) - float(start_sec))
    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-v",
        "error",
        "-ss",
        f"{max(0.0, start_sec):.3f}",
        "-i",
        input_path,
        "-t",
        f"{dur:.3f}",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "20",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        str(out),
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if res.returncode != 0:
        raise RuntimeError(res.stderr.decode("utf-8", errors="ignore"))
    return {"ok": True, "output": str(out), "startSec": start_sec, "endSec": end_sec, "durationSec": round(dur, 2)}


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 纯本地零费用长视频高能自动切片引擎")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p3 = sub.add_parser("auto-clip")
    p3.add_argument("--input", required=True)
    p3.add_argument("--work-dir", required=True)
    p3.add_argument("--max-clips", type=int, default=4)

    p4 = sub.add_parser("extract-clip")
    p4.add_argument("--input", required=True)
    p4.add_argument("--output", required=True)
    p4.add_argument("--start", type=float, required=True)
    p4.add_argument("--end", type=float, required=True)

    args = parser.parse_args()
    if args.cmd == "auto-clip":
        out = analyze_long_video_highlights(args.input, args.work_dir, args.max_clips)
    else:
        out = extract_video_clip(args.input, args.output, args.start, args.end)
    print(json.dumps(out, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
