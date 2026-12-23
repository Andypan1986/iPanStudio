#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 广播级音频后期处理 + 60fps 电影级自然舒缓口型曲线引擎
核心升级：
  1. FFmpeg 220Hz~3600Hz 人声带通滤波剥离底噪与喷麦
  2. 零相位高斯低通平滑 (scipy.ndimage.gaussian_filter1d) 还原真实人类音节呼吸曲线 (3.5~5 音节/秒)，
     彻底消除高频鬼畜抽搐与生硬跳切！
  3. 同时输出连续浮点开合度 mouth_open (0.000~1.000)、语势缓动曲线 prosody (0.0~1.0)
     与兼容离散档位 mouth (0/1/2/3)，供 Remotion 60fps 实现丝绸般连续交叉溶解对口型！
"""
import argparse
import json
import os
import re
import subprocess
from pathlib import Path
from typing import Dict, List, Optional

import numpy as np
from scipy.ndimage import gaussian_filter1d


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
    bgm_gain_db: float = -19.0,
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
    电影级自然舒缓对口型曲线提取器：
    - 220Hz~3600Hz 人声元音带通滤波，剔除环境杂音与呼吸低频
    - 零相位高斯核平滑 (sigma ≈ 58ms) 保留自然音节波峰与柔缓起落，0 相位滞后、0 抽搐抖动
    - 柔和渐变语音门控 (60ms 淡入淡出斜坡)，停顿瞬间自然闭嘴不突兀
    - 输出 mouth_open (0.000~1.000 连续丝滑值) + prosody (超低频点头韵律) + mouth (0/1/2/3)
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
        center = int((f + 0.5) * hop)
        half_win = int(sr * 0.018)  # 36ms 居中分析窗，兼顾音节饱满度与零相位同步
        start = max(0, center - half_win)
        end = min(len(samples), center + half_win)
        if end > start:
            chunk = samples[start:end]
            rms_values[f] = float(np.sqrt(np.mean(chunk * chunk) + 1e-12))

    # 软压缩曲线 (Gamma 0.72)：让人声中音量区段表现更温柔自然，避免动不动张成最大嘴
    noise_floor = float(np.percentile(rms_values, 14)) if len(rms_values) > 20 else 0.0
    ref = float(np.percentile(rms_values, 98)) if len(rms_values) > 10 else float(np.max(rms_values) + 1e-6)
    ref = max(ref - noise_floor, 1e-4)
    raw_norm = np.clip((rms_values - noise_floor * 1.2) / ref, 0.0, 1.0)

    # 柔和语音门控（带 60ms 软斜坡，消除开闭嘴硬突变）
    gate = np.ones(total_frames, dtype=np.float32)
    if subtitles:
        gate = np.zeros(total_frames, dtype=np.float32)
        for cap in subtitles:
            words = cap.get("words") or [{"start": cap["start"], "end": cap["end"]}]
            for w in words:
                f0 = max(0, int((float(w["start"]) - 0.05) * fps))
                f1 = min(total_frames, int((float(w["end"]) + 0.07) * fps))
                gate[f0:f1] = 1.0
        gate = gaussian_filter1d(gate, sigma=max(1.0, fps * 0.032))
        gate = np.clip(gate * 1.15, 0.0, 1.0)

    gated = raw_norm * gate

    # 零相位高斯低通平滑 (sigma ≈ 55ms -> 约 3.3 帧 @ 60fps)：如电影动画曲线般舒缓自然，且严格零延迟！
    smooth_rms = gaussian_filter1d(gated, sigma=max(1.5, fps * 0.055))
    # 柔和非线性压缩，把日常口播主要落在 [0.15 ~ 0.78] 舒适谈吐区，仅重音爆点触及 >0.85 大张嘴
    mouth_open = np.where(smooth_rms < 0.045, 0.0, np.power(np.clip((smooth_rms - 0.045) / 0.955, 0.0, 1.0), 0.78))
    # 再做一次微平滑消除阈值拐角
    mouth_open = gaussian_filter1d(mouth_open, sigma=max(1.0, fps * 0.025))
    mouth_open = np.where(mouth_open < 0.03, 0.0, np.clip(mouth_open, 0.0, 1.0))

    # 超低频语势韵律曲线 (sigma ≈ 240ms)，用于驱动自然温柔的头部点头与肩部微呼吸
    prosody = gaussian_filter1d(mouth_open, sigma=max(4.0, fps * 0.24))

    # 离散 4 档（保留给 QA 统计与兼容层）
    mouth_levels = [
        0 if v < 0.06 else (1 if v < 0.34 else (2 if v < 0.72 else 3))
        for v in mouth_open
    ]

    payload = {
        "fps": fps,
        "duration_sec": round(duration, 4),
        "total_frames": total_frames,
        "rms": [round(float(x), 3) for x in smooth_rms],
        "mouth_open": [round(float(x), 3) for x in mouth_open],
        "prosody": [round(float(x), 3) for x in prosody],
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
    parser = argparse.ArgumentParser(description="iPanStudio 音频后期处理与 60fps 自然口型曲线工具")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_norm = sub.add_parser("normalize", help="双遍响度归一至 -16 LUFS")
    p_norm.add_argument("--input", required=True)
    p_norm.add_argument("--output", required=True)
    p_norm.add_argument("--lufs", type=float, default=-16.0)

    p_mix = sub.add_parser("mix-bgm", help="人声 + BGM 闪避混音")
    p_mix.add_argument("--voice", required=True)
    p_mix.add_argument("--bgm", required=True)
    p_mix.add_argument("--output", required=True)
    p_mix.add_argument("--gain-db", type=float, default=-19.0)

    p_rms = sub.add_parser("rms", help="提取 60fps 自然舒缓口型曲线 JSON")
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
        try:
            from phoneme_lipsync import compute_phoneme_lipsync

            res = compute_phoneme_lipsync(args.input, args.output, args.fps, args.subtitles)
            print(json.dumps(res, ensure_ascii=False, indent=2))
        except Exception:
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
