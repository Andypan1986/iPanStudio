#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 广播级专业剪辑音效库合成器 (Zero-Copyright 48kHz Stereo DSP SFX)
借鉴 Video Shotcraft / CapCut / Freesound 爆款剪辑高频音效配方，纯本地 DSP 合成 10 款电影级过渡与踩点 SFX：
  - whoosh_fast / whoosh_soft: 扫频滤波空气呼啸转场
  - pop_bubble: 弹性音高上挑气泡提示
  - ding_chime: 晶莹泛音重点叮响
  - shutter_snap: 干脆双段机械快门
  - glitch_hit: 赛博科技瞬态脉冲
  - riser_whoosh: 悬念低频到高频情绪抬升
  - bass_drop: 金句重低音冲击 Sub-drop
  - type_click: 机械键盘清脆敲击
  - success_chord: 质检通过柔和电影感大九和弦
"""
import argparse
import json
from pathlib import Path
from typing import Dict, List

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, filtfilt, sosfilt

SR = 48000


def _norm_stereo(left: np.ndarray, right: np.ndarray | None = None, peak_db: float = -3.0) -> np.ndarray:
    if right is None:
        right = left.copy()
    stereo = np.stack([left, right], axis=1).astype(np.float64)
    # 防爆音极短淡入淡出
    fade = min(int(0.004 * SR), len(stereo) // 4)
    if fade > 1:
        ramp = np.linspace(0.0, 1.0, fade)
        stereo[:fade] *= ramp[:, None]
        stereo[-fade:] *= ramp[::-1, None]
    mx = float(np.max(np.abs(stereo))) + 1e-9
    target = 10 ** (peak_db / 20.0)
    stereo = np.clip(stereo / mx * target, -0.98, 0.98)
    return (stereo * 32767.0).astype(np.int16)


def _swept_noise_whoosh(duration: float, f_low: float, f_high: float, peak_pos: float, seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(SR * duration)
    t = np.linspace(0, duration, n, endpoint=False)
    noise = rng.standard_normal(n)

    # 分帧时变带通扫频 + 立体声微延迟增加空间纵深
    chunk = 480
    out_l = np.zeros(n)
    out_r = np.zeros(n)
    env = np.exp(-0.5 * ((t - duration * peak_pos) / (duration * 0.22)) ** 2)
    env *= np.sin(np.pi * np.clip(t / duration, 0, 1)) ** 0.7

    for i in range(0, n, chunk):
        end = min(n, i + chunk)
        prog = (i + end) * 0.5 / n
        bell = np.sin(np.pi * prog) ** 1.3
        fc = f_low + (f_high - f_low) * bell
        bw = max(120.0, fc * 0.65)
        lo = max(60.0, fc - bw * 0.5) / (SR * 0.5)
        hi = min(SR * 0.45, fc + bw * 0.5) / (SR * 0.5)
        sos = butter(3, [lo, hi], btype="band", output="sos")
        seg = sosfilt(sos, noise[max(0, i - 240):end])
        seg = seg[-(end - i):]
        out_l[i:end] = seg
        out_r[i:end] = seg * (0.85 + 0.3 * prog)

    # 轻微低频气流托底
    sub = np.sin(2 * np.pi * (65 + 45 * np.sin(np.pi * t / duration)) * t) * 0.22
    out_l = (out_l + sub) * env
    out_r = (np.roll(out_r, int(0.006 * SR)) + sub) * env
    return _norm_stereo(out_l, out_r, peak_db=-4.0)


def synth_pop_bubble() -> np.ndarray:
    dur = 0.22
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    # 音高快速上扬的弹性水泡 Pop
    f = 240.0 + 780.0 * (1 - np.exp(-t * 28.0))
    phase = 2 * np.pi * np.cumsum(f) / SR
    env = (1 - np.exp(-t * 180.0)) * np.exp(-t * 20.0)
    sig = (np.sin(phase) + 0.25 * np.sin(2 * phase)) * env
    return _norm_stereo(sig, sig, peak_db=-4.5)


def synth_ding_chime() -> np.ndarray:
    dur = 0.85
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    # 晶莹高光钟琴（基频 + 温柔五度/八度泛音）
    freqs = [1046.5, 1567.98, 2093.0, 3135.96]
    amps = [1.0, 0.45, 0.28, 0.14]
    decays = [5.2, 6.8, 8.5, 11.0]
    sig_l = np.zeros(n)
    sig_r = np.zeros(n)
    attack = 1 - np.exp(-t * 260.0)
    for idx, (f, a, d) in enumerate(zip(freqs, amps, decays)):
        sig_l += a * np.sin(2 * np.pi * f * t) * np.exp(-t * d)
        sig_r += a * np.sin(2 * np.pi * (f * (1.0012 if idx % 2 else 0.9991)) * t) * np.exp(-t * d)
    return _norm_stereo(sig_l * attack, sig_r * attack, peak_db=-5.0)


def synth_shutter_snap() -> np.ndarray:
    rng = np.random.default_rng(2026)
    dur = 0.18
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = rng.standard_normal(n)
    sos = butter(3, [1200 / (SR * 0.5), 7800 / (SR * 0.5)], btype="band", output="sos")
    crisp = sosfilt(sos, noise)
    # 双段机械帘幕感：第一击 0.01s，第二击 0.055s
    e1 = np.exp(-((t - 0.012) / 0.008) ** 2)
    e2 = 0.65 * np.exp(-((t - 0.056) / 0.011) ** 2)
    click = crisp * (e1 + e2) + 0.35 * np.sin(2 * np.pi * 190 * t) * e1
    return _norm_stereo(click, np.roll(click, 18), peak_db=-4.0)


def synth_glitch_hit() -> np.ndarray:
    rng = np.random.default_rng(8848)
    dur = 0.28
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    # 赛博数字切片短促脉冲 + 颗粒调制
    carrier = np.sign(np.sin(2 * np.pi * (140 + 480 * np.exp(-t * 16)) * t))
    mod = (np.sin(2 * np.pi * 42 * t) > -0.2).astype(float)
    noise = rng.standard_normal(n) * 0.35
    sos = butter(3, [350 / (SR * 0.5), 5600 / (SR * 0.5)], btype="band", output="sos")
    sig = sosfilt(sos, carrier * 0.55 + noise) * mod * np.exp(-t * 11.5)
    return _norm_stereo(sig, np.roll(sig, 40) * 0.9, peak_db=-4.5)


def synth_riser_whoosh() -> np.ndarray:
    rng = np.random.default_rng(999)
    dur = 0.72
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    prog = t / dur
    # 指数上升频率 + 呼吸噪波
    f = 130.0 * (2 ** (prog * 3.1))
    phase = 2 * np.pi * np.cumsum(f) / SR
    tone = (np.sin(phase) + 0.35 * np.sin(1.5 * phase)) * (prog ** 1.8)
    sos = butter(2, [400 / (SR * 0.5), 4200 / (SR * 0.5)], btype="band", output="sos")
    air = sosfilt(sos, rng.standard_normal(n)) * (prog ** 2.2) * 0.45
    tail_cut = np.where(prog > 0.92, np.maximum(0.0, 1 - (prog - 0.92) / 0.08), 1.0)
    sig = (tone * 0.65 + air) * tail_cut
    return _norm_stereo(sig, np.roll(sig, 30), peak_db=-4.5)


def synth_bass_drop() -> np.ndarray:
    dur = 0.65
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    # 电影预告片 Sub-Bass 下潜冲击
    f = 135.0 * np.exp(-t * 6.5) + 38.0
    phase = 2 * np.pi * np.cumsum(f) / SR
    sub = np.sin(phase) * (1 - np.exp(-t * 140.0)) * np.exp(-t * 4.2)
    punch = np.sin(2 * np.pi * 240 * t) * np.exp(-t * 36.0) * 0.35
    sig = np.tanh((sub + punch) * 1.45)
    return _norm_stereo(sig, sig, peak_db=-3.5)


def synth_type_click() -> np.ndarray:
    rng = np.random.default_rng(42)
    dur = 0.09
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    sos = butter(3, [1800 / (SR * 0.5), 8800 / (SR * 0.5)], btype="band", output="sos")
    tap = sosfilt(sos, rng.standard_normal(n)) * np.exp(-t * 95.0)
    body = np.sin(2 * np.pi * 620 * t) * np.exp(-t * 110.0) * 0.3
    sig = tap + body
    return _norm_stereo(sig, sig, peak_db=-5.0)


def synth_success_chord() -> np.ndarray:
    dur = 0.95
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    # 温暖科技感 Cmaj9 琶音和弦 (C5, E5, G5, B5, D6)
    notes = [(523.25, 0.00), (659.25, 0.055), (783.99, 0.11), (987.77, 0.165), (1174.66, 0.22)]
    sig_l = np.zeros(n)
    sig_r = np.zeros(n)
    for idx, (freq, delay) in enumerate(notes):
        dt = np.maximum(0.0, t - delay)
        mask = (t >= delay).astype(float)
        env = (1 - np.exp(-dt * 90.0)) * np.exp(-dt * 3.8) * mask
        tone = np.sin(2 * np.pi * freq * dt) + 0.18 * np.sin(4 * np.pi * freq * dt)
        pan_l = 0.65 if idx % 2 == 0 else 0.42
        pan_r = 1.0 - pan_l + 0.15
        sig_l += tone * env * pan_l
        sig_r += tone * env * pan_r
    return _norm_stereo(sig_l, sig_r, peak_db=-5.0)


def synth_ui_click() -> np.ndarray:
    """守拙基底主力：低中频实心微动开关点击（卡片弹出/按钮点击/元素落位通用骨架）"""
    rng = np.random.default_rng(1042)
    dur = 0.11
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    # 壳体低中频木质/塑料共鸣 + 极短清脆瞬态（不刺耳，耐听厚实）
    body = np.sin(2 * np.pi * (210 * np.exp(-t * 32) + 125) * t) * np.exp(-t * 68.0)
    sos = butter(3, [900 / (SR * 0.5), 4200 / (SR * 0.5)], btype="band", output="sos")
    snap = sosfilt(sos, rng.standard_normal(n)) * np.exp(-t * 140.0) * 0.65
    # 极轻回弹尾音（约 48ms 处模拟微动释放）
    rel_t = np.maximum(0.0, t - 0.048)
    rel_mask = (t >= 0.048).astype(float)
    release = np.sin(2 * np.pi * 340 * rel_t) * np.exp(-rel_t * 120.0) * rel_mask * 0.22
    sig = (body * 0.85 + snap + release)
    return _norm_stereo(sig, np.roll(sig, 6), peak_db=-4.0)


def synth_soft_click() -> np.ndarray:
    """守拙基底主力：柔和轻触落位（适合连续卡片/辅助信息落位，听感柔和不炸耳）"""
    rng = np.random.default_rng(2042)
    dur = 0.095
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    body = np.sin(2 * np.pi * (175 * np.exp(-t * 24) + 110) * t) * np.exp(-t * 58.0)
    sos = butter(2, [550 / (SR * 0.5), 2400 / (SR * 0.5)], btype="band", output="sos")
    tap = sosfilt(sos, rng.standard_normal(n)) * np.exp(-t * 115.0) * 0.38
    sig = body * 0.9 + tap
    return _norm_stereo(sig, np.roll(sig, 4), peak_db=-6.0)


def synth_select_confirm() -> np.ndarray:
    """守拙高频中和层：清脆晶体确认音（前滚入 + 约 135ms 锁定主峰，用于里程碑/定格提亮）"""
    dur = 0.38
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    # 前导极轻气声起势 + 135ms 主确认晶体泛音（C6 -> G6 清亮但不刺耳）
    lead = np.sin(2 * np.pi * 784.0 * t) * np.exp(-((t - 0.045) / 0.025) ** 2) * 0.24
    dt = np.maximum(0.0, t - 0.132)
    mask = (t >= 0.132).astype(float)
    attack = (1 - np.exp(-dt * 280.0)) * np.exp(-dt * 15.0) * mask
    hi = (
        np.sin(2 * np.pi * 1318.5 * dt) * 0.72
        + np.sin(2 * np.pi * 1975.5 * dt) * 0.34
        + np.sin(2 * np.pi * 2637.0 * dt) * 0.15
    ) * attack
    sig_l = lead + hi
    sig_r = lead * 0.92 + np.roll(hi, 14) * 1.04
    return _norm_stereo(sig_l, sig_r, peak_db=-5.5)


def synth_paper_slap() -> np.ndarray:
    """守拙活版油墨剪纸专用：厚实纸片拍下 + 轻柔纤维摩擦尾声"""
    rng = np.random.default_rng(3042)
    dur = 0.26
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = rng.standard_normal(n)
    # 纸张滑入摩擦（0~0.09s）+ 拍平厚重落纸声（0.085s 峰值）
    sos_brush = butter(2, [900 / (SR * 0.5), 5200 / (SR * 0.5)], btype="band", output="sos")
    brush = sosfilt(sos_brush, noise) * np.exp(-((t - 0.055) / 0.036) ** 2) * 0.45
    sos_thump = butter(2, [140 / (SR * 0.5), 1150 / (SR * 0.5)], btype="band", output="sos")
    thump = sosfilt(sos_thump, noise) * np.exp(-((t - 0.092) / 0.022) ** 2) * 0.95
    sub = np.sin(2 * np.pi * (145 * np.exp(-np.maximum(0.0, t - 0.085) * 28) + 68) * t) * np.exp(
        -((t - 0.092) / 0.024) ** 2
    ) * 0.55
    sig = brush + thump + sub
    return _norm_stereo(sig, np.roll(sig, 22) * 0.94, peak_db=-4.5)


SFX_RECIPES: List[Dict] = [
    {"id": "whoosh_fast", "name": "疾风转场 Whoosh", "category": "基底·转场", "desc": "高频切镜疾风呼啸，适合快节奏滑入/冲焦", "fn": lambda: _swept_noise_whoosh(0.36, 280, 3200, 0.48, 11)},
    {"id": "whoosh_soft", "name": "丝滑空气过渡", "category": "基底·转场", "desc": "柔和低噪空气流，适合苹果风/社论风叠化", "fn": lambda: _swept_noise_whoosh(0.48, 180, 1650, 0.50, 22)},
    {"id": "ui_click", "name": "守拙微动点击 Click", "category": "基底·触发", "desc": "低中频实心开关触感，卡片弹出/鼠标点击/元素落位首选骨架", "fn": synth_ui_click},
    {"id": "soft_click", "name": "柔和落位轻碰 Soft", "category": "基底·触发", "desc": "偏暗克制轻点，适合密集列表后半段与辅助卡片落位", "fn": synth_soft_click},
    {"id": "paper_slap", "name": "活版剪纸拍落 Paper", "category": "基底·质感", "desc": "纸张纤维摩擦+厚实拍平声，专配 IP25 活版油墨剪纸拼贴", "fn": synth_paper_slap},
    {"id": "select_confirm", "name": "焦点锁定提亮 Select", "category": "高频·中和", "desc": "135ms 晶体确认峰，克制用于里程碑定格帧中和低频厚重感", "fn": synth_select_confirm},
    {"id": "pop_bubble", "name": "气泡弹出 Pop", "category": "提示", "desc": "轻快气泡弹跳，适合要点卡片/AI对话气泡弹出", "fn": synth_pop_bubble},
    {"id": "ding_chime", "name": "重点高亮 Ding", "category": "高频·强调", "desc": "清脆泛音铃响，适合 KPI 数字与核心结论点亮", "fn": synth_ding_chime},
    {"id": "shutter_snap", "name": "相机快门 Snap", "category": "基底·转场", "desc": "干脆快门双响，适合闪切/录屏抓拍/对比切换", "fn": synth_shutter_snap},
    {"id": "glitch_hit", "name": "赛博脉冲 Glitch", "category": "科技", "desc": "极客电子故障冲击，适合代码终端与痛点划除", "fn": synth_glitch_hit},
    {"id": "riser_whoosh", "name": "悬念抬升 Riser", "category": "情绪", "desc": "情绪蓄力抬升，适合揭晓真相与大招前奏", "fn": synth_riser_whoosh},
    {"id": "bass_drop", "name": "电影重低音 Drop", "category": "爆点", "desc": "电影级 Sub-Bass 砸字冲击，适合巨型金句开场", "fn": synth_bass_drop},
    {"id": "type_click", "name": "机械键盘敲击", "category": "基底·实操", "desc": "清脆键帽敲击声，适合代码终端与打字机动画", "fn": synth_type_click},
    {"id": "success_chord", "name": "达成和弦 Chime", "category": "高频·收尾", "desc": "温暖 Cmaj9 成就和弦，适合 QA 验收与三连结尾", "fn": synth_success_chord},
]


def build_sfx_library(out_dir: str) -> Dict:
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    items = []
    for rec in SFX_RECIPES:
        wav_data = rec["fn"]()
        fname = f"{rec['id']}.wav"
        fpath = out / fname
        wavfile.write(str(fpath), SR, wav_data)
        items.append(
            {
                "id": rec["id"],
                "name": rec["name"],
                "category": rec["category"],
                "description": rec["desc"],
                "filename": fname,
                "url": f"/static/vault/assets/sfx/{fname}",
                "durationSec": round(len(wav_data) / SR, 3),
                "sizeBytes": fpath.stat().st_size,
            }
        )
    manifest_path = out / "manifest.json"
    manifest_path.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"ok": True, "count": len(items), "dir": str(out), "manifest": str(manifest_path), "items": items}


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 广播级 SFX 音效库生成器")
    default_out = str(Path(__file__).resolve().parents[2] / "vault" / "assets" / "sfx")
    parser.add_argument("--out-dir", default=default_out)
    args = parser.parse_args()
    print(json.dumps(build_sfx_library(args.out_dir), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
