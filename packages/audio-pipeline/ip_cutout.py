#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 3D IP 形象零白边智能抠图与表情宫格切分工具
- 针对纯色/棚拍渐变背景（如用户 3D 主形象定妆照）使用边缘感知泛洪 + 软羽化 + 边缘去白边色溢
- 自动产出：全身透明立绘(ip_full.png)、半身破框封面立绘(ip_bust.png)、圆框口播头像(ip_avatar.png)
- 支持将 6宫格/9宫格 表情包一键切分为独立无白边透明 PNG
"""
import argparse
import json
from collections import deque
from pathlib import Path
from typing import Dict, Tuple

import numpy as np
from PIL import Image, ImageFilter


def cutout_studio_backdrop(
    input_path: str,
    output_full: str,
    output_bust: str = "",
    output_avatar: str = "",
    tolerance: float = 28.0,
) -> Dict:
    """边缘泛洪 + 渐变自适应抠除棚拍背景 + 边缘抗锯齿与去白边"""
    img = Image.open(input_path).convert("RGBA")
    arr = np.asarray(img, dtype=np.float32)
    h, w, _ = arr.shape
    rgb = arr[:, :, :3]

    # 采集图片四周边缘像素作为背景色参考（棚拍背景通常带轻微顶部/底部亮度渐变）
    border_pixels = np.concatenate(
        [
            rgb[0, :, :],
            rgb[h - 1, :, :],
            rgb[:, 0, :],
            rgb[:, w - 1, :],
        ],
        axis=0,
    )
    bg_median = np.median(border_pixels, axis=0)

    # 构建背景掩码：用 4-邻域 BFS 从四边种子点泛洪（仅进入与背景接近且低饱和度的区域，完美保护白衬衫/小白鞋！）
    sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)
    dist_global = np.linalg.norm(rgb - bg_median, axis=2)

    visited = np.zeros((h, w), dtype=bool)
    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()

    # 四边全部入队
    for x in range(w):
        for y in (0, h - 1):
            if dist_global[y, x] < tolerance * 1.8 and sat[y, x] < 24:
                visited[y, x] = True
                bg_mask[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y, x] and dist_global[y, x] < tolerance * 1.8 and sat[y, x] < 24:
                visited[y, x] = True
                bg_mask[y, x] = True
                q.append((y, x))

    # 局部梯度+全局颜色距离双重约束泛洪（遇到人物衣领、皮肤、黑西装轮廓边缘瞬间刹车）
    while q:
        cy, cx = q.popleft()
        cur_pix = rgb[cy, cx]
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                nb_pix = rgb[ny, nx]
                local_diff = float(np.linalg.norm(nb_pix - cur_pix))
                g_diff = float(dist_global[ny, nx])
                if local_diff < 12.5 and g_diff < tolerance * 1.75 and sat[ny, nx] < 26:
                    visited[ny, nx] = True
                    bg_mask[ny, nx] = True
                    q.append((ny, nx))

    # 额外清理手臂插兜/双腿之间被人物围住的封闭棚拍浅灰/亮白空洞（严格保护头颈衬衫领口与底部小白鞋）
    from scipy import ndimage
    luma = np.mean(rgb, axis=2)
    cand_hole = (~bg_mask) & (dist_global < 46.0) & (luma > 212.0) & (sat < 18.0)
    # 保护头部/领口/袖口极小区域与底部小白鞋
    cand_hole[: int(h * 0.36), :] = False
    cand_hole[int(h * 0.86) :, :] = False
    labeled, num_features = ndimage.label(cand_hole)
    if num_features > 0:
        counts = np.bincount(labeled.ravel())
        for lbl in range(1, num_features + 1):
            if 350 <= counts[lbl] <= int(h * w * 0.08):
                bg_mask[labeled == lbl] = True

    # 构造平滑 Alpha 通道 + 1px 收缩防白边
    alpha = np.where(bg_mask, 0.0, 255.0).astype(np.uint8)
    alpha_img = Image.fromarray(alpha, mode="L")
    # 轻微腐蚀 1px 消除棚拍亮灰白边，再高斯微羽化保持发丝柔顺
    alpha_eroded = alpha_img.filter(ImageFilter.MinFilter(3))
    alpha_smooth = alpha_eroded.filter(ImageFilter.GaussianBlur(radius=0.8))
    alpha_arr = np.asarray(alpha_smooth, dtype=np.float32)

    # 边缘色溢去除：对半透明过渡像素做背景色剥离
    edge_band = (alpha_arr > 5) & (alpha_arr < 245)
    out_rgb = rgb.copy()
    if np.any(edge_band):
        a = np.clip(alpha_arr[edge_band] / 255.0, 0.15, 1.0)[:, None]
        out_rgb[edge_band] = np.clip((rgb[edge_band] - (1.0 - a) * bg_median) / a, 0, 255)

    out_rgba = np.dstack([out_rgb.astype(np.uint8), alpha_arr.astype(np.uint8)])
    full_img = Image.fromarray(out_rgba, mode="RGBA")

    # 自动裁剪紧致透明外框
    bbox = full_img.getbbox()
    if bbox:
        full_img = full_img.crop(bbox)

    Path(output_full).parent.mkdir(parents=True, exist_ok=True)
    full_img.save(output_full, "PNG")
    fw, fh = full_img.size

    # 半身破框封面版（取上部 58%，专门用于大字艺术封面和视频画中画）
    if output_bust:
        bust = full_img.crop((0, 0, fw, int(fh * 0.58)))
        Path(output_bust).parent.mkdir(parents=True, exist_ok=True)
        bust.save(output_bust, "PNG")

    # 头部特写版（取上部 34% 正方形居中，用于左下角口播圆形 IP 框）
    if output_avatar:
        head_h = int(fh * 0.34)
        cx_img = int(fw * 0.50)
        half = int(head_h * 0.55)
        left = max(0, cx_img - half)
        right = min(fw, cx_img + half)
        avatar = full_img.crop((left, 0, right, min(fh, head_h + 20)))
        Path(output_avatar).parent.mkdir(parents=True, exist_ok=True)
        avatar.save(output_avatar, "PNG")

    # 自检残留白边率（QA 指标）
    edge_bright_ratio = float(np.mean(np.mean(out_rgb[edge_band], axis=1) > 225)) if np.any(edge_band) else 0.0
    return {
        "input": input_path,
        "full_png": output_full,
        "bust_png": output_bust,
        "avatar_png": output_avatar,
        "size": [fw, fh],
        "white_halo_ratio": round(edge_bright_ratio, 4),
    }


def split_expression_grid(grid_image: str, out_dir: str, rows: int = 3, cols: int = 3) -> Dict:
    """将 6宫格(2x3) 或 9宫格(3x3) 表情图自动切分并抠透明底"""
    img = Image.open(grid_image).convert("RGBA")
    w, h = img.size
    cw, ch = w // cols, h // rows
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    names = ["welcome", "explain", "think", "amazed", "laugh", "focus", "wink", "surprised", "approve"]
    saved = []
    idx = 0
    for r in range(rows):
        for c in range(cols):
            cell = img.crop((c * cw + 6, r * ch + 6, (c + 1) * cw - 6, (r + 1) * ch - 6))
            tmp = out / f"_raw_{idx}.png"
            cell.save(tmp)
            label = names[idx] if idx < len(names) else f"expr_{idx}"
            dst = out / f"ip_expr_{label}.png"
            cutout_studio_backdrop(str(tmp), str(dst))
            tmp.unlink(missing_ok=True)
            saved.append(str(dst))
            idx += 1
    return {"grid": grid_image, "count": len(saved), "files": saved}


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 3D IP 形象零白边抠图工具")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_cut = sub.add_parser("cutout", help="单张棚拍主形象抠透明底并生成全身/半身/头像")
    p_cut.add_argument("--input", required=True)
    p_cut.add_argument("--full", required=True)
    p_cut.add_argument("--bust", default="")
    p_cut.add_argument("--avatar", default="")

    p_grid = sub.add_parser("split-grid", help="切分 6/9 宫格表情包并去背")
    p_grid.add_argument("--input", required=True)
    p_grid.add_argument("--out-dir", required=True)
    p_grid.add_argument("--rows", type=int, default=3)
    p_grid.add_argument("--cols", type=int, default=3)

    args = parser.parse_args()
    if args.cmd == "cutout":
        print(json.dumps(cutout_studio_backdrop(args.input, args.full, args.bust, args.avatar), ensure_ascii=False, indent=2))
    elif args.cmd == "split-grid":
        print(json.dumps(split_expression_grid(args.input, args.out_dir, args.rows, args.cols), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
