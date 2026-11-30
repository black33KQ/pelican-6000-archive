# THIRD_PARTY_NOTICES — F1

F1 的**画面内容全部由本项目源码程序化生成**，没有使用任何外部图片、视频、音频、纹理或字体文件。
`assets/` 为空（仅说明文件）。三个测试画框与测试骑手均为原创代码，不是时代美术成品，也不是任何参考影片/仓库的复制。

## 运行时依赖（只读共享环境，不随项目再分发）

| 组件 | 版本 | 用途 | 许可/说明 |
|---|---:|---|---|
| Remotion (`remotion`, `@remotion/*`) | 4.0.538 | 逐帧渲染框架 | Remotion 自有许可（非 MIT）。本项目通过本机预装共享环境使用，不再分发其源码/二进制；商用部署前须由运营方确认 Remotion 公司许可。 |
| React / React DOM | 19.3.1 | Remotion 组件运行时 | MIT |
| Sharp | 0.35.5 | 构建脚本合成接触表（不进入成片） | Apache-2.0 |
| ffmpeg-static | 5.3.0 | 接触表抽帧（工具） | FFmpeg 二进制分发受 GPL/LGPL 约束；仅作为本机工具使用，不随交付再分发。实际二进制版本见共享环境 `environment.json`。 |
| ffprobe-static | 3.1.0 | 媒体规格核验（工具） | 同上 |
| Chromium headless shell | 157.0.8080.0 | Remotion 渲染浏览器 | 随共享环境提供，不再分发。 |

- 共享环境路径：`D:/TOOL/AI视频/_shared/environments/remotion-4.0.538-win-x64-node24`（只读）。
- 项目 `node_modules` 是指向该目录的 junction；未执行 npm install/ci/update。

## 字体

- F1 诊断 HUD 与测试画框标签使用**系统字体名**（Consolas、Microsoft YaHei、Arial），没有复制或嵌入字体文件。
- 正式 S01–S20 标题卡必须使用 OFL/可再分发字体，并把字体文件与许可复制进项目；F1 尚未制作正式标题卡。

## 参考与原创性

- 仅阅读需求文档与 Remotion 官方技能文档；未使用参考仓库 `meme67-art-history` 的影片、封面、渲染帧、音频、美术简报、构图或笑点，也未复制其代码。
- 未使用 p5.js / p5.brush；F1 采用 Remotion 4.0.538 + Canvas 2D（见 `brief/CONTRACT.md` §9）。
- 所有几何、颜色、纹理、动效、文字内容由 F1 源码生成；固定种子 PRNG 见 `src/kit/prng.js`。

## F3 追加说明（2026-11-17）

- F3 的 18 s 三画幅样片**没有新增任何第三方依赖、素材或字体**：仍使用上表同一套只读共享环境（Remotion 4.0.538 / React 19.3.1 / sharp 0.35.5 / ffmpeg-static / ffprobe-static / Chromium headless），未执行 npm install / ci / update。
- 画面内容全部由 `src/world/f3/**` + F1 舞台 + F2 木偶程序化生成；三种画法读取同一份 `PelicanPose` 实时绘制，不是任何参考作品的复制或描摹。
- 字体仅使用系统字体名（Consolas / Microsoft YaHei / Arial），不随项目分发；正式 S01–S20 标题卡仍须使用 OFL 字体并登记。
- 接触表与缝隙图的合成使用 sharp（构建期工具，不进入成片）。

## F5 追加说明（2026-11-25）

- F5 水墨工具包本轮适配 `1500×1000` 宽幅，**未新增第三方依赖、图片、纹理或字体文件**；仍使用上表同一套只读共享环境。
- 水墨纸底、五种画法、宽幅装裱与 2×3 样张布局全部由 `src/kit/ink/**` 程序化 Canvas 2D 生成，使用固定字符串种子 PRNG。
- 字体为 canvas 系统回退链 `"Noto Sans SC" → "Microsoft YaHei" → "PingFang SC" → sans-serif`，未嵌入或再分发字体文件；正式版块若锁定字形须自带 OFL 字体并在此登记。

## Q1 全片总装追加说明（2026-11-28）

- **画面与音频全原创程序化合成**：全片 `Intro + S01–S20 + Outro` 22 段画面及 `177.000 s` 立体声配乐/音效全部由本项目源码纯程序生成（Canvas 2D 与 Web Audio API），未下载或嵌入任何外部图像、纹理、视频或音频采样；未出现任何真实媒体/品牌/软件商标。
- **渲染与运行环境**：沿用上表只读共享环境（Remotion 4.0.538 / React 19.3.1 / sharp 0.35.5 / ffmpeg-static / ffprobe-static / Chromium headless shell 157.0.8080.0），`node_modules` 为只读 Junction，未执行 `npm install / ci / update`，不随项目打包或再分发。
- **全片字体登记（仅通过 Canvas 字体族名调用本机已安装字体，未复制、打包或随项目再分发字体文件）**：
  - **Noto Serif SC / Noto Sans SC**（SIL Open Font License 1.1，本机 `C:/Windows/Fonts/NotoSerifSC-VF.ttf`、`NotoSansSC-VF.ttf`）：用于 Intro、Outro、S02、S07、S08、S10、S12、S13、S14、S16、S18、S20 等时代铭文、标题与字幕（含 `Source Han Serif SC` / `Source Han Sans SC` / `Noto Sans CJK SC` 回退声明）。
  - **Windows / macOS 本机系统字体栈**（仅本机渲染用，不打包再分发）：`SimSun` / `宋体`、`SimHei` / `Microsoft YaHei`、`KaiTi` / `STKaiti`、`STXingkai` / `华文行楷`、`STSong`、`Songti SC`、`OCR A Extended`、`Consolas`、`Cascadia Mono`、`Courier New`（各场另有记录详情于对应 `FINAL_DELIVERY.md`）。
