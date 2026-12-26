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


def _call_qwen_distill(title: str, transcript: str, pacing: Optional[Dict]) -> Optional[Dict]:
    """若配置了 DASHSCOPE_API_KEY，调用 Qwen 大模型进行深度爆款拆解蒸馏"""
    api_key = os.environ.get("DASHSCOPE_API_KEY")
    if not api_key:
        return None
    try:
        import dashscope
        from dashscope import Generation

        dashscope.api_key = api_key
        model = os.environ.get("DASHSCOPE_LLM_MODEL", "qwen-plus")
        pacing_str = json.dumps(pacing, ensure_ascii=False) if pacing else "未提供原片，按黄金 3.8 秒/镜推理"
        prompt = f"""你是顶级百万粉 AI 视频博主总导演兼爆款拆解专家。请把下面这条行业爆款视频深度拆解蒸馏为严格 JSON（不要输出 markdown 代码块之外的多余解释）：
标题：{title}
口播/简介内容：{transcript[:1800] if transcript else '根据标题推演最佳AI科技爆款口播结构'}
节奏实测：{pacing_str}

请严格返回如下 JSON 结构：
{{
  "formula_name": "简短有冲击力的爆款公式名（如：成果前置+痛点红线+硬核评测对比）",
  "hook_type": "黄金前3秒钩子类型",
  "hook_template": "可直接套用的前3秒开场话术模板",
  "why_viral": ["核心引爆流量原因1", "原因2", "原因3"],
  "emotion_curve": "情绪曲线（例如：痛点焦躁 -> 方案震惊 -> 实测爽感 -> 收藏行动）",
  "recommended_blocks": ["IP01_HeroTitle", "IP02_MythStrike", "IP03_FlowPipeline", "IP04_CompareDeck", "IP06_KpiMetrics", "IP16_OutroCTA"],
  "recommended_theme": "obsidian-cyber 或 mist-editorial 或 apple-whiteboard 或 gold-noir",
  "cover_recipe": {{
    "template": "C01_ImpactBold 或 C03_CyberHud 或 C04_VersusConflict 或 C05_HeadlinePoster",
    "headline_top": "主标题第1行（4-7字）",
    "headline_focus": "超大高亮焦点词（3-6字）",
    "headline_bottom": "副标题补充（6-10字）",
    "badge": "顶部小角标（如：AI实战 · 零成本）"
  }},
  "skills_extracted": ["提炼出的可复用剪辑/叙事手法1", "手法2", "手法3"],
  "remake_scenes": [
    {{
      "block": "IP01_HeroTitle",
      "kicker": "01 / 成果前置",
      "title": "短促有力的主标题",
      "subtitle": "副标题补充",
      "narration": "这一镜的口播逐字稿（20-38字，节奏紧凑有网感）",
      "emotion": "welcome",
      "bullets": ["要点1", "要点2", "要点3"]
    }}
  ]
}}
要求：remake_scenes 生成 6~7 个完整高能镜头，block 必须从 IP01_HeroTitle, IP02_MythStrike, IP03_FlowPipeline, IP04_CompareDeck, IP05_AudioSpectrum, IP06_KpiMetrics, IP07_StepCards, IP08_BeforeAfter, IP09_CodeTerminal, IP10_ScreenFocus, IP11_PaperNote, IP12_QuoteImpact, IP13_ChartBars, IP14_ChecklistQA, IP15_SplitShowcase, IP16_OutroCTA, IP23_StyleWallGrid, IP24_StyleSpotlight 中挑选，做到明暗交替、节奏炸裂！"""

        resp = Generation.call(model=model, prompt=prompt, result_format="message")
        if resp.status_code == 200:
            content = resp.output.choices[0].message.content
            m = re.search(r"\{.*\}", content, re.S)
            if m:
                return json.loads(m.group(0))
    except Exception:
        return None
    return None


def _heuristic_distill(title: str, transcript: str, pacing: Optional[Dict]) -> Dict:
    """零 API 依赖的高质量结构化爆款拆解兜底"""
    clean_title = title.strip()[:26] or "AI 全自动视频剪辑工作流"
    is_compare = any(k in title for k in ("对比", "VS", "vs", "实测", "谁更强", "评测"))
    return {
        "formula_name": "成果前置 + 痛点划线 + 四步硬核实测" if not is_compare else "盲听/实测对决 + 量化打分 + 选型矩阵",
        "hook_type": "强反差成果前置钩子（黄金 3 秒留存）",
        "hook_template": f"你现在看到的这条高颜值大片，全靠本地 AI 自动剪出来——主题直击「{clean_title}」！",
        "why_viral": [
            "前 3 秒直接抛结果与反差，瞬间锁住划屏注意力",
            "3~5 秒高频视觉切换（大字→划线→流程图→数据评测卡），杜绝 PPT 枯燥感",
            "把复杂技术压成可立刻照抄的 3 步清单，极度刺激点赞收藏转发",
        ],
        "emotion_curve": "结果震撼 -> 踩坑共鸣 -> 解法通透 -> 数据实锤 -> 一键三连",
        "recommended_blocks": [
            "IP01_HeroTitle",
            "IP02_MythStrike",
            "IP03_FlowPipeline",
            "IP04_CompareDeck" if is_compare else "IP07_StepCards",
            "IP06_KpiMetrics",
            "IP14_ChecklistQA",
            "IP16_OutroCTA",
        ],
        "recommended_theme": "obsidian-cyber" if is_compare else "mist-editorial",
        "cover_recipe": {
            "template": "C04_VersusConflict" if is_compare else "C01_ImpactBold",
            "headline_top": "普通人做AI视频",
            "headline_focus": "一键全自动出片",
            "headline_bottom": clean_title[:12],
            "badge": "AI 爆款拆解 · 60FPS",
        },
        "skills_extracted": [
            "黄金3秒：先展示最终成品/高对比数据，绝不寒暄“大家好欢迎收看”",
            "视觉交替法则：暗夜科技痛点与清透白板干货交替切换，拉满完播率",
            "收尾收藏钩子：把核心选型或步骤压成一页高颜值矩阵卡片，诱导截图收藏",
        ],
        "remake_scenes": [
            {
                "block": "IP01_HeroTitle",
                "kicker": "01 / 成果前置",
                "title": clean_title[:14],
                "subtitle": "扔一段口播 · 全自动 60fps 高级成片",
                "narration": f"你现在看到的这条高颜值视频，就是我围绕「{clean_title}」全自动一键剪出来的。",
                "emotion": "welcome",
                "bullets": ["60fps 代码级动效", "专属声音克隆配音", "全平台一键导出"],
            },
            {
                "block": "IP02_MythStrike",
                "kicker": "02 / 传统痛点",
                "title": "别再当 AI 的复制粘贴传话筒",
                "subtitle": "画风撕裂、节奏像 PPT、返工比手剪还累",
                "narration": "以前做一条视频，在写稿、生图、配音和剪辑软件之间来回切换，画风东拼西凑，改一处比自己重剪还累。",
                "emotion": "think",
                "bullets": ["对话框盲做零沉淀", "前后画风严重割裂", "渲染像僵硬 PPT"],
            },
            {
                "block": "IP03_FlowPipeline",
                "kicker": "03 / 自动流水线",
                "title": "后台全自动跑完 4 大核心工序",
                "subtitle": "自动拆镜 → 声音克隆 → 代码动效 → 质检成片",
                "narration": "现在只需要扔进一个想法或者一段口播，工作台会自动完成语义拆镜、声音克隆、代码级动效渲染和成片质检。",
                "emotion": "explain",
                "bullets": ["01 智能语义拆镜", "02 声音克隆与字幕", "03 Remotion 60帧动效", "04 QA自动质检导出"],
            },
            {
                "block": "IP04_CompareDeck",
                "kicker": "04 / 硬核对比",
                "title": "效率与质感直接降维打击",
                "subtitle": "人工手剪 vs iPanStudio 全自动工作台",
                "narration": "同样做一条一分钟的科技口播，传统手剪加找素材至少熬掉五个小时，而自动化工作台五分钟就能直接交付成片。",
                "emotion": "amazed",
                "bullets": ["传统手剪：5小时 / 难复用", "iPanStudio：5分钟 / 60fps电影感", "全平台9:16与16:9同步出片"],
            },
            {
                "block": "IP06_KpiMetrics",
                "kicker": "05 / 实测硬指标",
                "title": "全片锚定专业级视听标准",
                "subtitle": "响度、帧率、口型与安全区全部自动校准",
                "narration": "音频自动对齐负十六 LUFS 广播响度，虚拟形象跟着真实音量包络实时张嘴说话，连爆款大字封面也同步搞定。",
                "emotion": "approve",
                "bullets": ["60fps | 丝滑代码动效", "-16 LUFS | 广播级听感", "3端尺寸 | 封面一键导出"],
            },
            {
                "block": "IP16_OutroCTA",
                "kicker": "06 / 开源共创",
                "title": "想要这套全自动工作台？",
                "subtitle": "点个关注收藏 · 开源仓库持续更新中",
                "narration": "如果你也想用 AI 打造自己的爆款频道，记得点赞收藏，下期带你手把手玩转更多爆款动效积木！",
                "emotion": "laugh",
                "bullets": ["GitHub 开源工作台", "动效库越用越厚"],
            },
        ],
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
    ai_result = _call_qwen_distill(title, transcript, pacing)
    distilled = ai_result or _heuristic_distill(title, transcript, pacing)
    distilled["engine"] = "qwen-ai" if ai_result else "heuristic-pro"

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
