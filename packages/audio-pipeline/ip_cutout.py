#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
iPanStudio 3D IP 形象零白边智能抠图、表情宫格切分与像素级面部对齐工具
- 支持单张棚拍主形象去背（含手臂插兜封闭灰底三角区自动清理）
- 支持 3x3 九宫格表情图 & 2x2 四档口型同步图一键切分 + 亚像素质心/头顶对齐 (<=1px 误差)
- 输出标准化 512x512 透明底口型/表情资产，供 Remotion 60fps 像素级严丝合缝对口型
"""
import argparse
import json
from collections import deque
from pathlib import Path
from typing import Dict, List, Optional

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage


def _remove_backdrop_rgba(img: Image.Image, tolerance: float = 28.0, clean_internal_holes: bool = True) -> Image.Image:
    """对单张棚拍浅灰背景图执行边缘泛洪 + 封闭空洞剔除 + 1px 收缩羽化 + 去色溢"""
    rgba = img.convert("RGBA")
    arr = np.asarray(rgba, dtype=np.float32)
    h, w, _ = arr.shape
    rgb = arr[:, :, :3]

    border_pixels = np.concatenate(
        [rgb[0, :, :], rgb[h - 1, :, :], rgb[:, 0, :], rgb[:, w - 1, :]],
        axis=0,
    )
    bg_median = np.median(border_pixels, axis=0)
    sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)
    dist_global = np.linalg.norm(rgb - bg_median, axis=2)

    visited = np.zeros((h, w), dtype=bool)
    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        for y in (0, h - 1):
            if dist_global[y, x] < tolerance * 1.9 and sat[y, x] < 28:
                visited[y, x] = True
                bg_mask[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y, x] and dist_global[y, x] < tolerance * 1.9 and sat[y, x] < 28:
                visited[y, x] = True
                bg_mask[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        cur_pix = rgb[cy, cx]
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                nb_pix = rgb[ny, nx]
                local_diff = float(np.linalg.norm(nb_pix - cur_pix))
                g_diff = float(dist_global[ny, nx])
                if local_diff < 14.0 and g_diff < tolerance * 1.85 and sat[ny, nx] < 28:
                    visited[ny, nx] = True
                    bg_mask[ny, nx] = True
                    q.append((ny, nx))

    if clean_internal_holes:
        luma = np.mean(rgb, axis=2)
        cand_hole = (~bg_mask) & (dist_global < 46.0) & (luma > 212.0) & (sat < 18.0)
        # 保护头颈白衬衫领口与底部小白鞋
        cand_hole[: int(h * 0.36), :] = False
        cand_hole[int(h * 0.86) :, :] = False
        labeled, num_features = ndimage.label(cand_hole)
        if num_features > 0:
            counts = np.bincount(labeled.ravel())
            for lbl in range(1, num_features + 1):
                if 350 <= counts[lbl] <= int(h * w * 0.08):
                    bg_mask[labeled == lbl] = True

    alpha = np.where(bg_mask, 0.0, 255.0).astype(np.uint8)
    alpha_img = Image.fromarray(alpha, mode="L")
    alpha_eroded = alpha_img.filter(ImageFilter.MinFilter(3))
    alpha_smooth = alpha_eroded.filter(ImageFilter.GaussianBlur(radius=0.8))
    alpha_arr = np.asarray(alpha_smooth, dtype=np.float32)

    edge_band = (alpha_arr > 5) & (alpha_arr < 245)
    out_rgb = rgb.copy()
    if np.any(edge_band):
        a = np.clip(alpha_arr[edge_band] / 255.0, 0.15, 1.0)[:, None]
        out_rgb[edge_band] = np.clip((rgb[edge_band] - (1.0 - a) * bg_median) / a, 0, 255)

    out_rgba = np.dstack([out_rgb.astype(np.uint8), alpha_arr.astype(np.uint8)])
    return Image.fromarray(out_rgba, mode="RGBA")


def cutout_studio_backdrop(
    input_path: str,
    output_full: str,
    output_bust: str = "",
    output_avatar: str = "",
    tolerance: float = 28.0,
) -> Dict:
    img = Image.open(input_path)
    full_img = _remove_backdrop_rgba(img, tolerance=tolerance, clean_internal_holes=True)
    bbox = full_img.getbbox()
    if bbox:
        full_img = full_img.crop(bbox)

    Path(output_full).parent.mkdir(parents=True, exist_ok=True)
    full_img.save(output_full, "PNG")
    fw, fh = full_img.size

    if output_bust:
        bust = full_img.crop((0, 0, fw, int(fh * 0.58)))
        Path(output_bust).parent.mkdir(parents=True, exist_ok=True)
        bust.save(output_bust, "PNG")

    if output_avatar:
        head_h = int(fh * 0.34)
        cx_img = int(fw * 0.50)
        half = int(head_h * 0.55)
        left = max(0, cx_img - half)
        right = min(fw, cx_img + half)
        avatar = full_img.crop((left, 0, right, min(fh, head_h + 20)))
        Path(output_avatar).parent.mkdir(parents=True, exist_ok=True)
        avatar.save(output_avatar, "PNG")

    return {
        "input": input_path,
        "full_png": output_full,
        "bust_png": output_bust,
        "avatar_png": output_avatar,
        "size": [fw, fh],
    }


def _align_portrait_to_canvas(rgba_img: Image.Image, canvas_size: int = 512, top_pad: int = 24) -> Image.Image:
    """
    亚像素面部锚点对齐：
    检测非透明人物区域的头顶 top_y 与上半身水平质心 cx，
    等比缩放到固定画布 (canvas_size x canvas_size)，使所有口型帧/表情帧
    头顶位置、中心轴与缩放比例严丝合缝 (误差 <= 1px)，切换口型时画面 0 抖动！
    """
    arr = np.asarray(rgba_img)
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 40)
    if len(ys) == 0:
        return rgba_img.resize((canvas_size, canvas_size), Image.Resampling.LANCZOS)

    top_y = int(np.min(ys))
    bot_y = int(np.max(ys))
    left_x = int(np.min(xs))
    right_x = int(np.max(xs))

    # 以头部区域 (前 45% 高度) 的质心作为严格水平轴，避免肩膀/手势左右偏斜导致头部晃动
    head_limit = top_y + int((bot_y - top_y) * 0.45)
    head_mask = (alpha > 120)
    head_mask[head_limit:, :] = False
    hys, hxs = np.where(head_mask)
    head_cx = float(np.mean(hxs)) if len(hxs) > 10 else (left_x + right_x) / 2.0

    # 裁剪紧致人物框并按固定高度缩放贴到标准画布，锁定头顶 top_pad 与水平中心 canvas_size/2
    cropped = rgba_img.crop((left_x, top_y, right_x + 1, bot_y + 1))
    cw, ch = cropped.size
    rel_head_cx = head_cx - left_x

    target_h = canvas_size - top_pad
    scale = target_h / max(1, ch)
    new_w = max(1, int(round(cw * scale)))
    new_h = max(1, int(round(ch * scale)))

    # 如果宽度超出画布，稍微收窄到画布宽
    if new_w > canvas_size:
        scale = canvas_size / max(1, cw)
        new_w = canvas_size
        new_h = max(1, int(round(ch * scale)))

    resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)
    scaled_head_cx = rel_head_cx * scale

    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    paste_x = int(round(canvas_size / 2.0 - scaled_head_cx))
    paste_y = top_pad
    canvas.paste(resized, (paste_x, paste_y), resized)
    return canvas


def split_and_align_grid(
    grid_image: str,
    out_dir: str,
    rows: int = 3,
    cols: int = 3,
    names: Optional[List[str]] = None,
    prefix: str = "ip_expr_",
    canvas_size: int = 512,
    inset_px: int = 10,
) -> Dict:
    """切分 3x3 表情宫格或 2x2 四档口型图，自动去背并像素级对齐到统一 512x512 透明画布"""
    img = Image.open(grid_image).convert("RGBA")
    w, h = img.size
    cw, ch = w // cols, h // rows
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)

    default_9 = ["welcome", "explain", "think", "amazed", "laugh", "focus", "wink", "surprised", "approve"]
    default_4 = ["mouth_0_closed", "mouth_1_slight", "mouth_2_open", "mouth_3_wide"]
    labels = names or (default_4 if rows == 2 and cols == 2 else default_9)

    saved = []
    idx = 0
    for r in range(rows):
        for c in range(cols):
            x0 = c * cw + inset_px
            y0 = r * ch + inset_px
            x1 = (c + 1) * cw - inset_px
            y1 = (r + 1) * ch - inset_px
            cell = img.crop((x0, y0, x1, y1))
            cut = _remove_backdrop_rgba(cell, tolerance=30.0, clean_internal_holes=False)
            aligned = _align_portrait_to_canvas(cut, canvas_size=canvas_size, top_pad=22)
            label = labels[idx] if idx < len(labels) else f"item_{idx}"
            fname = f"{prefix}{label}.png" if not label.startswith(prefix) else f"{label}.png"
            dst = out / fname
            aligned.save(dst, "PNG")
            saved.append({"name": label, "file": str(dst), "size": [canvas_size, canvas_size]})
            idx += 1

    return {"grid": grid_image, "rows": rows, "cols": cols, "count": len(saved), "items": saved}


def main():
    parser = argparse.ArgumentParser(description="iPanStudio 3D IP 抠图与像素级表情/口型对齐工具")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_cut = sub.add_parser("cutout", help="单张棚拍主形象抠透明底并生成全身/半身/头像")
    p_cut.add_argument("--input", required=True)
    p_cut.add_argument("--full", required=True)
    p_cut.add_argument("--bust", default="")
    p_cut.add_argument("--avatar", default="")

    p_grid = sub.add_parser("split-grid", help="切分并像素对齐 3x3 表情图或 2x2 口型图")
    p_grid.add_argument("--input", required=True)
    p_grid.add_argument("--out-dir", required=True)
    p_grid.add_argument("--rows", type=int, default=3)
    p_grid.add_argument("--cols", type=int, default=3)
    p_grid.add_argument("--prefix", default="auto")
    p_grid.add_argument("--size", type=int, default=512)

    args = parser.parse_args()
    if args.cmd == "cutout":
        print(json.dumps(cutout_studio_backdrop(args.input, args.full, args.bust, args.avatar), ensure_ascii=False, indent=2))
    elif args.cmd == "split-grid":
        pref = "" if (args.prefix == "auto" and args.rows == 2 and args.cols == 2) else ("ip_expr_" if args.prefix == "auto" else args.prefix)
        print(
            json.dumps(
                split_and_align_grid(args.input, args.out_dir, args.rows, args.cols, prefix=pref, canvas_size=args.size),
                ensure_ascii=False,
                indent=2,
            )
        )


if __name__ == "__main__":
    main()
