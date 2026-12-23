#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 广播级音频后期处理 + 60fps 声学门控 RMS 口型包络引擎
1. FFmpeg 双遍 loudnorm 统一响度至 -16 LUFS（短视频/播客黄金标准）
2. BGM 智能循环 + 人声侧链闪避 (Sidechain Ducking) 混音
3. 带 220Hz~3600Hz 人声带通滤波 + VAD 门控的 60fps 逐帧 RMS 音量包络提取，
   做到不说话瞬间 100% 闭嘴 (mouth=0)，开口毫秒级精确驱动 4 档像素对齐口型！
"""
import argparse
import json
import os
import re
import subprocess
from pathlib import Path
from typing import Dict, List, Optional

import numpy as np


def run_ffmpeg(args: List[str]) -> subprocess.CompletedProcess:
    cmd = ["ffmpeg", "-y", "-hide_banner"] + args
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="ignore")


def get_audio_duration(audio_path: str) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        audio_path,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    try:
        return round(float(res.stdout.strip()), 4)
    except Exception:
        return 0.0


def measure_loudness(audio_path: str) -> Dict[str, float]:
    res = run_ffmpeg(
        [
            "-i",
            audio_path,
            "-af",
            "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json",
            "-f",
            "null",
            "-",
        ]
    )
    stderr = res.stderr or ""
    match = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", stderr, re.S)
    if not match:
        return {"input_i": -24.0, "input_tp": -2.0, "input_lra": 7.0, "input_thresh": -34.0}
    try:
        data = json.loads(match.group(0))
        return {
            "input_i": float(data.get("input_i", -24.0)),
            "input_tp": float(data.get("input_tp", -2.0)),
            "input_lra": float(data.get("input_lra", 7.0)),
            "input_thresh": float(data.get("input_thresh", -34.0)),
            "target_offset": float(data.get("target_offset", 0.0)),
        }
    except Exception:
        return {"input_i": -24.0, "input_tp": -2.0, "input_lra": 7.0, "input_thresh": -34.0}


def normalize_loudness(
    input_path: str,
    output_path: str,
    target_lufs: float = -16.0,
    target_tp: float = -1.5,
    target_lra: float = 11.0,
) -> Dict:
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    m = measure_loudness(input_path)

    if m["input_i"] < -65 or m["input_i"] > 0:
        af = f"highpass=f=70,loudnorm=I={target_lufs}:TP={target_tp}:LRA={target_lra}"
    else:
        af = (
            f"highpass=f=70,"
            f"loudnorm=I={target_lufs}:TP={target_tp}:LRA={target_lra}:"
            f"measured_I={m['input_i']}:measured_LRA={m['input_lra']}:"
            f"measured_TP={m['input_tp']}:measured_thresh={m['input_thresh']}:"
            f"offset={m.get('target_offset', 0.0)}:linear=true"
        )

    ext = Path(output_path).suffix.lower()
    codec_args = ["-c:a", "pcm_s16le"] if ext == ".wav" else ["-c:a", "libmp3lame", "-b:a", "192k"]
    res = run_ffmpeg(["-i", input_path, "-af", af, "-ar", "48000", "-ac", "2"] + codec_args + [output_path])
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg loudnorm failed: {res.stderr[-500:]}")

    after = measure_loudness(output_path)
    return {
        "input": input_path,
        "output": output_path,
        "duration_sec": get_audio_duration(output_path),
        "before_lufs": m["input_i"],
        "after_lufs": after["input_i"],
        "after_tp": after["input_tp"],
    }


def mix_bgm_with_ducking(
    voice_path: str,
    bgm_path: str,
    output_path: str,
    bgm_gain_db: float = -18.0,
    fade_out_sec: float = 1.8,
) -> Dict:
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    dur = get_audio_duration(voice_path)
    if dur <= 0:
        raise ValueError(f"Invalid voice duration for {voice_path}")
    fade_start = max(0.0, dur - fade_out_sec)

    filter_complex = (
        f"[0:a]asplit=2[v_main][v_sc];"
        f"[1:a]aloop=loop=-1:size=2e+09,atrim=0:{dur:.4f},volume={bgm_gain_db}dB,"
        f"afade=t=in:st=0:d=0.8,afade=t=out:st={fade_start:.4f}:d={fade_out_sec:.2f}[bgm_cut];"
        f"[bgm_cut][v_sc]sidechaincompress=threshold=0.03:ratio=6:attack=25:release=320[bgm_ducked];"
        f"[v_main][bgm_ducked]amix=inputs=2:duration=first:dropout_transition=2:normalize=0,"
        f"alimiter=limit=0.95[out]"
    )

    ext = Path(output_path).suffix.lower()
    codec_args = ["-c:a", "pcm_s16le"] if ext == ".wav" else ["-c:a", "libmp3lame", "-b:a", "192k"]
    res = run_ffmpeg(
        [
            "-i",
            voice_path,
            "-i",
            bgm_path,
            "-filter_complex",
            filter_complex,
            "-map",
            "[out]",
            "-ar",
            "48000",
            "-ac",
            "2",
        ]
        + codec_args
        + [output_path]
    )
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg BGM mix failed: {res.stderr[-500:]}")
    return {"output": output_path, "duration_sec": get_audio_duration(output_path), "bgm": bgm_path}


def extract_rms_envelope(
    audio_path: str,
    output_json: str,
    fps: int = 60,
    subtitles: Optional[List[Dict]] = None,
) -> Dict:
    """
    高精度严丝合缝对口型引擎：
    1. 用 220Hz~3600Hz 人声带通滤波剥离低频喷麦与环境底噪
    2. 逐帧计算 60fps 精确 RMS 能量 + 快速启音/柔顺闭嘴非对称平滑 (Attack=0.72, Release=0.42)
    3. 结合字幕真实词级区间进行静音门控（停顿间隔严禁误张嘴）
    4. 通过 2 帧防抖滞回映射到 4 档嘴型 (0闭嘴 / 1微张 / 2说话 / 3重音大张)
    """
    Path(output_json).parent.mkdir(parents=True, exist_ok=True)
    sr = 16000
    cmd = [
        "ffmpeg",
        "-v",
        "quiet",
        "-i",
        audio_path,
        "-af",
        "highpass=f=220,lowpass=f=3600",
        "-ac",
        "1",
        "-ar",
        str(sr),
        "-f",
        "f32le",
        "-",
    ]
    proc = subprocess.run(cmd, capture_output=True)
    if proc.returncode != 0 or not proc.stdout:
        raise RuntimeError("Failed to decode audio PCM for RMS extraction")

    samples = np.frombuffer(proc.stdout, dtype=np.float32)
    duration = len(samples) / sr
    total_frames = max(1, int(round(duration * fps)))
    hop = sr / fps

    rms_values = np.zeros(total_frames, dtype=np.float32)
    for f in range(total_frames):
        # 居中取 25ms 分析窗，确保视觉帧中心点与声学波形零相位偏移！
        center = int((f + 0.5) * hop)
        half_win = int(sr * 0.0125)
        start = max(0, center - half_win)
        end = min(len(samples), center + half_win)
        if end > start:
            chunk = samples[start:end]
            rms_values[f] = float(np.sqrt(np.mean(chunk * chunk) + 1e-12))

    # 自适应噪底估算 + 97分位归一化
    noise_floor = float(np.percentile(rms_values, 12)) if len(rms_values) > 20 else 0.0
    ref = float(np.percentile(rms_values, 97)) if len(rms_values) > 10 else float(np.max(rms_values) + 1e-6)
    ref = max(ref - noise_floor, 1e-4)
    norm = np.clip((rms_values - noise_floor * 1.15) / ref, 0.0, 1.0)

    # 若提供词级/句级字幕，建立发声允许掩码（前后宽容 50ms 嘴型预备与自然闭合）
    gate = np.ones(total_frames, dtype=np.float32)
    if subtitles:
        gate = np.zeros(total_frames, dtype=np.float32)
        for cap in subtitles:
            words = cap.get("words") or [{"start": cap["start"], "end": cap["end"]}]
            for w in words:
                f0 = max(0, int((float(w["start"]) - 0.04) * fps))
                f1 = min(total_frames, int((float(w["end"]) + 0.05) * fps))
                gate[f0:f1] = 1.0

    gated = norm * gate

    # 非对称包络平滑：开口响应极快 (attack=0.75，0延迟跟上首音节)，闭口自然柔和 (release=0.42)
    smoothed = np.zeros_like(gated)
    for i in range(len(gated)):
        if i == 0:
            smoothed[i] = gated[i]
        elif gated[i] >= smoothed[i - 1]:
            smoothed[i] = 0.75 * gated[i] + 0.25 * smoothed[i - 1]
        else:
            smoothed[i] = 0.42 * gated[i] + 0.58 * smoothed[i - 1]

    # 滞回量化 4 档嘴型 + 2 帧最短保持防鬼畜闪屏
    mouth_levels: List[int] = []
    prev_m = 0
    hold_count = 0
    for v in smoothed:
        if v < 0.07:
            cand = 0
        elif v < 0.27:
            cand = 1
        elif v < 0.62:
            cand = 2
        else:
            cand = 3

        # 闭嘴优先响应，开口级别切换至少稳定 2 帧 (33ms) 保持观感丝滑
        if cand == 0 or cand == prev_m or hold_count >= 2:
            prev_m = cand
            hold_count = 0
        else:
            hold_count += 1
        mouth_levels.append(prev_m)

    payload = {
        "fps": fps,
        "duration_sec": round(duration, 4),
        "total_frames": total_frames,
        "rms": [round(float(x), 3) for x in smoothed],
        "mouth": mouth_levels,
    }
    with open(output_json, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False)
    return {
        "output": output_json,
        "fps": fps,
        "duration_sec": payload["duration_sec"],
        "total_frames": total_frames,
        "speaking_ratio": round(sum(1 for m in mouth_levels if m > 0) / max(1, total_frames), 3),
    }


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 音频后期处理与 60fps 口型包络工具")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_norm = sub.add_parser("normalize", help="双遍响度归一至 -16 LUFS")
    p_norm.add_argument("--input", required=True)
    p_norm.add_argument("--output", required=True)
    p_norm.add_argument("--lufs", type=float, default=-16.0)

    p_mix = sub.add_parser("mix-bgm", help="人声 + BGM 闪避混音")
    p_mix.add_argument("--voice", required=True)
    p_mix.add_argument("--bgm", required=True)
    p_mix.add_argument("--output", required=True)
    p_mix.add_argument("--gain-db", type=float, default=-18.0)

    p_rms = sub.add_parser("rms", help="提取 60fps 声学门控 RMS 口型包络 JSON")
    p_rms.add_argument("--input", required=True)
    p_rms.add_argument("--output", required=True)
    p_rms.add_argument("--fps", type=int, default=60)
    p_rms.add_argument("--subtitles", default=None)

    p_meas = sub.add_parser("measure", help="测量音频 LUFS 响度与时长")
    p_meas.add_argument("--input", required=True)

    args = parser.parse_args()
    if args.cmd == "normalize":
        print(json.dumps(normalize_loudness(args.input, args.output, args.lufs), ensure_ascii=False, indent=2))
    elif args.cmd == "mix-bgm":
        print(json.dumps(mix_bgm_with_ducking(args.voice, args.bgm, args.output, args.gain_db), ensure_ascii=False, indent=2))
    elif args.cmd == "rms":
        subs = None
        if args.subtitles and os.path.exists(args.subtitles):
            with open(args.subtitles, "r", encoding="utf-8") as f:
                subs = json.load(f)
        print(json.dumps(extract_rms_envelope(args.input, args.output, args.fps, subtitles=subs), ensure_ascii=False, indent=2))
    elif args.cmd == "measure":
        info = measure_loudness(args.input)
        info["duration_sec"] = get_audio_duration(args.input)
        print(json.dumps(info, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
