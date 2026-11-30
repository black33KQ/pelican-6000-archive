# 第三方组件、运行环境与字体声明（终版全片）

本目录（`原代码/`）所交付的终版全片 `Intro + S01–S20 + Outro`（22 个场景模块）以及 `177.000 s` 立体声配乐与音效**全部由本项目源码程序化原创生成**（HTML5 Canvas 2D 与 Web Audio API），未下载、嵌入或复用任何外部图像、纹理、视频、音频采样或受保护商标；`assets/` 目录为空。

## 1. 运行时与构建期第三方依赖（未随仓库打包分发）

外部复现者请在 `原代码/` 目录下自行通过 `npm ci` 或 `npm install` 安装下列依赖（本仓库不分发 `node_modules` 或预编译二进制；原机制作时采用只读共享依赖目录）：

| 组件 | 版本 | 用途 | 许可 / 说明 |
|---|---:|---|---|
| Remotion (`remotion`, `@remotion/*`) | `4.0.538` | 逐帧渲染调度框架 | **Remotion 自有许可（非 MIT）**，详见 [Remotion License](https://www.remotion.dev/docs/license)；商业部署前须由运营方确认 Remotion 官方许可条款 |
| React / React DOM | `19.3.1` | Remotion 组合与组件运行时 | MIT License |
| Sharp | `0.35.5` | 脚本合成接触表、尺寸与亮度校验（不进入成片画面） | Apache-2.0 License |
| `ffmpeg-static` | `5.3.0` | 音画混流、转码与采样抽帧工具 | 二进制分发受 GPL / LGPL 约束；仅作为本地工具调用，不随本仓库再分发二进制 |
| `ffprobe-static` | `3.1.0` | 媒体编码与时长/帧数规格核验工具 | 同上 |
| Chromium headless shell / Chrome | 本地安装或 Remotion 缓存 | 逐帧与预览页无头浏览器运行时 | 本地安装或由 `npx remotion browser ensure` 获取，不随仓库打包分发 |

## 2. 全片字体使用声明（仅按族名调用，不打包字体文件）

全片所有场景与预览页均**仅通过 Canvas / CSS 字体族名调用系统或本机已安装字体**，仓库内未嵌入、打包或再分发任何字体文件：

1. **开源字体声明族名（SIL Open Font License 1.1）**：
   - `Noto Serif SC`（含 `Source Han Serif SC` 回退声明）：用于 `Intro`、`Outro` 及 `S01`、`S02`、`S03`、`S04`、`S05`、`S06`、`S07`、`S08`、`S09`、`S10`、`S11`、`S12`、`S13`、`S14`、`S18` 等时代标题、铭文与字幕。
   - `Noto Sans SC`（含 `Noto Sans CJK SC`、`Source Han Sans SC` 回退声明）：用于 `hud.js`、`Outro`、`S05`、`S06`、`S11`、`S16`、`S18`、`S19`、`S20` 等界面、标签与预览页文本。
   - `Cascadia Mono`：用于 `hud.js`、`S15`、`S17`、`S18`、`Outro` 及预览页等宽数字与读数。

2. **操作系统自带系统字体回退栈（Windows / macOS，仅本机渲染调用，不打包再分发）**：
   - **中文系统字体**：`SimSun` / `宋体`、`NSimSun`、`SimHei`、`Heiti SC`、`Microsoft YaHei`、`KaiTi` / `STKaiti` / `Kaiti SC`、`LiSu` / `STLiti` / `隶书`、`STXingkai` / `华文行楷`、`STSong` / `Songti SC`、`PingFang SC`。
   - **西文与等宽系统字体**：`Georgia`、`Times New Roman`、`Cambria`、`Consolas`、`Courier New`、`OCR A Extended`、`Tahoma`、`Segoe UI`、`Segoe UI Black`、`Arial`、`Arial Black`、`Helvetica Neue`、`Helvetica`。
   - **通用回退族**：`serif`、`sans-serif`、`monospace`、`system-ui`、`ui-monospace`。

> 注：同一操作系统与同一字体配置下，确定性像素哈希可逐字节复现；若跨操作系统或缺少对应字体，浏览器将按上述族名顺延回退，可能导致轻微字形栅格化差异。具体字体准备建议见 [`FINAL_DELIVERY.md`](FINAL_DELIVERY.md)。

## 3. 原创性与参考边界说明

- **参考与独立实现**：创意灵感源于开源项目 `The-Pelican-Test`，工程组织思路借鉴 `meme67-art-history` 的“共用工具包 + 节拍模块 + 纯函数 `renderAt(t)` + 接触表自检”理念（详见 [`../鸣谢/README.md`](../鸣谢/README.md)）；未使用参考仓库的影片、封面、渲染帧、音频、美术简报、构图或源代码，亦未使用 `p5.js` / `p5.brush`。
- **程序化生成与随机性**：所有几何、纹理、动效、音频均由 `src/` 源码纯函数生成；所有伪随机纹理均采用 `src/kit/prng.js` 内的固定种子 `mulberry32` + FNV-1a 哈希实现。
- **阶段与文档对应**：各场完整设计说明见 [`brief/scenes/`](brief/scenes/Intro-design.md)，全片总装交付与复现步骤见 [`FINAL_DELIVERY.md`](FINAL_DELIVERY.md)（早期 `F1/F3/F5` 底座里程碑契约已归档于 `brief/CONTRACT*.md`，并已被本终版全片取代）。
