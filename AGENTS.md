# AGENTS.md — iPanStudio 多 Agent 协作协议与审美常驻记忆

> 本文件既是 **iPanStudio 多 Agent 协作总线规范**（兼容 Antigravity / Claude Code / Codex / Orca），也是创作者越用越懂你的 **审美常驻记忆（Persistent Taste Rules）**。每次新开视频工程或拆解爆款后，AI 必须先读取本文件。

---

## 1. 多 Agent 分工与文件总线协议（Workspace-as-Bus）

所有 Agent 共享同一个项目目录 `projects/<project-id>/`，禁止人类充当复制粘贴传话筒：

| 角色 | 职责 | 写入产物 |
| :--- | :--- | :--- |
| **总导演 / 编剧 (Director)** | 爆款选题、黄金 3 秒钩子、按语义起承转合 3~6 秒拆镜、发布文案 | `script.md`, `storyboard.json`, `publish_copy.md` |
| **视觉总监 (Art Director)** | 品牌主题锚定、IP 多表情切图、大字艺术封面、Remotion 新动效积木 | `cover/cover_config.json`, `packages/remotion-engine/src/blocks/` |
| **后期与质检工程师 (Pipeline & QA)** | 发音清洗、声音克隆/去气口、`-16 LUFS` 响度归一、RMS 口型包络、词级字幕、60fps 渲染与全面 QA | `audio/master.wav`, `audio/rms_envelope.json`, `subtitles.json`, `renders/*.mp4`, `qa-report.json` |

---

## 2. 创作者审美常驻铁律（持续演进）

### 节奏与分镜（Pacing & Storyboarding）
- **拒绝机械句号切镜**：严格按语义起承转合自然分镜，平均镜头时长 **3.0s ~ 5.5s**，前 3 秒必须出现强视觉钩子或震撼大字冲击。
- **信息密度与呼吸感**：单屏主标题不超过 **14 个汉字**，卡片要点控制在 **3~4 条**，严禁堆砌大段 PPT 说明书文字。
- **明暗情绪交替**：严禁全片单一黑底或白底卡片导致视觉疲劳，鼓励「暗夜科技痛点 → 暖纸/极简解法 → 高对比评测板 → 情绪收尾」节奏起伏。

### 视觉与品牌一致性（Brand Anchoring）
- **唯一角色基准**：全片固定使用 `vault/brand/` 中的主 IP 透明底形象与表情包，严禁跨镜头画风撕裂。
- **高级动效积木优先**：优先调用 `IP01` ~ `IP22` 电影级代码动效积木（含动能暴击大字、3D真机浏览器框、AI对话气泡、发光时间轴、评论战绩墙、全屏 Ken Burns B-Roll），配合 6 大丝滑电影转场与 10 款广播级零版权 SFX 踩点发声；新创作的好动效必须立刻注册入 `vault/skills/registry.json` 沉淀复用。
- **4 款爆款字幕与双语标准**：支持黑曜石磨砂胶囊、爆款无框粗描边、TikTok 弹跳卡拉OK 与电影中英双语 4 种样式，支持逐句可视化改字与 Qwen 同音纠错。
- **大字艺术封面标准**：字大、撞色、破框景深、信息一眼读懂；主标题 2~3 行阶梯排布，必须有明确视觉焦点词高亮，绝不使用杂乱小字或低质随机字体。

### 音频与字幕底线（Audio & Captions）
- **发音前置清洗**：所有送入 TTS/声音克隆的文稿必须先经过 `normalize_speak_text` 清洗（版本号、小数、百分比、连字符英文型号如 `GPT-4o`），严禁念错翻车。
- **自然舒缓对口型**：严禁使用机械离散 0/1 跳切，统一采用 220Hz~3600Hz 零相位高斯平滑 `mouth_open` + `prosody` 驱动 4 层像素对齐口型图 Smoothstep 连续交叉溶解与轻缓呼吸微倾。
- **广播级听感**：成片主干人声严格归一化至 **`-16 LUFS`**，背景音乐自动闪避（Ducking）至 `-28 ~ -32 LUFS`，切镜 SFX 音量控制在 `0.20 ~ 0.28`，绝不抢人声。
- **全平台安全区**：9:16 竖屏字幕与关键 UI 严禁落入底部 20% 与右侧 15% 互动按钮遮挡区。

---

## 3. 审片迭代记录（由工作台自动追加）

- `[2026-12-23]` 初始化基线：启用 3D 卡通 AI 博主主形象（Pixar 轻写实质感），锁定 60fps 电影级弹簧缓动，默认双引擎配音（无独显用 CosyVoice v3.5 / Edge-TTS，独显兼容 IndexTTS 1.5 & 2.0）。
- `[2026-12-23]` GitHub 开源标杆全景融合升级：对标 `Remotion Scenes` / `Video Shotcraft` / `MoneyPrinterTurbo` / `VideoLingo` / `AutoClip` / `pyJianYingDraft`，全面纳入 22 款爆款积木、6 大电影转场、10 款 DSP 零版权 SFX、4 款动感字幕（含 TikTok 弹跳与中英双语）、AI 一键配图 B-Roll、长视频爆款切片、剪映草稿导出与四平台发布文案包。
