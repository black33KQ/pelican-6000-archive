# 《鹈鹕骑车6K年》（《鹈鹕测试》）终版全片源码

- **工作画布 / 成片规格**：场景工作画布 `1500×1000`（`3:2`）→ 按画幅高度占屏幕 `87%`（`BASE_SCALE = 0.9396`，单幅 `1409.4 × 939.6 px`，上下各留 `70.2 px` 画廊墙边、左右自然预显相邻版块）与片头起点 `INTRO_START_X = 300` 渲染输出 `1920×1080`（`16:9`）· `8 s/场` · `177.000 s`（`10,620 帧 @ 60 fps`）· `120 BPM`
- **提示词与文档对应关系**：
  - **原版提示词（上游创意起点）**：来自开源项目 [The-Pelican-Test](https://github.com/RoyceBella-commits/The-Pelican-Test)（出处与致谢见 [`../鸣谢/README.md`](../鸣谢/README.md)，与整理版逐项差异对照见 [`../新版提示词与老版本对比表/README.md`](../新版提示词与老版本对比表/README.md)）。
  - **终版全片实战派发文档（实际生成本目录源码）**：位于 [`brief/`](./brief/CONTRACT.md)（包含接口总契约 `CONTRACT.md`、22 个场景设计简报及早期 `6s/场` 阶段资料 `brief/source/`），实际通过 **`Remotion 4.0.538` + `HTML5 Canvas 2D` + `Chromium headless shell` + `OfflineAudioContext` + `FFmpeg`** 完成逐帧渲染与音画混流。
  - **整理版总控提示词（事后沉淀的通用复用版）**：位于 [`../新版提示词/全片制作总控提示词.md`](../新版提示词/全片制作总控提示词.md)，基于实战经验系统化整理而成，面向无框架依赖复用抽离为原生 `JS/TS + HTML5 Canvas 2D + Headless Chromium / Playwright`；其在保留主干公式的同时，相对本目录实战源码作出了若干主动调整（如满高贴合 `scale=1.08` vs 实战 `BASE_SCALE=0.9396`、片头 `worldX(0)=561.25` vs 实战 `INTRO_START_X=300`、推镜 `zoom 1.15` vs 实战 `1.035`、纯代码 PCM vs `OfflineAudioContext`、`renderTransitionOverlay` 钩子 vs `S14/S15` 本体联调、`midSpeedCurve`/`meta/*.json`/片尾拉远细节等，完整对照见 [`../新版提示词/README.md`](../新版提示词/README.md)）。

## 核心交付入口

- **完整有声成片**：见 [`../成片视频/README.md`](../成片视频/README.md)（`pelican-6000-v001.mp4`，`255.70 MiB` / `268,121,786 B`，托管于仓库 GitHub Releases `v1.0.0`）
- **母带无损音轨**：[`output/audio/pelican-6000-soundtrack-v001.wav`](output/audio/pelican-6000-soundtrack-v001.wav)（`48 kHz` 24-bit 立体声，`177.000 s`）
- **全片 21 次过框接触表**：[`output/previews/Q1/all-21-crossings.png`](output/previews/Q1/all-21-crossings.png)（与 [`output/previews/Q1/F4-all-21-crossings-detail.png`](output/previews/Q1/F4-all-21-crossings-detail.png)）
- **20 块时代文字融入拼图**：[`output/previews/Q1/all-20-era-texts.png`](output/previews/Q1/all-20-era-texts.png)
- **质检报告与许可文件**：
  - [`reports/Q1/qa-v001.md`](reports/Q1/qa-v001.md)（全片音画终检报告）
  - [`reports/Q1/usage.md`](reports/Q1/usage.md)（渲染耗时与分段基准统计）
  - [`reports/Q1/render-film-v001.json`](reports/Q1/render-film-v001.json)（成片媒体与响度机器实测结果）
  - [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)（第三方组件与字体声明）
  - [`FINAL_DELIVERY.md`](FINAL_DELIVERY.md)（交付清单、字体准备与复现命令）
  - [`../LICENSE`](../LICENSE)（仓库许可声明：原创源码与提示词 MIT / 音视频作品 CC BY-NC 4.0）

## 从克隆目录本地安装与运行（Node 22+）

运行环境要求 **Node 22+**（已在 **Node v24.19.0** 实测；`package.json` 已锁定全部直接依赖精确版本并附带 `package-lock.json` 供 `npm ci` 使用）。

```bash
cd 原代码
npm ci
npm run preview
# 打开终端提示的 http://127.0.0.1:8791/src/main/index.html 点击“播放”，即可实时预览同步画面与 Web Audio 配乐
```

- **整片重渲染提示**：`npm run render:film` 会通过分段 `.meta.json` 指纹自动校验 `src/**` 与编码配置，修改源码后会自动重渲染受影响分段；也可传入 `npm run render:film -- --force` 强制跳过缓存重渲染。
- **字体与跨机一致**：源码仅按族名调用系统字体（建议安装开源字体 `Noto Serif SC`、`Noto Sans SC`、`Cascadia Mono`；Windows 额外依赖 `SimSun`、`KaiTi`、`LiSu` 等系统字体），详见 [`FINAL_DELIVERY.md`](FINAL_DELIVERY.md)。
