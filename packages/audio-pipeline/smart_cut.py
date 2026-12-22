#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 智能口播去气口 + 智能录屏自动抽帧聚焦管线
- 融合 Cut Video Skill / auto-editor：一键消除口播静音、死气口、拖沓停顿，节奏拉满
- 融合视频 1 智能录屏管线：FFmpeg 抽帧识图，计算每段有效操作的焦点坐标 (focusX, focusY) 供 Remotion 自动局部放大聚焦
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Dict, List

import numpy as np
from PIL import Image

from audio_post import get_audio_duration


def cut_silence_auto_editor(
    input_path: str,
    output_path: str,
    margin: str = "0.12sec",
    threshold: float = 0.04,
) -> Dict:
    """使用 auto-editor 智能裁剪口播静音气口（自动回退到 FFmpeg silenceremove）"""
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    before_dur = get_audio_duration(input_path)
    ae_exe = Path(sys.executable).parent / "auto-editor.exe"
    if not ae_exe.exists():
        ae_exe = Path(shutil.which("auto-editor") or "auto-editor")

    method = "auto-editor"
    cmd = [
        str(ae_exe),
        input_path,
        "--edit",
        f"audio:threshold={threshold}",
        "--margin",
        margin,
        "--output",
        output_path,
        "--no-open",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="ignore")
    if res.returncode != 0 or not Path(output_path).exists():
        # Fallback to FFmpeg silenceremove (safe for audio-only or simple clips)
        method = "ffmpeg-silenceremove"
        ff = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-v",
                "error",
                "-i",
                input_path,
                "-af",
                "silenceremove=stop_periods=-1:stop_duration=0.35:stop_threshold=-38dB",
                output_path,
            ],
            capture_output=True,
            text=True,
        )
        if ff.returncode != 0:
            raise RuntimeError(f"去气口剪辑失败: {res.stderr[-300:]} | {ff.stderr[-300:]}")

    after_dur = get_audio_duration(output_path)
    saved = max(0.0, before_dur - after_dur)
    return {
        "method": method,
        "input": input_path,
        "output": output_path,
        "before_duration_sec": before_dur,
        "after_duration_sec": after_dur,
        "saved_sec": round(saved, 2),
        "compression_ratio": round(saved / max(0.01, before_dur), 3),
    }


def analyze_screen_recording(video_path: str, out_dir: str, sample_fps: float = 1.0, max_highlights: int = 5) -> Dict:
    """
    智能录屏管线（视频 1 同款理念）：
    1. FFmpeg 按 sample_fps 抽帧
    2. 逐帧计算帧间绝对差异热力图，定位操作最活跃的时刻与视觉变化重心 (focusX, focusY)
    3. 自动产出局部缩放聚焦关键帧配置，可直接绑定到 Remotion IP10_ScreenFocus 积木
    """
    out = Path(out_dir)
    frames_dir = out / "frames"
    frames_dir.mkdir(parents=True, exist_ok=True)

    # 抽低分辨率帧用于极速运动热区计算
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-v",
            "error",
            "-i",
            video_path,
            "-vf",
            f"fps={sample_fps},scale=320:-2",
            str(frames_dir / "f_%04d.jpg"),
        ],
        check=True,
    )

    frame_files = sorted(frames_dir.glob("f_*.jpg"))
    if len(frame_files) < 2:
        return {"video": video_path, "highlights": []}

    prev = np.asarray(Image.open(frame_files[0]).convert("L"), dtype=np.float32)
    h, w = prev.shape
    scored: List[Dict] = []

    for idx in range(1, len(frame_files)):
        cur = np.asarray(Image.open(frame_files[idx]).convert("L"), dtype=np.float32)
        diff = np.abs(cur - prev)
        activity = float(np.mean(diff))
        # 计算变化重心坐标 (0..1)
        mask = diff > max(18.0, float(np.percentile(diff, 92)))
        if np.any(mask):
            ys, xs = np.where(mask)
            fx = float(np.mean(xs)) / max(1, w)
            fy = float(np.mean(ys)) / max(1, h)
        else:
            fx, fy = 0.5, 0.5
        scored.append(
            {
                "time_sec": round(idx / sample_fps, 2),
                "activity": round(activity, 2),
                "focusX": round(min(0.82, max(0.18, fx)), 3),
                "focusY": round(min(0.82, max(0.18, fy)), 3),
                "zoom": round(min(1.85, 1.35 + min(0.45, activity / 45.0)), 2),
                "frame_preview": str(frame_files[idx]),
            }
        )
        prev = cur

    # 选出时间上分散的 Top-K 高亮操作点（至少相隔 3 秒）
    highlights: List[Dict] = []
    for item in sorted(scored, key=lambda x: x["activity"], reverse=True):
        if all(abs(item["time_sec"] - h_item["time_sec"]) >= 3.0 for h_item in highlights):
            highlights.append(item)
        if len(highlights) >= max_highlights:
            break
    highlights.sort(key=lambda x: x["time_sec"])

    report = {
        "video": video_path,
        "duration_sec": get_audio_duration(video_path),
        "sampled_frames": len(frame_files),
        "highlights": highlights,
    }
    report_path = out / "screen_focus.json"
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    return report


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 智能去气口与录屏聚焦分析")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_cut = sub.add_parser("cut-silence", help="自动剪掉口播静音与死气口")
    p_cut.add_argument("--input", required=True)
    p_cut.add_argument("--output", required=True)
    p_cut.add_argument("--margin", default="0.12sec")
    p_cut.add_argument("--threshold", type=float, default=0.04)

    p_scr = sub.add_parser("analyze-screen", help="分析软件录屏并生成局部缩放聚焦点")
    p_scr.add_argument("--video", required=True)
    p_scr.add_argument("--out-dir", required=True)

    args = parser.parse_args()
    if args.cmd == "cut-silence":
        print(json.dumps(cut_silence_auto_editor(args.input, args.output, args.margin, args.threshold), ensure_ascii=False, indent=2))
    elif args.cmd == "analyze-screen":
        print(json.dumps(analyze_screen_recording(args.video, args.out_dir), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
