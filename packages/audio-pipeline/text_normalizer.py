#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 文本发音规范化管线 (normalize_speak_text)
彻底解决中文紧邻英文/数字时 TTS 面对版本号(v14.3.8)、英文型号(GPT-4o)、
年份(2026年)、小数百分比(12.5%)、画幅(9:16)、倍率(2.4x)的念错翻车问题。
"""
import json
import os
import re
from typing import Dict, Optional

CN_DIGITS = "零一二三四五六七八九"

DEFAULT_TECH_DICT: Dict[str, str] = {
    "iPanStudio": "爱盘 Studio",
    "Remotion": "Remotion",
    "IndexTTS": "Index T T S",
    "CosyVoice": "Cosy Voice",
    "FFmpeg": "F F mpeg",
    "LUFS": "L U F S",
    "HUD": "H U D",
    "KPI": "K P I",
    "CTA": "C T A",
    "AI": "A I",
    "IP": "I P",
    "UI": "U I",
    "UX": "U X",
    "QA": "Q A",
    "BGM": "B G M",
    "SFX": "S F X",
    "API": "A P I",
    "CLI": "C L I",
    "FSD": "F S D",
    "GPU": "G P U",
    "CPU": "C P U",
    "VRAM": "显存",
    "RAM": "内存",
    "60fps": "六十帧",
    "30fps": "三十帧",
    "1080P": "一零八零P",
    "1080p": "一零八零P",
    "4K": "四K",
    "2K": "二K",
    "LoRA": "罗拉",
    "Claude": "克劳德",
    "Codex": "Codex",
    "Antigravity": "Antigravity",
    "GitHub": "Git Hub",
    "YouTube": "YouTube",
    "B站": "B站",
    "Agent": "智能体",
    "Workflow": "工作流",
}


def int_to_cn(n: int) -> str:
    if n == 0:
        return "零"
    if n < 0:
        return "负" + int_to_cn(-n)
    if n < 10:
        return CN_DIGITS[n]
    if n < 20:
        return "十" + ("" if n == 10 else CN_DIGITS[n - 10])
    if n < 100:
        tens, ones = divmod(n, 10)
        return CN_DIGITS[tens] + "十" + ("" if ones == 0 else CN_DIGITS[ones])
    if n < 1000:
        h, rem = divmod(n, 100)
        if rem == 0:
            return CN_DIGITS[h] + "百"
        if rem < 10:
            return CN_DIGITS[h] + "百零" + CN_DIGITS[rem]
        if rem < 20:
            return CN_DIGITS[h] + "百一" + int_to_cn(rem)
        return CN_DIGITS[h] + "百" + int_to_cn(rem)
    if n < 10000:
        th, rem = divmod(n, 1000)
        if rem == 0:
            return CN_DIGITS[th] + "千"
        if rem < 100:
            return CN_DIGITS[th] + "千零" + int_to_cn(rem)
        return CN_DIGITS[th] + "千" + int_to_cn(rem)
    if n < 100000000:
        w, rem = divmod(n, 10000)
        if rem == 0:
            return int_to_cn(w) + "万"
        if rem < 1000:
            return int_to_cn(w) + "万零" + int_to_cn(rem)
        return int_to_cn(w) + "万" + int_to_cn(rem)
    return "".join(CN_DIGITS[int(ch)] for ch in str(n))


def decimal_to_cn(num_str: str) -> str:
    neg = num_str.startswith("-")
    if neg:
        num_str = num_str[1:]
    if "." in num_str:
        int_part, dec_part = num_str.split(".", 1)
        int_cn = int_to_cn(int(int_part)) if int_part else "零"
        dec_cn = "".join(CN_DIGITS[int(c)] for c in dec_part if c.isdigit())
        res = f"{int_cn}点{dec_cn}"
    else:
        res = int_to_cn(int(num_str))
    return ("负" + res) if neg else res


def digits_by_digit(num_str: str) -> str:
    return "".join(CN_DIGITS[int(c)] for c in num_str if c.isdigit())


def load_custom_dict(dict_path: Optional[str] = None) -> Dict[str, str]:
    merged = dict(DEFAULT_TECH_DICT)
    if dict_path and os.path.exists(dict_path):
        try:
            with open(dict_path, "r", encoding="utf-8") as f:
                user_dict = json.load(f)
            if isinstance(user_dict, dict):
                merged.update(user_dict)
        except Exception:
            pass
    return merged


def normalize_speak_text(text: str, dict_path: Optional[str] = None) -> str:
    """使用 ASCII 边界 (?<![A-Za-z0-9]) / (?![A-Za-z0-9]) 完美兼容中英紧邻混排"""
    if not text:
        return ""
    s = text.strip()

    # 1. 移除 Markdown 修饰符号（保留 ~ 用于范围数字）
    s = re.sub(r"[*_`#]+", "", s)

    # 2. 修复英文+连字符+数字型号 (如 GPT-4o, Claude-3.5, DeepSeek-R1) 防止念成"负"
    def _fix_model_hyphen(m: re.Match) -> str:
        prefix, num, suffix = m.group(1), m.group(2), m.group(3) or ""
        num_cn = decimal_to_cn(num)
        suffix_str = f" {suffix}" if suffix else ""
        return f"{prefix} {num_cn}{suffix_str}"

    s = re.sub(
        r"(?<![A-Za-z0-9])([A-Za-z]{2,})[-–—](\d+(?:\.\d+)?)([A-Za-z]*)(?![A-Za-z0-9])",
        _fix_model_hyphen,
        s,
    )

    # 3. 修复多段版本号 v14.3.8 / V2.5 / v1.0.0
    def _fix_version(m: re.Match) -> str:
        parts = m.group(2).split(".")
        cn_parts = [int_to_cn(int(p)) if len(p) <= 2 else digits_by_digit(p) for p in parts]
        return "V " + "点".join(cn_parts)

    s = re.sub(r"(?<![A-Za-z0-9])([vV])(\d+(?:\.\d+)+)(?![A-Za-z0-9.])", _fix_version, s)
    s = re.sub(r"(?<![A-Za-z0-9])([vV])(\d+)(?![A-Za-z0-9.])", lambda m: f"V {int_to_cn(int(m.group(2)))}", s)

    # 4. 年份 (1900~2099年)
    s = re.sub(r"(?<![0-9])((?:19|20)\d{2})年", lambda m: digits_by_digit(m.group(1)) + "年", s)

    # 5. 画幅比例 (9:16, 16:9, 3:4, 1:1)
    s = re.sub(
        r"(?<![0-9])(\d{1,2})\s*[:：]\s*(\d{1,2})(?![0-9])",
        lambda m: f"{int_to_cn(int(m.group(1)))}比{int_to_cn(int(m.group(2)))}",
        s,
    )

    # 6. 范围连字符 (3-6秒 / 8~10秒 -> 三到六秒 / 八到十秒)
    s = re.sub(
        r"(?<![0-9])(\d+(?:\.\d+)?)\s*[-~～–—]\s*(\d+(?:\.\d+)?)\s*(秒|分钟|小时|倍|个|条|镜|套|天|周|月|年|GB|G|MB)",
        lambda m: f"{decimal_to_cn(m.group(1))}到{decimal_to_cn(m.group(2))}{m.group(3)}",
        s,
    )

    # 7. 百分比 (12.5% -> 百分之十二点五)
    s = re.sub(
        r"(?<![0-9])(-?\d+(?:\.\d+)?)\s*%",
        lambda m: "百分之" + decimal_to_cn(m.group(1)),
        s,
    )

    # 8. 自定义技术词典优先处理 (60fps / 1080P / iPanStudio 等先于通用数字单位)
    custom_dict = load_custom_dict(dict_path)
    for key in sorted(custom_dict.keys(), key=len, reverse=True):
        val = custom_dict[key]
        if re.match(r"^[A-Za-z0-9_]+$", key):
            s = re.sub(rf"(?<![A-Za-z0-9]){re.escape(key)}(?![A-Za-z0-9])", val, s)
        else:
            s = s.replace(key, val)

    # 9. 常见技术单位
    s = re.sub(r"(?<![0-9])(\d+(?:\.\d+)?)\s*[xX倍](?![A-Za-z0-9])", lambda m: decimal_to_cn(m.group(1)) + "倍", s)
    s = re.sub(r"(?<![0-9])(\d+(?:\.\d+)?)\s*GB(?![A-Za-z0-9])", lambda m: decimal_to_cn(m.group(1)) + "G", s, flags=re.I)
    s = re.sub(r"(?<![0-9])(\d+(?:\.\d+)?)\s*MB(?![A-Za-z0-9])", lambda m: decimal_to_cn(m.group(1)) + "兆", s, flags=re.I)
    s = re.sub(r"(?<![0-9])(\d+(?:\.\d+)?)\s*ms(?![A-Za-z0-9])", lambda m: decimal_to_cn(m.group(1)) + "毫秒", s, flags=re.I)
    s = re.sub(r"(?<![0-9])(\d+(?:\.\d+)?)\s*s(?![A-Za-z0-9])", lambda m: decimal_to_cn(m.group(1)) + "秒", s)

    # 10. 真正的负数 (如 -16 LUFS / -3dB)
    s = re.sub(
        r"(?<![A-Za-z0-9])-(\d+(?:\.\d+)?)",
        lambda m: "负" + decimal_to_cn(m.group(1)),
        s,
    )

    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1:
        print(normalize_speak_text(" ".join(sys.argv[1:])))
    else:
        samples = [
            "2026年，特斯拉FSD v14.3.8配合Agent Loop，把延迟压低了12.5%，直接降维打击GPT-4o。",
            "iPanStudio支持9:16与16:9全平台60fps渲染，音频统一对齐-16 LUFS，显存仅占2.11GB，提速2.4x！",
            "每镜控制在3-6秒，8~10秒干声即可通过CosyVoice克隆你的声音。",
        ]
        for idx, sample in enumerate(samples, 1):
            print(f"[原句 {idx}] {sample}")
            print(f"[清洗 {idx}] {normalize_speak_text(sample)}\n")
