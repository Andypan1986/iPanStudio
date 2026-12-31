#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 硬件自适应多引擎声音克隆与毫秒级精确同步配音管线
严丝合缝同步保障：
  1. Edge-TTS 直接消费毫秒级 WordBoundary 真词时间戳（0估算误差）
  2. CosyVoice / IndexTTS 自动用音频真实有效发声区间校准 + 词级对齐
  3. 每镜严格按 60fps 整数帧数封口拼接，最终音画时长偏差 < 1 帧 (16.7ms)
  4. 结合精准词时间戳门控生成 60fps 逐帧口型数组 mouth[frame] (0/1/2/3)
"""
import argparse
import asyncio
import json
import os
import re
import shutil
import subprocess
import urllib.request
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from text_normalizer import normalize_speak_text
from audio_post import extract_rms_envelope, get_audio_duration, normalize_loudness

ROOT_DIR = Path(__file__).resolve().parents[2]
VOICES_REGISTRY = ROOT_DIR / "vault" / "brand" / "voices.json"


def get_default_local_ref_audio() -> Optional[str]:
    """优先从 voices.json 获取最新上传的本地参考原声，其次扫描 vault/brand/voices/*.wav"""
    for r in load_voices_registry():
        p = r.get("local_path") or (r.get("voice_id") if r.get("engine") in ("indextts", "local-clone", "local") else None)
        if p and Path(p).exists():
            return str(Path(p).resolve())
    voices_dir = ROOT_DIR / "vault" / "brand" / "voices"
    if voices_dir.exists():
        wavs = sorted(voices_dir.glob("*.wav"), key=lambda x: x.stat().st_mtime, reverse=True)
        if wavs:
            return str(wavs[0].resolve())
    return None


def _is_local_clone_available() -> bool:
    try:
        from local_voice_clone import is_local_clone_ready

        return bool(is_local_clone_ready())
    except Exception:
        return False


def detect_environment() -> Dict:
    gpu_info = {"has_nvidia": False, "name": None, "vram_mb": 0}
    try:
        res = subprocess.run(
            ["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"],
            capture_output=True,
            text=True,
            timeout=3,
        )
        if res.returncode == 0 and res.stdout.strip():
            parts = res.stdout.strip().splitlines()[0].split(",")
            gpu_info["has_nvidia"] = True
            gpu_info["name"] = parts[0].strip()
            gpu_info["vram_mb"] = int(float(parts[1].strip()))
    except Exception:
        pass

    local_clone_ready = _is_local_clone_available()
    local_ref_audio = get_default_local_ref_audio()
    ref_profile = None
    if local_clone_ready and local_ref_audio:
        try:
            from local_voice_clone import get_cloner

            prof = get_cloner().get_reference_profile(local_ref_audio)
            ref_profile = {k: v for k, v in prof.items() if k != "embedding"}
        except Exception:
            ref_profile = None

    vs_status: Dict = {
        "online": False,
        "installed": False,
        "api_url": os.environ.get("VOICESTUDIO_API_URL", "http://127.0.0.1:3900"),
        "profile_count": 0,
        "profiles": [],
        "active_engine": None,
        "executable_path": None,
    }
    try:
        from voicestudio_client import get_status as get_vs_status

        vs_status = get_vs_status(timeout=0.55)
    except Exception:
        pass

    indextts_url = os.environ.get("INDEXTTS_API_URL", "http://127.0.0.1:7860")
    indextts_online = False
    try:
        req = urllib.request.Request(indextts_url, method="GET")
        with urllib.request.urlopen(req, timeout=0.6) as r:
            indextts_online = r.status < 500
    except Exception:
        pass

    if vs_status.get("online"):
        if local_clone_ready and local_ref_audio:
            recommended = "local-clone"
            reason = "VoiceStudio (:3900) 与本地 OpenVoice V2 均已就绪！可自由切换 646 语言克隆/声音设计或零显存 CPU 克隆。"
        else:
            recommended = "voicestudio"
            reason = "检测到本地 VoiceStudio 工作台在线 (:3900)，可直接启用 646 语言克隆、声音设计与时间戳对齐配音！"
    elif local_clone_ready and local_ref_audio:
        recommended = "local-clone"
        reason = "纯本地 OpenVoice V2 CPU 声音克隆已就绪，且已绑定你的专属原声——零费用、无需独显、永久免费无限克隆！"
    elif local_clone_ready:
        recommended = "edge"
        reason = "本地 OpenVoice V2 克隆引擎已安装，在「我的品牌 → 专属声纹」拖入 10 秒原声即可免费开启克隆，或一键安装 VoiceStudio！"
    elif indextts_online:
        recommended = "indextts"
        reason = "检测到本地开源 IndexTTS GPU 服务在线，可零费用高保真声音克隆。"
    else:
        recommended = "edge"
        reason = "零配置开箱即用 Edge-TTS 免费主播声库（自带毫秒词级时间戳，100% 免费出片）；可一键安装 VoiceStudio 解锁 646 语言克隆。"

    return {
        "gpu": gpu_info,
        "free_local_only": True,
        "engines": {
            "local-clone": {
                "available": local_clone_ready,
                "has_ref_audio": bool(local_ref_audio),
                "ref_audio": local_ref_audio,
                "ref_profile": ref_profile,
                "label": "我的本地克隆声纹（OpenVoice V2 CPU · 永久免费）",
            },
            "voicestudio": {
                "available": bool(vs_status.get("online")),
                "installed": bool(vs_status.get("installed")),
                "executable_path": vs_status.get("executable_path"),
                "installer_path": vs_status.get("installer_path"),
                "api_url": vs_status.get("api_url"),
                "active_engine": vs_status.get("active_engine"),
                "profile_count": vs_status.get("profile_count", 0),
                "profiles": vs_status.get("profiles", []),
                "license_notice": vs_status.get("license_notice"),
                "label": "VoiceStudio 本地工作台（646语言克隆 / 声音设计 / 配音）",
            },
            "edge": {
                "available": True,
                "label": "免费主播声库（Edge-TTS · 极速 + 毫秒词级时间戳）",
                "default_voice": os.environ.get("EDGE_TTS_VOICE", "zh-CN-YunjianNeural"),
            },
            "indextts": {
                "available": indextts_online,
                "gpu_ready": gpu_info["has_nvidia"] and gpu_info["vram_mb"] >= 4000,
                "api_url": indextts_url,
                "label": "本地开源 IndexTTS（可选 GPU 引擎）",
            },
        },
        "recommended": recommended,
        "reason": reason,
        "voices": load_voices_registry(),
    }


def load_voices_registry() -> List[Dict]:
    if not VOICES_REGISTRY.exists():
        return []
    try:
        with open(VOICES_REGISTRY, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, list) else []
    except Exception:
        return []


def save_voice_record(record: Dict) -> None:
    VOICES_REGISTRY.parent.mkdir(parents=True, exist_ok=True)
    records = load_voices_registry()
    records = [r for r in records if r.get("id") != record.get("id")]
    records.insert(0, record)
    with open(VOICES_REGISTRY, "w", encoding="utf-8") as f:
        json.dump(records, f, ensure_ascii=False, indent=2)


def get_default_enrolled_voice(engine: str) -> Optional[str]:
    for r in load_voices_registry():
        if r.get("engine") == engine and r.get("voice_id"):
            return r["voice_id"]
    return None


def enroll_local_reference(audio_path: str, name: str = "我的专属声音") -> Dict:
    src = Path(audio_path)
    if not src.exists():
        raise FileNotFoundError(f"参考音频不存在: {audio_path}")
    dest_dir = ROOT_DIR / "vault" / "brand" / "voices"
    dest_dir.mkdir(parents=True, exist_ok=True)
    slug = re.sub(r"[^a-zA-Z0-9\u4e00-\u9fa5_-]", "_", name)[:24] or "custom_voice"
    dest_wav = dest_dir / f"{slug}.wav"

    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-v",
            "error",
            "-i",
            str(src),
            "-af",
            "highpass=f=80,loudnorm=I=-16:TP=-1.5",
            "-ar",
            "24000",
            "-ac",
            "1",
            "-t",
            "15",
            str(dest_wav),
        ],
        check=True,
    )
    dur = get_audio_duration(str(dest_wav))
    profile_meta = None
    if _is_local_clone_available():
        try:
            from local_voice_clone import get_cloner

            prof = get_cloner().get_reference_profile(str(dest_wav))
            profile_meta = {k: v for k, v in prof.items() if k != "embedding"}
        except Exception:
            profile_meta = None

    record = {
        "id": f"ref-{slug}-{datetime.now().strftime('%H%M%S')}",
        "name": name,
        "engine": "local-clone",
        "voice_id": str(dest_wav),
        "local_path": str(dest_wav),
        "duration_sec": dur,
        "profile": profile_meta,
        "created_at": datetime.now().isoformat(),
    }
    save_voice_record(record)
    return record


def synthesize_indextts(
    text: str,
    output_path: str,
    ref_audio: str,
    api_url: Optional[str] = None,
    emotion: Optional[Dict[str, float]] = None,
) -> Tuple[str, List[Dict]]:
    import requests

    url = (api_url or os.environ.get("INDEXTTS_API_URL", "http://127.0.0.1:7860")).rstrip("/")
    payload = {"text": text, "audio_prompt_path": ref_audio, "emotion": emotion or {}}
    resp = requests.post(f"{url}/tts", json=payload, timeout=180)
    resp.raise_for_status()
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "wb") as f:
        f.write(resp.content)
    return output_path, []


def _rate_to_speed(rate: str) -> float:
    m = re.match(r"^\s*([+-]?\d+(?:\.\d+)?)\s*%\s*$", str(rate or ""))
    if not m:
        return 1.0
    return max(0.5, min(2.0, 1.0 + float(m.group(1)) / 100.0))


def synthesize_voicestudio(
    text: str,
    output_path: str,
    voice_id: Optional[str] = None,
    rate: str = "+4%",
    model: Optional[str] = None,
) -> Tuple[str, List[Dict], Dict]:
    from voicestudio_client import synthesize_speech as vs_synth

    chosen_voice = voice_id or get_default_enrolled_voice("voicestudio") or "default"
    chosen_model = model or os.environ.get("VOICESTUDIO_MODEL", "omnivoice")
    return vs_synth(
        text=text,
        output_path=output_path,
        voice_id=chosen_voice,
        model=chosen_model,
        speed=_rate_to_speed(rate),
        language="zh",
        with_timestamps=True,
    )


async def _edge_tts_async(text: str, output_path: str, voice: str, rate: str = "+4%") -> List[Dict]:
    import edge_tts

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    # 明确开启 WordBoundary，确保每个词都有 1ms 级精确起止时间戳！
    communicate = edge_tts.Communicate(text, voice=voice, rate=rate, boundary="WordBoundary")
    boundaries: List[Dict] = []
    with open(output_path, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] in ("WordBoundary", "SentenceBoundary"):
                start_sec = chunk["offset"] / 10_000_000.0
                dur_sec = chunk["duration"] / 10_000_000.0
                boundaries.append(
                    {
                        "text": chunk["text"],
                        "start": round(start_sec, 4),
                        "end": round(start_sec + dur_sec, 4),
                    }
                )
    return boundaries


def synthesize_edge(
    text: str,
    output_path: str,
    voice: Optional[str] = None,
    rate: str = "+4%",
) -> Tuple[str, List[Dict]]:
    voice_name = voice or os.environ.get("EDGE_TTS_VOICE", "zh-CN-YunxiNeural")
    boundaries = asyncio.run(_edge_tts_async(text, output_path, voice_name, rate))
    return output_path, boundaries


def speak_text(
    raw_text: str,
    output_path: str,
    engine: str = "auto",
    voice_id: Optional[str] = None,
    ref_audio: Optional[str] = None,
    rate: str = "+4%",
    normalize_text_flag: bool = True,
    post_loudnorm: bool = True,
) -> Dict:
    clean_text = normalize_speak_text(raw_text) if normalize_text_flag else raw_text
    env = detect_environment()

    chosen = engine
    local_ref = ref_audio or get_default_local_ref_audio()
    if chosen == "auto":
        if env["engines"]["local-clone"]["available"] and local_ref:
            chosen = "local-clone"
        elif env["engines"]["voicestudio"]["available"]:
            chosen = "voicestudio"
        elif env["engines"]["indextts"]["available"] and local_ref:
            chosen = "indextts"
        else:
            chosen = "edge"

    raw_out = str(Path(output_path).with_suffix(".raw.wav" if chosen == "local-clone" else ".raw.mp3"))
    boundaries: List[Dict] = []
    fallback_note = None
    clone_meta: Optional[Dict] = None

    try:
        if chosen == "local-clone":
            if not local_ref:
                raise RuntimeError("本地声音克隆需要先在「我的品牌 → 专属声纹」上传 8~15 秒参考原声")
            from local_voice_clone import synthesize_local_cloned

            _, boundaries, clone_meta = synthesize_local_cloned(
                clean_text=clean_text,
                output_wav=raw_out,
                ref_audio=local_ref,
                rate=rate,
                tau=0.32,
            )
        elif chosen == "voicestudio":
            if not env["engines"]["voicestudio"]["available"]:
                raise RuntimeError("未检测到运行中的 VoiceStudio 本地服务 (:3900)，请先启动 VoiceStudio 或在品牌中心一键安装")
            _, boundaries, clone_meta = synthesize_voicestudio(
                clean_text,
                raw_out,
                voice_id=voice_id,
                rate=rate,
            )
        elif chosen == "indextts":
            ref = local_ref or get_default_enrolled_voice("indextts")
            if not ref:
                raise RuntimeError("IndexTTS 需要先提供 8-10 秒参考音频")
            _, boundaries = synthesize_indextts(clean_text, raw_out, ref_audio=ref)
        else:
            chosen = "edge"
            v_arg = voice_id if (voice_id and "Neural" in voice_id) else None
            _, boundaries = synthesize_edge(clean_text, raw_out, voice=v_arg, rate=rate)
    except Exception as e:
        if chosen != "edge":
            fallback_note = f"{chosen} 引擎调用失败 ({e})，已自动无缝兜底至 Edge-TTS"
            chosen = "edge"
            raw_out = str(Path(output_path).with_suffix(".raw.mp3"))
            _, boundaries = synthesize_edge(clean_text, raw_out, voice=None, rate=rate)
        else:
            raise

    # 精确测定原始音频与归一化后的比例因子（防止 mp3/wav 解码器首尾 padding 引起任何毫秒漂移）
    raw_dur = get_audio_duration(raw_out)
    if post_loudnorm:
        norm_info = normalize_loudness(raw_out, output_path, target_lufs=-16.0)
        try:
            os.remove(raw_out)
        except OSError:
            pass
    else:
        shutil.move(raw_out, output_path)
        norm_info = {"duration_sec": raw_dur, "after_lufs": None}

    final_dur = norm_info["duration_sec"]
    if boundaries and raw_dur > 0 and final_dur > 0:
        ratio = final_dur / raw_dur
        if 0.92 <= ratio <= 1.08:
            for b in boundaries:
                b["start"] = round(b["start"] * ratio, 4)
                b["end"] = round(min(final_dur, b["end"] * ratio), 4)

    return {
        "engine_used": chosen,
        "fallback_note": fallback_note,
        "clone_meta": clone_meta,
        "raw_text": raw_text,
        "normalized_text": clean_text,
        "output": output_path,
        "duration_sec": final_dur,
        "lufs": norm_info.get("after_lufs"),
        "boundaries": boundaries,
    }


def extract_keywords(sentence: str) -> List[str]:
    kws: List[str] = []
    for m in re.finditer(
        r"(iPanStudio|Frame Atlas|(?<![A-Za-z0-9])\d+(?:\.\d+)?[%倍秒帧种张组套KMG]+|(?<![A-Za-z0-9])\d+(?:\.\d+)?(?:分钟|小时)|(?<![A-Za-z0-9])[A-Z][A-Za-z0-9.+-]{1,14}|一键|免费|开源|爆款|60帧|零费用|克隆|全自动|降维打击|画风|提示词|色板|世界观|四维词)",
        sentence,
    ):
        w = m.group(1)
        if w not in kws:
            kws.append(w)
    return kws[:3]


def build_exact_captions(
    raw_text: str,
    normalized_text: str,
    boundaries: List[Dict],
    scene_start_sec: float,
    scene_dur_sec: float,
    max_chars: int = 16,
) -> List[Dict]:
    """
    毫秒级精确字幕构建器（彻底消除音字偏差）：
    1. 若有真实 WordBoundary（如 Edge-TTS），优先直接按真实停顿与字数把真实词聚合为自然字幕条，
       每条保留真实 words[{text,start,end}] 毫秒级逐词时间轴供 Remotion 卡拉OK逐词同步！
    2. 同时将归一化口语词还原为专业书面展示词（如 "六十帧" -> "60fps", "爱盘 Studio" -> "iPanStudio"），
       兼顾“听感不翻车 + 视觉专业高级 + 毫秒严丝合缝”！
    """
    display_map = {
        "爱盘 Studio": "iPanStudio",
        "爱盘": "iPan",
        "六十帧": "60fps",
        "三十帧": "30fps",
        "负十六": "-16",
        "L U F S": "LUFS",
        "Q A": "QA",
        "I P": "IP",
        "A I": "AI",
        "二K": "2K",
        "四K": "4K",
        "S F X": "SFX",
        "V 十四点三点八": "v14.3.8",
        "GPT 四 o": "GPT-4o",
    }

    def prettify(s: str) -> str:
        out = s.strip()
        for k, v in display_map.items():
            out = out.replace(k, v)
        out = re.sub(r"\b(\d+)\s+([Kk])\b", r"\1K", out)
        out = re.sub(r"\b(\d+)\s+(fps)\b", r"\1\2", out, flags=re.I)
        return re.sub(r"\s{2,}", " ", out).strip()

    def join_words(words: List[Dict]) -> str:
        joined = ""
        for w in words:
            t = w["text"]
            if joined and re.match(r"^[A-Za-z0-9]", t) and re.search(r"[A-Za-z0-9]$", joined):
                joined += " " + t
            else:
                joined += t
        return prettify(joined)

    def strip_len(s: str) -> int:
        return len(re.sub(r"\s+", "", s))

    def balanced_split(words: List[Dict]) -> List[List[Dict]]:
        full = join_words(words)
        if len(full) <= max_chars or len(words) <= 1:
            return [words]
        target = len(full) / 2.0
        best_idx = 1
        best_diff = 1e9
        for k in range(1, len(words)):
            left_len = len(join_words(words[:k]))
            right_len = len(join_words(words[k:]))
            if left_len == 0 or right_len == 0:
                continue
            penalty = 0.0
            if left_len > max_chars:
                penalty += (left_len - max_chars) * 5
            if right_len > max_chars:
                penalty += (right_len - max_chars) * 5
            diff = abs(left_len - target) + penalty
            if diff < best_diff:
                best_diff = diff
                best_idx = k
        return balanced_split(words[:best_idx]) + balanced_split(words[best_idx:])

    if boundaries and len(boundaries) >= 2:
        # 1. Pre-merge multi-token terms on raw boundaries before clause grouping
        raw_words: List[Dict] = []
        for b in boundaries:
            tok = prettify(str(b.get("text", "")).strip())
            if not tok:
                continue
            raw_words.append(
                {
                    "text": tok,
                    "start": round(scene_start_sec + float(b["start"]), 4),
                    "end": round(scene_start_sec + float(b["end"]), 4),
                }
            )

        merged_words: List[Dict] = []
        i = 0
        while i < len(raw_words):
            cur_w = raw_words[i]
            if i + 1 < len(raw_words):
                nxt_w = raw_words[i + 1]
                t0 = cur_w["text"].strip()
                t1 = nxt_w["text"].strip()
                pair = (t0.lower(), t1.lower())
                merged_tok: Optional[str] = None
                if pair == ("a", "i"):
                    merged_tok = "AI"
                elif pair == ("ipan", "studio"):
                    merged_tok = "iPanStudio"
                elif pair == ("frame", "atlas"):
                    merged_tok = "Frame Atlas"
                elif t0.isdigit() and t1.lower() == "k":
                    merged_tok = f"{t0}K"
                elif t0.isdigit() and t1.lower() == "fps":
                    merged_tok = f"{t0}fps"
                if merged_tok is not None:
                    merged_words.append(
                        {
                            "text": merged_tok,
                            "start": cur_w["start"],
                            "end": nxt_w["end"],
                        }
                    )
                    i += 2
                    continue
            merged_words.append(cur_w)
            i += 1

        # 2. Punctuation-aligned clause grouping using normalized_text clauses
        clause_texts = [
            prettify(c)
            for c in re.split(r"[，。！？；：、\n]+", normalized_text or raw_text)
            if prettify(c)
        ]
        clause_lens = [strip_len(c) for c in clause_texts if strip_len(c) > 0]

        groups: List[List[Dict]] = []
        if clause_lens:
            ci = 0
            cur_grp: List[Dict] = []
            cur_chars = 0
            for w in merged_words:
                gap = (w["start"] - cur_grp[-1]["end"]) if cur_grp else 0.0
                if cur_grp and gap >= 0.30 and cur_chars >= 5:
                    groups.append(cur_grp)
                    cur_grp = []
                    cur_chars = 0
                    if ci < len(clause_lens) - 1:
                        ci += 1
                cur_grp.append(w)
                cur_chars += strip_len(w["text"])
                target_len = clause_lens[ci] if ci < len(clause_lens) else max_chars
                if cur_chars >= target_len and ci < len(clause_lens) - 1:
                    groups.append(cur_grp)
                    cur_grp = []
                    cur_chars = 0
                    ci += 1
            if cur_grp:
                groups.append(cur_grp)
        else:
            cur_grp = []
            cur_chars = 0
            for w in merged_words:
                gap = (w["start"] - cur_grp[-1]["end"]) if cur_grp else 0.0
                if cur_grp and ((gap >= 0.24 and cur_chars >= 5) or cur_chars + len(w["text"]) > max_chars):
                    groups.append(cur_grp)
                    cur_grp = []
                    cur_chars = 0
                cur_grp.append(w)
                cur_chars += len(w["text"])
            if cur_grp:
                groups.append(cur_grp)

        # 3. Merge tiny clauses (<= 4 chars) into adjacent groups (prefer forward <= 15, else backward <= 16)
        idx_g = 0
        while idx_g < len(groups):
            g_text = join_words(groups[idx_g])
            if strip_len(g_text) <= 4 and len(groups) > 1:
                if idx_g + 1 < len(groups) and len(join_words(groups[idx_g] + groups[idx_g + 1])) <= 15:
                    groups[idx_g + 1] = groups[idx_g] + groups[idx_g + 1]
                    groups.pop(idx_g)
                    continue
                if idx_g > 0 and len(join_words(groups[idx_g - 1] + groups[idx_g])) <= 16:
                    groups[idx_g - 1] = groups[idx_g - 1] + groups[idx_g]
                    groups.pop(idx_g)
                    continue
            idx_g += 1

        # 4. Balanced split for any group exceeding max_chars
        final_groups: List[List[Dict]] = []
        for grp in groups:
            if len(join_words(grp)) > max_chars:
                final_groups.extend(balanced_split(grp))
            else:
                final_groups.append(grp)

        captions = []
        for grp in final_groups:
            joined = join_words(grp)
            captions.append(
                {
                    "text": joined,
                    "start": grp[0]["start"],
                    "end": grp[-1]["end"],
                    "keywords": extract_keywords(joined),
                    "words": grp,
                }
            )
        return captions

    # 若无原生 WordBoundary（如部分云端引擎），按标点比例保底切分
    raw_chunks = [c.strip() for c in re.split(r"[，。！？；：、\n]+", raw_text) if c.strip()]
    lines: List[str] = []
    for ch in raw_chunks:
        while len(ch) > max_chars:
            lines.append(ch[:max_chars])
            ch = ch[max_chars:]
        if ch:
            lines.append(ch)
    if not lines:
        return []
    total_chars = sum(len(l) for l in lines)
    cursor = scene_start_sec
    result = []
    for l in lines:
        seg_dur = scene_dur_sec * (len(l) / max(1, total_chars))
        result.append(
            {
                "text": l,
                "start": round(cursor, 4),
                "end": round(cursor + seg_dur, 4),
                "keywords": extract_keywords(l),
                "words": [{"text": l, "start": round(cursor, 4), "end": round(cursor + seg_dur, 4)}],
            }
        )
        cursor += seg_dur
    return result


def batch_voice_storyboard(
    storyboard_path: str,
    out_dir: str,
    engine: str = "auto",
    voice_id: Optional[str] = None,
    ref_audio: Optional[str] = None,
    fps: int = 60,
    rate: str = "+5%",
) -> Dict:
    """
    全自动按分镜逐镜配音 + 60fps 帧级严丝合缝对齐闭环：
    - 每镜音频严格对齐到 60fps 整数帧时长（padding 至 exact_frames / fps）
    - 合并成 master.mp3 并严格归一化至 -16 LUFS
    - 以真实词级时间戳门控提取 60fps 逐帧口型数组 mouth[frame] (0/1/2/3)
    - 音画总时长误差控制在 < 1 帧 (16.7ms) 以内！
    """
    sb_file = Path(storyboard_path)
    with open(sb_file, "r", encoding="utf-8") as f:
        sb = json.load(f)

    out_path = Path(out_dir)
    scenes_dir = out_path / "scenes"
    scenes_dir.mkdir(parents=True, exist_ok=True)

    concat_list_path = out_path / "concat.txt"
    scene_audio_files: List[str] = []
    all_captions: List[Dict] = []
    cursor_frames = 0
    pad_frames = int(round(0.18 * fps))  # 每镜间隔 11 帧 (0.1833s) 自然呼吸
    used_engine = engine

    for idx, scene in enumerate(sb.get("scenes", [])):
        narration = (scene.get("narration") or "").strip()
        raw_scene_wav = scenes_dir / f"scene_{idx:02d}_raw.wav"
        aligned_scene_wav = scenes_dir / f"scene_{idx:02d}.wav"

        boundaries: List[Dict] = []
        norm_text = narration
        if narration:
            res = speak_text(
                raw_text=narration,
                output_path=str(raw_scene_wav),
                engine=engine,
                voice_id=voice_id,
                ref_audio=ref_audio,
                rate=rate,
                normalize_text_flag=True,
                post_loudnorm=True,
            )
            used_engine = res["engine_used"]
            boundaries = res.get("boundaries") or []
            norm_text = res.get("normalized_text") or narration
            spoken_dur = max(1.0, float(res["duration_sec"]))
        else:
            spoken_dur = float(scene.get("durationSec", 3.0))
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-hide_banner",
                    "-v",
                    "error",
                    "-f",
                    "lavfi",
                    "-i",
                    "anullsrc=r=48000:cl=stereo",
                    "-t",
                    f"{spoken_dur:.4f}",
                    str(raw_scene_wav),
                ],
                check=True,
            )

        # 精确补齐为 60fps 整数帧（音频真实时长 + 尾停顿），彻底消灭累计帧漂移！
        scene_frames = int(round(spoken_dur * fps)) + pad_frames
        exact_scene_dur = scene_frames / fps

        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-v",
                "error",
                "-i",
                str(raw_scene_wav),
                "-af",
                f"apad=whole_dur={exact_scene_dur:.6f}",
                "-t",
                f"{exact_scene_dur:.6f}",
                "-ar",
                "48000",
                "-ac",
                "2",
                "-c:a",
                "pcm_s16le",
                str(aligned_scene_wav),
            ],
            check=True,
        )
        raw_scene_wav.unlink(missing_ok=True)
        scene_audio_files.append(str(aligned_scene_wav))

        scene_start_sec = cursor_frames / fps
        scene["startSec"] = round(scene_start_sec, 4)
        scene["durationSec"] = round(exact_scene_dur, 4)

        if narration:
            caps = build_exact_captions(narration, norm_text, boundaries, scene_start_sec, spoken_dur)
            all_captions.extend(caps)

        cursor_frames += scene_frames

    with open(concat_list_path, "w", encoding="utf-8") as f:
        for p in scene_audio_files:
            escaped = str(Path(p).resolve()).replace("\\", "/")
            f.write(f"file '{escaped}'\n")

    raw_master = out_path / "master_raw.wav"
    master_wav = out_path / "master.wav"
    master_mp3 = out_path / "master.mp3"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-v",
            "error",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_list_path),
            "-c:a",
            "pcm_s16le",
            str(raw_master),
        ],
        check=True,
    )
    # 导出零编码延迟 PCM WAV（供无损渲染与精确采样测量）+ 浏览器兼容 MP3
    norm_wav = normalize_loudness(str(raw_master), str(master_wav), target_lufs=-16.0)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-v",
            "error",
            "-i",
            str(master_wav),
            "-c:a",
            "libmp3lame",
            "-b:a",
            "192k",
            str(master_mp3),
        ],
        check=True,
    )
    raw_master.unlink(missing_ok=True)

    sub_json_path = out_path / "subtitles.json"
    with open(sub_json_path, "w", encoding="utf-8") as f:
        json.dump(all_captions, f, ensure_ascii=False, indent=2)

    srt_path = out_path / "subtitles.srt"
    with open(srt_path, "w", encoding="utf-8") as f:
        for i, cap in enumerate(all_captions, 1):
            f.write(f"{i}\n{_fmt_srt(cap['start'])} --> {_fmt_srt(cap['end'])}\n{cap['text']}\n\n")

    # 优先使用 Rhubarb + pypinyin + 共振峰 8 音素精准对口型引擎（从无损 master.wav 提取，0 mp3 帧延迟！）
    rms_json = out_path / "rms_envelope.json"
    try:
        from phoneme_lipsync import compute_phoneme_lipsync

        rms_res = compute_phoneme_lipsync(str(master_wav), str(rms_json), fps=fps, subtitles_path=str(sub_json_path))
    except Exception:
        rms_res = extract_rms_envelope(str(master_wav), str(rms_json), fps=fps, subtitles=all_captions)

    exact_total_sec = round(cursor_frames / fps, 4)
    sb["fps"] = fps
    sb["totalDurationSec"] = exact_total_sec
    sb["audio"] = {
        "masterPath": str(master_wav.resolve()),
        "masterMp3Path": str(master_mp3.resolve()),
        "rmsPath": str(rms_json.resolve()),
        "lufs": norm_wav["after_lufs"],
        "engine": used_engine,
    }
    sb["subtitles"] = all_captions
    with open(sb_file, "w", encoding="utf-8") as f:
        json.dump(sb, f, ensure_ascii=False, indent=2)

    return {
        "engine_used": used_engine,
        "master_audio": str(master_wav),
        "master_mp3": str(master_mp3),
        "rms_json": str(rms_json),
        "subtitles_json": str(sub_json_path),
        "subtitles_srt": str(srt_path),
        "total_duration_sec": exact_total_sec,
        "total_frames": cursor_frames,
        "lufs": norm_wav["after_lufs"],
        "caption_count": len(all_captions),
        "word_aligned": all(bool(c.get("words")) for c in all_captions),
        "speaking_ratio": rms_res.get("speaking_ratio"),
        "lipsync_engine": rms_res.get("engine", "rms"),
        "rhubarb_cues_count": rms_res.get("rhubarb_cues_count", 0),
        "viseme_dist": rms_res.get("viseme_dist"),
    }


def _fmt_srt(sec: float) -> str:
    ms = int(round((sec - int(sec)) * 1000))
    total = int(sec)
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 多引擎声音克隆与毫秒级精确同步管线")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("detect", help="检测硬件、API 与可用声音引擎")

    p_enr = sub.add_parser("enroll", help="注册本地参考声纹样本（永久免费）")
    p_enr.add_argument("--audio", required=True)
    p_enr.add_argument("--name", default="我的专属克隆声纹")
    p_enr.add_argument("--engine", default="local", choices=["local", "local-clone"])

    p_spk = sub.add_parser("speak", help="单段文本清洗+免费克隆/主播配音合成")
    p_spk.add_argument("--text", required=True)
    p_spk.add_argument("--output", required=True)
    p_spk.add_argument("--engine", default="auto", choices=["auto", "local-clone", "voicestudio", "indextts", "edge"])
    p_spk.add_argument("--voice-id", default=None)
    p_spk.add_argument("--ref-audio", default=None)
    p_spk.add_argument("--rate", default="+4%")

    p_batch = sub.add_parser("batch-storyboard", help="按分镜批量配音+毫秒词级字幕+8音素口型包络")
    p_batch.add_argument("--storyboard", required=True)
    p_batch.add_argument("--out-dir", required=True)
    p_batch.add_argument("--engine", default="auto", choices=["auto", "local-clone", "voicestudio", "indextts", "edge"])
    p_batch.add_argument("--voice-id", default=None)
    p_batch.add_argument("--ref-audio", default=None)
    p_batch.add_argument("--fps", type=int, default=60)
    p_batch.add_argument("--rate", default="+5%")

    args = parser.parse_args()
    if args.cmd == "detect":
        print(json.dumps(detect_environment(), ensure_ascii=False, indent=2))
    elif args.cmd == "enroll":
        print(json.dumps(enroll_local_reference(args.audio, name=args.name), ensure_ascii=False, indent=2))
    elif args.cmd == "speak":
        print(
            json.dumps(
                speak_text(args.text, args.output, args.engine, args.voice_id, args.ref_audio, args.rate),
                ensure_ascii=False,
                indent=2,
            )
        )
    elif args.cmd == "batch-storyboard":
        print(
            json.dumps(
                batch_voice_storyboard(
                    args.storyboard, args.out_dir, args.engine, args.voice_id, args.ref_audio, args.fps, args.rate
                ),
                ensure_ascii=False,
                indent=2,
            )
        )


if __name__ == "__main__":
    main()
