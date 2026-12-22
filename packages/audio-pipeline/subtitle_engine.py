#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 智能字幕引擎 (ASR + 词级时间戳 + 关键词高亮 + SRT导出)
当用户直接“扔一段口播音频/视频”时：
  - 优先使用本地 faster-whisper (CPU int8 轻量化防爆内存) 或云端识别提取逐句/逐词时间戳
  - 自动中文节奏断句（每条 <= 16字）并提取高能关键词供 Remotion 渲染动态高亮字幕
"""
import argparse
import json
import os
import re
import subprocess
from pathlib import Path
from typing import Dict, List

from voice_clone import extract_keywords, _fmt_srt


def transcribe_media(
    input_path: str,
    out_json: str,
    out_srt: str,
    model_size: str = "tiny",
    language: str = "zh",
) -> Dict:
    """用 faster-whisper 对真实口播音频/视频进行高精度离线转写（CPU int8 省内存）"""
    from faster_whisper import WhisperModel

    Path(out_json).parent.mkdir(parents=True, exist_ok=True)
    # 模型缓存放在 F:\iPanStudio\.cache\whisper，保护 C 盘
    cache_dir = str(Path(__file__).resolve().parents[2] / ".cache" / "whisper")
    Path(cache_dir).mkdir(parents=True, exist_ok=True)

    model = WhisperModel(model_size, device="cpu", compute_type="int8", download_root=cache_dir)
    segments, info = model.transcribe(
        input_path,
        language=language,
        vad_filter=True,
        word_timestamps=True,
        beam_size=3,
    )

    captions: List[Dict] = []
    full_text_parts: List[str] = []

    for seg in segments:
        txt = seg.text.strip()
        if not txt:
            continue
        full_text_parts.append(txt)
        # 若单段过长则按标点/长度拆分
        if len(txt) <= 18:
            captions.append(
                {
                    "text": txt,
                    "start": round(float(seg.start), 3),
                    "end": round(float(seg.end), 3),
                    "keywords": extract_keywords(txt),
                }
            )
        else:
            parts = [p.strip() for p in re.split(r"[，。！？；：、\s]+", txt) if p.strip()]
            total_c = sum(len(p) for p in parts)
            cur = float(seg.start)
            seg_dur = max(0.2, float(seg.end) - float(seg.start))
            for p in parts:
                d = seg_dur * (len(p) / max(1, total_c))
                captions.append(
                    {
                        "text": p,
                        "start": round(cur, 3),
                        "end": round(cur + d, 3),
                        "keywords": extract_keywords(p),
                    }
                )
                cur += d

    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(captions, f, ensure_ascii=False, indent=2)

    with open(out_srt, "w", encoding="utf-8") as f:
        for i, cap in enumerate(captions, 1):
            f.write(f"{i}\n{_fmt_srt(cap['start'])} --> {_fmt_srt(cap['end'])}\n{cap['text']}\n\n")

    return {
        "input": input_path,
        "language": info.language,
        "duration_sec": round(float(info.duration), 3),
        "caption_count": len(captions),
        "full_text": "。".join(full_text_parts),
        "subtitles_json": out_json,
        "subtitles_srt": out_srt,
    }


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 智能语音转动态字幕工具")
    parser.add_argument("--input", required=True, help="口播音频或视频路径")
    parser.add_argument("--out-json", required=True)
    parser.add_argument("--out-srt", required=True)
    parser.add_argument("--model", default="tiny", choices=["tiny", "base", "small"])
    parser.add_argument("--lang", default="zh")
    args = parser.parse_args()
    print(json.dumps(transcribe_media(args.input, args.out_json, args.out_srt, args.model, args.lang), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
