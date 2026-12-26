# Frame Atlas 画风志 · AI 导演调用指南

> 本地离线图鉴路径：`vault/frame-atlas/`（来源：[lhlGitHub/frame-atlas](https://github.com/lhlGitHub/frame-atlas)，策划与整理：Hailey `@HaileyAILabs`）  
> 收录规模：**32 种画风（Vol. 01: 13 种 / Vol. 02: 19 种） · 33 张高清参考图 · 103 组创作提示词 · 13 条动态建议**

---

## 1. 多 Agent 如何读取与调用

无论是 **Antigravity / Codex / Claude Code / Orca**，新开视频工程或拆解视觉分镜时均可直接读取结构化索引：

```bash
vault/frame-atlas/atlas.json
```

核心字段说明：

| 字段 | 说明 | 推荐用途 |
| :--- | :--- | :--- |
| `id` / `volume` | 画风编号（`101`~`113`, `201`~`219`）与辑数 | 精确引用、生成 `styleCode` |
| `name` / `en` / `category` | 中英文名称与媒介分类（6 大类） | 筛选、标题与分镜文案 |
| `keys` / `note` | 3 个核心视觉锚点词 + 美术拆解笔记 | 填充 `IP24_StyleSpotlight` 的 `bullets` / `subtitle` |
| `colors` | 实测 4~6 色 Hex 色板 | 填充 `palette` 驱动动效色块与配色锚定 |
| `images[].src` / `thumb` | 本地高清参考图与缩略图（相对 `vault/frame-atlas/`） | Web 访问前缀 `/static/frame-atlas/`，Remotion 渲染前缀 `/frame-atlas/` |
| `style` | **通用风格词** | 换题材时复制它，补上新主体/动作/景别 |
| `scenes[]` | **画面复现词**（`202` 欧式手绘电影含 2 组双图词） | 结合参考图喂给生图模型 1:1 复刻构图与质感 |
| `video` | **视频动态建议 / 动态提示词** | 喂给图生视频模型锁住镜头运动与材质连续性 |
| `negative` | **负面避坑提示词**（Vol. 02 完整配备） | 抑制塑料感、五官漂移、闪烁与廉价 3D 感 |

---

## 2. 联动 iPanStudio 爆款动效积木

### A. 开场 3 秒视觉核爆：`IP23_StyleWallGrid`
```json
{
  "id": "s1",
  "block": "IP23_StyleWallGrid",
  "kicker": "01 / 视觉核爆",
  "title": "32 种顶级动画画风",
  "subtitle": "连提示词与实测色板都配齐了",
  "badgeText": "32 种画风 · 103 组提示词",
  "galleryUrls": [
    "/static/frame-atlas/images/101a-sm.webp",
    "/static/frame-atlas/images/102a-sm.webp"
  ]
}
```

### B. 单风格聚光灯拆解：`IP24_StyleSpotlight`
```json
{
  "id": "s3",
  "block": "IP24_StyleSpotlight",
  "kicker": "03 / 风格拆解",
  "styleCode": "01",
  "badgeText": "手工定格 · Vol. 01",
  "title": "手工织物布偶定格动画风",
  "subtitle": "针毡纤维 · 织物反差 · 标志性轮廓",
  "mediaUrl": "/static/frame-atlas/images/102a.webp",
  "palette": ["#E7B642", "#168DA5", "#B8542E", "#586647", "#F0EBE2", "#77548B"],
  "bullets": ["针毡纤维", "织物反差", "标志性轮廓"],
  "promptPreview": "高品质欧洲独立手工布偶定格动画电影，融合羊毛针毡雕塑..."
}
```

---

## 3. REST API 快捷调用

- `GET /api/frame-atlas` — 返回完整 `meta` 与 32 种画风（自动附带 `url` 与 `thumbUrl`）
- `POST /api/frame-atlas/create-project` — 传入 `{ styleId, aspect, theme, fps }` 一键新建 5 镜完整口播工程
- 离线原生图鉴页面：`http://127.0.0.1:3818/static/frame-atlas/index.html`
