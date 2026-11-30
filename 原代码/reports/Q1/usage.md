# 全片制作运行统计与实测基准（全片总装 `Q1`）

- 初始成片总装记录日期：2026-11-28（UTC+8）；公开归档复跑验证刷新：2026-11-30（UTC+8）
- 口径规则：如实区分实测值与未知项；未发生长上下文自动压缩时不声称触发；模型/配额消耗由当时执行日志实测可得者填入，其余记“未知”。

## 阶段代号对照表

| 内部阶段代号 | 自然语言说明 | 对应模块 / 产物 |
|---|---|---|
| `Q1` | 全片总装与成片混流交付 | `原代码/` 全片代码、`pelican-6000-v001.mp4`、`reports/Q1/` |
| `F4` | 全片工具链、确定性与预览验收套件 | `scripts/test-f4.mjs`、`scripts/check-*.mjs`、`reports/F4/` |
| `E-INTRO` | 片头独立制作模块（`0–5 s`） | `src/scenes/Intro/` |
| `E-OUTRO` | 片尾新闻发布会展墙模块（`165–177 s`） | `src/scenes/Outro/` |
| `T-1415` | `S14→S15` 跨缝通电转场联调（`t = 117 s`） | `src/scenes/S14/`、`src/scenes/S15/` |
| `Audio A1–A4` | 全片程序化配乐与母带导出专项 | `src/audio/`、`output/audio/pelican-6000-soundtrack-v001.wav` |

## 1. 全片最终组装与阶段产线总览（历史制作会话统计）

| 模块 / 阶段 | 来源与执行情况 | 墙钟耗时 | Token / 缓存口径 | 备注 |
|---|---|---:|---|---|
| **二十个时代版块**（`S01–S20`） | 独立单场制作会话分批并行完成并合入主干 | 约 `26 h` 机器墙钟（多批并行分布） | 部分会话日志记录逐轮 token，未统一吐出统计者记未知 | `S12` 在总装工程修复负取模 `arc` 角度边界 |
| **片头**（`E-INTRO`，历史目录 `20261128-dsh-ali-intro`） | 独立会话完成 | `3416.29 s` | `last_context_tokens = 435,249`（第 1 轮，121 步） | 产物、F4 自检、确定性与交接全部完成 |
| **片尾**（`E-OUTRO`，历史目录 `20261128-dsh-ali-outro`） | 独立会话完成 | `5424.03 s` | 2 轮（450K 触发 1 次外部交接；第 2 轮 `203,613`） | 正常完成，`7×3` 展墙与推镜定版 |
| **跨缝通电转场**（`T-1415`，历史目录 `20261128-dsh-ali-t1415`） | 独立会话完成 | `3387.06 s` | `last_context_tokens = 365,668`（第 1 轮，136 步） | 影子通电入示波器联调完成 |
| **配乐与音效**（`Audio A1–A4`，历史目录 `20261128-dsh-ali-audio`） | 独立会话完成 | `4919.59 s` | 2 轮（450K 触发 1 次外部交接；第 2 轮 `172,317`） | 导出母带 WAV `177.000 s`（48 kHz 24-bit 立体声） |
| **全片总装与音画合成**（`Q1`，历史目录 `20261128-q1-final-film`） | 主控 + Remotion `4.0.538` / FFmpeg | 见 `reports/Q1/render-film-v001.json` | 实时平台消耗不编造 | 分 5 段 `--concurrency 2` 渲染 `10,620` 帧并混流 AAC 音轨 |

## 2. 公开仓本地脚本实测基准

- **2026-11-30 公开仓复跑验证**（`原代码/`，Node `v24.19.0`，只读挂载共享环境）：
  - `npm run render:crossings`（`--no-hud --concurrency 2`）：bundle `67.2 s`，21/21 crossings rendered in `36.9 s`（`pass: true`，11/11 checks 全部通过）
  - `npm run test:preview`：8 checkpoints + 10 interactions + 2 comparisons（`t=5` `aa-tolerated`、`t=69` `pixel-identical`），`0` console/exception/page error（`pass: true`）
  - `npm run test:determinism`：242 files static scan `0` offences；16 frames × 3 passes（`c3` `17.5 s` / `c1` `23.7 s` / `c4` `15.5 s`）`ALL IDENTICAL`（`pass: true`）
  - `npm test`（`test-f4.mjs --skip-tools --skip-deliverables`）：`32/32` executed checks passed（`4` skipped: `F4-32..35`，`36` total，`0` failed，`pass: true`）
  - `npm run smoke`（`render-smoke.mjs`）：`RENDER_SMOKE_PASS`（bundle `29591 ms` / render `4166 ms`）
- **2026-11-28 `v001` 成片 5 段初始全片渲染耗时**（`render-q1-film.mjs --concurrency 2`，历史总装实测）：总墙钟 `3074.33 s`（约 `51.2` 分钟），分段如下：
  - `seg-01-intro-s04`（`0–37s`, 2220f）：`571.11 s` / `49.75 MB`
  - `seg-02-s05-s09`（`37–77s`, 2400f）：`599.02 s` / `57.72 MB`
  - `seg-03-s10-s14`（`77–117s`, 2400f）：`634.39 s` / `68.71 MB`
  - `seg-04-s15-s18`（`117–149s`, 1920f）：`586.83 s` / `38.28 MB`
  - `seg-05-s19-outro`（`149–177s`, 1680f）：`325.14 s` / `35.56 MB`
- 复用 5 段无损视频流 + `-0.8 dB` AAC 重混流校验耗时以 [`reports/Q1/render-film-v001.json`](render-film-v001.json) 为准（总墙钟 `415,951 ms`）。
