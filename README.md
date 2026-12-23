<div align="center">

# 🎬 iPanStudio

**All-in-One Open-Source AI Video Auto-Editing Workbench**
**面向 AI 视频博主的一站式全平台 60fps 自动剪辑旗舰工作台**

*扔一段想法或口播 → 自动爆款拆解 · 声音克隆解说 · 发音防错清洗 · 动态高亮字幕 · 60fps 代码级动效 · 大字艺术封面 · Auto-QA 全自动质检*

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Remotion 60fps](https://img.shields.io/badge/Render-Remotion%2060fps-38BDF8.svg)](#)
[![Platforms](https://img.shields.io/badge/Platforms-9:16%20%7C%2016:9%20%7C%203:4%20%7C%201:1-F59E0B.svg)](#)
[![Audio](https://img.shields.io/badge/Audio--16%20LUFS%20Broadcast-10B981.svg)](#)

</div>

---

## ✨ 为什么打造 iPanStudio？

做 AI 视频博主最折磨人的 4 个痛点：**在聊天框盲做零沉淀、前后画风割裂廉价、成片节奏僵硬像 PPT、在不同软件间复制粘贴返工累到怀疑人生**。

**iPanStudio** 将「可视化全流程代码剪辑台」与「多 Agent 协作目录总线 + 专业音频克隆与质检流水线」融为一体：

| 核心模块 | 能力亮点 |
| :--- | :--- |
| 🔥 **爆款雷达 & 拆解蒸馏飞轮** | 一键抓取抖音热榜 / B站科技热门 / 任意视频链接（`yt-dlp`），用 FFmpeg 场景切分实测平均镜头时长（ASL），蒸馏黄金 3 秒钩子、叙事结构、动效手法与封面配方，永久沉淀至 `vault/` 资产库。 |
| 🎙️ **硬件自适应声音克隆 & 发音护城河** | 内置 `normalize_speak_text` 发音清洗（杜绝 `v14.3.8` / `GPT-4o` / `12.5%` / `-16 LUFS` 念错翻车）；**三引擎自动适配**：无独显本机用 **阿里云 CosyVoice v3.5**、有 NVIDIA 独显一键切 **本地开源 IndexTTS 1.5/2.0 + 8维情绪**、零配置内置 **Edge-TTS** 免费兜底。 |
| ✂️ **扔一段口播自动剪辑配字幕** | 拖入真人/AI 口播音频或视频，自动 `auto-editor` 消除死静音与气口 → `-16 LUFS` 广播级双遍响度归一 → 提取 60fps RMS 音量包络驱动 3D IP 实时张闭嘴 → `faster-whisper` / 词边界自动生成关键词高亮字幕（`.srt` + 动态弹跳字幕）。 |
| ⚡ **Remotion 60fps 电影级动效引擎** | 内置 **16 套高颜值 React 弹簧动效积木（`IP01`~`IP16`）** 与 **8 套顶奢视觉主题预设**，支持 `9:16` / `16:9` / `3:4` / `1:1` 全平台画幅自适应 + 抖音/视频号防遮挡安全区线。 |
| 🎨 **统一品牌风格大字艺术封面工厂** | **6 套爆款大字撞色模板（`C01`~`C06`）** + 3D 卡通 IP 透明底零白边破框叠层，矢量级中文字体渲染（绝不乱码），一键批量导出 `16:9` / `3:4` / `9:16` 三端 2K 高清 PNG。 |
| 🛡️ **Auto-QA 全自动成片质检关卡** | 导出自动体检 6 项指标：分辨率帧率、音画毫秒同步、`-16 LUFS` 实测响度、字幕节奏与平台违禁词扫描、IP 抠图白边检测、封装体积校验。 |
| 🧠 **多 Agent 协作 & 常驻审美记忆** | 遵循 `AGENTS.md` 文件总线协议，兼容 Antigravity / Claude Code / Codex / Orca 协同工作，审片偏好随时写入常驻记忆，越用越懂你。 |

---

## 🏗️ 系统架构

```text
iPanStudio/
├── apps/
│   ├── web/                  # Apple 流体美学 Web 工作台（嵌入 @remotion/player 60fps 实时预览）
│   └── server/               # Express + TypeScript 调度引擎与文件总线 API
├── packages/
│   ├── remotion-engine/      # Remotion 60fps 渲染内核 + 16套动效积木 + 8套主题 + 6套大字封面模板
│   ├── audio-pipeline/       # 发音清洗 / CosyVoice & IndexTTS & EdgeTTS / -16 LUFS / RMS包络 / auto-editor去气口 / IP抠图
│   ├── viral-radar/          # 抖音/B站/yt-dlp 爆款抓取 + FFmpeg 切镜分析 + AI 拆解蒸馏
│   └── qa-gate/              # 6 项硬核成片质检关卡 (Auto-QA)
├── vault/                    # 持续进化的创作者资产库（品牌IP、爆款公式、动效清单、Skills 注册表）
├── projects/                 # 视频工程目录总线（每个工程独立可协作）
└── AGENTS.md                 # 多 Agent 协作规范与常驻审美记忆
```

---

## 🚀 3 分钟快速上手

### 环境要求
- **Node.js** `>= 20`
- **Python** `>= 3.10`
- **FFmpeg & FFprobe**（已加入系统 PATH）
- **Chrome / Edge** 浏览器（Remotion 渲染自动复用系统浏览器，免重复下载）

### Windows 一键安装与启动

```powershell
git clone https://github.com/Andypan1986/iPanStudio.git
cd iPanStudio

# 1. 一键安装隔离 Python 虚拟环境与 Node 依赖
.\scripts\setup.ps1

# 2. 按需配置 .env（配置 DASHSCOPE_API_KEY 可解锁 CosyVoice v3.5 克隆与 Qwen 深度拆解；不配也能用 Edge-TTS 免费跑通！）
copy .env.example .env

# 3. 创建桌面/开始菜单快捷方式并在 Google Chrome 中一键启动 (http://127.0.0.1:3818)
.\scripts\install_shortcut.bat
# 如需无地址栏的 Chrome 独立应用窗口模式，可加 -AppMode：
# .\scripts\install_shortcut.bat -AppMode

# 或直接启动（已创建快捷方式后双击桌面 iPanStudio 图标即可）
.\scripts\start.ps1
```

### 命令行独立出片示例（适合接入 Agent / 自动化脚本）

```bash
# 1. 实时抓取全网抖音+B站最新爆款
python packages/viral-radar/radar.py collect --limit 10

# 2. 对分镜执行：发音清洗 -> 声音克隆/TTS -> -16 LUFS -> 60fps RMS包络 -> 词级动态字幕
python packages/audio-pipeline/voice_clone.py batch-storyboard \
  --storyboard projects/demo-welcome/storyboard.json \
  --out-dir projects/demo-welcome/audio --engine auto --fps 60

# 3. 渲染 9:16 竖屏 60fps 电影级成片
node packages/remotion-engine/scripts/render.mjs \
  --mode video --storyboard projects/demo-welcome/storyboard.json \
  --out projects/demo-welcome/renders/demo_9x16_60fps.mp4 --aspect 9:16 --fps 60

# 4. 渲染 16:9 / 3:4 2K 大字艺术封面
node packages/remotion-engine/scripts/render.mjs \
  --mode cover --config projects/demo-welcome/cover/cover_config.json \
  --out projects/demo-welcome/cover/cover_16x9.png --aspect 16:9

# 5. 运行 6 项 Auto-QA 全面质检
python packages/qa-gate/qa_gate.py \
  --video projects/demo-welcome/renders/demo_9x16_60fps.mp4 \
  --subtitles projects/demo-welcome/audio/subtitles.json \
  --ip-png vault/brand/ip_bust.png
```

---

## 🤝 开源协议与共创

本项目采用 [MIT License](LICENSE) 开源。欢迎提交新的 Remotion 动效积木（`packages/remotion-engine/src/blocks/`）、大字封面模板与爆款拆解适配器，一起让 AI 视频创作越用越丝滑！
