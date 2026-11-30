# 开源鸣谢与灵感出处

本项目在创意构想、提示词结构与工程实践上借鉴并致敬以下开源作品与公开创作：

## 1. 原版提示词开源项目：《鹈鹕测试》（The Pelican Test）

- **开源仓库**：[https://github.com/RoyceBella-commits/The-Pelican-Test](https://github.com/RoyceBella-commits/The-Pelican-Test)（仓库代码采用 MIT License）
- **原作 B 站视频**：[BV12tHt6VETQ](https://www.bilibili.com/video/BV12tHt6VETQ/)
- **说明**：本项目的基础创意、“人类自古以来就痴迷于画鹈鹕骑自行车”主题、20 个时代版块编排、Intro/Outro 剧情构想及程序化配乐思路均源自该开源项目的原版提示词（对照说明见 [`../新版提示词与老版本对比表/新版提示词与老版本对比表.md`](../新版提示词与老版本对比表/新版提示词与老版本对比表.md)）。

## 2. 原提示词大幅参考的艺术史开源项目：《67：一部藝術史》（meme67-art-history）

- **原作者**：`Tunai-0511`（B 站：[@Tunai_uwu](https://space.bilibili.com/450882356)）
- **开源仓库**：[https://github.com/Tunai-0511/meme67-art-history](https://github.com/Tunai-0511/meme67-art-history)
- **说明**：原版提示词明确致谢并大幅度参考了该项目的工程组织思路（共用绘图工具包、节拍模块、纯函数 `renderAt(t)`、美术简报驱动的多场景并行及接触表逐帧自检）。本项目严格遵守不复用其影片、封面、渲染帧、音频或源代码的原则，所有图形、音频与代码均为独立原创实现。

## 3. 原提示词引用参考的灵感源头：《Superman in Flight》

- **作品名称**：《Superman in Flight》（超人飞过 20 种艺术风格的代码动画短片）
- **说明**：原版提示词【灵感与参考】首条注明本系列“穿过 20 种不同时代与艺术风格”的整体概念灵感源自该作品（上游提示词仅引用片名，未附创作者署名或原始链接，特按出处原文一并致敬）。

## 4. 开源字体与工具链致谢

本工程源码中的图形、动画与音频均为纯代码程序合成，运行与排版涉及以下工具链、浏览器运行时与字体声明（完整细节见 [`../原代码/THIRD_PARTY_NOTICES.md`](../原代码/THIRD_PARTY_NOTICES.md)）：

- **Noto Serif SC / Noto Sans SC**（SIL Open Font License 1.1）与 **Cascadia Mono**（SIL Open Font License 1.1，[LICENSE](https://github.com/microsoft/cascadia-code/blob/main/LICENSE)）等系统字体：全片仅通过 Canvas 字体族名调用本机已安装字体，不随仓库打包或再分发字体文件。
- **React / React DOM**（MIT License）
- **Sharp**（Apache-2.0 License）
- **FFmpeg / ffprobe**（GPL / LGPL，仅通过本机命令行/npm 安装后作为工具调用，不随仓库源码再分发二进制）
- **Chromium headless shell**：作为浏览器无头渲染运行时，本地安装后使用，不随仓库打包分发。
- **Remotion 4.0.538**：采用 Remotion 专有许可（非 MIT，详见 [Remotion License](https://www.remotion.dev/docs/license)），作为本仓库 `原代码/` 实作工程的逐帧渲染调度框架（未随仓库打包 `node_modules`）。

## 5. 本仓库自身的开源与复用许可

详见仓库根目录 [`../LICENSE`](../LICENSE) 与 [`../原代码/THIRD_PARTY_NOTICES.md`](../原代码/THIRD_PARTY_NOTICES.md)：

- **原创源码、脚本、提示词与文档**：采用 **MIT License**（`Copyright (c) 2026 black33KQ`）。
- **成片、废片视频、渲染拼图与音频母带**：采用 **CC BY-NC 4.0**（署名-非商业性使用，需注明原作者及本页列出的上游创意出处）。
- **第三方依赖与系统字体**：不随仓库打包分发，各自遵循原项目或操作系统许可协议。
