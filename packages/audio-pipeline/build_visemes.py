#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
生成并亚像素对齐 9 格「8 大精准音素 Viseme + 闭眼眨眼」3D 主播透明 PNG 资产：
  Row 1: X (微笑闭嘴) | M (双唇紧闭抿嘴 b/p/m) | A (下巴大张宽口 a/ai/ao)
  Row 2: E (嘴角横拉露齿 i/e) | O (双唇前撅圆口 o/ou) | U (双唇紧收小圆嘟嘴 u/ü)
  Row 3: F (上齿轻咬下唇 f/v) | S (上下齿轻合细缝 s/sh/z) | blink (自然温和闭眼眨眼)
"""
import base64
import json
import os
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import label

REPO_ROOT = Path(__file__).resolve().parents[2]


def _cutout_white_bg(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    bg_cand = (lum > 224) & (sat < 26)
    labeled, _ = label(bg_cand)
    h, w = bg_cand.shape
    border_labels = set()
    border_labels.update(np.unique(labeled[0, :]).tolist())
    border_labels.update(np.unique(labeled[-1, :]).tolist())
    border_labels.update(np.unique(labeled[:, 0]).tolist())
    border_labels.update(np.unique(labeled[:, -1]).tolist())
    border_labels.discard(0)
    mask_bg = np.isin(labeled, list(border_labels))
    alpha = arr[:, :, 3].copy()
    alpha[mask_bg] = 0.0
    # 柔和羽化去白边
    soft = (lum > 215) & (sat < 30) & (~mask_bg)
    arr[:, :, 3] = np.where(soft, alpha * 0.45, alpha)
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGBA")


def build_viseme_sprites() -> dict:
    api_key = os.getenv("DASHSCOPE_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("需要 DASHSCOPE_API_KEY")

    ref_img = REPO_ROOT / "vault" / "brand" / "mouth" / "mouth_0_closed.png"
    if not ref_img.exists():
        ref_img = REPO_ROOT / "vault" / "brand" / "ip_bust.png"

    # 合成纯白底参考图给 wan2.6-image 编辑保持 100% 一致人脸与发型服饰
    im = Image.open(ref_img).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
    bg.alpha_composite(im)
    ref_jpg = REPO_ROOT / ".cache" / "viseme_ref.jpg"
    ref_jpg.parent.mkdir(parents=True, exist_ok=True)
    bg.convert("RGB").save(ref_jpg, quality=95)
    b64 = base64.b64encode(ref_jpg.read_bytes()).decode("ascii")

    prompt = (
        "Strictly keep the exact same 3D Pixar-style male tech creator character from the reference image: "
        "exact same face, hair, eyebrows, white collar shirt, black sweater, dark blazer, head size, camera angle, lighting, and exact same head position. "
        "Create a clean 3x3 orthographic sprite sheet grid on pure solid white #FFFFFF background (NO text, NO labels, NO grid lines, NO borders) "
        "showing 9 distinct animation lip-sync viseme mouth shapes and an eye blink:\n"
        "Top row left: relaxed gentle closed smile (neutral X).\n"
        "Top row center: lips pressed tightly inward together for M/B/P bilabial sound.\n"
        "Top row right: jaw dropped wide open showing upper teeth and tongue for A/AA sound.\n"
        "Middle row left: lips stretched wide horizontally showing smiling teeth for E/EE/I sound.\n"
        "Middle row center: lips rounded forward in a medium O shape for O/OH sound.\n"
        "Middle row right: lips puckered tightly into a small tight round circle for U/OO/W sound.\n"
        "Bottom row left: upper front teeth gently biting the lower lip for F/V sound.\n"
        "Bottom row center: teeth lightly closed together in a narrow horizontal slit for S/Z/SH sound.\n"
        "Bottom row right: eyes gently closed in a natural warm blink with a soft closed smile.\n"
        "CRITICAL: Every single one of the 9 cells MUST have identical head scale, identical shoulder framing, and identical center alignment!"
    )

    payload = {
        "model": "wan2.6-image",
        "input": {
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"image": f"data:image/jpeg;base64,{b64}"},
                        {"text": prompt},
                    ],
                }
            ]
        },
        "parameters": {"size": "1280*1280", "n": 1, "watermark": False},
    }
    req = urllib.request.Request(
        "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation",
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    img_url = None
    for item in data.get("output", {}).get("choices", [{}])[0].get("message", {}).get("content", []):
        if isinstance(item, dict) and item.get("image"):
            img_url = item["image"]
            break
    if not img_url:
        raise RuntimeError(f"生图失败: {data}")

    sheet_path = REPO_ROOT / "vault" / "brand" / "05_八音素精准口型与眨眼九宫格.png"
    urllib.request.urlretrieve(img_url, str(sheet_path))

    # 切分 3x3 并亚像素居中对齐为 9 张 512x512 透明 PNG
    sheet = Image.open(sheet_path).convert("RGBA")
    sw, sh = sheet.size
    cw, ch = sw / 3.0, sh / 3.0
    names = ["X", "M", "A", "E", "O", "U", "F", "S", "blink"]
    out_dir = REPO_ROOT / "vault" / "brand" / "visemes"
    out_dir.mkdir(parents=True, exist_ok=True)

    cells = []
    bboxes = []
    for idx, name in enumerate(names):
        r, c = divmod(idx, 3)
        pad_x = cw * 0.03
        pad_y = ch * 0.03
        crop = sheet.crop((int(c * cw + pad_x), int(r * ch + pad_y), int((c + 1) * cw - pad_x), int((r + 1) * ch - pad_y)))
        cut = _cutout_white_bg(crop)
        bb = cut.getbbox()
        cells.append((name, cut, bb))
        if bb:
            bboxes.append(bb)

    saved = []
    for name, cut, bb in cells:
        canvas = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
        if bb:
            tight = cut.crop(bb)
            # 统一底部对齐 + 水平居中 + 统一缩放高度至 476px，确保 9 格人物头部与肩膀零跳动！
            scale = min(476.0 / max(1, tight.height), 476.0 / max(1, tight.width))
            nw, nh = max(1, int(round(tight.width * scale))), max(1, int(round(tight.height * scale)))
            resized = tight.resize((nw, nh), Image.Resampling.LANCZOS)
            canvas.alpha_composite(resized, ((512 - nw) // 2, 512 - nh))
        out_p = out_dir / f"viseme_{name}.png"
        canvas.save(out_p)
        saved.append(str(out_p))

    return {"ok": True, "sheet": str(sheet_path), "visemes": saved}


if __name__ == "__main__":
    print(json.dumps(build_viseme_sprites(), ensure_ascii=False, indent=2))
