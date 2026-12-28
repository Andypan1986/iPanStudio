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

import numpy as np

from voice_clone import extract_keywords, _fmt_srt


def decode_audio_ffmpeg(input_path: str, sr: int = 16000) -> np.ndarray:
    """
    使用本地 FFmpeg 直接将任意视频/音频解码为 16kHz 单声道 float32 PCM 数组。
    彻底绕过 PyAV (av>=16/19) 与 faster-whisper `metadata_errors` 参数不兼容问题，
    同时原生支持所有 FFmpeg 封装与音轨格式（MP4/MOV/MKV/MP3/WAV/M4A/AAC/FLAC）。
    """
    cmd = [
        "ffmpeg",
        "-nostdin",
        "-hide_banner",
        "-v",
        "error",
        "-i",
        input_path,
        "-vn",
        "-ac",
        "1",
        "-ar",
        str(sr),
        "-f",
        "f32le",
        "pipe:1",
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if res.returncode != 0:
        err = res.stderr.decode("utf-8", errors="ignore").strip()
        raise RuntimeError(f"FFmpeg 音频解码失败（请确认文件包含有效音轨）: {err or '未知错误'}")
    audio = np.frombuffer(res.stdout, dtype=np.float32)
    return audio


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

    # 通过 FFmpeg 解码为标准 16kHz float32 数组，完全规避 PyAV 版本差异
    audio_array = decode_audio_ffmpeg(input_path, sr=16000)
    duration_sec = round(float(len(audio_array) / 16000.0), 3)

    if len(audio_array) < 1600:
        # 音频过短（<0.1s），安全返回空字幕而非崩溃
        with open(out_json, "w", encoding="utf-8") as f:
            json.dump([], f, ensure_ascii=False, indent=2)
        with open(out_srt, "w", encoding="utf-8") as f:
            f.write("")
        return {
            "input": input_path,
            "language": language,
            "duration_sec": duration_sec,
            "caption_count": 0,
            "full_text": "",
            "subtitles_json": out_json,
            "subtitles_srt": out_srt,
        }

    model = WhisperModel(model_size, device="cpu", compute_type="int8", download_root=cache_dir)
    segments, info = model.transcribe(
        audio_array,
        language=language,
        vad_filter=True,
        word_timestamps=True,
        beam_size=4,
        initial_prompt=(
            "以下是简体中文科技与AI自媒体博主口播视频，常见词汇："
            "AI、工作台、Google Antigravity、iPanStudio、搭建、个人、拥有、剪辑工具、自媒体、实操、提示词、自动化、60fps。"
        ),
    )

    captions: List[Dict] = []
    full_text_parts: List[str] = []

    for seg in segments:
        txt = seg.text.strip()
        if not txt:
            continue
        full_text_parts.append(txt)
        seg_words = []
        if getattr(seg, "words", None):
            for w in seg.words:
                wt = (w.word or "").strip()
                if wt:
                    seg_words.append(
                        {
                            "text": wt,
                            "start": round(float(w.start), 3),
                            "end": round(float(w.end), 3),
                        }
                    )

        # 若单段过长则按标点/长度拆分，保留精准词级时间对齐
        if len(txt) <= 18:
            cap = {
                "text": txt,
                "start": round(float(seg.start), 3),
                "end": round(float(seg.end), 3),
                "keywords": extract_keywords(txt),
            }
            if seg_words:
                cap["words"] = seg_words
            captions.append(cap)
        else:
            parts = [p.strip() for p in re.split(r"[，。！？；：、\s]+", txt) if p.strip()]
            total_c = sum(len(p) for p in parts)
            cur = float(seg.start)
            seg_dur = max(0.2, float(seg.end) - float(seg.start))
            for p in parts:
                d = seg_dur * (len(p) / max(1, total_c))
                sub_start = round(cur, 3)
                sub_end = round(cur + d, 3)
                sub_words = [w for w in seg_words if w["end"] >= sub_start - 0.05 and w["start"] <= sub_end + 0.05]
                cap = {
                    "text": p,
                    "start": sub_start,
                    "end": sub_end,
                    "keywords": extract_keywords(p),
                }
                if sub_words:
                    cap["words"] = sub_words
                captions.append(cap)
                cur += d

    # 纯本地零费用科技词典纠错 + 16字爆款节奏断句，不依赖任何付费云端 API
    captions = _polish_captions_local(captions)
    captions = _split_long_captions(captions, max_len=16)
    full_text_parts = [c["text"] for c in captions]

    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(captions, f, ensure_ascii=False, indent=2)

    with open(out_srt, "w", encoding="utf-8") as f:
        for i, cap in enumerate(captions, 1):
            f.write(f"{i}\n{_fmt_srt(cap['start'])} --> {_fmt_srt(cap['end'])}\n{cap['text']}\n\n")

    return {
        "input": input_path,
        "language": getattr(info, "language", language) or language,
        "duration_sec": round(float(getattr(info, "duration", duration_sec) or duration_sec), 3),
        "caption_count": len(captions),
        "full_text": "。".join(full_text_parts),
        "subtitles_json": out_json,
        "subtitles_srt": out_srt,
    }


def _split_long_captions(captions: List[Dict], max_len: int = 16) -> List[Dict]:
    """将含中英文标点或超长字幕按比例切分为每条 <= max_len 字符的电影节奏短字幕，并同步切分 words"""
    out: List[Dict] = []
    for cap in captions:
        text = (cap.get("text") or "").strip()
        if not text:
            continue
        start = float(cap.get("start", 0))
        end = float(cap.get("end", start + 0.5))
        dur = max(0.15, end - start)

        # 先按中英文标点切开（保留英文词内的空格和小数点）
        raw_parts = [p.strip() for p in re.split(r"[，。！？；：、,?!;]+", text) if p.strip()]
        chunks: List[str] = []
        for p in raw_parts:
            if len(p) <= max_len + 2:
                chunks.append(p)
            else:
                # 超长无标点句子按词/字均匀软切，不截断英文单词
                tokens = re.findall(r"[A-Za-z0-9.+-]+(?:\s+[A-Za-z0-9.+-]+)?|[\u4e00-\u9fff]|[^\s]", p)
                buf = ""
                for tok in tokens:
                    if buf and len(buf) + len(tok) > max_len:
                        chunks.append(buf.strip())
                        buf = tok
                    else:
                        buf += tok
                if buf.strip():
                    chunks.append(buf.strip())

        if not chunks:
            continue
        total_w = sum(max(1, len(c)) for c in chunks)
        cur = start
        for c in chunks:
            d = dur * (max(1, len(c)) / total_w)
            c_start = round(cur, 3)
            c_end = round(cur + d, 3)
            tokens = re.findall(r"[A-Za-z0-9.+-]+|[\u4e00-\u9fff]|[^\s]", c)
            step = max(0.03, (c_end - c_start) / max(1, len(tokens)))
            words = [
                {
                    "text": tok,
                    "start": round(c_start + i * step, 3),
                    "end": round(c_start + (i + 1) * step, 3),
                }
                for i, tok in enumerate(tokens)
            ]
            out.append(
                {
                    "text": c,
                    "start": c_start,
                    "end": c_end,
                    "keywords": extract_keywords(c),
                    "words": words,
                }
            )
            cur += d
    return out


# 常见 ASR 同音错别字 & 科技自媒体高频专有名词本地纠错表（100% 离线零费用毫秒级纠错）
LOCAL_ASR_FIX_MAP: Dict[str, str] = {
    "爱盘Studio": "iPanStudio",
    "爱盘 Studio": "iPanStudio",
    "爱盘": "iPanStudio",
    "反重力": "Antigravity",
    "反正内": "Antigravity",
    "原有": "拥有",
    "大剑": "搭建",
    "大建": "搭建",
    "各人": "个人",
    "剪机": "剪辑",
    "减集": "剪辑",
    "识操": "实操",
    "口波": "口播",
    "自木": "字幕",
    "动校": "动效",
    "声文": "声纹",
    "克龙": "克隆",
    "60真": "60fps",
    "30真": "30fps",
    "六十帧": "60fps",
    "三十帧": "30fps",
    "负十六": "-16",
    "二K": "2K",
    "四K": "4K",
    "2k": "2K",
    "4k": "4K",
    "A I": "AI",
    "I P": "IP",
    "Q A": "QA",
    "S F X": "SFX",
    "B G M": "BGM",
    "L U F S": "LUFS",
    "一键出片": "一键出片",
}


def _polish_captions_local(captions: List[Dict]) -> List[Dict]:
    """纯本地零费用字幕精校：修正常见 ASR 同音错词、规范英文科技词大小写与多余空格，保持时间轴严丝合缝"""
    if not captions:
        return captions
    cleaned_caps: List[Dict] = []
    for cap in captions:
        txt = (cap.get("text") or "").strip()
        if not txt:
            continue
        for wrong, right in LOCAL_ASR_FIX_MAP.items():
            txt = txt.replace(wrong, right)
        # 清理多余空格与句尾冗余标点
        txt = re.sub(r"\s{2,}", " ", txt).strip(" ，,、;；")
        new_cap = dict(cap)
        new_cap["text"] = txt
        new_cap["keywords"] = extract_keywords(txt)
        # 同步重建逐词时间轴供卡拉OK高亮使用
        dur = max(0.12, float(new_cap.get("end", 0)) - float(new_cap.get("start", 0)))
        tokens = re.findall(r"[A-Za-z0-9.+-]+|[\u4e00-\u9fff]|[^\s]", txt)
        if tokens:
            step = dur / len(tokens)
            st = float(new_cap.get("start", 0))
            new_cap["words"] = [
                {
                    "text": tok,
                    "start": round(st + i * step, 3),
                    "end": round(st + (i + 1) * step, 3),
                }
                for i, tok in enumerate(tokens)
            ]
        cleaned_caps.append(new_cap)
    return cleaned_caps


def _prepare_bilingual_slots(captions: List[Dict]) -> List[Dict]:
    """纯本地开启双语字幕编辑模式：为未填英文的字幕初始化可编辑双语副行（零云端收费）"""
    out: List[Dict] = []
    for cap in captions:
        c = dict(cap)
        if not c.get("secondaryText"):
            c["secondaryText"] = ""
        out.append(c)
    return out


def export_srt(captions: List[Dict], out_srt: str) -> None:
    Path(out_srt).parent.mkdir(parents=True, exist_ok=True)
    with open(out_srt, "w", encoding="utf-8") as f:
        for i, cap in enumerate(captions, 1):
            body = cap["text"]
            if cap.get("secondaryText"):
                body = f"{body}\n{cap['secondaryText']}"
            f.write(f"{i}\n{_fmt_srt(cap['start'])} --> {_fmt_srt(cap['end'])}\n{body}\n\n")


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 纯本地离线语音转动态字幕 & 规范整理工具")
    parser.add_argument("--action", default="transcribe", choices=["transcribe", "polish", "reflow", "bilingual"])
    parser.add_argument("--input", help="口播音频/视频路径（transcribe模式）或字幕 JSON 路径（polish/reflow/bilingual模式）")
    parser.add_argument("--out-json", required=True)
    parser.add_argument("--out-srt", required=True)
    parser.add_argument("--model", default="tiny", choices=["tiny", "base", "small"])
    parser.add_argument("--lang", default="zh")
    parser.add_argument("--max-len", type=int, default=16)
    args = parser.parse_args()

    if args.action == "transcribe":
        if not args.input:
            raise ValueError("transcribe 模式必须提供 --input")
        print(json.dumps(transcribe_media(args.input, args.out_json, args.out_srt, args.model, args.lang), ensure_ascii=False, indent=2))
    else:
        src_path = args.input or args.out_json
        caps = json.loads(Path(src_path).read_text(encoding="utf-8"))
        if args.action == "polish":
            caps = _polish_captions_local(caps)
        elif args.action == "reflow":
            caps = _split_long_captions(_polish_captions_local(caps), max_len=args.max_len)
        elif args.action == "bilingual":
            caps = _prepare_bilingual_slots(caps)
        Path(args.out_json).write_text(json.dumps(caps, ensure_ascii=False, indent=2), encoding="utf-8")
        export_srt(caps, args.out_srt)
        print(json.dumps({"ok": True, "action": args.action, "caption_count": len(caps), "captions": caps}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
