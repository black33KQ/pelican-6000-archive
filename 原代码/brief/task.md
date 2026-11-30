# 视频任务派发单：F4 框架新基线升级（3:2 横版画幅 · 单场 8 秒 · 解封中段地形/变速/镜头插槽）

- **主题 / 项目**：`鹈鹕骑车6K年` / `20261124-doubaowork-baseline-3x2-8s`
- **唯一 cwd**：`<PROJECT_ROOT>/20261124-doubaowork-baseline-3x2-8s`（历史基线工作区路径已脱敏）
- **执行器**：`doubao` CLI `2.37.2` / `person-deepseek-v4-1-flash-261017`（DeepSeek V4.1 Flash）/ `--effort max`
- **工作要求**：TOKEN 与时间无限、无预算限制、尽可能合理完善、精美且丰富/有创意、极限测试、在规则与要求下尽一切可能做好成果。
- **环境**：
  - Node：`<NODE_BIN>`（`node_modules` 链接至只读共享环境 `<SHARED_ENV>/remotion-4.0.538-win-x64-node24/node_modules`，**严禁执行 `npm install/ci/update`**）
  - Remotion 技能：`<SHARED_SKILLS>/remotion-best-practices-4.0.538/SKILL.md`
  - 若使用命令行工具优先使用 Git Bash（`<GIT_BASH>`）；设置 `TMP/TEMP/TMPDIR` 指向本项目 `.tmp` 目录。
- **联网 / 子代理规则**：仅在本工程内读写，禁止修改其他工程（如 `20261121-dsh-wb-title-redo`）、全局配置、路由或权限；所有代码与素材纯程序生成，不下载外部受保护资源。

---

## 一、本轮核心目标（为什么做这版新基线）

此前基线（`1:1` 正方形 `1000×1000`、单场 `6 秒`、`137 秒` 全片）存在两个已实测确认的结构瓶颈：
1. **画幅偏窄**：1080p 屏幕下正方形只占 `48.9%` 屏宽，画面里常同时挤下两整幅画，长卷《清明上河图》等时代无法展开宽阔场景与过桥。
2. **`F4-21` 死锁了中段起伏与节奏插槽**：底层引擎（`f3PanelPose` + `twoWheelFit`）原本支持中段 `groundYAt` 地形起伏，但旧 `scripts/test-f4.mjs` 的 `F4-21` 把 `standard` 档整幅 `x ∈ [-120, 1120]` 写死成“必须平地 840 且禁止变速/抽帧/推镜”，导致后续《清明上河图》被迫放弃“骑车过虹桥”。

因此，本轮要产出**干净、全套测试通过、实机渲染验收过关的 3:2 · 8s 框架新基线**，供后续重做 `S06（真正骑上虹桥）`、适配已有 6 场以及推进剩余 13 场直接复用。

---

## 二、必须落实的技术规格与改动清单

### 1. 画幅改为 3:2 横构图：`PANEL_WIDTH = 1500`，`PANEL_HEIGHT = 1000`
- 在 `src/kit/constants.js` 明确区分宽高，避免“方形默认假设”：
  - `PANEL_WIDTH = 1500`、`PANEL_HEIGHT = 1000`（若为旧测试/脚本兼容可保留 `PANEL_SIZE` 或逐处清理成 `PANEL_WIDTH` / `PANEL_HEIGHT`，但不得再把画幅宽度写死成 1000）；
  - `GUTTER = 10`，`PITCH = PANEL_WIDTH + GUTTER = 1510`；
  - `GROUND_Y = 840`、`SEAM_MARGIN = 120`；
  - `BASE_SCALE = (PANEL_SCREEN_FRACTION * VIEW_HEIGHT) / PANEL_HEIGHT = (0.87 * 1080) / 1000 = 0.9396`（保持画面高度占 87% 屏高、地线/骑手/字号像素尺度不变，单幅在 1920 宽屏幕上占 `1500 × 0.9396 = 1409.4 px ≈ 73.4%`，正好约 3/4 屏宽）；
  - `CAMERA_Y = PANEL_HEIGHT / 2 = 500`；
  - 凡涉及画幅右边缘、接缝区右区间、离屏底板宽高、骨架网格/尺规、F3 三画幅示例与测试等引用 `PANEL_SIZE` 表达宽度的位置（含 `src/world/`、`src/kit/ink/`、`src/scenes/kit/`、`src/scenes/registry.js`、`src/scenes/hud.js`、`src/main/`、`scripts/`），全部对齐 `PANEL_WIDTH = 1500` / `PANEL_HEIGHT = 1000`。

### 2. 单场时长改为 8 秒（120 BPM · 4 小节 · 16 拍）
- `BPM = 120`，`BEAT_SECONDS = 0.5`，`BAR_SECONDS = 2.0`，**`SCENE_DURATION = 8.0`**（每场 **4 小节 = 16 拍**）；
- `INTRO_DURATION = 5.0`、`OUTRO_DURATION = 12.0`、`TOTAL_DURATION = 5 + 20 * 8 + 12 = 177.000 s`（`10,620` 帧 @ 60 fps）；
- 21 次过框时刻：`tCross(k) = 5 + 8 * (k - 1)` → `5, 13, 21, 29, ..., 165 s`（全部依然落在**奇数整数秒 = 每小节第 1 拍强拍**）；
- 更新 `src/beat/timeline.js`（含 `nearestOddSecond` 上界改为适应 `TOTAL_DURATION`，如 `TOTAL_DURATION - 2 = 175`）及所有导出时长与帧数常量；
- 标准速度与脚踏对齐：`V_STD = PITCH / SCENE_DURATION = 1510 / 8 = 188.75` 单位/秒；因为每场走过 `PITCH = 8 * V_STD`，脚踏相位每场严格转动整数 `8.000` 圈（1 圈/秒 = 每两拍 1 圈），过框零跳变；
- **中段变速包络（`src/world/riderTrack.js`）适配 4 小节 / 8 秒**：
  - 建议将原先 3 小节的 `[1/3, 2/3]` 升级为贴合 4 小节拍点的 **`[0.25, 0.75]`**（即第 2–3 小节 `localT = 2..6 s` 为中段高光区，第 1 小节 `0..2 s` 与第 4 小节 `6..8 s` 对称平滑补偿，保证 `s(0) = s(1) = 1` 且积分 `panelSpeedArea(f) === 1` 解析成立）；
  - 同步校准 `F1_PANEL_FACTORS` / 探针、F1/F3 演示时长或 F3 adapter（确保 F1/F3 回归全数精确通过，契约与注释同步更新）。
- **切片合成窗口（`src/scenes/film.js`、`src/main/Root.tsx`、`scripts/render-slice.mjs`）**：
  - `F4-Film-177s`：`177.000 s` / `10,620` 帧 @ 60 fps；
  - `F4-Slice-10s`：每场 `8 s` + 前后各 `1 s` 过框缓冲 = **`10.000 s` / `600` 帧**，`sliceWindowForSlot` 自动覆盖 `[tCross(slot) - 1, tCross(slot) + SCENE_DURATION + 1]`，输出文件名随切片时长更新（如 `<tag>-10s-60fps-<version>.mp4`）。

### 3. 解封 `F4-21` 死锁，同时守住接缝铁律
- 修改 `scripts/test-f4.mjs` 的 `F4-21` 及 `src/scenes/registry.js` 的校验语义：
  - **接缝区仍然死锁**：所有 22 块在左右接缝区 `[-120, SEAM_MARGIN]`（`[-120, 120]`）与 `[PANEL_WIDTH - SEAM_MARGIN, PANEL_WIDTH + 120]`（`[1380, 1620]`）逐 2 单位采样必须严格返回 `GROUND_Y = 840`、斜率 0、`cameraAt` 接缝权重为 0、`speed === V_STD`；
  - **正式 `standard` 档解封中段插槽**：不再禁止 S01–S20 在中段 `[SEAM_MARGIN, PANEL_WIDTH - SEAM_MARGIN]` 使用合法 `groundYAt`（拱桥/山坡起伏，须连续有限且不超出画布上下边界）、`bar2SpeedFactor ∈ [0, 2]`、`quantizeFps ∈ {null, 8..12}` 和 `cameraAt`；
  - 骨架模块（placeholder）仍默认声明标准平地与无覆盖；同步将 `PROBE_PROFILE`（如 `S11` 的 `makeMidHill`）跨度适配到 `1500` 宽（例如 `[300, 1200]`），保持 `F4-25` 验证两轮贴合与接缝归位绿灯！
  - 此外在 `F4-21` / `registry.js` 校验时新增中段安全校验示例（如检查 `groundYAt` 在 `[-120, 1620]` 返回有限数值、不越出画布 `[200, 960]` 合理范围）。

### 4. 重置 22 个版块为干净的 `3:2 · 8s` 新基线占位骨架 + F5 水墨工具包适配
- **重置为纯框架基线**：原 `20261121-dsh-wb-title-redo` 里的 `S01`、`S05`、`S19` 是按 `1000×1000 / 6s` 写的。在本工程内，请将 `S01`、`S05`、`S19` 也统一重置回干净的 `3:2 / 8s` `makeSkeletonScene` 占位模块（与 `S02..S20` 一致，默认 `freezeLocalT = 4.0` 为 8 秒正中间强拍；`Intro` 仍 `2.0`，`Outro` `6.0`；`introCameraAt` 在 `t=0` 时按 `1500` 宽重新计算使第 0 幅适度居中并 C1 归零），保留“极简居中无框中文名”风格（`F4-03` 口径继续保持：≥20 单位可读中文名、0 英文/年代/SLOT/图版号/大字框）。
- **F5 水墨工具包（`src/kit/ink/**`）适配 `1500×1000`**：
  - 检查 `paper.js`、`showcase.js` 等内部引用 `1000` 尺寸处，改为支持 `1500×1000`（如五格样张及默认底板缓存适配宽幅调用），跑通水墨自检无回归。
- **同步更新本工程文档**：更新 `brief/CONTRACT.md`、`brief/CONTRACT-F3.md`、`brief/CONTRACT-F4.md`、`brief/CONTRACT-F5.md` 中涉及 `1000→1500`、`6s→8s`、`137s→177s`、`8s切片→10s切片` 及 `F4-21` 新规则的条款与版本号；更新 `src/main/index.html`、`src/main/preview.js`、`src/scenes/hud.js`（时间尺 177s、16 拍节拍格、底栏读数与尾卡退出时刻）。

---

## 三、验证、渲染与交付要求（全部在本工程内完成）

1. **全套测试真实跑通**：
   - `node scripts/test-rig.mjs`（F2）
   - `node scripts/test-timeline.mjs`（F1）
   - `node scripts/test-f3.mjs`（F3）
   - `node scripts/test-f4.mjs`（F4 完整跑通，包含工具校验与预览页校验，**不要长期跳过**；若首次需先生成切片再补全套，最终必须以完整跑通为准）
   - `node scripts/check-determinism.mjs`（16 帧 × 3 遍 + 静态扫描 0 违规）
   - `node scripts/check-preview.mjs`（无头 Chromium 验证 `177s` 预览页加载、拖动、21 缝跳转、probe 开关，以及与 Remotion 同帧逐像素一致）
2. **代表性成片与全过框出图**：
   - 使用 `node scripts/render-slice.mjs --scene S06`（出一条 `10.000 s` / 600 帧 / 1920×1080 / 60 fps 切片 + 9 宫格 + cross-in/out + keyframe，验证 `ffprobe` 与 `ffmpeg` 全解码通过）；
   - 使用 `node scripts/render-slice.mjs --scene S11 --profile probe --out-dir output/previews/F4-probe --report-dir reports/F4-probe`（出一条带中段山坡起伏 `groundYAt` 的 10s 探针切片，肉眼验证车轮贴合坡度上下且左右接缝严丝合缝！）；
   - 使用 `node scripts/render-crossings.mjs` 生成全片 `21` 缝总览拼图与详图。
3. **人工级肉眼看图 + 交付物收尾**：
   - 必须实际查看 `S06`、`S11(probe)` 的关键帧、9 宫格、过框条及全片 21 缝总览图、预览页截图，确认：`1500×1000` 刚好占 1080p 屏幕约 3/4 宽（`~73.4%`）、无裁切、16 拍节拍尺清楚、中段坡度起伏与左右接缝归位完全平滑、HUD 文字不重叠。
   - 更新本工程 `README.md`、`reports/progress.md`、`reports/HANDOFF.md`、`reports/QA.md`（写清已验证命令、准确哈希/实测数值、复现命令、无音轨与已重置旧场景等边界）。
   - 清理确认无占用且可重建的 `.tmp` 中间文件（源码、成片、报告不删），停止本任务遗留的渲染/Chromium/静态服进程。
   - **完成即停**：本轮只交付框架新基线，不制作具体时代美术。
