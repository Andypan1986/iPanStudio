# 守拙 Shouzhuo × 派大鑫 VibeMotion 代码动画大师技能（工作台内置指南）

> 本文件同步沉淀自：
> - **守拙 Shouzhuo**（`@守拙Shouzhuo`）：`Shouzhuo-Cursor-Skill`、`Shouzhuo-SFX-skill`、`shouzhuo-ink-collage`、`Shouzhuo-Video-Projects`
> - **派大鑫**：《我的 VibeMotion 动画工作流》（抖音 Ep.43，2026-12-27）

## 1. 工作台已原生实装的 5 大升级能力

1. **守拙物理鼠标引擎（`ShouzhuoCursor.tsx`）**：微弧二次贝塞尔轨迹（`arcBias=0.16`）、三档贝塞尔曲线（`approach 0.48s` / `strike 0.56s` / `exit 0.36s`）、方向自适应速度倾角、4 帧 `0.82×` 点击回弹、二阶弹簧水平跟随名牌（`stiffness=280, damping=26`），可作为任意镜头的 `cursorCue` 覆层一键开启。
2. **新积木 `IP25_InkCollageCard`（守拙活版油墨剪纸拼贴卡）**：4 套古法色板（藏青/米白/牛皮/朱红 + 纸背异色）、`[关键词]` 剪纸贴片高亮、15fps 截短定格入场（`slap` / `snap` / `slide` / `unfurl`）+ 8fps 微颤折纸角。
3. **新积木 `IP26_VibeDesktopStage`（派大鑫 × 守拙 VibeMotion 桌面舞台）**：轻盈 macOS 桌面画布 + 顶部系统栏与 Dock + 音频波形/缓动曲线锚点图解 + 共享 `clickSec` 的守拙物理鼠标联动演示。
4. **新主播形态 `call-pip`（派大鑫视频通话悬浮卡）**：支持 `top-left` 左上角圆角通话卡，带实时计时与麦克风/摄像头微图标。
5. **守拙双层频段 SFX 引擎（14 款 DSP 音效）**：新增 `ui_click`、`soft_click`、`select_confirm`、`paper_slap`，`resolveAutoSfx` 严格执行 **70–85% 低中频基底骨架 + ≤30% 高频点睛中和** 配比，严禁连续高频轰炸。
6. **派大鑫审片改稿闭环（`EditorView` 审片/版本系统）**：实时监视器一键记录精确帧号/时间戳批注 → 时间轴图钉标记直跳 → 一键复制结构化 AI 改稿指令 → 版本快照存档与左右双联对比。

## 2. 创作者署名与开源致谢

- 使用守拙鼠标、油墨剪纸拼贴或音效设计理念发布视频时，请在简介署名：**`@守拙Shouzhuo`**。
- 使用 Frame Atlas 32 款画风参考图与提示词时，请保留署名：**`@HaileyAILabs` (`lhlGitHub/frame-atlas`)**。
