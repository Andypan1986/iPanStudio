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
import urllib.request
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
    """一键生成 抖音 / 小红书 / B站 / 视频号 4 平台爆款标题、标签、简介与首评"""
    pdir = Path(project_dir).resolve()
    sb = json.loads((pdir / "storyboard.json").read_text(encoding="utf-8"))
    title = sb.get("title") or "AI 视频自动剪辑实战"
    narration = " ".join([(s.get("narration") or s.get("title") or "") for s in sb.get("scenes", [])])[:800]
    sub_text = " ".join([c.get("text", "") for c in sb.get("subtitles", [])])[:600]
    context = narration or sub_text or title

    api_key = os.getenv("DASHSCOPE_API_KEY", "").strip()
    if api_key:
        prompt = (
            "你是全平台百万粉 AI 科技博主运营总监。根据下面这条视频的主题与口播内容，生成 4 大平台的高点击率发布文案包。\n"
            f"视频主题：{title}\n口播摘要：{context}\n\n"
            "请严格返回纯 JSON 对象，结构如下：\n"
            "{\n"
            '  "douyin": { "title": "强痛点反差短标题(<=25字)", "caption": "带悬念的正文文案(40~80字)", "hashtags": ["#AI剪辑","#效率神器",...5个], "pinnedComment": "高互动置顶首评" },\n'
            '  "xiaohongshu": { "title": "带Emoji的种草爆款标题(<=20字)", "caption": "分段干货笔记正文(80~140字)", "hashtags": ["#AI工具",...6个], "pinnedComment": "评论区领资料/互动话术" },\n'
            '  "bilibili": { "title": "极客干货向硬核长标题(<=32字)", "caption": "含时间轴亮点的B站简介(80~120字)", "hashtags": ["AI","视频剪辑",...6个], "pinnedComment": "求三连与开源地址引导" },\n'
            '  "channels": { "title": "视频号熟人社交共鸣标题(<=24字)", "caption": "沉稳实用型文案(50~90字)", "hashtags": ["#AI时代",...5个], "pinnedComment": "转发收藏引导" }\n'
            "}"
        )
        try:
            payload = json.dumps(
                {
                    "model": "qwen-plus",
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.55,
                },
                ensure_ascii=False,
            ).encode("utf-8")
            req = urllib.request.Request(
                "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
                data=payload,
                headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=25) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            content = data["choices"][0]["message"]["content"]
            m = re.search(r"\{[\s\S]*\}", content)
            if m:
                kit = json.loads(m.group(0))
                out_file = pdir / "publish_kit.json"
                out_file.write_text(json.dumps(kit, ensure_ascii=False, indent=2), encoding="utf-8")
                return {"ok": True, "source": "qwen-plus", "kit": kit, "savedPath": str(out_file)}
        except Exception:
            pass

    # 离线兜底高转化模板
    kit = {
        "douyin": {
            "title": f"别再熬夜剪视频了！{title[:16]}",
            "caption": f"扔一段口播进去，自动去气口、配60fps高级动效、加动态字幕，效率直接翻10倍！完整实操看这一条就够。",
            "hashtags": ["#AI视频剪辑", "#自媒体干货", "#AI工具推荐", "#效率神器", "#iPanStudio"],
            "pinnedComment": "想拿同款开源工作台和动效模板的同学，评论区扣【工作台】我整理发你！",
        },
        "xiaohongshu": {
            "title": f"🔥效率拉满！{title[:15]}",
            "caption": f"姐妹们/家人们，做自媒体最耗时的就是剪辑和配字幕！\n今天直接分享我自研的 60fps AI 自动剪辑工作台：\n✅ 拖入口播自动去气口+精准字幕\n✅ 22款代码级电影动效+自然对口型\n✅ 统一大字封面一键导出\n快点赞收藏，下条出保姆级安装教程！",
            "hashtags": ["#AI自媒体", "#剪辑技巧", "#宝藏软件", "#副业搞钱", "#效率工具", "#开源项目"],
            "pinnedComment": "你们平时剪一条1分钟口播要花多久？评论区聊聊，我针对性出模板～",
        },
        "bilibili": {
            "title": f"【硬核实测】{title[:22]}，60fps开源AI剪辑工作台全流程",
            "caption": f"本期实操演示如何使用 iPanStudio 实现从口播到 60fps 电影感成片的全自动流水线：智能去气口、-16 LUFS 广播响度、连续交叉溶解对口型、22款 React 动效积木与 Auto-QA 质检。",
            "hashtags": ["AI工具", "视频剪辑", "Remotion", "开源项目", "自媒体", "效率"],
            "pinnedComment": "项目已全面开源在 GitHub，觉得有帮助的同学一键三连支持一下，下期更新更多爆款动效积木！",
        },
        "channels": {
            "title": f"普通人也能一键出大片：{title[:16]}",
            "caption": "2026年做短视频，拼的不是熬夜手动抠关键帧，而是用对 AI 自动化工作流。这套开源工作台免费好用，建议先收藏转发给做自媒体的朋友。",
            "hashtags": ["#AI人工智能", "#短视频制作", "#自媒体创业", "#效率提升", "#实用工具"],
            "pinnedComment": "点赞收藏防走丢，关注我持续分享真正能落地的 AI 提效工作流。",
        },
    }
    out_file = pdir / "publish_kit.json"
    out_file.write_text(json.dumps(kit, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"ok": True, "source": "template", "kit": kit, "savedPath": str(out_file)}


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
