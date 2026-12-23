#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
为 iPanStudio 生成高清多尺寸 Windows 桌面图标 (.ico)
融合深墨科技圆角徽章 + 电光蓝流光描边 + 专属 3D 卡通博主头像
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
AVATAR_SRC = ROOT / "vault" / "brand" / "ip_avatar.png"
ICO_OUT = ROOT / "scripts" / "ipanstudio.ico"


def build_icon():
    size = 512
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    # 深墨蓝科技圆角底座
    draw.rounded_rectangle([16, 16, size - 16, size - 16], radius=116, fill=(10, 18, 36, 255), outline=(56, 189, 248, 255), width=18)
    # 内环微光圈
    draw.ellipse([54, 54, size - 54, size - 54], fill=(18, 32, 62, 255), outline=(245, 158, 11, 220), width=10)

    if AVATAR_SRC.exists():
        av = Image.open(AVATAR_SRC).convert("RGBA")
        # 裁圆形贴入底座
        inner = 384
        av_resized = av.resize((inner, inner), Image.Resampling.LANCZOS)
        mask = Image.new("L", (inner, inner), 0)
        ImageDraw.Draw(mask).ellipse([0, 0, inner, inner], fill=255)
        canvas.paste(av_resized, ((size - inner) // 2, (size - inner) // 2), mask)

    ICO_OUT.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(
        ICO_OUT,
        format="ICO",
        sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)],
    )
    print(f"OK: {ICO_OUT}")


if __name__ == "__main__":
    build_icon()
