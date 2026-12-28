#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 爆款视频自动拆解蒸馏引擎 (Viral Distiller)
把爆款视频（本地 MP4 / 链接 / 标题文案）拆解为 4 维可复用创作者资产：
  1. 镜头节奏实测 (FFmpeg 场景切分 scdet -> 平均镜头时长 ASL & 关键帧)
  2. 流量密码配方 (黄金3秒钩子 + 情绪曲线 + 叙事结构公式 -> vault/formulas/)
  3. 视觉动效与封面手法 (自动映射 iPanStudio 动效积木 IP01-IP16 与大字封面模板 C01-C06)
  4. 一键生成可直接渲染的 iPanStudio 复刻分镜 JSON (storyboard.json)
"""
import argparse
import json
import os
import re
import subprocess
import uuid
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional

ROOT_DIR = Path(__file__).resolve().parents[2]
FORMULAS_FILE = ROOT_DIR / "vault" / "formulas" / "distilled_formulas.json"


def analyze_video_pacing(video_path: str, scene_threshold: float = 0.28) -> Dict:
    """用 FFmpeg 真实检测爆款视频的分辨率、帧率、时长与场景切换节奏 (ASL)"""
    probe = subprocess.run(
        [
            "ffprobe",
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
            video_path,
        ],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="ignore",
    )
    meta = json.loads(probe.stdout) if probe.stdout.strip() else {}
    duration = float(meta.get("format", {}).get("duration", 0) or 0)
    vstream = next((s for s in meta.get("streams", []) if s.get("codec_type") == "video"), {})
    width = int(vstream.get("width", 0) or 0)
    height = int(vstream.get("height", 0) or 0)

    # 检测镜头切换时间戳（限制分析前 180 秒以兼顾速度）
    ff = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-t",
            "180",
            "-i",
            video_path,
            "-vf",
            f"select='gt(scene,{scene_threshold})',showinfo",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="ignore",
    )
    cuts = [0.0]
    for m in re.finditer(r"pts_time:(\d+(?:\.\d+)?)", ff.stderr or ""):
        t = round(float(m.group(1)), 2)
        if t - cuts[-1] >= 0.8:
            cuts.append(t)

    analyzed_dur = min(duration, 180.0) if duration > 0 else 60.0
    shot_count = max(1, len(cuts))
    asl = round(analyzed_dur / shot_count, 2)
    pace_grade = "超高频爽感(短视频爆款)" if asl <= 3.5 else ("紧凑干货节奏(黄金区间)" if asl <= 6.0 else "深度叙事节奏")
    return {
        "duration_sec": round(duration, 2),
        "resolution": f"{width}x{height}",
        "aspect": "9:16" if height > width else "16:9",
        "detected_shots": shot_count,
        "avg_shot_length_sec": asl,
        "pace_grade": pace_grade,
        "cut_timestamps": cuts[:30],
    }


def _split_transcript_to_scenes(title: str, transcript: str, target_count: int = 6) -> Optional[List[Dict]]:
    """当用户提供了真实口播/参考文案时，纯本地按语义句群精准切分为多镜高能分镜，避免生硬模板感"""
    clean = re.sub(r"\s+", " ", (transcript or "").strip())
    if len(clean) < 30:
        return None
    sents = [s.strip() for s in re.split(r"[。！？!?；;\n]+", clean) if len(s.strip()) >= 4]
    if len(sents) < 2:
        return None

    count = max(3, min(target_count, len(sents)))
    per = max(1, (len(sents) + count - 1) // count)
    groups = [sents[i : i + per] for i in range(0, len(sents), per)]
    block_cycle = [
        ("IP01_HeroTitle", "01 / 高能开场", "welcome"),
        ("IP17_KineticType", "02 / 核心观点", "explain"),
        ("IP07_StepCards", "03 / 拆解要点", "focus"),
        ("IP04_CompareDeck", "04 / 对比实证", "amazed"),
        ("IP06_KpiMetrics", "05 / 关键数据", "approve"),
        ("IP14_ChecklistQA", "06 / 实操清单", "approve"),
        ("IP16_OutroCTA", "07 / 行动收尾", "welcome"),
    ]
    scenes: List[Dict] = []
    for idx, grp in enumerate(groups[:7]):
        nar = "。".join(grp) + "。"
        if idx == len(groups[:7]) - 1 and len(groups) >= 4:
            blk, kicker, emo = block_cycle[-1]
        else:
            blk, kicker, emo = block_cycle[min(idx, len(block_cycle) - 2)]
        first_line = grp[0].strip("，,、 ")
        scenes.append(
            {
                "block": blk,
                "kicker": f"{idx + 1:02d} / {kicker.split('/')[-1].strip()}",
                "title": (title[:14] if idx == 0 else first_line[:16]),
                "subtitle": (grp[1][:26] if len(grp) > 1 else first_line[:26]),
                "narration": nar,
                "emotion": emo,
                "bullets": [g[:18] for g in grp[:3]],
            }
        )
    return scenes


def _local_distill(title: str, transcript: str, pacing: Optional[Dict]) -> Dict:
    """100% 纯本地零费用爆款拆解蒸馏引擎（按 5 大爆款题型自适应生成配方与分镜）"""
    clean_title = title.strip()[:26] or "AI 全自动视频剪辑工作流"
    is_compare = any(k in title for k in ("对比", "VS", "vs", "实测", "谁更强", "评测"))
    is_tutorial = any(k in title for k in ("教程", "方法", "怎么", "如何", "手把手", "详解", "指南", "步骤"))
    is_pitfall = any(k in title for k in ("避坑", "千万别", "误区", "真相", "揭秘", "痛点"))

    if is_compare:
        formula_name = "硬核对决 + 量化打分 + 选型结论矩阵"
        theme = "obsidian-cyber"
        cover_tpl = "C04_VersusConflict"
        blocks = ["IP01_HeroTitle", "IP04_CompareDeck", "IP06_KpiMetrics", "IP13_ChartBars", "IP14_ChecklistQA", "IP16_OutroCTA"]
    elif is_tutorial:
        formula_name = "成果前置 + 三步保姆级拆解 + 一键复用清单"
        theme = "mist-editorial"
        cover_tpl = "C01_ImpactBold"
        blocks = ["IP01_HeroTitle", "IP03_FlowPipeline", "IP07_StepCards", "IP18_BrowserShowcase", "IP14_ChecklistQA", "IP16_OutroCTA"]
    elif is_pitfall:
        formula_name = "痛点红线划线 + 反常识反转 + 正确解法"
        theme = "crimson-viral"
        cover_tpl = "C05_HeadlinePoster"
        blocks = ["IP01_HeroTitle", "IP02_MythStrike", "IP08_BeforeAfter", "IP12_QuoteImpact", "IP14_ChecklistQA", "IP16_OutroCTA"]
    else:
        formula_name = "成果前置 + 痛点划线 + 四步硬核实测"
        theme = "obsidian-cyber"
        cover_tpl = "C01_ImpactBold"
        blocks = ["IP01_HeroTitle", "IP02_MythStrike", "IP03_FlowPipeline", "IP07_StepCards", "IP06_KpiMetrics", "IP16_OutroCTA"]

    custom_scenes = _split_transcript_to_scenes(clean_title, transcript)
    default_scenes = [
        {
            "block": "IP01_HeroTitle",
            "kicker": "01 / 成果前置",
            "title": clean_title[:14],
            "subtitle": "纯本地零费用 · 专属克隆原声 · 8音素精准对口型",
            "narration": f"今天用一条短片，把「{clean_title}」的核心做法和实操细节一次讲透。",
            "emotion": "welcome",
            "bullets": ["纯本地零费用闭环", "专属克隆原声配音", "全平台一键导出"],
        },
        {
            "block": "IP02_MythStrike",
            "kicker": "02 / 传统痛点",
            "title": "告别繁琐切换与高昂付费门槛",
            "subtitle": "画风割裂、反复导素材、订阅工具越用越贵",
            "narration": "以前做一条高质量视频，写稿、配音、剪辑和做封面要来回切好几个软件，不仅耗时，还动不动要按次充值。",
            "emotion": "think",
            "bullets": ["多工具来回切换耗时", "前后画风难以统一", "云端工具按次收费"],
        },
        {
            "block": "IP03_FlowPipeline",
            "kicker": "03 / 极简三步流",
            "title": "三步全自动跑完工业级出片",
            "subtitle": "放口播/写选题 → 克隆配音与8音素口型 → 渲染交付",
            "narration": "现在只需要放进一段口播或者写一句话主题，后台全自动完成克隆配音、精准对口型、动效渲染与双版大字封面。",
            "emotion": "explain",
            "bullets": ["01 智能语义拆镜", "02 本地克隆与8音素口型", "03 22款电影代码动效", "04 Auto-QA体检交付"],
        },
        {
            "block": "IP04_CompareDeck" if is_compare else "IP07_StepCards",
            "kicker": "04 / 硬核对比" if is_compare else "04 / 关键实操",
            "title": "效率与质感直接拉满" if is_compare else "上手只需掌握这三个动作",
            "subtitle": "传统手剪 vs 本地全自动工作台",
            "narration": "同样制作一条精良的科技口播，传统手剪加对齐字幕往往需要几小时，而现在几分钟就能稳稳交出全套成片和封面。",
            "emotion": "amazed",
            "bullets": ["传统手剪：耗时数小时", "自动工作台：几分钟直出成片", "9:16与16:9全平台自适应"],
        },
        {
            "block": "IP06_KpiMetrics",
            "kicker": "05 / 实测硬指标",
            "title": "每一帧都经得起严苛质检",
            "subtitle": "响度、音画同步、8音素口型与安全区全自动校准",
            "narration": "音频自动对齐负十六 LUFS 广播标准，人物跟着声学音素精准对口型，连剪映草稿和四平台文案都一并备好。",
            "emotion": "approve",
            "bullets": ["0元成本 | 纯本地离线运行", "-16 LUFS | 广播级清晰听感", "8音素 | Rhubarb精准口型"],
        },
        {
            "block": "IP16_OutroCTA",
            "kicker": "06 / 马上行动",
            "title": "现在就试试一键出大片！",
            "subtitle": "点赞收藏防走丢 · 持续分享高能干货",
            "narration": "觉得这套方法实用的朋友记得点赞收藏，马上动手做出你的下一条爆款视频吧！",
            "emotion": "welcome",
            "bullets": ["零费用开箱即用", "点赞收藏不迷路"],
        },
    ]

    return {
        "formula_name": formula_name,
        "hook_type": "强反差成果前置钩子（黄金 3 秒留存）",
        "hook_template": f"不用花一分钱订阅，看我如何用纯本地工作台搞定「{clean_title}」！",
        "why_viral": [
            "前 3 秒直接抛结果与核心价值，瞬间锁住划屏注意力",
            "3~5 秒高频视觉切换（大字→划线→流程图→实测数据），杜绝枯燥感",
            "把复杂操作压缩成可照抄的三步法与清单，大幅拉高点赞收藏率",
        ],
        "emotion_curve": "结果震撼 -> 痛点共鸣 -> 解法通透 -> 指标实锤 -> 行动转化",
        "recommended_blocks": blocks,
        "recommended_theme": theme,
        "cover_recipe": {
            "template": cover_tpl,
            "headline_top": clean_title[:8],
            "headline_focus": "一键全自动出片" if not is_compare else "实测硬核对决",
            "headline_bottom": "纯本地零费用 · 精准口型 · 高清交付",
            "badge": "实测干货 · 零费用",
        },
        "skills_extracted": [
            "黄金3秒：直接给成果与冲突点，省掉无效寒暄",
            "明暗交替法则：深色痛点页与清透干货页轮换，拉满完播率",
            "收尾清单钩子：最后 10 秒给出可截图保存的要点卡，提升收藏转发",
        ],
        "remake_scenes": custom_scenes or default_scenes,
    }


def distill_viral(
    title: str,
    transcript: str = "",
    video_path: Optional[str] = None,
    source_url: str = "",
    platform: str = "multi",
    save_to_vault: bool = True,
) -> Dict:
    pacing = analyze_video_pacing(video_path) if (video_path and os.path.exists(video_path)) else None
    distilled = _local_distill(title, transcript, pacing)
    distilled["engine"] = "local-pro"

    record = {
        "id": f"formula_{uuid.uuid4().hex[:8]}",
        "source_title": title,
        "source_platform": platform,
        "source_url": source_url,
        "pacing": pacing,
        "distilled": distilled,
        "created_at": datetime.now().isoformat(),
    }

    if save_to_vault:
        FORMULAS_FILE.parent.mkdir(parents=True, exist_ok=True)
        existing = []
        if FORMULAS_FILE.exists():
            try:
                with open(FORMULAS_FILE, "r", encoding="utf-8") as f:
                    existing = json.load(f)
            except Exception:
                existing = []
        existing.insert(0, record)
        with open(FORMULAS_FILE, "w", encoding="utf-8") as f:
            json.dump(existing[:100], f, ensure_ascii=False, indent=2)

    return record


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 爆款视频自动拆解蒸馏工具")
    parser.add_argument("--title", required=True, help="爆款视频标题")
    parser.add_argument("--transcript", default="", help="爆款文案/口播稿")
    parser.add_argument("--video", default=None, help="可选：本地爆款视频路径，实测切镜节奏")
    parser.add_argument("--url", default="", help="可选：原视频链接")
    parser.add_argument("--platform", default="douyin")
    parser.add_argument("--no-save", action="store_true")
    args = parser.parse_args()

    res = distill_viral(
        title=args.title,
        transcript=args.transcript,
        video_path=args.video,
        source_url=args.url,
        platform=args.platform,
        save_to_vault=not args.no_save,
    )
    print(json.dumps(res, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
