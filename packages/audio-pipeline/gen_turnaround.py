#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
使用阿里云百炼 DashScope 多模态图像编辑模型 (qwen-image-edit / wan2.6-image)
基于主形象定妆照生成 100% 角色一致的 16:9 3D 人物四视图 (Turnaround Sheet)。
"""
import base64
import json
import os
import sys
import urllib.request
from pathlib import Path
import requests

API_KEY = os.environ.get("DASHSCOPE_API_KEY")
SRC = Path(r"E:\素材\AI视频博主卡通形象\01_主形象定妆照.jpg")
OUT_E = Path(r"E:\素材\AI视频博主卡通形象\02_人物四视图.png")
OUT_VAULT = Path(r"F:\iPanStudio\vault\brand\02_人物四视图.png")
OUT_PUB = Path(r"F:\iPanStudio\packages\remotion-engine\public\brand\02_人物四视图.png")

PROMPT = (
    "Wide 16:9 horizontal character turnaround reference sheet of the exact same young East Asian male 3D cartoon AI vlogger from the reference image, "
    "100% identical face, swept-back black short hair, thick straight eyebrows, warm dark eyes, friendly subtle smile, "
    "matte charcoal-black casual blazer worn open, black crew-neck knit sweater over crisp white shirt collar and cuffs, charcoal-black trousers, pure white sneakers. "
    "Four distinct full-body orthographic views arranged evenly left to right on the exact same horizontal ground baseline with identical height: "
    "(1) Front view facing camera; (2) Left profile view facing strictly to the LEFT; (3) Right profile view facing strictly to the RIGHT (opposite direction from view 2); (4) Back view seen from behind showing back of hair and blazer. "
    "Clean seamless solid light gray studio background, soft even studio lighting, Pixar/Disney modern 3D animated film rendering quality, no text, no labels, no watermarks."
)


def main():
    if not API_KEY:
        print(json.dumps({"ok": False, "error": "DASHSCOPE_API_KEY missing"}))
        sys.exit(1)

    b64 = base64.b64encode(SRC.read_bytes()).decode("ascii")
    data_uri = f"data:image/jpeg;base64,{b64}"

    # 依次尝试 qwen-image-edit-plus / qwen-image-edit (同步多模态编辑，支持参考图直出高一致性四视图)
    url = "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation"
    headers = {"Authorization": f"Bearer {API_KEY}", "Content-Type": "application/json"}

    last_err = None
    for model in ["wan2.6-image", "wan2.5-i2i-preview"]:
        payload = {
            "model": model,
            "input": {
                "messages": [
                    {
                        "role": "user",
                        "content": [
                            {"image": data_uri},
                            {"text": PROMPT},
                        ],
                    }
                ]
            },
            "parameters": {"n": 1, "size": "1664*928", "watermark": False},
        }
        try:
            resp = requests.post(url, headers=headers, json=payload, timeout=120)
            data = resp.json()
            if resp.status_code == 200:
                choices = data.get("output", {}).get("choices", [])
                img_url = None
                for ch in choices:
                    for item in ch.get("message", {}).get("content", []):
                        if isinstance(item, dict) and item.get("image"):
                            img_url = item["image"]
                            break
                if img_url:
                    img_bytes = requests.get(img_url, timeout=60).content
                    for p in (OUT_E, OUT_VAULT, OUT_PUB):
                        p.parent.mkdir(parents=True, exist_ok=True)
                        p.write_bytes(img_bytes)
                    print(json.dumps({"ok": True, "model": model, "saved": str(OUT_E), "bytes": len(img_bytes)}, ensure_ascii=False))
                    return
            last_err = f"{model}: status={resp.status_code} body={json.dumps(data, ensure_ascii=False)[:300]}"
        except Exception as e:
            last_err = f"{model}: {e}"

    print(json.dumps({"ok": False, "error": last_err}, ensure_ascii=False))
    sys.exit(2)


if __name__ == "__main__":
    main()
