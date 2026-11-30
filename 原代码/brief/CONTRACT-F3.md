# F3 接口契约 · 三画幅跨框微样片整合（24 s）

- 契约版本：**v3.0（2026-11-25，跟随 CONTRACT v3.0 的 3:2 · 8 s 基线）**
  - 前版：v1.1（2026-11-18，gutter-v002）；v1.0（2026-11-17，F3 实测后写定）
- 上位文件：`brief/task.md`（派发单）> `brief/CONTRACT.md` v3.0（F1 冻结舞台/时间轴）> `brief/CONTRACT-F2.md` v2.0（Rig）。本文件是 **F3 新增内容与接入方式** 的唯一说明，不修改也不覆盖上述两份契约的任何数值或函数语义。
- 适用范围：`src/world/f3/**`、`src/main/F3Stage.tsx`、`src/world/stageRenderer.js` 的**非破坏性扩展段**、`scripts/test-f3.mjs`、`scripts/render-f3.mjs`、`scripts/render-f3-stills.mjs`、`output/previews/F3/`、`reports/F3/`。
- **v3.0 变更说明（2026-11-25）**：跟随 F1 新基线，画幅 `1000×1000 → 1500×1000`、`PITCH 1010 → 1510`、`V_STD 168.333… → 188.75`；F3 由 `18 s`（3×6 s）扩为 **`24 s`（3×8 s / 1440 帧）**，两次过框改为 `8.0 / 16.0 s`（帧 `480 / 960`）；HUD、轨迹 CSV、测试断言与世界坐标同步重算。机制（stage 四钩子、0.2× 平台、三种画法、坡度双口径）不变。

---

## §0 一句话

F3 = **F1 冻结舞台**（一条 worldX、按画框 clip、左旧右新）+ **F2 冻结木偶**（`solvePose` → `transformPose`）+ **3 幅各 8 秒的测试画框**，用 3 种明显不同的骑手画法，在第 2 幅的第 2–3 小节以 0.2× 放慢后再平滑追回，验证两次跨框时刻左右半身严格对齐。

---

## §1 对 `stageRenderer.js` 的非破坏性扩展（F3 唯一改动的 F1 文件）

`renderStage(g, t, options)` / `computeStageFrame(t, options)` 增加 **4 个可选钩子**，默认值与 F1 冻结行为**逐位一致**（F1 回归 40/40、F2 回归 19/19 在每次改动后都重跑）：

| 钩子 | 默认 | 作用 |
|---|---|---|
| `options.track` | F1 默认 track（`riderStateAt/cameraAt/getPanelRiderView`） | 换一套 `bar2SpeedFactor` 表或换时间基准时无需改 `riderTrack.js` |
| `options.solvePose` | `solveTestPose`（F1 占位骑手） | 用 F2 `solvePose` 产出同一份 `PelicanPose` |
| `options.panelPose(rigPose, view, extra)` | `toPanelPose(rigPose, …)` | 在“rig → 画框坐标”这一步插入 F2 的双轮接地拟合（`transformPose`），**坡度只在这里施加一次** |
| `options.hudRenderer(g, frame)` | F1 HUD | 换 F3 诊断条；不影响画幅内容 |

另外 `resolveCamera(t, scenes, track)` 增加第 3 个可选参数 `track`。

- `panel.pose` 存的始终是**该画幅真正绘制用的那份 pose**（不是另算一份），因此自动化测试检查的关节坐标就是屏幕上的关节坐标。
- 未传任何钩子时，`computeStageFrame` / `renderStage` 走原代码路径；`scripts/test-timeline.mjs`（F1 40/40）与 `scripts/test-rig.mjs`（F2 19/19，含 T16 内嵌 F1 回归）均保持通过。

---

## §2 F3 时间基准（24.000 s）

| 常量 | 值 | 说明 |
|---|---:|---|
| `F3_START` | `5.0` | F3 t=0 对应的 F1 全局时刻（第 1 道缝） |
| `F3_DURATION` | `24.0` | 3 × 8.0 |
| `F3_FPS` / `F3_FRAME_COUNT` | `60` / `1440` | 严格 24.000 s |
| `F3_SLOTS` | `[1,2,3]` | 使用 F1 长卷的第 1/2/3 号画幅槽位 |
| `F3_CROSS_TIMES` | `[8.0, 16.0]` | 两次跨框 = F1 全局 13.0 / 21.0（奇数秒强拍） |
| `F3_CROSS_FRAMES` | `[480, 960]` | 60 fps 整数帧 |
| `F3_BAR2_FACTORS` | `{1: 1.0, 2: 0.2, 3: 1.0}` | 只有第 2 幅在第 2–3 小节放慢 |

- `worldX` 全部由 F1 `riderTrack` 原式给出：F3 t 映射到全局 t+5，因此 `worldX(0/8/16/24) = seamX(1/2/3/4) = 1505/3015/4525/6035`，每 8 s 恰好 `PITCH = 1510`，两端速度严格 `V_STD = 188.75`。
- **唯一的语义偏差（有意，已记录）**：F1 的 `riderStateAt(t).dist` 以 intro 起点 `x=300` 为原点；F3 用 `F3_STAGE_TRACK` 把 `dist` 改成**以切片起点为原点**（`dist = worldX − seamX(1) = worldX − 1505`），并同步重算 `pedalPhase / crankAngle / wheelAngle`。这样 `travelDist` 从 0 开始、CSV 与画面同一口径、t=0 时曲柄角为 0。`worldX / speed / panel 切分 / 镜头` 仍是 F1 原值，未改。

---

## §3 F3 track 适配器（`src/world/f3/track.js`）

```js
import {F3_TRACK, F3_STAGE_TRACK, worldXAt3, speedAt3, cameraAt3, riderAt3} from '../src/world/f3/track.js';
```

- `F3_TRACK` = `createRiderTrack({bar2SpeedFactors: F3_BAR2_FACTORS})`（纯 F1 代码）。
- `F3_STAGE_TRACK` = 同一 track + `dist` 原点重设；只用于交给舞台（`options.track`）。
- `cameraAt3(t)` = F1 的 0.35 s 滞后 + 过框推镜（峰值 1.035），在 F3 时间域上求值。
- 车轮转角恒为 `dist / 60`（`BIKE.wheelR`，F2 §3 约定，不打滑）；`pedalPhase = dist / V_STD`。

---

## §4 三幅测试画框（`src/world/f3/panels.js`）

公共规则（每幅都必须满足）：

1. **浅色背景网格**：纸底 + 25 单位细网格 / 100 单位主网格（`chrome.js`）。
2. **地面标尺**：地线上刻度 20、标签 100（0…1500）。
3. **SEAM_MARGIN 标记**：左右各 120 单位接缝带（`SEAM_MARGIN=120`）：斜线填充、`x=120/1380` 虚线边界、地线处的 120 单位量测括号、以及沿带旋转的 `SEAM_MARGIN 120 · GROUND_Y 840 · SLOPE 0` 竖排标签。
4. **标准地线**：`GROUND_Y=840`；第 2 幅中部有 26 单位的平缓山丘（`x∈[330,1170]`，峰 `750`），**接缝区严格 840 且坡度为 0**；地面曲线由 `groundYAt` 画，与车轮同一份。
5. **大号版块编号**：左上角 `PANEL n / 3` 标题块 + 背景巨型水印数字。
6. **诊断附件**：速度曲线图（与 `panelSpeedProfile` 同一份数学）、样式名、slot、bar-2 速度系数、底部说明条。

| 画框 | slot | 画法 | `bar2SpeedFactor` | 地线 | 备注 |
|---|---:|---|---:|---|---|
| Panel 1 | 1 | `drawNeutralRider`（F2 标准中性实心） | `1.0` | 平 840 | 入口 `ENTRY · FROM SEAM 1` |
| Panel 2 | 2 | `drawInkRider`（粗墨线 + 飞白） | `0.2` | 山丘 Δh 26，x∈[330,1170] | 标出 `BAR 2–3 ×0.20 · x 644 → 856` 实测量程 |
| Panel 3 | 3 | `drawWireRider`（荧光绿矢量线框） | `1.0` | 平 840 | 出口 `EXIT · TO SEAM 4` |

- 第 2 幅 bar-2–3 的实际位移区间由 track 反算：`localX ≈ 644.3 → 855.7`（约 211 单位，因为 bar 1/4 已把距离补回）。此数字由 `F3_BAR2_SPAN` 导出并被画框标注与测试共用。
- 三幅画框都是**机制测试板，不是时代美术**；字体使用系统字体（Consolas / Microsoft YaHei / Arial），不随项目分发，故不涉及 OFL 字体登记。

---

## §5 三种骑手画法（`src/world/f3/styles/`）

铁律：**三种画法只读同一份 `PelicanPose` v2**，禁止自己算姿态、禁止读时间/随机数/世界坐标。

| 文件 | 导出 | 读到的 pose 字段 | 语言 |
|---|---|---|---|
| `solid.js` | `drawSolidRider` | 交给 F2 `drawNeutralRider` | 实心 + 描边（F2 原样） |
| `ink.js` | `drawInkRider` | `bike.tubes/chain/chainring/cog/saddle/barPath/pedal*/crankArm*/wheels(angle)`、`pelican.body.smooth/backLine`、`neckDetail.path+widths`、`headDetail.smooth/eye`、`beakDetail.topOutline/ridge/pouch.outline`、`crest.plumes`、`tail.feathers`、`leg*/wing*` | 粗墨线 + 飞白（`ribbonPath` 变宽笔触 + paper 色干笔缝隙） |
| `wire.js` | `drawWireRider` | 同上 + 关节点 | 荧光绿霓虹管线（暗底光晕 + 绿色 bloom + 亮芯），车身弦线三角化 |

- **笔触宽度约定**：`brush(g, pts, w0, w1)` 的 `w` 是**全宽**；内部对 `ribbonPath` 的 half-width 只做一次 `/2`（早期版本此处双重宽度导致墨线糊成一团，已修正）。
- **确定性**：飞白/抖动全部来自 `hashUnit(seed, i, j)`（无消费顺序），同一 pose 永远同一笔触。
- **跨缝一致**：两幅相邻画框对同一 t 得到同一 `rigPose`，只是 `localX/groundY/slopeAngle` 不同；接缝区二者都退化为 `groundY=840, slope=0`，因此关节世界坐标一致（`reports/F3/f3-test-results.json` F3-11/F3-12）。

---

## §6 坡度：两个不同但都合法的“坡度”

- `ctx.slopeAngle`（节点 `view.slopeAngle`）= F1 在参考点的**切线**（中央差分，eps=0.25）。
- `pose.slopeAngle` = F2 §4.1 的**双轮割线**（两接地点连线），保证两只轮胎同时贴地。
- 两者在山丘上会不同（前者是切线、后者保证双轮同时贴地）；**在接缝区两者都为 0 且完全相等**，所以跨缝对齐不受影响。
- 画框如果要用坡度做装饰（例如影子），必须用 `pose.slopeAngle`（与骑手一致），不要用 `ctx.slopeAngle`。

---

## §7 诊断 HUD（`src/world/f3/hud.js`）

- 屏幕空间 `y=1028..1080`，深底 + 金色分隔线，与 F1 HUD 同族；不参与世界坐标。
- 左：`F3 · t 8.000s · frame 480/1440 · 60 fps` + `PANEL 2/3 BOLD INK / 粗墨线飞白 · localT 0.000s · bar 1 beat 1 ★`。
- 右：`worldX 3015.0 · v 1.000× · pedal 0.172 · camX 2948.9 · zoom 1.035 · →16.0s`，以及 `GROUND_Y / SEAM_MARGIN / GUTTER / PITCH / V_STD` 常量条。
- 中部 24 s 迷你时间尺，8/16 s 用金色强拍标记。
- 所有数字来自同一份 `computeStageFrame()` 结果，不另算一套。

---

## §8 证据与验收映射

| 派发单要求 | 落地 | 证据 |
|---|---|---|
| 24.000 s / 1440 帧 / 1920×1080 / 60 fps / H.264 / yuv420p / BT.709 / 无音轨 | `renderMedia({codec:'h264', pixelFormat:'yuv420p', colorSpace:'bt709', crf:16})` | `reports/F3/render-report.json`（ffprobe + 全解码） |
| 两次过框 7 帧接触表 | `scripts/render-f3.mjs` 渲染 −1.0/−0.5/−0.25/0/+0.25/+0.5/+1.0 s | `output/previews/F3/cross-1-7frames.png`、`cross-2-7frames.png` |
| 过框瞬间缝隙放大裁剪 | 以 seam 世界坐标反算屏幕 x 后 1.6× 裁切 | `output/previews/F3/cross-seam-closeups.png` |
| 3 幅代表关键帧 | `panel1-t03.00.png` / `panel2-t09.00.png`（bar 2 中段 0.2×）/ `panel3-t15.00.png` | `output/previews/F3/` |
| 逐帧轨迹 CSV | 1440 行，含 11 个必需列 + 6 个附加列 | `reports/F3/trajectory-24s.csv` |
| F1/F2 回归 | 40/40、19/19 | `reports/F3/f1-regression.txt`、`f2-regression.txt` |
| F3 自动化校验 | 30 项 | `scripts/test-f3.mjs` → `reports/F3/f3-test-results.json` |
| 确定性 | 9 帧乱序 vs 顺序 PNG SHA-256 | `reports/F3/determinism.json` |

---

## §9 给 F4 的接入提示（F3 完成后不启动 F4）

1. F4 的 177 s 骨架请直接沿用本次扩展后的 `renderStage`：给 `options.solvePose` 传 `solvePose`、给 `options.panelPose` 传 `f3PanelPose`（或任何遵守“坡度只施加一次”的函数），`options.track` 不传即可用 F1 默认 track。**不要**在 S 版块里再算一遍姿势。
2. `F3_STAGE_TRACK` 的 `dist` 重设只对 24 s 切片有意义；177 s 全片请保留 F1 的 `dist`（intro 起算），否则 `reports/F1` 的相位证据会与成片不一致。
3. 逐画框 `Panel N` 标注、速度曲线图、接缝标尺都属于**测试画框**资产（`src/world/f3/chrome.js`）；正式 S01–S20 不要复用这套视觉。
4. 若要给版块加“抗坡度”（上身竖直），必须新增 `transformPose` 选项，**不得**改默认行为（F2 §4）。
5. 不要改 `src/world/f3/` 内的常量去“顺手修”F3 的样片；F3 已交付成片为 `output/previews/F3/F3-3panel-24s-60fps-v001.mp4`。

---

## §10 变更记录

| 版本 | 日期 | 变更 |
|---|---|---|
| v1.0 | 2026-11-17 | 首版：记录 stage 四钩子扩展、F3 时间基准与 dist 重设、3 幅画框规格、3 种画法、坡度双口径、HUD、证据映射与 F4 提示 |
| v1.1 | 2026-11-18 | 跟随 CONTRACT v1.2：`GUTTER 60→10`、`PITCH 1060→1010`、`V_STD→168.333…`；18 s 机制不变，坐标示例重算 |
| **v3.0** | **2026-11-25** | **跟随 CONTRACT v3.0：1500×1000、PITCH 1510、V_STD 188.75、3×8 s = 24 s / 1440 帧；过框 8/16 s（480/960 帧）；bar-2–3 平台、HUD/CSV/断言与 F4 177 s 接入提示全部更新** |
