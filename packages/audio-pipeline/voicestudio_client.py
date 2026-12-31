#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio <-> VoiceStudio (debpalash/VoiceStudio v0.6.3+) 本地侧车桥接客户端

设计原则：
  1. 零额外 Python 依赖（纯标准库 urllib / json / base64 / mimetypes）
  2. 以独立本地服务（默认 http://127.0.0.1:3900）方式对接，不拷贝 AGPL-3.0 源码进仓库
  3. 完整支持：状态/安装探测、语音列表、声音克隆、文字描述声音设计 (Voice Design)、
     TTS 合成（优先 ElevenLabs 兼容 /with-timestamps 提取词级时间戳，自动兜底 OpenAI /v1/audio/speech）、
     ASR 转写（646 语言）
"""
import argparse
import base64
import json
import mimetypes
import os
import platform
import re
import shutil
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ROOT_DIR = Path(__file__).resolve().parents[2]
DEFAULT_API_URL = os.environ.get("VOICESTUDIO_API_URL") or os.environ.get("VOICESTUDIO_URL") or "http://127.0.0.1:3900"
API_KEY = os.environ.get("VOICESTUDIO_API_KEY") or os.environ.get("OMNIVOICE_API_KEY") or ""


def get_base_url() -> str:
    return (
        os.environ.get("VOICESTUDIO_API_URL")
        or os.environ.get("VOICESTUDIO_URL")
        or DEFAULT_API_URL
    ).rstrip("/")


def _auth_headers(extra: Optional[Dict[str, str]] = None, elevenlabs: bool = False) -> Dict[str, str]:
    headers: Dict[str, str] = {"User-Agent": "iPanStudio/1.0 (VoiceStudio Bridge)"}
    key = (os.environ.get("VOICESTUDIO_API_KEY") or os.environ.get("OMNIVOICE_API_KEY") or API_KEY).strip()
    if key:
        if elevenlabs:
            headers["xi-api-key"] = key
        else:
            headers["Authorization"] = f"Bearer {key}"
    if extra:
        headers.update(extra)
    return headers


def _http_json(
    method: str,
    path: str,
    payload: Optional[Dict[str, Any]] = None,
    timeout: float = 15.0,
    elevenlabs: bool = False,
) -> Tuple[int, Any, Dict[str, str]]:
    url = f"{get_base_url()}{path}"
    body = None
    headers = _auth_headers(elevenlabs=elevenlabs)
    if payload is not None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        resp_headers = {k.lower(): v for k, v in resp.headers.items()}
        try:
            data = json.loads(raw) if raw.strip() else {}
        except json.JSONDecodeError:
            data = {"raw": raw}
        return resp.status, data, resp_headers


def _http_bytes(
    method: str,
    path: str,
    payload: Optional[Dict[str, Any]] = None,
    timeout: float = 180.0,
    elevenlabs: bool = False,
) -> Tuple[int, bytes, Dict[str, str]]:
    url = f"{get_base_url()}{path}"
    body = None
    headers = _auth_headers(elevenlabs=elevenlabs)
    if payload is not None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = resp.read()
        resp_headers = {k.lower(): v for k, v in resp.headers.items()}
        return resp.status, data, resp_headers


def _encode_multipart(
    fields: Dict[str, str],
    files: List[Tuple[str, str]],
) -> Tuple[bytes, str]:
    boundary = f"----iPanVS{uuid.uuid4().hex}"
    chunks: List[bytes] = []
    for k, v in fields.items():
        chunks.append(f"--{boundary}\r\n".encode("utf-8"))
        chunks.append(f'Content-Disposition: form-data; name="{k}"\r\n\r\n'.encode("utf-8"))
        chunks.append(str(v).encode("utf-8"))
        chunks.append(b"\r\n")
    for field_name, file_path in files:
        fp = Path(file_path)
        if not fp.exists():
            raise FileNotFoundError(f"音频文件不存在: {file_path}")
        mime = mimetypes.guess_type(fp.name)[0] or "application/octet-stream"
        chunks.append(f"--{boundary}\r\n".encode("utf-8"))
        chunks.append(
            f'Content-Disposition: form-data; name="{field_name}"; filename="{fp.name}"\r\n'.encode("utf-8")
        )
        chunks.append(f"Content-Type: {mime}\r\n\r\n".encode("utf-8"))
        chunks.append(fp.read_bytes())
        chunks.append(b"\r\n")
    chunks.append(f"--{boundary}--\r\n".encode("utf-8"))
    return b"".join(chunks), f"multipart/form-data; boundary={boundary}"


def _http_multipart(
    path: str,
    fields: Dict[str, str],
    files: List[Tuple[str, str]],
    timeout: float = 120.0,
    elevenlabs: bool = False,
) -> Dict[str, Any]:
    url = f"{get_base_url()}{path}"
    body, content_type = _encode_multipart(fields, files)
    headers = _auth_headers({"Content-Type": content_type}, elevenlabs=elevenlabs)
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        return json.loads(raw) if raw.strip() else {}


def find_voicestudio_executable() -> Optional[str]:
    """跨平台自动探测本地是否已安装 VoiceStudio 桌面版 / AppImage / CLI"""
    env_bin = os.environ.get("VOICESTUDIO_BIN")
    if env_bin and Path(env_bin).exists():
        return str(Path(env_bin).resolve())

    on_path = shutil.which("voicestudio") or shutil.which("VoiceStudio")
    if on_path:
        return on_path

    candidates: List[Path] = []
    home = Path.home()
    local_app = os.environ.get("LOCALAPPDATA", "")
    prog_files = os.environ.get("PROGRAMFILES", "")
    sys_name = platform.system().lower()

    if "windows" in sys_name:
        if local_app:
            candidates.extend(
                [
                    Path(local_app) / "Programs" / "VoiceStudio" / "VoiceStudio.exe",
                    Path(local_app) / "Programs" / "voicestudio" / "VoiceStudio.exe",
                    Path(local_app) / "VoiceStudio" / "VoiceStudio.exe",
                ]
            )
        if prog_files:
            candidates.append(Path(prog_files) / "VoiceStudio" / "VoiceStudio.exe")
        candidates.extend(
            [
                ROOT_DIR / ".tools" / "voicestudio" / "VoiceStudio-0.6.3-win-x64.exe",
                ROOT_DIR / ".tools" / "voicestudio" / "VoiceStudio-0.6.3-win-arm64.exe",
            ]
        )
    elif "darwin" in sys_name:
        candidates.extend(
            [
                Path("/Applications/VoiceStudio.app/Contents/MacOS/VoiceStudio"),
                home / "Applications" / "VoiceStudio.app" / "Contents" / "MacOS" / "VoiceStudio",
            ]
        )
    else:
        candidates.extend(
            [
                ROOT_DIR / ".tools" / "voicestudio" / "VoiceStudio-0.6.3-linux-x64.AppImage",
                Path("/usr/bin/voicestudio"),
                Path("/usr/local/bin/voicestudio"),
                Path("/snap/bin/voicestudio"),
                home / ".local" / "bin" / "voicestudio",
                home / "Applications" / "VoiceStudio.AppImage",
            ]
        )
        # 检查 .tools/voicestudio/ 下的任意 AppImage
        vs_dir = ROOT_DIR / ".tools" / "voicestudio"
        if vs_dir.exists():
            candidates.extend(sorted(vs_dir.glob("*.AppImage"), reverse=True))

    for c in candidates:
        try:
            if c.exists():
                return str(c.resolve())
        except OSError:
            continue
    return None


def find_installer_artifact() -> Optional[str]:
    vs_dir = ROOT_DIR / ".tools" / "voicestudio"
    if not vs_dir.exists():
        return None
    for pat in ("*.exe", "*.AppImage", "*.deb", "*.dmg"):
        hits = sorted(vs_dir.glob(pat), reverse=True)
        if hits:
            return str(hits[0].resolve())
    return None


def get_status(timeout: float = 0.8) -> Dict[str, Any]:
    base_url = get_base_url()
    exe = find_voicestudio_executable()
    installer = find_installer_artifact()
    online = False
    capabilities: Optional[Dict[str, Any]] = None
    active_engine = None
    tts_engines: List[Dict[str, Any]] = []
    profiles: List[Dict[str, Any]] = []
    error_msg: Optional[str] = None

    try:
        _, health, _ = _http_json("GET", "/health", timeout=timeout)
        online = bool(health is not None)
    except Exception as e:
        error_msg = str(e)

    if online:
        try:
            _, caps, _ = _http_json("GET", "/.well-known/voicestudio-speech", timeout=1.2)
            if isinstance(caps, dict):
                capabilities = caps
        except Exception:
            pass
        try:
            _, eng_data, _ = _http_json("GET", "/engines/tts", timeout=1.2)
            if isinstance(eng_data, dict):
                active_engine = eng_data.get("active") or eng_data.get("active_engine")
                raw_list = eng_data.get("engines") or []
                if isinstance(raw_list, list):
                    tts_engines = raw_list
                elif isinstance(raw_list, dict):
                    tts_engines = [{"id": k, **(v if isinstance(v, dict) else {})} for k, v in raw_list.items()]
            elif isinstance(eng_data, list):
                tts_engines = eng_data
        except Exception:
            pass
        try:
            v_res = list_voices(timeout=1.2)
            profiles = [v for v in v_res if v.get("type") == "profile"]
        except Exception:
            pass

    return {
        "online": online,
        "installed": bool(exe or online),
        "executable_path": exe,
        "installer_path": installer,
        "api_url": base_url,
        "version_target": "v0.6.3",
        "repo_url": "https://github.com/debpalash/VoiceStudio",
        "license_notice": "VoiceStudio 为 AGPL-3.0 开源本地侧车服务；默认 OmniVoice 权重为 CC-BY-NC（商用请在模型库选用允许商用的引擎）",
        "active_engine": active_engine,
        "profile_count": len(profiles),
        "profiles": profiles,
        "tts_engines": tts_engines[:16],
        "capabilities_protocol": capabilities.get("protocol") if isinstance(capabilities, dict) else None,
        "error": None if online else error_msg,
    }


def list_voices(timeout: float = 5.0) -> List[Dict[str, Any]]:
    try:
        _, data, _ = _http_json("GET", "/v1/audio/voices", timeout=timeout)
        if isinstance(data, dict) and isinstance(data.get("voices"), list):
            return data["voices"]
        if isinstance(data, list):
            return data
    except Exception:
        pass
    # 兜底尝试 /profiles
    try:
        _, data, _ = _http_json("GET", "/profiles", timeout=timeout)
        rows = data.get("profiles", data) if isinstance(data, dict) else data
        if isinstance(rows, list):
            return [
                {
                    "voice_id": r.get("id") or r.get("voice_id"),
                    "name": r.get("name"),
                    "type": "profile",
                    "language": r.get("language", "Auto"),
                    "kind": r.get("kind", "clone"),
                }
                for r in rows
                if isinstance(r, dict)
            ]
    except Exception:
        pass
    return []


def describe_voice(description: str, timeout: float = 10.0) -> Dict[str, Any]:
    _, data, _ = _http_json("POST", "/design/describe", {"description": description}, timeout=timeout)
    return data if isinstance(data, dict) else {}


def design_voice(
    name: str,
    description: str,
    language: str = "zh",
    seed: int = 42,
    timeout: float = 180.0,
) -> Dict[str, Any]:
    """用自然语言描述在 VoiceStudio 里创建全新的稳定设计音色 (kind='design')"""
    parsed = describe_voice(description, timeout=15.0)
    attrs = parsed.get("attrs") or {}
    instruct = parsed.get("instruct") or ""
    if not attrs or all(str(v).lower() == "auto" for v in attrs.values()):
        raise ValueError(
            "未能从描述中解析出有效的声音属性，请包含如性别/年龄/音调/风格/口音词（例如：young male, deep warm voice, calm narrator）"
        )
    fields = {
        "name": name.strip() or "设计音色",
        "kind": "design",
        "vd_states": json.dumps(attrs, ensure_ascii=False),
        "instruct": instruct,
        "language": language,
        "seed": str(int(seed)),
        "description": description.strip(),
    }
    res = _http_multipart("/profiles", fields=fields, files=[], timeout=timeout)
    return {"profile": res, "parsed": parsed}


def enroll_clone_voice(
    audio_path: str,
    name: str = "iPan 克隆声纹",
    language: str = "zh",
    timeout: float = 120.0,
) -> Dict[str, Any]:
    """上传 5~15 秒干净参考音频到 VoiceStudio 创建即时克隆声纹"""
    fields = {
        "name": name.strip() or "iPan 克隆声纹",
        "labels": json.dumps({"language": language}, ensure_ascii=False),
    }
    res = _http_multipart(
        "/elevenlabs/v1/voices/add",
        fields=fields,
        files=[("files", audio_path)],
        timeout=timeout,
        elevenlabs=True,
    )
    return {
        "voice_id": res.get("voice_id"),
        "name": name.strip(),
        "language": language,
        "engine": "voicestudio",
        "raw": res,
    }


def _alignment_to_word_boundaries(alignment: Optional[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """将 ElevenLabs 兼容的字符级 alignment 聚合成 iPanStudio 通用的词级 WordBoundary"""
    if not isinstance(alignment, dict):
        return []
    chars = alignment.get("characters") or []
    starts = alignment.get("character_start_times_seconds") or []
    ends = alignment.get("character_end_times_seconds") or []
    if not chars or len(chars) != len(starts) or len(chars) != len(ends):
        return []

    boundaries: List[Dict[str, Any]] = []
    ascii_buf = ""
    ascii_start = 0.0
    ascii_end = 0.0

    def flush_ascii() -> None:
        nonlocal ascii_buf
        if ascii_buf.strip():
            boundaries.append(
                {"text": ascii_buf.strip(), "start": round(ascii_start, 4), "end": round(ascii_end, 4)}
            )
        ascii_buf = ""

    for ch, s, e in zip(chars, starts, ends):
        c = str(ch)
        sf = float(s)
        ef = max(sf, float(e))
        if c.isspace() or c in "，。！？；：、,.!?;:\"'()[]（）【】—…":
            flush_ascii()
            continue
        if re.match(r"^[A-Za-z0-9._+-]$", c):
            if not ascii_buf:
                ascii_start = sf
            ascii_buf += c
            ascii_end = ef
        else:
            flush_ascii()
            boundaries.append({"text": c, "start": round(sf, 4), "end": round(ef, 4)})
    flush_ascii()
    return boundaries


def synthesize_speech(
    text: str,
    output_path: str,
    voice_id: str = "default",
    model: str = "omnivoice",
    speed: float = 1.0,
    language: str = "zh",
    instruct: Optional[str] = None,
    with_timestamps: bool = True,
    timeout: float = 240.0,
) -> Tuple[str, List[Dict[str, Any]], Dict[str, Any]]:
    """
    调用本地 VoiceStudio (:3900) 合成语音：
      1. 优先尝试 /elevenlabs/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128
         拿到音频 + 字符级时间戳（自动聚合成词级 boundaries）
      2. 兼容兜底 OpenAI 接口 POST /v1/audio/speech
    """
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    safe_voice = urllib.parse.quote((voice_id or "default").strip(), safe="")
    speed_clamped = max(0.5, min(2.0, float(speed)))
    meta: Dict[str, Any] = {"voice_id": voice_id or "default", "model": model}

    if with_timestamps:
        try:
            el_payload: Dict[str, Any] = {
                "text": text,
                "model_id": model or "eleven_multilingual_v2",
                "voice_settings": {"speed": speed_clamped},
            }
            if language:
                el_payload["language_code"] = language
            _, data, resp_headers = _http_json(
                "POST",
                f"/elevenlabs/v1/text-to-speech/{safe_voice}/with-timestamps?output_format=mp3_44100_128",
                payload=el_payload,
                timeout=timeout,
                elevenlabs=True,
            )
            b64 = data.get("audio_base64") if isinstance(data, dict) else None
            if b64:
                audio_bytes = base64.b64decode(b64)
                out.write_bytes(audio_bytes)
                alignment = data.get("normalized_alignment") or data.get("alignment")
                boundaries = _alignment_to_word_boundaries(alignment)
                meta["mode"] = "elevenlabs_with_timestamps"
                meta["alignment_method"] = resp_headers.get("x-omnivoice-alignment", "unknown")
                return str(out), boundaries, meta
        except Exception as e:
            meta["timestamp_fallback_reason"] = str(e)

    # 兜底使用 OpenAI 兼容接口 POST /v1/audio/speech
    ext = out.suffix.lower().lstrip(".")
    fmt = ext if ext in ("mp3", "wav", "opus", "flac", "pcm") else "mp3"
    oai_payload: Dict[str, Any] = {
        "model": model or "omnivoice",
        "input": text,
        "voice": voice_id or "default",
        "response_format": fmt,
        "speed": speed_clamped,
    }
    if language:
        oai_payload["language"] = language
    if instruct:
        oai_payload["instruct"] = instruct
    _, audio_bytes, _ = _http_bytes("POST", "/v1/audio/speech", payload=oai_payload, timeout=timeout)
    out.write_bytes(audio_bytes)
    meta["mode"] = "openai_audio_speech"
    return str(out), [], meta


def transcribe_audio(
    audio_path: str,
    language: Optional[str] = None,
    timeout: float = 300.0,
) -> Dict[str, Any]:
    fields: Dict[str, str] = {"model": "whisper-1", "response_format": "verbose_json"}
    if language:
        fields["language"] = language
    return _http_multipart(
        "/v1/audio/transcriptions",
        fields=fields,
        files=[("file", audio_path)],
        timeout=timeout,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="iPanStudio VoiceStudio (debpalash/VoiceStudio) 本地侧车桥接工具")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("status", help="探测本地 VoiceStudio 安装状态、服务在线态与已加载引擎")
    sub.add_parser("voices", help="列出 VoiceStudio 可用克隆/设计音色与别名")

    p_desc = sub.add_parser("describe", help="将自然语言描述映射为 VoiceStudio 声音设计属性")
    p_desc.add_argument("--description", required=True)

    p_des = sub.add_parser("design", help="用自然语言描述在 VoiceStudio 中创建设计音色")
    p_des.add_argument("--name", required=True)
    p_des.add_argument("--description", required=True)
    p_des.add_argument("--language", default="zh")
    p_des.add_argument("--seed", type=int, default=42)

    p_enr = sub.add_parser("enroll", help="上传参考音频到 VoiceStudio 创建即时克隆音色")
    p_enr.add_argument("--audio", required=True)
    p_enr.add_argument("--name", default="iPan 克隆声纹")
    p_enr.add_argument("--language", default="zh")

    p_spk = sub.add_parser("speak", help="调用本地 VoiceStudio 合成语音")
    p_spk.add_argument("--text", required=True)
    p_spk.add_argument("--output", required=True)
    p_spk.add_argument("--voice-id", default="default")
    p_spk.add_argument("--model", default="omnivoice")
    p_spk.add_argument("--speed", type=float, default=1.0)
    p_spk.add_argument("--language", default="zh")
    p_spk.add_argument("--instruct", default=None)

    p_tr = sub.add_parser("transcribe", help="调用本地 VoiceStudio ASR 转写音视频")
    p_tr.add_argument("--audio", required=True)
    p_tr.add_argument("--language", default=None)

    args = parser.parse_args()
    try:
        if args.cmd == "status":
            print(json.dumps(get_status(), ensure_ascii=False, indent=2))
        elif args.cmd == "voices":
            print(json.dumps({"ok": True, "voices": list_voices()}, ensure_ascii=False, indent=2))
        elif args.cmd == "describe":
            print(json.dumps({"ok": True, **describe_voice(args.description)}, ensure_ascii=False, indent=2))
        elif args.cmd == "design":
            print(
                json.dumps(
                    {"ok": True, **design_voice(args.name, args.description, args.language, args.seed)},
                    ensure_ascii=False,
                    indent=2,
                )
            )
        elif args.cmd == "enroll":
            print(
                json.dumps(
                    {"ok": True, **enroll_clone_voice(args.audio, args.name, args.language)},
                    ensure_ascii=False,
                    indent=2,
                )
            )
        elif args.cmd == "speak":
            out_path, boundaries, meta = synthesize_speech(
                text=args.text,
                output_path=args.output,
                voice_id=args.voice_id,
                model=args.model,
                speed=args.speed,
                language=args.language,
                instruct=args.instruct,
            )
            print(
                json.dumps(
                    {"ok": True, "output": out_path, "boundaries": boundaries, "meta": meta},
                    ensure_ascii=False,
                    indent=2,
                )
            )
        elif args.cmd == "transcribe":
            print(json.dumps({"ok": True, **transcribe_audio(args.audio, args.language)}, ensure_ascii=False, indent=2))
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="replace")
        print(json.dumps({"ok": False, "error": f"VoiceStudio HTTP {e.code}: {detail[:400]}"}, ensure_ascii=False))
        sys.exit(1)
    except Exception as e:
        print(json.dumps({"ok": False, "error": str(e)}, ensure_ascii=False))
        sys.exit(1)


if __name__ == "__main__":
    main()
