#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 剪映专业版草稿联动导出器 + 全平台发布文案包生成器
借鉴 pyJianYingDraft 生态：
  1. export-draft: 将当前工程（成片/素材视频 + 广播级配音 + BGM + 微秒级对齐字幕）一键生成标准剪映专业版草稿目录
                   (draft_content.json + draft_meta_info.json + materials + 导入指南)，拖入剪映草稿夹即可二次精修！
  2. publish-kit:  一键生成 抖音 / 小红书 / B站 / 视频号 4 平台差异化爆款标题、话题标签、简介与置顶互动评论！
"""
import argparse
import json
import os
import re
import shutil
import time
import uuid
from pathlib import Path
from typing import Dict, List


def _uid() -> str:
    return str(uuid.uuid4()).upper()


def _us(sec: float) -> int:
    return max(0, int(round(float(sec) * 1_000_000)))


def _detect_jianying_draft_root() -> str | None:
    local_app = os.environ.get("LOCALAPPDATA", "")
    candidates = [
        Path(local_app) / "JianyingPro" / "User Data" / "Projects" / "com.lveditor.draft",
        Path(local_app) / "CapCut" / "User Data" / "Projects" / "com.lveditor.draft",
    ]
    for p in candidates:
        if p.exists():
            return str(p)
    return None


def export_jianying_draft(project_dir: str, out_dir: str | None = None, sync_to_jianying: bool = False) -> Dict:
    pdir = Path(project_dir).resolve()
    sb_path = pdir / "storyboard.json"
    if not sb_path.exists():
        raise FileNotFoundError(f"找不到分镜文件: {sb_path}")
    sb = json.loads(sb_path.read_text(encoding="utf-8"))

    title = sb.get("title") or pdir.name
    safe_title = re.sub(r'[\\/:*?"<>|]+', "_", title).strip()[:36] or pdir.name
    draft_name = f"iPanStudio_{safe_title}_{int(time.time()) % 10000}"

    target_base = Path(out_dir).resolve() if out_dir else (pdir / "exports" / "jianying_draft" / draft_name)
    res_dir = target_base / "Resources"
    res_dir.mkdir(parents=True, exist_ok=True)

    aspect = sb.get("aspect", "9:16")
    dims = {"9:16": (1080, 1920), "16:9": (1920, 1080), "3:4": (1080, 1440), "1:1": (1080, 1080)}
    width, height = dims.get(aspect, (1080, 1920))
    fps = int(sb.get("fps", 60) or 60)
    total_sec = float(sb.get("totalDurationSec", 15.0) or 15.0)
    total_us = _us(total_sec)

    videos_mat: List[Dict] = []
    audios_mat: List[Dict] = []
    texts_mat: List[Dict] = []
    video_segments: List[Dict] = []
    audio_segments: List[Dict] = []
    text_segments: List[Dict] = []

    # 1. 视频主轨：优先挂载最新已渲染 MP4，否则挂载工程内源口播视频或封面图
    renders_dir = pdir / "renders"
    mp4s = sorted(renders_dir.glob("*.mp4"), key=lambda f: f.stat().st_mtime, reverse=True) if renders_dir.exists() else []
    media_dir = pdir / "media"
    source_vids = list(media_dir.glob("*.mp4")) + list(media_dir.glob("*.mov")) if media_dir.exists() else []
    primary_video = mp4s[0] if mp4s else (source_vids[0] if source_vids else None)

    if primary_video and primary_video.exists():
        dst = res_dir / primary_video.name
        shutil.copy2(primary_video, dst)
        mid = _uid()
        videos_mat.append(
            {
                "id": mid,
                "type": "video",
                "path": str(dst),
                "material_name": primary_video.name,
                "width": width,
                "height": height,
                "duration": total_us,
                "category_name": "local",
            }
        )
        video_segments.append(
            {
                "id": _uid(),
                "material_id": mid,
                "source_timerange": {"start": 0, "duration": total_us},
                "target_timerange": {"start": 0, "duration": total_us},
                "speed": 1.0,
                "volume": 1.0 if mp4s else 0.0,
                "visible": True,
            }
        )

    # 2. 主配音轨道（广播级 -16 LUFS master.mp3 / master.wav）
    master_audio = pdir / "audio" / "master.mp3"
    if not master_audio.exists():
        master_audio = pdir / "audio" / "master.wav"
    if master_audio.exists():
        dst_a = res_dir / master_audio.name
        shutil.copy2(master_audio, dst_a)
        aid = _uid()
        audios_mat.append(
            {
                "id": aid,
                "type": "extract_music",
                "path": str(dst_a),
                "name": master_audio.name,
                "duration": total_us,
            }
        )
        audio_segments.append(
            {
                "id": _uid(),
                "material_id": aid,
                "source_timerange": {"start": 0, "duration": total_us},
                "target_timerange": {"start": 0, "duration": total_us},
                "speed": 1.0,
                "volume": 0.0 if mp4s else 1.0,  # 若已挂完整有声成片，独立配音轨静音防重叠，可随时取消静音二次混音
            }
        )

    # 3. 逐条精准时间轴字幕轨
    subtitles = sb.get("subtitles") or []
    for sub in subtitles:
        txt = (sub.get("text") or "").strip()
        if not txt:
            continue
        st = _us(sub.get("start", 0))
        ed = _us(sub.get("end", float(sub.get("start", 0)) + 1.0))
        dur = max(100_000, ed - st)
        tid = _uid()
        content_obj = {
            "text": txt + (f"\n{sub['secondaryText']}" if sub.get("secondaryText") else ""),
            "styles": [
                {
                    "fill": {"content": {"solid": {"color": [1.0, 1.0, 1.0]}}},
                    "font": {"id": "", "path": ""},
                    "range": [0, len(txt)],
                    "size": 7.5,
                    "bold": True,
                }
            ],
        }
        texts_mat.append(
            {
                "id": tid,
                "type": "subtitle",
                "content": json.dumps(content_obj, ensure_ascii=False),
                "font_size": 7.5,
                "alignment": 1,
                "text_color": "#FFFFFF",
                "background_color": "#090D16",
                "background_alpha": 0.78,
            }
        )
        text_segments.append(
            {
                "id": _uid(),
                "material_id": tid,
                "target_timerange": {"start": st, "duration": dur},
                "clip": {"transform": {"x": 0.0, "y": -0.68}, "scale": {"x": 1.0, "y": 1.0}, "alpha": 1.0},
            }
        )

    # 同时附带标准 SRT 字幕文件，确保任何版本剪映/PR/达芬奇都能 100% 拖拽导入
    srt_src = pdir / "audio" / "subtitles.srt"
    if srt_src.exists():
        shutil.copy2(srt_src, res_dir / "subtitles.srt")

    tracks = []
    if video_segments:
        tracks.append({"id": _uid(), "type": "video", "attribute": 0, "flag": 0, "segments": video_segments})
    if audio_segments:
        tracks.append({"id": _uid(), "type": "audio", "attribute": 0, "flag": 0, "segments": audio_segments})
    if text_segments:
        tracks.append({"id": _uid(), "type": "text", "attribute": 0, "flag": 0, "segments": text_segments})

    draft_id = _uid()
    now_us = int(time.time() * 1_000_000)

    draft_content = {
        "id": draft_id,
        "version": 360000,
        "new_version": "110.0.0",
        "fps": float(fps),
        "duration": total_us,
        "canvas_config": {"width": width, "height": height, "ratio": aspect},
        "materials": {
            "videos": videos_mat,
            "audios": audios_mat,
            "texts": texts_mat,
            "stickers": [],
            "transitions": [],
            "effects": [],
        },
        "tracks": tracks,
        "platform": {"os": "windows", "app_source": "iPanStudio"},
    }

    draft_meta = {
        "draft_id": draft_id,
        "draft_name": draft_name,
        "draft_fold_path": str(target_base),
        "draft_root_path": str(target_base.parent),
        "draft_removable_storage_device": target_base.drive,
        "tm_draft_create": now_us,
        "tm_draft_modified": now_us,
        "tm_duration": total_us,
        "draft_materials": [],
    }

    (target_base / "draft_content.json").write_text(json.dumps(draft_content, ensure_ascii=False, indent=2), encoding="utf-8")
    (target_base / "draft_meta_info.json").write_text(json.dumps(draft_meta, ensure_ascii=False, indent=2), encoding="utf-8")
    (target_base / "README_剪映导入指南.txt").write_text(
        f"iPanStudio 剪映专业版草稿包：{draft_name}\n"
        f"画幅：{aspect} ({width}x{height} @ {fps}fps) | 时长：{total_sec:.2f}s | 字幕：{len(text_segments)} 条\n\n"
        "导入方法：\n"
        "1. 将本文件夹整个复制到剪映专业版「草稿位置」（通常为 %LOCALAPPDATA%\\JianyingPro\\User Data\\Projects\\com.lveditor.draft\\）；\n"
        "2. 重启剪映专业版，即可在首页草稿箱直接打开继续精修；\n"
        "3. Resources 目录内同时附带了独立无损音视频与 subtitles.srt，兼容 Premiere / 达芬奇 / Final Cut Pro。\n",
        encoding="utf-8",
    )

    synced_path = None
    detected_root = _detect_jianying_draft_root()
    if sync_to_jianying and detected_root:
        dest = Path(detected_root) / draft_name
        if dest.exists():
            shutil.rmtree(dest)
        shutil.copytree(target_base, dest)
        synced_path = str(dest)

    return {
        "ok": True,
        "draftName": draft_name,
        "draftDir": str(target_base),
        "detectedJianyingRoot": detected_root,
        "syncedToJianying": synced_path,
        "tracks": {"video": len(video_segments), "audio": len(audio_segments), "subtitles": len(text_segments)},
    }


def generate_publish_kit(project_dir: str) -> Dict:
    """100% 纯本地零费用 4 平台爆款发布文案包生成器（结合真实分镜要点与章节时间轴）"""
    pdir = Path(project_dir).resolve()
    sb = json.loads((pdir / "storyboard.json").read_text(encoding="utf-8"))
    title = (sb.get("title") or "AI 视频自动剪辑实战").strip()
    scenes = sb.get("scenes") or []
    fps = int(sb.get("fps", 30) or 30)

    # 提取本条视频真实的亮点标题与章节时间轴
    highlights = [s.get("title", "").strip() for s in scenes if (s.get("title") or "").strip()][:4]
    if not highlights:
        highlights = ["自动去气口与广播级响度归一", "8音素精准对口型与词级高亮字幕", "2K统一风格封面一键导出"]

    timeline_lines = []
    for s in scenes[:6]:
        st = int(float(s.get("startSec", 0) or 0))
        mm, ss = divmod(st, 60)
        t_lbl = (s.get("title") or s.get("kicker") or "精彩片段").strip()[:18]
        timeline_lines.append(f"{mm:02d}:{ss:02d} {t_lbl}")
    timeline_block = "\n".join(timeline_lines)

    bullet_lines = "\n".join([f"✅ {h}" for h in highlights[:3]])

    kit = {
        "douyin": {
            "title": f"不用花一分钱！{title[:17]}",
            "caption": f"全流程实测「{title}」！\n{highlights[0]}，直接省掉 90% 重复剪辑时间。完整操作看这一条就够，建议先收藏！",
            "hashtags": ["#AI视频剪辑", "#自媒体干货", "#免费AI工具", "#效率神器", "#iPanStudio"],
            "pinnedComment": "想拿同款纯本地零费用开源工作台的同学，评论区扣【工作台】我分享给你！",
        },
        "xiaohongshu": {
            "title": f"🔥零费用效率拉满！{title[:14]}",
            "caption": f"做自媒体最耗时的就是配音、剪辑和调字幕！今天实测分享「{title}」：\n{bullet_lines}\n全程纯本地零费用运行，快点赞收藏，照着三步直接出片！",
            "hashtags": ["#AI自媒体", "#剪辑技巧", "#宝藏免费软件", "#高效创作", "#效率工具", "#开源项目"],
            "pinnedComment": "你们平时剪一条1分钟口播要花多久？评论区聊聊最头疼哪一步～",
        },
        "bilibili": {
            "title": f"【纯本地零费用】{title[:22]}（{fps}fps 全流程实操）",
            "caption": f"本期围绕「{title}」完整演示全自动出片流程：\n{timeline_block}\n全程纯本地零收费工具运行，音频严格对齐 -16 LUFS。",
            "hashtags": ["AI工具", "视频剪辑", "Remotion", "开源项目", "声音克隆", "效率"],
            "pinnedComment": "全程零费用纯本地可跑，觉得干货满满的同学一键三连支持一下！",
        },
        "channels": {
            "title": f"普通人也能一键出大片：{title[:16]}",
            "caption": f"2026 年做短视频拼的不是熬夜手动抠关键帧，而是高效自动化工作流。本期分享「{title}」：\n{bullet_lines}\n建议先收藏转发给身边的创作者朋友。",
            "hashtags": ["#AI人工智能", "#短视频制作", "#自媒体创业", "#效率提升", "#实用工具"],
            "pinnedComment": "点赞收藏防走丢，关注我持续分享真正零成本能落地的 AI 提效方法。",
        },
    }
    out_file = pdir / "publish_kit.json"
    out_file.write_text(json.dumps(kit, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"ok": True, "source": "local-pro", "kit": kit, "savedPath": str(out_file)}


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 剪映草稿导出与全平台发布文案包")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p1 = sub.add_parser("export-draft")
    p1.add_argument("--project-dir", required=True)
    p1.add_argument("--out-dir", default="")
    p1.add_argument("--sync-jianying", action="store_true")

    p2 = sub.add_parser("publish-kit")
    p2.add_argument("--project-dir", required=True)

    args = parser.parse_args()
    if args.cmd == "export-draft":
        out = export_jianying_draft(args.project_dir, args.out_dir or None, args.sync_jianying)
    else:
        out = generate_publish_kit(args.project_dir)
    print(json.dumps(out, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
