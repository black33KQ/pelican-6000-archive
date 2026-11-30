# FINAL DELIVERY ·《鹈鹕骑车6K年》全片有声终版 (`v001`)

- 交付日期：2026-11-28（UTC+8）
- 状态：**总装与全量自动化验证完成，待人工看片与听感终审**。
- 技术栈：`Remotion 4.0.538` + `HTML5 Canvas 2D` + `Chromium headless shell` + `Web Audio PCM` + `FFmpeg`（实际生成自 `brief/` 中的 Q1 实战契约与场景设计卡；与事后沉淀的 [`../新版提示词/`](../新版提示词/README.md) 整理版总控提示词在纯函数接口与契约上同源）。

## 1. 交付物清单

| 类别 | 文件 | 实测规格 |
|---|---|---|
| 最终有声成片 | 见 [`../成片视频/README.md`](../成片视频/README.md)（GitHub Releases `v1.0.0`：`pelican-6000-v001.mp4`） | `1920×1080` / `60/1 fps` / `10,620 帧` / `177.000 s` / H.264 High `yuv420p` BT.709 + AAC `48000 Hz` 立体声 `261.9 kbps` / `-15.9 LUFS` / `-2 dBFS` Peak / `268,121,786 B`（`255.70 MiB`） |
| 立体声母带 | [`output/audio/pelican-6000-soundtrack-v001.wav`](output/audio/pelican-6000-soundtrack-v001.wav) | `48,000 Hz` / 2 ch / 24-bit PCM / `177.000 s` / `50,976,044 B` |
| 21 次过框接触表 | [`output/previews/Q1/all-21-crossings.png`](output/previews/Q1/all-21-crossings.png)（及详图） | 7×3 总览（`1920×729`）与 3×7 详图（`1920×2963`），21 次过框几何误差 `≤ 4.5e-13` |
| 20 块时代文字拼图 | [`output/previews/Q1/all-20-era-texts.png`](output/previews/Q1/all-20-era-texts.png) | 5×4 全时代 1080p 定格拼图（含 `era-keyframes/` 20 张 1080p 原图） |
| 可编辑源码 | `src/{beat,world,rig,kit,scenes,audio,main}/**` | 22 个独立 `stage2-art` 场景模块 + Web Audio 合成引擎 + 浏览器有声预览页 |
| 报告与许可 | [`reports/Q1/qa-v001.md`](reports/Q1/qa-v001.md)、[`reports/Q1/usage.md`](reports/Q1/usage.md)、[`reports/Q1/render-film-v001.json`](reports/Q1/render-film-v001.json)、[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) | 完整技术/画面/声学证据、第三方与字体清单 |

## 2. 从克隆目录复现命令（Node 20+）

```bash
cd 原代码
npm install

# 首次使用 Remotion 渲染前如未缓存无头浏览器，可执行一次（或设置环境变量 F4_CHROME 指向本机 Chrome/Chromium）：
# npx remotion browser ensure

# 1) 全套契约与静态/确定性测试
npm run test
npm run test:determinism

# 2) 全片 21 缝接触表、20 块时代拼图与浏览器预览校验
npm run render:crossings
npm run render:sheets
npm run test:preview

# 3) 全片 177.000 s (10,620 帧) 渲染 + 混流音轨 + 媒体/响度验证
npm run render:audio
npm run render:film

# 4) 本地打开带实时声音的浏览器预览页
npm run preview
```

## 3. 22 段与音画合入来源

- `Intro`：`20261128-dsh-ali-intro`
- `S01–S20`：`20261128-assemble-20scenes`（含 `S12` 负取模修复，且 `S14` / `S15` 采用 `20261128-dsh-ali-t1415` 跨框通电联调终版）
- `Outro`：`20261128-dsh-ali-outro`
- `src/audio/` 与 `soundtrack-v001.wav`：`20261128-dsh-ali-audio`
