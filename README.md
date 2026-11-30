# 《鹈鹕骑车6K年》（《鹈鹕测试》改版全案存档）

本项目以开源项目 [The-Pelican-Test](https://github.com/RoyceBella-commits/The-Pelican-Test) 为创意起点，在全片实战制作中将场景工作画布升级为 `1500×1000（3:2）`、单场 `8s`、全片 `177.000s (10,620 帧 @ 60fps)`，按高度贴合输出 `1920×1080（16:9）`，并将成片、源码、整理版总控提示词、版本对照、历史废片与开源鸣谢完整归档于此。

## 三套提示词与实作源码的对应关系

为了方便区分“上游原案、当时实际跑片用的工程文档、以及事后沉淀出的通用蓝图”，本仓库对三者作如下区分：

| 名称 | 所在位置 | 定位与技术栈说明 |
|---|---|---|
| **原版提示词**（上游创意起点） | 见 [`鸣谢/`](./鸣谢/README.md) 与 [`新版提示词与老版本对比表/`](./新版提示词与老版本对比表/README.md) 出处链接 | 上游开源项目 `The-Pelican-Test` 的原始创意设定（约 `2:17`、单场 `6s`、`1000×1000`、`p5.js + p5.brush + Puppeteer`）。 |
| **Q1 实战派发文档**（实际生成本片源码的工程契约） | [`原代码/brief/`](./原代码/brief/CONTRACT.md) | 制作本片成片时**实际使用**的阶段化契约、场景设计卡与历史派发文档，实际渲染依托 `Remotion 4.0.538 + HTML5 Canvas 2D + Chromium headless shell + FFmpeg`。 |
| **整理版总控提示词**（沉淀出的通用复现新版） | [`新版提示词/`](./新版提示词/README.md) | 汇总 Q1 实战定版规格与避坑经验后**重新系统化整理出的完整总控提示词与执行模板**；面向无特定框架绑定复用，将渲染规格抽象为 `原生 JS/TS（ES Modules）+ HTML5 Canvas 2D + Headless Chromium / Playwright + 同源 48kHz PCM + FFmpeg`。 |

## 仓库目录结构

| 目录 | 内容说明 |
|---|---|
| [`成片视频/`](./成片视频/README.md) | 终版有声成片 [`pelican-6000-v001.mp4`](https://github.com/black33KQ/pelican-6000-archive/releases/download/v1.0.0/pelican-6000-v001.mp4)（`255.70 MiB`，托管于 [GitHub Releases `v1.0.0`](https://github.com/black33KQ/pelican-6000-archive/releases/tag/v1.0.0)）及 SHA-256 校验、规格说明 |
| [`原代码/`](./原代码/README.md) | Q1 终版总装可编辑源码、脚本、Q1 实战契约与场景简报、QA 报告、24-bit WAV 母带（`48.61 MiB`）与预览拼图（不含 `node_modules` 与 `.tmp`） |
| [`新版提示词/`](./新版提示词/README.md) | 基于全片实战经验整理而成的通用总控提示词与原子派发模板 |
| [`新版提示词与老版本对比表/`](./新版提示词与老版本对比表/README.md) | **整理版总控提示词**与**原版提示词**的逐项对照（拆分为“具体场景提示词微小区别”与“框架搭建、技术栈与全局规范”两张表），并说明与 Q1 实战文档的衔接 |
| [`废片/`](./废片/README.md) | 制作迭代过程中弃用或被替代的 5 组历史视频（30 个随仓 MP4 + 1 个超 `100 MiB` 托管于 Release 的 `skeleton-demo-v001.mp4`） |
| [`鸣谢/`](./鸣谢/README.md) | 对原提示词开源仓库 `The-Pelican-Test`、参考项目 `meme67-art-history`（`Tunai-0511`）、灵感短片《Superman in Flight》及开源字体/工具链的完整鸣谢 |

## 快速预览与复现

详见 [`原代码/README.md`](./原代码/README.md) 与 [`原代码/FINAL_DELIVERY.md`](./原代码/FINAL_DELIVERY.md)。
