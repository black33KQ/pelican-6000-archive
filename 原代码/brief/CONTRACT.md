# F1 接口契约 · 横向长卷舞台与节拍时间轴（3:2 · 8 s 新基线）

- 契约版本：**v3.0（2026-11-25，3:2 横版 / 单场 8 s 基线冻结）**
  - 前版：v1.2（2026-11-18，gutter-v002）；v1.1（2026-11-15，60 fps 冻结）；v1.0 初版。
- 适用范围：`src/beat/timeline.js`、`src/kit/constants.js`、`src/world/riderTrack.js`、`src/world/stageRenderer.js`、`src/world/testRider.js`，以及 F2–S20 共同遵守的舞台/版块接口。
- 需求依据：`brief/source/01-总规格.md`、`02-空间与转场机制.md`、`03-节拍时间表.md`、`04-质量与验收通则.md`、`06-接口契约模板-CONTRACT.md`。
- 本契约是**代码接口契约**：数值和函数名一旦冻结，后续会话按此调用；变更必须升版本并写变更说明。
- 本会话边界：只交付**框架基线**（3:2 占位骨架 + 工具链），不制作 20 场时代美术，也不渲染整片 MP4。

## 变更记录

| 版本 | 日期 | 变更 |
|---|---|---|
| v1.0 | 2026-11-15 | 初版冻结：空间/时间常量、timeline、worldX 变速补偿、镜头、按框裁切、版块接口、Rig 草案、确定性规则。帧率待实测。 |
| v1.1 | 2026-11-15 | 实测后选定 **60 fps**；F1 对比窗口 `DEMO_START=6.0`；补记 Remotion `renderStill` 的 props 解析注意事项。 |
| v1.2 | 2026-11-18 | gutter-v002：`GUTTER` 60 → 10（`PITCH` 1060 → 1010，`V_STD` 176.666… → 168.333…）。总时长 137 s 与画幅语义不变。 |
| **v3.0** | **2026-11-25** | **3:2 · 8 s 新基线**：画幅 `1500×1000`、`PITCH=1510`、`SCENE_DURATION=8.0`（4 小节 16 拍）、`TOTAL_DURATION=177.000 s`、`V_STD=188.75`、`BASE_SCALE=0.9396`；21 次过框改为 `5+8(k−1)`（5..165 s）；中段变速包络升级为 `[0.25,0.75]`；新增 `ctx.groundYAt`，让版块背景可画与车轮同一份地形曲线；`DEMO_START=8.0`。旧 1:1 / 6 s 基线归档于 `20261121-dsh-wb-title-redo`。 |

---

## §1 全局空间与时间常量（`src/kit/constants.js`，冻结）

| 常量 | 值 | 说明 |
|---|---:|---|
| `PANEL_WIDTH` | `1500` | 每个版块本地画布宽；原点左上，x 向右，y 向下 |
| `PANEL_HEIGHT` | `1000` | 每个版块本地画布高 |
| `GUTTER` | `10` | 相邻画框之间的缝宽（深色画框/墙面） |
| `PITCH` | `1510` | `PANEL_WIDTH + GUTTER`；相邻画幅左边缘的世界间距 |
| `GROUND_Y` | `840` | 标准地线高度（版块本地 y） |
| `SEAM_MARGIN` | `120` | 版块左右接缝归位区宽度；左 `[-120,120]`，右 `[1380,1620]` |
| `BPM` | `120` | 1 拍 = 0.5 s；1 小节 = 4 拍 = 2.0 s |
| `BEAT_SECONDS` | `0.5` | `60 / BPM` |
| `BAR_SECONDS` | `2.0` | 4 拍 |
| `SCENE_DURATION` | `8.0` | 每个 S 版块 = 4 小节 = 16 拍 |
| `SCENE_BARS` | `4` | 与 `SCENE_DURATION` 绑定 |
| `INTRO_DURATION` | `5.0` | Intro（2 小节 + 2 拍弱起） |
| `OUTRO_DURATION` | `12.0` | Outro（6 小节） |
| `TOTAL_DURATION` | `177.0` | `5 + 20×8 + 12` |
| `CROSS_COUNT` | `21` | 第 k 次过框 `tCross(k) = 5 + 8(k−1)`，全部落在奇数整数秒强拍 |
| `V_STD` | `PITCH / 8 = 188.75` | 标准速度（版块单位/秒） |
| `VIEW_WIDTH` / `VIEW_HEIGHT` | `1920` / `1080` | 成片分辨率 |
| `PANEL_SCREEN_FRACTION` | `0.87` | 画幅高占屏高比例 |
| `BASE_SCALE` | `0.87 × 1080 / 1000 = 0.9396` | 1 版块单位对应的屏幕像素（无推镜时） |
| `CAMERA_Y` | `PANEL_HEIGHT / 2 = 500` | 镜头固定 y（版块本地） |
| `CAMERA_LAG` | `0.35 s` | 镜头跟随骑手的固定滞后 |
| `ZOOM_PULSE_AMPLITUDE` | `0.035` | 过框推镜峰值 `zoom = 1.035` |
| `ZOOM_PULSE_HALF_WIDTH` | `0.4 s` | 推镜脉冲半宽（总宽 0.8 s） |
| `INTRO_START_X` | `300` | t=0 的世界 x |
| `INTRO_CAM_OFFSET` | `450` | Intro 镜头额外偏移；到 `INTRO_CAM_RELEASE_T=4.2 s` 归零 |
| `DEMO_START` | `8.0` | F1 对比短片起点（过框后 1 s） |
| `DEMO_DURATION` | `6.0` | 30/60 fps 对比窗口 |

**画幅几何**：单幅屏幕高 `1000 × 0.9396 = 939.6 px`，上边 `70.2 px`，下边 `1009.8 px`；宽 `1500 × 0.9396 = 1409.4 px`，在 1920 屏上占 **73.4%**，左右各余约 `255 px` 用于露出相邻画幅。最大推镜 `zoom=1.035` 时画幅高 `972.5 px`，下边 `1026.3 px`，仍不撞 `y=1028` 的 HUD。

**帧率**：最终 **60 fps**；`177.000 s = 10,620 帧`，最后一帧 `10619 @ 176.983 s`。所有过框时刻在 60 fps 下均为整数帧。

**音频**：本基线所有预览片/切片**无音轨**（ffprobe 必须证实无 audio stream）；配乐属后续批次。

---

## §2 坐标系与画幅编号

### 2.1 世界坐标

- 世界只有一个横轴 `x`，向右为正，单位 = 版块单位。
- 第 k 幅画（k = 0..21）：左边缘 `panelLeft(k) = k × PITCH`，右边缘 `panelLeft(k) + PANEL_WIDTH`。
- 第 k 道缝（k = 1..21）中线：`seamX(k) = k × PITCH − GUTTER / 2`。
- 画幅编号：`0 = Intro`，`1..20 = S01..S20`，`21 = Outro`。
- 过框：第 k 次发生在 `tCross(k) = 5 + 8(k−1)`，此时 `worldX = seamX(k)`。
- 骑手参考点 = 两轮接地点的中点；`worldX(t)` 就是该点的世界 x。

### 2.2 版块本地坐标

- 画幅 k 内：`localX = worldX − panelLeft(k)`。
- 正常范围 `localX ∈ [−GUTTER/2, PANEL_WIDTH + GUTTER/2] = [−5, 1505]`。
- 版块画布：`x∈[0,1500]`，`y∈[0,1000]`，`GROUND_Y=840`。
- 接缝归位区：`localX ≤ 120` 或 `localX ≥ 1380`。此区域内**必须**：地线 `840`、坡度 `0`、骑手缩放 `1`、速度 `V_STD`、镜头覆盖权重 `0`。
- 跨缝时（以 `t=5` 为例）：旧画幅 `localX≈1505`、新画幅 `localX≈−5`，两半都在归位区，因此接地点/尺寸/速度完全一致。

### 2.3 Rig 本地坐标

- 原点 `(0,0)` = 两轮接地点中点；`+x` 向右（车头方向），`+y` 向下，地面 `y=0`，车体在负 y。
- 所有关节以 rig 本地坐标表示；舞台按 `toPanelPose()` 平移到版块坐标。
- 轮子接地：`rearWheel`、`frontWheel` 中心 y = `−r`，接地 y = 0。

### 2.4 屏幕坐标与镜头

- 屏幕 `1920×1080`，中心 `(960,540)`。
- 无推镜、无版块镜头覆盖时：
  - `screenX = 960 + (worldX − cameraX) × BASE_SCALE`
  - `screenY = 540 + (panelY − CAMERA_Y) × BASE_SCALE`
- 底部 HUD 高 52 px（`y=1028..1080`），只放诊断文字，不参与画面内容。

---

## §3 节拍与时间轴（`src/beat/timeline.js`）

### 3.1 导出

```js
export const BPM, BEAT_SECONDS, BAR_SECONDS, INTRO_DURATION, SCENE_DURATION,
  OUTRO_DURATION, TOTAL_DURATION, FIRST_CROSS_TIME, CROSS_COUNT, SCENE_IDS;
export function tCross(k);                 // k=1..21
export function getSectionSpans();         // 22 个区间，按时间排序
export function sectionAt(t);              // 边界归属右侧
export function getTimelineState(t);       // 纯函数，定义域 [0,177]
```

### 3.2 区间

| 区间 | 起 | 止（不含） | sceneIndex | localT | localBar |
|---|---:|---:|---:|---|---|
| intro | 0 | 5 | 0 | t | `0..2`（5 s 含 2 小节 + 2 拍弱起） |
| S01..S20 | `5+8(k−1)` | `13+8(k−1)` | 1..20 | `t − tCross(k)` | `1..4`（`floor(localT/2)+1`） |
| outro | 165 | 177 | 21 | `t − 165` | `1..6` |

- 边界归属右边：`t=5.0 → S01`；`t=13.0 → S02`；`t=165.0 → outro`。
- `t=177.0` 是终止边界：返回 outro、`localT=12`、`localBar=6`、`bar=88`、`beatInBar=5`、`isDownbeat=false`、`downbeatPulse=0`。
- 时间轴共 2 拍弱起 + 88 个完整小节：第 n 小节强拍 `tBar(n) = 1 + 2(n−1)`。
- `nearestOddSecond` 上界为 `TOTAL_DURATION − 2 = 175`。

### 3.3 `getTimelineState(t)` 返回字段（冻结）

| 字段 | 定义 |
|---|---|
| `t` | 原样返回 |
| `beat` | `t / 0.5`（可为小数） |
| `bar` | `t<1 → 0`；否则 `min(88, floor((t−1)/2)+1)` |
| `beatInBar` | 弱起 `3 + t/0.5`；正式小节 `1 + (t − barStart)/0.5`；`t=177` 为 `5.0` |
| `isDownbeat` | 距最近奇数整数秒 `|Δ| ≤ 0.03 s`（查询窗口，不作为计时依据） |
| `downbeatPulse` | `|Δ|≤0.25` 时 `cos²(πΔ/0.5)`，否则 0；奇数秒处 =1，C¹ 连续 |
| `activeSection` | `'intro' | 'S01'..'S20' | 'outro'` |
| `sceneIndex` | 0 / 1..20 / 21 |
| `localT` | intro=t；S= t−tCross(k)；outro=t−165 |
| `localBar` | 见 §3.2 |
| `localBeatInBar` | `1 + (localT mod 2)/0.5`；终止边界 5.0 |
| `sectionStart`, `sectionEnd` | 当前区间起止秒 |
| `crossingIndex` | 已过缝数：`t<5 → 0`；`5≤t<13 → 1`；…；`t≥165 → 21` |
| `nextCrossing` | `{index, t}` 或 `null`（outro 中为 null） |

- 所有字段由 t 一次算出；不允许缓存、累计、读取前一帧。
- 测试必须验证：21 个 `tCross` 全为奇数整数秒且 `isDownbeat=true`、`downbeatPulse=1`；`tCross×60` 为整数；边界归属；总时长 `177.000`；每块 4 小节与第 2–3 小节高光区一致。

---

## §4 骑手运动（`src/world/riderTrack.js`）

### 4.1 导出

```js
export function worldXAt(t);       // 定义域 [0,177]；t<0 按 0 处理（镜头查历史用）
export function speedAt(t);        // 版块单位/秒，>=0
export function riderStateAt(t);   // {t, worldX, speed, speedRatio, dist, pedalPhase, wheelAngle, crankAngle, ...}
export function pedalPhaseAt(t);   // dist / V_STD，单位=圈
export function cameraAt(t);       // {cameraX, cameraY, baseScale, zoom, scale, pulse, activePanel, panelLocalX, groundY, slopeAngle}
export function toPanelPose(pose, {localX, groundY, slopeAngle, scale});
export function getPanelRiderView(panelIndex, t); // 单幅画内视图
```

### 4.2 速度曲线

**Intro（t∈[0,5]，u=t/5）**

- 起点 `INTRO_START_X = 300`；终点 `worldX(5)=seamX(1)=1505`，距离 `1205`。
- `s(u) = smoothstep(u) + A·sin²(πu)`，`A = 2·(1205/(5·V_STD)) − 1 = 0.553642…`。
- `s(0)=0`、`s(1)=1`、`s'(0)=s'(1)=0`；`worldX` 由该曲线解析积分，t=5 时速度为 `V_STD`。

**S 版块（k=1..20，u∈[0,1]，u=localT/8）**

- 每块声明 `bar2SpeedFactor = f`（默认 1；允许 `0..2`）。
- 高光区为 **第 2–3 小节 `u∈[0.25,0.75]`**，过渡半宽 `W=0.05`（`0.4 s`）；平台速度严格 `f·V_STD`。
- `D(u)` 为 `0→1→0` 平滑包络（smoothstep 过渡、平台 1）；补偿 lobes 位于第 1、4 小节。
- `c = (1−f)·((A2−A1)−W)/A1 = (1−f)·0.45`；`s(u) = 1 − (1−f)·D(u) + c·(g1(u)+g4(u))`，`g1(u)=sin²(3πu/A1)`，`g4(u)=g1(u−A2)`。
- 性质（测试验证）：
  - `s(0)=s(1)=1`，`s'(0)=s'(1)=0` → 过框速度严格 `V_STD`，加速度连续。
  - `∫₀¹ s du = 1` → 每 8 秒水平距离严格 `PITCH`。
  - `s(u) ≥ 0` → `worldX` 单调不减；`f=0` 时中段可定格。
  - 平台内 `s=f`。
- 每场走过 `PITCH = 8·V_STD`，脚踏相位严格转 `8.000` 圈 → 过框零跳变。
- 第 k 块：`worldX(t) = panelLeft(k) − GUTTER/2 + PITCH·∫₀^u s dv`。

**Outro（t∈[165,177]）**

- 默认匀速：`worldX = seamX(21) + V_STD·(t−165)`。
- `worldX(177) = 33970`，全片单调不减；后续 Outro 设计必须保持 t=165 位置/速度连续，不得瞬移。
- 本基线 Outro 距离 `12·V_STD = 2265 = 1.5·PITCH`（不是 2·PITCH）。

**测试画框声明**

| slot | 画框 | `bar2SpeedFactor` | 地线 |
|---:|---|---:|---|
| 0 | TEST-A 赭石绘图板（Intro 位） | 不适用（Intro 曲线） | 平 `GROUND_Y` |
| 1 | TEST-B 蓝图工坊（S01 位） | `0.0`（中段定格；补偿在第 1/4 小节） | 中部 ±32 单位平滑山丘，x∈[330,1170]，接缝区回 840 |
| 2 | TEST-C 霓虹标定场（S02 位） | `0.5` | 中部 −14 单位浅谷，x∈[360,1140]，接缝区回 840 |

> 测试画框只是机制样片，**不是** S01/S02 的时代美术。

### 4.3 镜头

- `cameraX(t) = worldX(max(0, t−0.35))`；`cameraY = 500`。
- 标准速度下骑手屏幕 x ≈ `960 + 188.75×0.35×0.9396 = 1022.1`。
- 过框推镜：最近 `tCross`，`|Δ|≤0.4` 时 `zoom = 1 + 0.035·cos²(πΔ/0.8)`，否则 1.0。
- 版块镜头覆盖 `overrides.cameraAt` 由舞台按接缝安全权重叠加：`localX≤120` 或 `≥1380` 权重 0；中段平滑到 1。见 §5.4。

### 4.4 车轮/脚踏

- `dist(t) = worldX(t) − 300`。
- `wheelAngle = dist / R_WHEEL`（弧度，正=顺时针），`R_WHEEL=38`，永不打滑。
- `pedalPhase = dist / V_STD`（圈）；标准速度 1 秒 1 圈 = 2 拍 1 圈。
- `crankAngle = 2π × pedalPhase`；近踏板 `θ`，远踏板 `θ+π`。
- 定格时 dist 不变 → 车轮、曲柄、双腿同时停住。
- 每次过框 `dist` 增加整数倍 `PITCH`，`PITCH/V_STD = 8` 圈 → 相位在每次过框相同（容差 1e-9）。

---

## §5 按画框裁切的舞台渲染器（`src/world/stageRenderer.js`）

### 5.1 每帧顺序（`renderStage(g, t, options)`）

1. 清屏为墙面色 `#0B0C0E`。
2. 计算 `riderStateAt(t)`、`cameraAt(t)`；应用版块镜头覆盖（若有）。
3. 按升序找出与屏幕相交的画幅 k（0..21），对每幅：
   - `g.save()`
   - `g.beginPath(); g.rect(panelScreenRect); g.clip()`
   - `g.translate(panelScreenLeft, panelScreenTop); g.scale(scale, scale)`
   - 计算 `localT`、`localX`、`groundY = groundYAt(localX)`、`slopeAngle = atan(dGroundY/dLocalX)`
   - `scene.drawBackground(g, ctx)`
   - 同一份 rig 姿势 `toPanelPose()` 后 `scene.drawRider(g, pose, ctx)`
   - `scene.drawForeground(g, ctx)`
   - `g.restore()`
4. 画缝/画框（深色框条 + 内侧高光/阴影），晚于画幅 → 跨缝骑手落在缝里的部分被画框遮住，不闪烁。
5. 画 HUD（`showHud` 为 true）；HUD 不参与世界坐标。

- **左旧右新**由 clip 天然实现；两画幅的 rig 姿势来自同一 `worldX/dist`，接缝区内二者 `groundY=840`、`slope=0`，关节严格对齐。
- 骑手绝不可用“整体换风格”“淡入淡出”“缩放遮罩”“百叶窗”“硬切”。

### 5.2 画幅矩形

- 世界矩形：`[panelLeft(k), panelLeft(k)+PANEL_WIDTH] × [0, PANEL_HEIGHT]`。
- 屏幕矩形：
  - `left = 960 + (panelLeft(k) − cameraX)·scale`
  - `top = 540 + (0 − CAMERA_Y)·scale = 540 − 500·scale`
  - `width = PANEL_WIDTH·scale`，`height = PANEL_HEIGHT·scale`
- 只绘制与 `[0,1920]×[0,1080]` 相交的画幅。

### 5.3 版块模块接口

```js
export default {
  id: 'S01',
  slot: 1,
  titleZh: '撒哈拉岩画',
  titleEn: 'Saharan Rock Art',
  eraText: '约公元前4000年 · c.4000 BCE',
  freezeLocalT: 4.0,            // 8 s 正中间的强拍

  overrides: {
    bar2SpeedFactor: 1.0,        // 0..2
    quantizeFps: null,           // null 或 8..12
    groundYAt(localX) { ... },   // 接缝区【必须】返回 840
    cameraAt(localT) { return {zoom: 1, offsetX: 0, offsetY: 0}; }
  },

  drawBackground(g, ctx) {},
  drawRider(g, pose, ctx) {},
  drawForeground(g, ctx) {}
};
```

- `g`：已 clip 到本画幅并 translate/scale 到版块本地坐标；1 单位 = 1 版块单位；禁止再次 `setTransform/resetTransform`。
- `ctx`（只读）：
  ```js
  {
    t, localT, quantizedLocalT,
    panelIndex, panelId, section,
    worldX, speed, speedRatio, dist, pedalPhase,
    localX, groundY, groundYAt, slopeAngle,
    cameraX, cameraY, zoom,
    constants, prng(seedString)
  }
  ```
  - `groundYAt(localX)` 是本帧真正使用的地形曲线；背景必须用它画地线/土色带，才能与双轮拟合一致。
- `drawBackground` 在骑手后面；`drawForeground` 在骑手前面。两者都必须对 `localT ∈ [−? , 12]` 稳定绘制（建议动画循环或夹紧）。
- 版块**不得**：修改共享代码、读写帧计数器、依赖上一帧、使用 `Math.random/Date/performance.now`、在接缝归位区改变地线/速度/骑手缩放。
- 标题卡（正式版块）：中文 ≥30 px、英文/年代 ≥18 px（1080p），字体必须 OFL/可再分发并登记。

### 5.4 版块镜头覆盖

- `scene.overrides.cameraAt(localT)` 返回 `{zoom, offsetX, offsetY}`（`offsetX/Y` 为版块单位）。
- 仅当骑手在本画幅内时应用，权重：
  `w = smoothstep((localX−120)/120) × smoothstep(((PANEL_WIDTH−120)−localX)/120)`，clamp `[0,1]`。
  即 `localX≤120` 或 `≥1380` 时 `w=0`；中段平滑到 1。
- 应用：`effectiveZoom = globalZoom + w·(override.zoom−1)`；`effectiveCameraX = cameraX + w·offsetX`；`effectiveCameraY = cameraY + w·offsetY`。
- 版块镜头变化在进入右侧接缝区前自动回到标准；过框推镜始终保留。

### 5.5 HUD（诊断层）

- 底部 `y=1028..1080`，深色底 `#07080A`，金色分隔线 `#C9A227`。
- 三栏文字（左/中/右）：
  - 左：`F4 · t 69.000 s · frame 4140/10620 · 60 fps`
  - 中：`slot 09 · S09 八大山人写意 · localT 0.000 s · bar 1 beat 1 ★`
- 强拍时刻中栏显示 `★`；右栏 `→t` 为下一过框全局时刻（outro 中省略）。
- HUD 数值必须来自与画面同一份 `getTimelineState/riderStateAt/cameraAt`，不得另算一套。

---

## §6 Rig 接口（F2 契约 v2.0 已冻结）

### 6.1 输入 RiderState

```js
{
  t, worldX, speed, speedRatio, dist,
  pedalPhase, wheelAngle, crankAngle,
  groundY, slopeAngle, localX
}
```

### 6.2 PelicanPose（字段名冻结）

```js
{
  version: 1,
  origin: {x: 0, y: 0},
  scale: 1,
  slopeAngle,
  bike: {
    rearWheel, frontWheel, crank, pedalNear, pedalFar,
    seat, handlebarGrip, frameLines
  },
  pelican: {
    hip, torso, shoulder, neck, head, beak, pouch,
    legNear, legFar, wingNear, wingFar
  }
}
```

- 正式版块（S01–S20）的 `drawRider` 按 F2 的完整姿势用本时代画风重绘；不得直接调默认木偶只换颜色。

### 6.3 `toPanelPose(pose, {localX, groundY, slopeAngle, scale=1})`

- 先以 `(0,0)` 为中心旋转 `slopeAngle`（弧度，顺时针正；上坡前轮抬高时 slope 为负），再乘 `scale`，最后平移 `(localX, groundY)`。
- 车轮接地点在 rig 本地为 `(±wheelBase/2, 0)`；旋转后仍落在过 `(localX, groundY)`、斜率为 `tan(slopeAngle)` 的坡线上 → 上坡不悬空/不埋地。
- 返回新对象，不修改输入。

### 6.4 测试骑手（`src/world/testRider.js`）

- 轮距 170、轮半径 38、曲柄半径 20；三关节腿、双臂、躯干/头。
- 车轮/曲柄角度完全由 `dist` 驱动；近/远踏板腿相位差 π。
- 仅用于机制验证，**不交付为最终角色**。

---

## §7 确定性与纯函数规则（全工程）

1. 画面是 t 的纯函数：同一 t、同一配置，任意次数、任意顺序、任意 fps 必须逐像素一致。
2. 禁止：未设种子的 `Math.random()`、`Date/new Date`、`performance.now()`、`frameCount`、跨帧可变全局状态、按帧号累加状态。
3. 随机纹理由 `src/kit/prng.js` 的 `mulberry32` + FNV-1a 字符串种子生成；每个画幅/用途固定种子，消费顺序固定。
4. 场景不得读写画布外状态；`save/restore` 必须成对；舞台负责 clip/transform。
5. 测量脚本可使用 `performance.now()/Date` 记录耗时，但耗时不得传入渲染函数或影响画面。
6. 验证：同一帧两次 PNG SHA-256 相同；固定帧乱序渲染与顺序渲染哈希一致（`reports/F4/determinism.json`）。

---

## §8 验收与证据

| 编号 | 要求 | 证据 |
|---|---|---|
| A1 | 21 个过框 `5,13,…,165` 全在奇数秒强拍；60 fps 下整数帧 | `reports/F1/timeline-test-results.json` |
| A2 | worldX 单调不减；每 8 s 距离 = PITCH；进出边速度 = V_STD（±1%）；补偿平滑 | 同上 + `trace-crossings.csv` |
| A3 | 共用同一 worldX，按画框 clip，跨缝左旧右新；缝两侧关节对齐 | `output/previews/F4/F4-all-21-crossings.png` |
| A4 | 地线横向连续、接缝区回 840、接地 y 平滑 | `reports/F1/trace-crossings.csv`、F4-25 |
| A5 | 镜头可看清相对运动（画框从右往左、骑手从画左到画右） | S06 / S11 切片 MP4 + 关键帧 |
| A6 | 相同 t 不依赖播放历史；乱序/重复帧确定 | `reports/F4/determinism.json` |
| A7 | 60 fps 实测、关键帧、真实视觉检查分开记录 | `reports/QA.md` §3–§4、`reports/F4/render-slice-S06.json`、`reports/F4/render-crossings.json` |
| A8 | 可播放 MP4、可编辑源码、素材许可、复现命令、运行统计 | `output/previews/F4/*.mp4`、`src/`、`README.md` §4–§5、`reports/QA.md` §5 |

**exit 0 / 文件存在不算验收**；技术数值与画面判断必须分开写，画面检查不得用数值代替。

---

## §9 工具映射

| 来源要求 | 落地 | 说明 |
|---|---|---|
| 模板 / 01 §9 推荐 p5.js | **Remotion 4.0.538 + Canvas 2D** | 只读共享环境已实测 bundle/Chromium/H.264/ffprobe。场景接口按 Canvas 2D 定义。 |
| `tools/test-timeline.mjs` | `scripts/test-timeline.mjs` | 套件脚本统一落 `scripts/`。 |
| 模板 `drawBackground(g, ctx)` 的 p5 `g` | Canvas 2D `g` + 只读 `ctx` | 语义不变：clip → 本地坐标 → 背景/骑手/前景。 |
| 模板 `toPanelPose(pose, localX, groundY, scale)` | `toPanelPose(pose, {localX, groundY, slopeAngle, scale})` | 增加坡度旋转，保证坡道轮子接地。 |
| 帧率 | **最终 60 fps** | 30 fps composition 保留作草稿预览。 |
| Remotion `renderStill` | 逐 t 先用 `selectComposition({inputProps})` 解析，再 `renderStill` | 4.0.538 中 composition.props 会覆盖 renderStill 的 inputProps；不按此做会所有静帧都渲染默认 props。 |
| 音频 | 基线无音轨 | 后续音频批次负责；ffprobe 核对“无 audio stream”。 |

**只读共享环境**：`<SHARED_ENV>/remotion-4.0.538-win-x64-node24`；原制作工程 `node_modules` 为只读目录联接，未执行 `npm install/ci/update`。公开克隆版请直接在 `原代码/` 下执行 `npm install`。

---

## §10 未决与后续会话注意事项

1. **正式版块未制作**：22 块在本基线内全部是占位骨架；S01/S05/S19 的旧 1:1 美术已在本工程内重置为骨架（原件仍归档于旧工程）。
2. **S06 虹桥**：中段 `groundYAt` 已解封，S06 重做时可在 `[120,1380]` 内画拱桥；接缝区仍必须回 840/0。
3. **全片帧率**：所有时间用秒，帧号由 fps 换算；不要按某一帧率写死资源。
4. **Outro**：默认匀速延伸 worldX 1.5·PITCH；Outro 会话若改变镜头/展墙布局，必须保持 t=165 位置与速度连续。
5. **接缝空白**：接缝区地线、坡度、缩放、速度不可被版块覆盖；接缝区只放低矮地面纹理，不放高前景。
