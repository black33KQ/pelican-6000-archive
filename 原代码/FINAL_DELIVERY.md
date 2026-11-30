# 终版全片交付说明（`v001`）

- 交付日期：2026-11-28（UTC+8；归档校验更新于 2026-11-30）
- 状态：**全片总装与自动化验证完成**。
- 技术栈：`Remotion 4.0.538` + `HTML5 Canvas 2D` + `Chromium headless shell` + `Web Audio API / OfflineAudioContext` + `FFmpeg`（实际生成自 `brief/` 中的终版全片实战契约与场景设计卡；与事后沉淀的 [`../新版提示词/`](../新版提示词/README.md) 整理版总控提示词的差异与主动调整清单见 [`../新版提示词/README.md`](../新版提示词/README.md)）。

## 1. 交付物清单

| 类别 | 文件 | 实测规格 |
|---|---|---|
| 最终有声成片 | 见 [`../成片视频/README.md`](../成片视频/README.md)（GitHub Releases `v1.0.0`：`pelican-6000-v001.mp4`） | `1920×1080` / `60/1 fps` / `10,620 帧` / `177.000 s` / H.264 High `yuv420p` BT.709 + AAC `48000 Hz` 立体声 `261.9 kbps` / `-15.9 LUFS` / `-2 dBFS` Peak / `268,121,786 B`（`255.70 MiB`） |
| 立体声母带 | [`output/audio/pelican-6000-soundtrack-v001.wav`](output/audio/pelican-6000-soundtrack-v001.wav) | `48,000 Hz` / 2 ch / 24-bit PCM / `177.000 s` / `50,976,044 B` |
| 21 次过框接触表 | [`output/previews/Q1/all-21-crossings.png`](output/previews/Q1/all-21-crossings.png)（及详图） | 7×3 总览（`1920×729`）与 3×7 详图（`1920×2963`），21 次过框几何误差 `≤ 4.5e-13` |
| 20 块时代文字拼图 | [`output/previews/Q1/all-20-era-texts.png`](output/previews/Q1/all-20-era-texts.png) | 5×4 全时代 1080p 定格拼图（含 `era-keyframes/` 20 张 1080p 原图） |
| 可编辑源码 | `src/{beat,world,rig,kit,scenes,audio,main}/**` | 22 个独立美术场景模块 + Web Audio 合成引擎 + 浏览器有声预览页 |
| 报告与许可 | [`reports/Q1/qa-v001.md`](reports/Q1/qa-v001.md)、[`reports/Q1/usage.md`](reports/Q1/usage.md)、[`reports/Q1/render-film-v001.json`](reports/Q1/render-film-v001.json)、[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)、[`../LICENSE`](../LICENSE) | 完整技术/画面/声学质检证据、第三方与字体清单；独立音频检查可通过 `npm run test:audio` 本地生成 `reports/Audio/` |

## 2. 从克隆目录复现命令（Node 22+，已在 Node v24.19.0 实测）

- **Node.js 版本要求**：`scripts/lib/cdp.mjs` 使用全局 `WebSocket`，`package.json` 通过 `"engines": { "node": ">=22.0.0" }` 声明最低要求为 **Node 22+**（已在 **Node v24.19.0** 实测；若临时在 Node 20.10–21.x 下运行 CDP 脚本，需为 Node 传入 `--experimental-websocket`）。
- **依赖锁文件**：`package.json` 已锁定全部直接依赖精确版本，并随仓附带 `package-lock.json` 供 `npm ci` 确定性安装。
- **浏览器配置（`F4_CHROME` / Remotion 缓存）**：`scripts/lib/remotion.mjs`、`scripts/render-smoke.mjs` 与 `scripts/lib/cdp.mjs` 均支持环境变量 `F4_CHROME`（指向本机 `chrome-headless-shell` 或完整版 `chrome` / `chromium` 可执行文件，脚本会自动匹配 `chromeMode`）；若不设置 `F4_CHROME`，请先运行 `npx remotion browser ensure` 下载 Remotion 默认无头浏览器缓存。

```bash
cd 原代码
npm ci

# 如未设置 F4_CHROME 环境变量，首次使用 Remotion 渲染前请先获取默认无头浏览器：
# npx remotion browser ensure

# 1) 全套契约与静态/确定性测试（加 -- --force 可强制重渲染；默认带 --skip-tools --skip-deliverables）
npm run test
npm run test:determinism

# 2) 全片 21 缝接触表、20 块时代拼图与浏览器预览校验
npm run render:crossings
npm run render:sheets
npm run test:preview

# 3) 渲染无损配乐母带、运行声学验证并渲染混流成片（修改 src/ 后缓存自动失效；加 -- --force 可强制全段重渲染）
npm run render:audio
npm run test:audio
npm run render:film
# 强制跳过分段缓存重渲染全片：
# npm run render:film -- --force

# 4) 最小渲染链路冒烟测试
npm run smoke

# 5) 本地打开带实时声音的浏览器预览页
npm run preview
```

## 3. 字体准备与跨机一致性说明

全片不随仓打包字体文件，渲染时通过 Canvas 字体族名调用本机已安装字体（完整清单见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)）：

- **建议预先安装的开源字体（SIL OFL 1.1）**：`Noto Serif SC`、`Noto Sans SC`、`Cascadia Mono`（用于绝大多数时代铭文、标题与 HUD）。
- **Windows / macOS 系统字体回退栈**：`S03`、`S04`、`S09`、`S15`、`S17`、`S19` 等场次额外调用了 `SimSun`、`NSimSun`、`SimHei`、`KaiTi` / `STKaiti`、`LiSu` / `STLiti`、`STXingkai`、`Microsoft YaHei`、`Georgia`、`Times New Roman`、`Cambria`、`Tahoma`、`Segoe UI`、`Consolas`、`PingFang SC`、`Arial` 等系统字体。
- **跨机像素哈希影响**：同一台机器或相同 OS/字体环境下，`npm run test:determinism` 与 `npm run test:preview` 可保持逐字节确定性一致；若在 Linux/macOS 或缺少上述系统字体的容器内渲染，字体回退可能导致字符边缘抗锯齿像素与 Windows 基准存在细微差异（属预期行为）。

## 4. 全片模块组成来源

- `Intro`（`0–5s`）：独立片头场景模块 `src/scenes/Intro/`
- `S01–S20`（`5–165s`）：20 个时代独立场景模块 `src/scenes/S01..S20/`（含 `S12` 负取模修复与 `S14→S15` 跨框通电转场联调）
- `Outro`（`165–177s`）：独立片尾新闻发布会展墙模块 `src/scenes/Outro/`
- `src/audio/` 与 `soundtrack-v001.wav`：同源 `48 kHz` 程序化配乐与实时/离线（`OfflineAudioContext`）音频引擎
