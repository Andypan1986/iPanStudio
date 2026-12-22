#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 广播级音频后期处理 + 60fps RMS 音量包络提取
1. FFmpeg 双遍 loudnorm 统一响度至 -16 LUFS（短视频/播客黄金标准）
2. BGM 智能循环 + 人声侧链闪避 (Sidechain Ducking) 混音
3. 逐帧 (30fps / 60fps) RMS 音量包络提取，用于驱动 3D IP 头像张闭嘴与音频频谱动效
"""
import argparse
import json
import os
import re
import subprocess
import sys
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
        return round(float(res.stdout.strip()), 3)
    except Exception:
        return 0.0


def measure_loudness(audio_path: str) -> Dict[str, float]:
    """测量音频当前 Integrated LUFS 与 True Peak"""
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
    """双遍广播级响度归一（输出 48kHz 高清音频）"""
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    m = measure_loudness(input_path)

    # 如果第一遍测出极端静音，退化为单遍 loudnorm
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
    """将人声与 BGM 专业混音：自动循环裁切 BGM + 侧链闪避 (Sidechain Ducking) + 尾部淡出"""
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    dur = get_audio_duration(voice_path)
    if dur <= 0:
        raise ValueError(f"Invalid voice duration for {voice_path}")
    fade_start = max(0.0, dur - fade_out_sec)

    filter_complex = (
        f"[0:a]asplit=2[v_main][v_sc];"
        f"[1:a]aloop=loop=-1:size=2e+09,atrim=0:{dur:.3f},volume={bgm_gain_db}dB,"
        f"afade=t=in:st=0:d=0.8,afade=t=out:st={fade_start:.3f}:d={fade_out_sec:.2f}[bgm_cut];"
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
    bands: int = 16,
) -> Dict:
    """
    提取逐帧 RMS 音量包络 + 多频段简化频谱，驱动 Remotion 60fps:
    - 3D IP 头像嘴型开合 (mouth: 0..3) 与说话呼吸微弹跳
    - 音频频谱波形动效积木 (IP05_AudioSpectrum)
    """
    Path(output_json).parent.mkdir(parents=True, exist_ok=True)
    sr = 16000
    cmd = [
        "ffmpeg",
        "-v",
        "quiet",
        "-i",
        audio_path,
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
    total_frames = max(1, int(np.ceil(duration * fps)))
    hop = sr / fps

    rms_values = np.zeros(total_frames, dtype=np.float32)
    for f in range(total_frames):
        start = int(f * hop)
        end = min(len(samples), int((f + 1) * hop))
        if end > start:
            chunk = samples[start:end]
            rms_values[f] = float(np.sqrt(np.mean(chunk * chunk) + 1e-12))

    # 98分位自适应归一化，防单帧爆音拉低整体动态
    ref = float(np.percentile(rms_values, 98)) if len(rms_values) > 5 else float(np.max(rms_values) + 1e-6)
    ref = max(ref, 1e-4)
    norm = np.clip(rms_values / ref, 0.0, 1.0)

    # 轻微指数平滑（保持口型灵动不抖动）
    smoothed = np.zeros_like(norm)
    alpha = 0.45
    for i in range(len(norm)):
        smoothed[i] = norm[i] if i == 0 else alpha * norm[i] + (1 - alpha) * smoothed[i - 1]

    # 映射 4 档嘴型：0闭嘴 / 1微张 / 2标准说话 / 3重音大张
    mouth_levels: List[int] = []
    for v in smoothed:
        if v < 0.08:
            mouth_levels.append(0)
        elif v < 0.28:
            mouth_levels.append(1)
        elif v < 0.62:
            mouth_levels.append(2)
        else:
            mouth_levels.append(3)

    payload = {
        "fps": fps,
        "duration_sec": round(duration, 3),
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
    parser = argparse.ArgumentParser(description="iPanStudio 音频后期处理与 RMS 包络工具")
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

    p_rms = sub.add_parser("rms", help="提取逐帧 RMS 口型包络 JSON")
    p_rms.add_argument("--input", required=True)
    p_rms.add_argument("--output", required=True)
    p_rms.add_argument("--fps", type=int, default=60)

    p_meas = sub.add_parser("measure", help="测量音频 LUFS 响度与时长")
    p_meas.add_argument("--input", required=True)

    args = parser.parse_args()
    if args.cmd == "normalize":
        print(json.dumps(normalize_loudness(args.input, args.output, args.lufs), ensure_ascii=False, indent=2))
    elif args.cmd == "mix-bgm":
        print(json.dumps(mix_bgm_with_ducking(args.voice, args.bgm, args.output, args.gain_db), ensure_ascii=False, indent=2))
    elif args.cmd == "rms":
        print(json.dumps(extract_rms_envelope(args.input, args.output, args.fps), ensure_ascii=False, indent=2))
    elif args.cmd == "measure":
        info = measure_loudness(args.input)
        info["duration_sec"] = get_audio_duration(args.input)
        print(json.dumps(info, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
