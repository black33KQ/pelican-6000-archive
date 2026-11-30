# Q1 运行统计与用量记录（`20261128-q1-final-film`）

- 记录日期：2026-11-28（UTC+8）
- 口径规则：按 `AGENTS.md` 如实区分实测值与未知项；未发生长上下文自动压缩时不声称触发；模型/配额消耗由执行日志实测可得者填入，其余记“未知”。

## 1. 全片最终组装与阶段产线总览

| 阶段 / 模块 | 执行器 / 来源 | 墙钟耗时 | Token / 缓存口径 | 备注 |
|---|---|---:|---|---|
| **S01–S20**（20 版块） | 各独立制作工程（DSH Ali / DSH WB / Doubao CLI） | 见前表实测（总计约 26h 机器墙钟分布于多批并行） | DSH Ali/WB 有逐轮 token；Doubao CLI 未吐 token 记未知 | S12 在汇编工程就地修补负取模 `arc` bug |
| **E-INTRO** (`20261128-dsh-ali-intro`) | DSH `0.2.2-rc.3` / 阿里云 `DSV4.1F` / max | `3416.29 s` | `last_context_tokens = 435,249`（第 1 轮，121 步） | 产物/F4/确定性/自检全部完成，第 121 步遇多模态缓存超时；已回收 59 项 `.tmp` 并补齐交接 |
| **E-OUTRO** (`20261128-dsh-ali-outro`) | DSH `0.2.2-rc.3` / 阿里云 `DSV4.1F` / max | `5424.03 s` | 2 轮（450K 触发 1 次外部交接；第 2 轮 `203,613`） | 正常 `finished`，181 项 `.tmp` 已入回收站 |
| **T-1415** (`20261128-dsh-ali-t1415`) | DSH `0.2.2-rc.3` / 阿里云 `DSV4.1F` / max | `3387.06 s` | `last_context_tokens = 365,668`（第 1 轮，136 步） | 全部产物/123 项 `.tmp` 回收均已完成，第 136 步退出前遇多模态缓存超时 |
| **Audio A1–A4** (`20261128-dsh-ali-audio`) | DSH `0.2.2-rc.3` / 阿里云 `DSV4.1F` / max | `4919.59 s` | 2 轮（450K 触发 1 次外部交接；第 2 轮 `172,317`） | 正常 `finished`，40 项 `.tmp` 已入回收站；母带 WAV `177.000s`（48kHz 24-bit） |
| **Q1 全片总装与音画合成** (`20261128-q1-final-film`) | Antigravity 主控 + Remotion `4.0.538` / FFmpeg | 见 `reports/Q1/render-film-v001.json` | 主控会话实时消耗以平台为准（本文不编造） | 分 5 段 `--concurrency 2` 渲染 `10,620` 帧并混流 AAC 音轨 |

## 2. Q1 本地脚本实测基准（本次总装实测）

- `test-f4.mjs --skip-tools --skip-deliverables`：36/36 PASS
- `check-determinism.mjs`：242 files static scan 0 offences；16 frames × 3 passes (`c3` 18.9s / `c1` 18.3s / `c4` 18.1s) ALL IDENTICAL
- `render-crossings.mjs --no-hud --concurrency 2`：21/21 crossings rendered in 15.2s
- `render-q1-film.mjs --concurrency 2` 初始 5 段渲染总墙钟 `3074.33 s`（约 51.2 分钟）：
  - `seg-01-intro-s04`（`0–37s`, 2220f）：`571.11 s` / `49.75 MB`
  - `seg-02-s05-s09`（`37–77s`, 2400f）：`599.02 s` / `57.72 MB`
  - `seg-03-s10-s14`（`77–117s`, 2400f）：`634.39 s` / `68.71 MB`
  - `seg-04-s15-s18`（`117–149s`, 1920f）：`586.83 s` / `38.28 MB`
  - `seg-05-s19-outro`（`149–177s`, 1680f）：`325.14 s` / `35.56 MB`
- 复用 5 段无损视频流 + `-0.8 dB` AAC 重混流校验耗时以最新 `reports/Q1/render-film-v001.json` 为准。
