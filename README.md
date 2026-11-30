# 《鹈鹕骑车6K年》（《鹈鹕测试》改版全案存档）

本项目以开源项目 [The-Pelican-Test](https://github.com/RoyceBella-commits/The-Pelican-Test) 为创意起点，在全片实战制作中将场景工作画布升级为 `1500×1000（3:2）`、单场 `8s`、全片 `177.000s (10,620 帧 @ 60fps)`，以画幅高度占屏幕 `87%`（`BASE_SCALE = 0.9396`，单幅 `1409.4 × 939.6 px`，上下各留 `70.2 px` 画廊墙边、左右自然预显相邻版块）且片头起点 `INTRO_START_X = 300` 居中缩放输出 `1920×1080（16:9）`，并将成片、源码、整理版总控提示词、版本对照、历史废片与开源鸣谢完整归档于此。新人第一次提交公开仓库，请多海涵！

## 三套提示词与实作源码的对应关系

为了方便区分“上游原案、当时实际跑片用的工程文档、以及事后沉淀出的通用蓝图”，本仓库对三者作如下区分：

| 名称 | 所在位置 | 定位与技术栈说明 |
|---|---|---|
| **原版提示词**（上游创意起点） | 见 [`鸣谢/`](./鸣谢/README.md) 与 [`新版提示词与老版本对比表/`](./新版提示词与老版本对比表/README.md) 出处链接 | 上游开源项目 `The-Pelican-Test` 的原始创意设定（约 `2:17`、单场 `6s`、`1000×1000`、`p5.js + p5.brush + Puppeteer`）。 |
| **终版全片实战派发文档**（实际生成本片源码的工程契约） | [`原代码/brief/`](./原代码/brief/CONTRACT.md) | 制作本片终版成片时**实际使用**的阶段化接口契约与场景设计卡，实际渲染依托 `Remotion 4.0.538 + HTML5 Canvas 2D + Chromium headless shell + FFmpeg`。 |
| **整理版总控提示词**（沉淀出的通用复现新版）| [`新版提示词/`](./新版提示词/README.md) | 汇总终版全片实战定版规格与避坑经验后**重新系统化整理出的完整总控提示词与执行模板**；面向无特定框架绑定复用，将渲染规格抽象为 `原生 JS/TS（ES Modules）+ HTML5 Canvas 2D + Headless Chromium / Playwright + 同源 48kHz PCM + FFmpeg`，并包含若干相对实战源码的主动调整（如 `scale=1.08` 与 `worldX(0)=561.25`，详见 [`新版提示词/README.md`](./新版提示词/README.md)）。 |

> [!WARNING]
> **`整理版总控提示词`只由SOL和Neon审阅过，尚未经实际测试**

> [!TIP]
> 两版提示词均有大量AI参与，所以有较多测试验证，自己用时可以删掉。
> 稳定质量的核心，我觉得是搭建好简单的框架和规范后，让一个会话只负责一个场景/一项工作，原版中每个Opus 5.5子代理会负责多个场景，对内容的指导基本没什么变化。实际上，达到这一效果的方式很多，直接在DSH中开启team模式（还有如Qoder的智能体团队、Kimi Code的编排模式），B站很惊艳的Carbon版本(<iframe src="//player.bilibili.com/player.html?isOutside=true&aid=117597261531446&bvid=BV1SsWy6TEKx&cid=43514922962&p=1" scrolling="no" border="0" frameborder="no" framespacing="0" allowfullscreen="true"></iframe>)就采用了AGY的/swarm模式。我因阿里Token Plan的并发限制才采用此方法。
> 如果有意进一步提升质量，可以考虑以下方法：
> - 无限预算提示词，例如`**工作要求**：TOKEN 与时间无限、无预算限制、尽可能合理完善、精美且丰富/有创意、极限测试、在规则与要求下尽一切可能做好成果。`，达意即可。但是此举会提高耗时和Token用量（单一场景大概在45M Token左右），所以没有直接写进整理版提示词中。
> - 【疑虑】我设置了400/450K自动交接线，和拆分对话一样，是为了解决DSF过长上下文/压缩后智力降低的问题，但经过实测，只有一部分场景制作触发交接，且交接时大多已经进入收尾、测试阶段，实际作用可能有限，但会额外花费Token，对于是否需要使用该方法我持保留意见。
但是以上通过成本换质量的方法，对提升也是有限的，B站一些没有采用这些方法、花费低不少的DSF作品效果也不错。如果想进一步提升质量，或可尝试以下方法：
> - 制作流程规定，给其制定更好的制作流程要求。
> - 给予其详细、高质量的创意或执行指导，个人感觉DSF在规划创意上的局限相比其执行能力是相对易感知的，如有意提高，与其抽卡，不如将其降为执行模型worker给与详细的创意指导。

## 仓库目录结构

| 目录 | 内容说明 |
|---|---|
| [`成片视频/`](./成片视频/README.md) | 终版有声成片 [`pelican-6000-v001.mp4`](https://github.com/black33KQ/pelican-6000-archive/releases/download/v1.0.0/pelican-6000-v001.mp4)（`255.70 MiB`，托管于 [GitHub Releases `v1.0.0`](https://github.com/black33KQ/pelican-6000-archive/releases/tag/v1.0.0)）及 SHA-256 校验、规格说明 |
| [`原代码/`](./原代码/README.md) | 终版全片总装可编辑源码、脚本、实战契约与场景简报、质检报告、24-bit WAV 音频母带（`48.61 MiB`）与预览拼图（不含 `node_modules` 与 `.tmp`） |
| [`新版提示词/`](./新版提示词/README.md) | 基于全片实战经验整理而成的通用总控提示词与单场派发模板 |
| [`新版提示词与老版本对比表/`](./新版提示词与老版本对比表/README.md) | **整理版总控提示词**与**原版提示词**的逐项对照（拆分为“具体场景提示词微小区别”与“框架搭建、技术栈与全局规范”两张表），并说明与终版全片实战文档的衔接 |
| [`废片/`](./废片/README.md) | 制作迭代过程中弃用或被替代的 5 组历史视频（30 个随仓 MP4 + 1 个超 `100 MiB` 托管于 Release 的 `skeleton-demo-v001.mp4`） |
| [`鸣谢/`](./鸣谢/README.md) | 对原提示词开源仓库 `The-Pelican-Test`、参考项目 `meme67-art-history`（`Tunai-0511`）、灵感短片《Superman in Flight》及开源字体/工具链的完整鸣谢 |

## 快速预览与复现

详见 [`原代码/README.md`](./原代码/README.md) 与 [`原代码/FINAL_DELIVERY.md`](./原代码/FINAL_DELIVERY.md)（运行环境要求 **Node 22+**）。

## 开源与复用许可（License）

详见根目录 [`LICENSE`](./LICENSE) 与 [`原代码/THIRD_PARTY_NOTICES.md`](./原代码/THIRD_PARTY_NOTICES.md)：

- **原创源码、脚本、提示词与文档**（`原代码/src/**`、`原代码/scripts/**`、`原代码/brief/**`、`新版提示词/**`、`新版提示词与老版本对比表/**` 等）：采用 **MIT License**（`Copyright (c) 2026 black33KQ`）。
- **成片、废片视频、预览图与音频母带**（`成片视频/**`、`废片/**`、`原代码/output/audio/*.wav`、`原代码/output/previews/**` 及 Release 视频附件）：采用 **CC BY-NC 4.0**（署名-非商业性使用）。
- **第三方依赖与系统字体**：均未随仓库打包，其中 Remotion `4.0.538` 采用 Remotion 专有许可，FFmpeg/ffprobe 采用 GPL/LGPL，Sharp 采用 Apache-2.0，React 采用 MIT，开源字体（Noto Serif/Sans SC、Cascadia Mono）采用 SIL OFL 1.1，操作系统字体遵循各自原厂许可。
