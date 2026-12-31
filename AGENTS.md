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
- **高级动效积木优先**：优先调用 `IP01` ~ `IP26` 电影级代码动效积木（含守拙活版油墨剪纸拼贴 `IP25`、派大鑫×守拙 VibeMotion 桌面舞台 `IP26`、画风志瀑布流 `IP23` 与编号聚光灯 `IP24`、动能暴击大字、3D真机浏览器框、AI对话气泡等），配合 6 大丝滑电影转场与 14 款广播级零版权 SFX 踩点发声；新创作的好动效必须立刻注册入 `vault/skills/registry.json` 沉淀复用。
- **守拙物理鼠标与活版剪纸准则（署名 `@守拙Shouzhuo`）**：画面鼠标禁止线性匀速与直线移动，统一采用二次贝塞尔微弧（`arcBias=0.16`）、三档贝塞尔曲线（`approach 0.48s` / `strike 0.56s` / `exit 0.36s`）、速度自适应倾角、4 帧 `0.82×` 零过冲点击回弹与二阶弹簧水平名牌；活版剪纸采用 15fps 截短定格入场 + 8fps 折角微颤。
- **守拙双层频段 SFX 配比铁律**：`whoosh` / `ui_click` / `soft_click` / `type_click` / `paper_slap` 承担 **70%–85%** 实体基底骨架；`select_confirm` / `ding_chime` / `success_chord` 高频点睛严格控制在 **≤ 30%** 且禁止连续 ≥ 3 镜堆叠高频音；背景循环装饰保持听觉留白。
- **派大鑫 VibeMotion 审片改稿闭环**：先用口播/SRT 真实语速驱动时间轴，再通过实时监视器「逐帧批注 → 一键复制 AI 改稿指令 → 快照左右对比」高速迭代，拒绝盲等整片渲染。
- **4 款爆款字幕与双语标准**：支持黑曜石磨砂胶囊、爆款无框粗描边、极简底部条与电影中英双语样式，支持逐句可视化改字与断句重排。
- **大字艺术封面标准**：字大、撞色、破框景深、信息一眼读懂；主标题 2~3 行阶梯排布，必须有明确视觉焦点词高亮，绝不使用杂乱小字或低质随机字体。

### 音频与字幕底线（Audio & Captions）
- **发音前置清洗**：所有送入 TTS/声音克隆的文稿必须先经过 `normalize_speak_text` 清洗（版本号、小数、百分比、连字符英文型号如 `GPT-4o`），严禁念错翻车。
- **自然舒缓对口型**：严禁使用机械离散 0/1 跳切，统一采用 220Hz~3600Hz 零相位高斯平滑 `mouth_open` + `prosody` 驱动单图层/8音素平滑对口型与轻缓呼吸微倾。
- **广播级听感**：成片主干人声严格归一化至 **`-16 LUFS`**，背景音乐自动闪避（Ducking）至 `-28 ~ -32 LUFS`，切镜 SFX 音量控制在 `0.18 ~ 0.26`，绝不抢人声。
- **全平台安全区**：9:16 竖屏字幕与关键 UI 严禁落入底部 20% 与右侧 15% 互动按钮遮挡区。

---

## 3. 审片迭代记录（由工作台自动追加）

- `[2026-12-23]` 初始化基线：启用 3D 卡通 AI 博主主形象（Pixar 轻写实质感），锁定 60fps 电影级弹簧缓动，默认双引擎配音（无独显用 CosyVoice v3.5 / Edge-TTS，独显兼容 IndexTTS 1.5 & 2.0）。
- `[2026-12-23]` GitHub 开源标杆全景融合升级：对标 `Remotion Scenes` / `Video Shotcraft` / `MoneyPrinterTurbo` / `VideoLingo` / `AutoClip` / `pyJianYingDraft`，全面纳入 22 款爆款积木、6 大电影转场、10 款 DSP 零版权 SFX、4 款动感字幕（含 TikTok 弹跳与中英双语）、AI 一键配图 B-Roll、长视频爆款切片、剪映草稿导出与四平台发布文案包。
- `[2026-12-28]` 守拙 Shouzhuo × 派大鑫 VibeMotion 深度融合升级：提取并实装 `ShouzhuoCursor` 物理鼠标引擎、新增 `IP25_InkCollageCard`（活版油墨剪纸拼贴）与 `IP26_VibeDesktopStage`（VibeMotion 桌面舞台）及 `call-pip` 通话悬浮主播窗、升级 14 款双层频段 SFX 引擎，并在精剪工作台落地「逐帧批注 + 一键复制 AI 改稿指令 + 快照左右对比」闭环。
- `[2026-12-31]` VoiceStudio v0.6.3 本地侧车集成：通过零依赖桥接客户端 `voicestudio_client.py` 对接 `http://127.0.0.1:3900`（不拷贝 AGPL-3.0 源码进仓库；默认 OmniVoice 权重为 CC-BY-NC），打通 646 语言声音克隆、Voice Design 文字捏音色、ElevenLabs 兼容时间戳对齐配音与 ASR 转写，并内置带 SHA256 校验的跨平台一键安装脚本（`scripts/install_voicestudio.bat` / `.ps1` / `.sh`）。
