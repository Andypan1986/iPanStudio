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

    # 若环境已配置 DASHSCOPE_API_KEY，自动用 Qwen 进行 1 秒中文同音错别字精校（不改动时间轴）
    captions = _polish_captions_with_qwen(captions)
    # 精校后再按中英文标点与每条 <= 16 字的爆款节奏做二次优雅断句，确保 9:16 竖屏单行极佳观感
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


def _polish_captions_with_qwen(captions: List[Dict]) -> List[Dict]:
    """利用阿里云百炼 qwen-plus 精准修正 Whisper 语音识别产生的同音错别字，保持条数与时间轴 100% 不变"""
    api_key = os.getenv("DASHSCOPE_API_KEY", "").strip()
    if not api_key or not captions or len(captions) > 120:
        return captions
    try:
        import urllib.request

        lines = [c["text"] for c in captions]
        prompt = (
            "你是专业AI科技视频字幕校对员。下面是一组语音识别(ASR)导出的中文字幕数组，"
            "请只修正明显的同音错别字和常见科技英文专有名词（如把“原有”改为“拥有”、“大剑”改为“搭建”、“各人”改为“个人”、“剪机”改为“剪辑”、“识操”改为“实操”、“反正内/反重力”改为“Antigravity”），"
            "严禁增减数组长度、严禁合并或拆分句子、严禁改写原意。必须严格返回一个 JSON 字符串数组，长度必须完全等于输入长度。\n"
            f"输入数组：{json.dumps(lines, ensure_ascii=False)}"
        )
        payload = json.dumps(
            {
                "model": "qwen-plus",
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.1,
            },
            ensure_ascii=False,
        ).encode("utf-8")
        req = urllib.request.Request(
            "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        content = data["choices"][0]["message"]["content"].strip()
        m = re.search(r"\[[\s\S]*\]", content)
        if not m:
            return captions
        fixed = json.loads(m.group(0))
        if isinstance(fixed, list) and len(fixed) == len(captions) and all(isinstance(x, str) and x.strip() for x in fixed):
            for cap, new_txt in zip(captions, fixed):
                clean = new_txt.strip()
                cap["text"] = clean
                cap["keywords"] = extract_keywords(clean)
                # 同步把精校后的文字按时间均匀映射回 words，避免词高亮与新文案字面不一致
                if cap.get("words"):
                    dur = max(0.1, cap["end"] - cap["start"])
                    tokens = re.findall(r"[A-Za-z0-9.+-]+|[\u4e00-\u9fff]|[^\s]", clean)
                    if tokens:
                        step = dur / len(tokens)
                        cap["words"] = [
                            {
                                "text": tok,
                                "start": round(cap["start"] + i * step, 3),
                                "end": round(cap["start"] + (i + 1) * step, 3),
                            }
                            for i, tok in enumerate(tokens)
                        ]
    except Exception:
        return captions
    return captions


def _translate_captions_bilingual(captions: List[Dict]) -> List[Dict]:
    """借鉴 VideoLingo：利用 Qwen 一键为中文字幕生成自然精炼的电影感英文副字幕 (secondaryText)"""
    api_key = os.getenv("DASHSCOPE_API_KEY", "").strip()
    if not api_key or not captions or len(captions) > 150:
        return captions
    try:
        import urllib.request

        lines = [c["text"] for c in captions]
        prompt = (
            "你是专业科技/AI短片双语字幕译员。请将下面这组中文字幕逐条翻译为简洁、地道、适合短视频画面展示的英文短句，"
            "每条不超过 12 个英文单词，保持专有名词准确（如 Google Antigravity、iPanStudio、60fps、AI）。"
            "严格返回一个 JSON 字符串数组，长度必须完全等于输入数组长度，不得增减条数。\n"
            f"输入数组：{json.dumps(lines, ensure_ascii=False)}"
        )
        payload = json.dumps(
            {
                "model": "qwen-plus",
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.2,
            },
            ensure_ascii=False,
        ).encode("utf-8")
        req = urllib.request.Request(
            "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        content = data["choices"][0]["message"]["content"].strip()
        m = re.search(r"\[[\s\S]*\]", content)
        if not m:
            return captions
        translated = json.loads(m.group(0))
        if isinstance(translated, list) and len(translated) == len(captions):
            for cap, en in zip(captions, translated):
                if isinstance(en, str) and en.strip():
                    cap["secondaryText"] = en.strip()
    except Exception:
        return captions
    return captions


def export_srt(captions: List[Dict], out_srt: str) -> None:
    Path(out_srt).parent.mkdir(parents=True, exist_ok=True)
    with open(out_srt, "w", encoding="utf-8") as f:
        for i, cap in enumerate(captions, 1):
            body = cap["text"]
            if cap.get("secondaryText"):
                body = f"{body}\n{cap['secondaryText']}"
            f.write(f"{i}\n{_fmt_srt(cap['start'])} --> {_fmt_srt(cap['end'])}\n{body}\n\n")


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 智能语音转动态字幕 & 精校双语工具")
    parser.add_argument("--action", default="transcribe", choices=["transcribe", "polish", "bilingual"])
    parser.add_argument("--input", help="口播音频/视频路径（transcribe模式）或字幕 JSON 路径（polish/bilingual模式）")
    parser.add_argument("--out-json", required=True)
    parser.add_argument("--out-srt", required=True)
    parser.add_argument("--model", default="tiny", choices=["tiny", "base", "small"])
    parser.add_argument("--lang", default="zh")
    args = parser.parse_args()

    if args.action == "transcribe":
        if not args.input:
            raise ValueError("transcribe 模式必须提供 --input")
        print(json.dumps(transcribe_media(args.input, args.out_json, args.out_srt, args.model, args.lang), ensure_ascii=False, indent=2))
    else:
        src_path = args.input or args.out_json
        caps = json.loads(Path(src_path).read_text(encoding="utf-8"))
        if args.action == "polish":
            caps = _polish_captions_with_qwen(caps)
        elif args.action == "bilingual":
            caps = _translate_captions_bilingual(caps)
        Path(args.out_json).write_text(json.dumps(caps, ensure_ascii=False, indent=2), encoding="utf-8")
        export_srt(caps, args.out_srt)
        print(json.dumps({"ok": True, "action": args.action, "caption_count": len(caps), "captions": caps}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
