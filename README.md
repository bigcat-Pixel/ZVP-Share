# ZVP-Share

**Sony ZV-E10 (`ILCE-ZV-E10`) 社区色彩滤镜（`.zplook`）与人像姿势引导（`.zppose`）共享与打包中心**  
**Community Color Look (`.zplook`) & Portrait Pose Guide (`.zppose`) Hub for Sony ZV-E10 (`ILCE-ZV-E10`)**

[中文说明](#中文说明) · [English](#english) · [DESIGN.md](DESIGN.md)

- **在线市场 / Live Hub (GitHub Pages)**: https://nolan2628.github.io/ZVP-Share/ （顶栏一键切换 **色彩滤镜** / **人像姿势** 频道，支持 `#looks` / `#poses` 锚点直达）
- **主插件项目 / Main Plugin Repo**: https://github.com/nolan2628/ZVE10-Plugin
- **社区投稿 / Submit Look or Pose**: https://github.com/nolan2628/ZVP-Share/issues/new/choose

---

<a id="中文说明"></a>
## 中文说明

### 核心特性

- **双频道统一共享市场（滤镜 + 姿势）**：顶部一键切换 **「色彩滤镜 · ZPLOOK01」** 与 **「人像姿势 · ZPPOS01」**，采用遵循 [DESIGN.md](DESIGN.md)（基于 `awesome-design-md` 架构）的现代简约白画廊设计（纯白卡片 + 墨黑主按钮 + 钴蓝交互点缀），并可选切换深色模式。
- **实机四通道色彩仿真预览（Looks）**：基于 ZV-E10 实机标定响应模型（`calibration/zve10_calibrated_response.json`），还原 3×3 矩阵、8 轴交叉色度系数、96 点 Tone Curve 与 3D LUT 四通道串联效果；内置 4 组参考场景并支持上传个人照片本地试色、画面直拖对比滑杆与 `10%~200%` 强度调节。
- **1:1 相机取景器模拟器（Poses）**：浏览器端直接解码 640×480 2-bit RLE 掩码，完整复刻机内 **4 配色（琥珀/纯白/翠绿/青蓝）**、**4 档透明度（25%/40%/60%/85%）**、**水平镜像**、**0°/90°/180°/270° 旋转**、**1px 暗描边**、**多视角切换** 及本地照片叠图试构图。
- **零后端自由拼装打包**：
  - 滤镜市场：自由勾选最多 **64 款**滤镜一键打包标准 `ZPLOOK01`（`.zplook`），含条目级与整包 IEEE CRC32 校验；
  - 姿势市场：自由勾选多套姿势实时合并为标准 `ZPPOS01`（`.zppose`），最多 **255 个视角**，底栏实时提示是否处于机内 **`<= 512 KiB` RAM 常驻秒切** 区间。
- **统一本地校验与社区免 Git 投稿**：顶栏 **「校验 / 投稿助手」** 支持拖入 `.zplook`、`recipe.json` 或 `.zppose` 离线验证 CRC32 并生成 `meta.json`；通过 GitHub Issue 表单投稿后自动预检，维护者打上 `approved` 标签即自动生成 PR 并发布至站点。

### 快速使用（摄影用户）

1. **色彩滤镜（`.zplook`）**：在「色彩滤镜」频道勾选喜欢的滤镜导出 `.zplook`（或下载一键分类包），复制到相机 SD 卡 `/ZVP/`（或 `/PRIVATE/SONY/PRO/LUT/`），开机左滑或按 **C1 → 滤镜 → SD 导入** 即可使用。
2. **人像姿势（`.zppose`）**：在「人像姿势」频道勾选需要的姿势套组合并导出 `.zppose`（建议单包 `<= 512 KiB` 以启用机内 RAM 零卡顿秒切），复制到相机 SD 卡 `/ZVP/POSES/`，在拍摄取景界面从**屏幕右缘向内滑动**即可呼出姿势与多视角切换。

### 参与社区投稿（创作者）

- **方式一：GitHub Issue 表单（推荐，免 Git）**
  - 提交滤镜：前往 [新建投稿 Issue](https://github.com/nolan2628/ZVP-Share/issues/new/choose) 选择 `提交色彩滤镜 (Submit Look)` 表单，拖入 `recipe.json` 或单条目 `.zplook`。
  - 提交姿势：使用主插件 `tools/pack_pose_bundle.py` 打包原创 `.zppose`，前往 [新建投稿 Issue](https://github.com/nolan2628/ZVP-Share/issues/new/choose) 选择 `提交人像姿势包 (Submit Pose Pack)` 表单拖入附件即可。
- **方式二：直接 Pull Request**
  - 滤镜目录：`looks/<look-id>/{meta.json, recipe.json}`
  - 姿势目录：`poses/<pose-id>/{meta.json, bundle.zppose}`

### 目录结构与本地命令

```text
ZVP-Share/
  DESIGN.md           # 基于 awesome-design-md 规范的现代简约白 UI/UX 设计系统
  calibration/        # ZV-E10 实机标定四通道前向响应参数
  looks/              # 社区与首发色彩滤镜源码（meta.json + recipe.json）
  poses/              # 社区与首发人像姿势包源码（meta.json + bundle.zppose）
  scripts/            # zplook_tool.py / zppose_tool.py / gen_starter_poses.py / build_site.py / process_issue_submission.py
  site/               # 零依赖静态前端（HTML / CSS / JS）与构建产物
  tests/              # pytest 全量单元测试
```

```bash
uv run --with pillow --with numpy --with pytest pytest -v
uv run --with pillow --with numpy python scripts/zplook_tool.py validate
uv run --with pillow python scripts/zppose_tool.py validate
uv run --with pillow --with numpy python scripts/build_site.py
```

---

<a id="english"></a>
## English

### Highlights

- **Unified Dual-Channel Marketplace (Looks + Poses)**: Switch seamlessly between **Color Looks (`ZPLOOK01`)** and **Portrait Pose Guides (`ZPPOS01`)** in one hub built on a minimalist gallery-white design system ([DESIGN.md](DESIGN.md), modeled on `awesome-design-md`), pairing crisp white surfaces with obsidian ink and studio cobalt accents (with optional dark mode).
- **Calibrated 4-Channel Color Preview**: Accurate in-browser ZV-E10 color pipeline simulation (`3×3 Matrix`, `8-Axis Chroma`, `96-Node Tone Curve`, `3D LUT`) across 4 reference scenes or your own local photos, with direct drag-on-canvas split comparison and `10%–200%` strength slider.
- **1:1 Camera Viewfinder Pose Simulator**: Decodes 640×480 2-bit RLE pose masks directly in the browser with full in-camera HUD controls—**4 colors (Amber/White/Green/Cyan)**, **4 opacity levels (25%/40%/60%/85%)**, **horizontal mirror**, **90° rotation**, **1px dark outline**, **multi-angle switching**, and local photo backdrops.
- **Zero-Backend Client-Side Bundlers**:
  - Pack up to **64 looks** into a CRC32-verified `.zplook` bundle (`/ZVP/`).
  - Merge multiple pose packs (up to **255 views**) into a single `.zppose` bundle (`/ZVP/POSES/`) with a live size meter against the `512 KiB` in-camera RAM fast-cache limit.
- **Automated Community Submissions**: Local Inspector validates `.zplook`, `recipe.json`, and `.zppose` files offline and generates `meta.json`. Contributors can submit via GitHub Issue Forms without Git; approved issues open validated PRs automatically.

---

## 开源许可 / License

- **脚本、工作流与网页前端 / Scripts, Workflows & Frontend**: [GNU GPLv3 (`GPL-3.0-or-later`)](LICENSE)
- **社区资源 / Looks & Poses (`looks/*`, `poses/*`)**: 分别遵循各自 `meta.json` 声明的开源协议（首发原创姿势包采用 `CC0-1.0`）。
