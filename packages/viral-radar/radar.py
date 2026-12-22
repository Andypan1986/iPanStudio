#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 行业爆款自动收集抓取雷达 (Viral Radar)
多源实时抓取：
  1. 抖音热榜 TOP 榜（真实抓取 tophub.today 抖音总榜 + AI/科技加权）
  2. B站全站热门 / 科技 AI 爆款（真实抓取 B站公开 Popular API）
  3. 任意行业爆款视频 URL 解析（通过 yt-dlp 抓取标题/播放/点赞/时长/封面）
自动计算「AI博主复刻爆款分」并沉淀至 vault/formulas/viral_feed.json
"""
import argparse
import json
import re
import subprocess
import sys
import urllib.request
from datetime import datetime
from pathlib import Path
from typing import Dict, List

ROOT_DIR = Path(__file__).resolve().parents[2]
FEED_PATH = ROOT_DIR / "vault" / "formulas" / "viral_feed.json"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

AI_TECH_KEYWORDS = [
    "AI", "人工智能", "大模型", "DeepSeek", "Claude", "GPT", "Gemini", "Agent", "智能体",
    "剪辑", "视频", "工作流", "开源", "自动化", "效率", "工具", "副业", "自媒体", "博主",
    "克隆", "语音", "数字人", "代码", "编程", "芯片", "机器人", "科技", "手机", "电脑",
    "软件", "评测", "实测", "神器", "免费", "教程", "爆款", "算法", "流量", "苹果", "华为", "特斯拉"
]


def _http_get(url: str, timeout: int = 15, extra_headers: Dict = None) -> str:
    headers = {"User-Agent": UA}
    if extra_headers:
        headers.update(extra_headers)
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def _score_ai_relevance(title: str, views_num: int = 0) -> Dict:
    hits = [kw for kw in AI_TECH_KEYWORDS if kw.lower() in title.lower()]
    base = 55 + min(30, len(hits) * 12)
    if views_num >= 1_000_000:
        base += 12
    elif views_num >= 200_000:
        base += 7
    score = min(99, base)
    if hits:
        hook_tip = f"命中高热科技词「{'/'.join(hits[:2])}」，建议前3秒直接上实机成果对比 + 大字冲击钩子"
    else:
        hook_tip = "跨领域爆款结构，可借用其「悬念提问/反差反转」开头嫁接到 AI 工具实测赛道"
    return {"score": score, "tags": hits[:4] or ["跨界手法"], "hook_tip": hook_tip}


def fetch_douyin_hot(limit: int = 12) -> List[Dict]:
    """抓取抖音真实热榜（tophub.today 抖音总榜）"""
    url = "https://tophub.today/n/DpQvNABoNE"
    items: List[Dict] = []
    try:
        html = _http_get(url, timeout=18)
        pattern = re.compile(r'<a[^>]+href="(https://www\.douyin\.com/video/\d+)"[^>]*>(.*?)</a>', re.S)
        seen = set()
        for m in pattern.finditer(html):
            link = m.group(1)
            if link in seen:
                continue
            seen.add(link)
            title = re.sub(r"<[^>]+>", "", m.group(2)).strip()
            title = re.sub(r"\s+", " ", title)
            if not title:
                continue
            tail = re.sub(r"<[^>]+>", " ", html[m.end() : m.end() + 500])
            tail = re.sub(r"\s+", " ", tail).strip()
            vm = re.search(r"(\d+)次播放", tail)
            views_num = int(vm.group(1)) if vm else 0
            views_str = f"{views_num/10000:.0f}万" if views_num >= 10000 else (str(views_num) if views_num else "热榜")
            hm = re.search(r"([^\s]{2,20})\s+\d+次播放", tail[:90])
            author = hm.group(1) if hm else "抖音热榜创作者"
            rel = _score_ai_relevance(title, views_num)
            items.append(
                {
                    "id": f"dy_{len(items)+1}",
                    "platform": "douyin",
                    "platform_label": "抖音热榜",
                    "title": title[:46],
                    "author": author,
                    "views": views_str,
                    "views_num": views_num,
                    "link": link,
                    "cover": "",
                    "viral_score": rel["score"],
                    "tags": rel["tags"],
                    "hook_tip": rel["hook_tip"],
                    "fetched_at": datetime.now().isoformat(),
                }
            )
            if len(items) >= limit:
                break
    except Exception as e:
        items.append({"error": f"抖音热榜抓取异常: {e}", "platform": "douyin"})
    return items


def fetch_bilibili_popular(limit: int = 12) -> List[Dict]:
    """抓取 B 站全站热门 + 优先前置科技/AI/知识区高播爆款"""
    url = "https://api.bilibili.com/x/web-interface/popular?ps=35&pn=1"
    items: List[Dict] = []
    try:
        raw = _http_get(url, timeout=15, extra_headers={"Referer": "https://www.bilibili.com/"})
        data = json.loads(raw)
        vlist = data.get("data", {}).get("list", [])
        tech_first = []
        others = []
        for v in vlist:
            title = v.get("title", "").strip()
            tname = v.get("tname", "")
            stat = v.get("stat", {})
            views_num = int(stat.get("view", 0))
            like_num = int(stat.get("like", 0))
            bvid = v.get("bvid", "")
            rel = _score_ai_relevance(f"{title} {tname}", views_num)
            item = {
                "id": f"bili_{bvid}",
                "platform": "bilibili",
                "platform_label": f"B站·{tname or '热门'}",
                "title": title[:52],
                "author": v.get("owner", {}).get("name", "UP主"),
                "views": f"{views_num/10000:.1f}万" if views_num >= 10000 else str(views_num),
                "views_num": views_num,
                "likes": f"{like_num/10000:.1f}万" if like_num >= 10000 else str(like_num),
                "duration_sec": int(v.get("duration", 0)),
                "link": f"https://www.bilibili.com/video/{bvid}",
                "cover": v.get("pic", ""),
                "viral_score": rel["score"],
                "tags": list(dict.fromkeys(([tname] if tname else []) + rel["tags"]))[:4],
                "hook_tip": rel["hook_tip"],
                "fetched_at": datetime.now().isoformat(),
            }
            if tname in ("科技", "知识", "数码", "计算机技术", "人工智能", "野生技术协会") or rel["score"] >= 75:
                tech_first.append(item)
            else:
                others.append(item)
        items = (tech_first + others)[:limit]
    except Exception as e:
        items.append({"error": f"B站热门抓取异常: {e}", "platform": "bilibili"})
    return items


def inspect_video_url(url: str) -> Dict:
    """使用 yt-dlp 抓取任意平台单条爆款视频的完整元数据"""
    yt_dlp = str(Path(sys.executable).parent / "yt-dlp.exe")
    if not Path(yt_dlp).exists():
        yt_dlp = "yt-dlp"
    proc = subprocess.run(
        [yt_dlp, "--dump-single-json", "--no-warnings", "--skip-download", url],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="ignore",
        timeout=45,
    )
    if proc.returncode != 0 or not proc.stdout.strip():
        raise RuntimeError(f"yt-dlp 抓取失败: {proc.stderr[-300:]}")
    meta = json.loads(proc.stdout)
    views_num = int(meta.get("view_count") or 0)
    title = meta.get("title") or "未命名爆款视频"
    rel = _score_ai_relevance(title, views_num)
    return {
        "id": f"url_{meta.get('id', 'custom')}",
        "platform": meta.get("extractor_key", "web").lower(),
        "platform_label": meta.get("extractor_key", "全网链接"),
        "title": title,
        "author": meta.get("uploader") or meta.get("channel") or "创作者",
        "views": f"{views_num/10000:.1f}万" if views_num >= 10000 else str(views_num),
        "views_num": views_num,
        "duration_sec": int(meta.get("duration") or 0),
        "link": meta.get("webpage_url") or url,
        "cover": meta.get("thumbnail") or "",
        "description": (meta.get("description") or "")[:500],
        "viral_score": rel["score"],
        "tags": rel["tags"],
        "hook_tip": rel["hook_tip"],
        "fetched_at": datetime.now().isoformat(),
    }


def collect_all(limit_each: int = 10) -> Dict:
    dy = [x for x in fetch_douyin_hot(limit_each) if "error" not in x]
    bili = [x for x in fetch_bilibili_popular(limit_each) if "error" not in x]
    combined = sorted(dy + bili, key=lambda x: x.get("viral_score", 0), reverse=True)

    payload = {
        "updated_at": datetime.now().isoformat(),
        "counts": {"douyin": len(dy), "bilibili": len(bili), "total": len(combined)},
        "items": combined,
    }
    FEED_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(FEED_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    return payload


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 行业爆款自动收集雷达")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_col = sub.add_parser("collect", help="抓取全网抖音+B站最新爆款热榜")
    p_col.add_argument("--limit", type=int, default=10)

    p_url = sub.add_parser("inspect-url", help="通过 yt-dlp 解析任意视频链接")
    p_url.add_argument("--url", required=True)

    args = parser.parse_args()
    if args.cmd == "collect":
        print(json.dumps(collect_all(args.limit), ensure_ascii=False, indent=2))
    elif args.cmd == "inspect-url":
        print(json.dumps(inspect_video_url(args.url), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
