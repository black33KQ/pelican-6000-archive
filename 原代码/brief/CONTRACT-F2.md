# F2 接口契约 · 鹈鹕自行车木偶（PelicanPose v2）

- 契约版本：**v2.0（2026-11-15，F2 实测后冻结）**
- 状态：F2 已交付；本契约是 `src/rig/` 对后续 S01–S20 / F3 / F4 的**唯一** Rig 接口说明。
- 上位文件：`brief/task.md`（派发单）> `brief/CONTRACT.md` v1.1（F1 冻结的舞台/时间轴契约）> 本文件。
- 本文件**不修改** F1 的任何字段或行为：`PelicanPose` §6.2 草案的字段名、含义、`toPanelPose()` 语义全部保留；F2 只**增补**可选字段并给出实现。
- 变更记录：

| 版本 | 日期 | 变更 |
|---|---|---|
| v2.0 | 2026-11-15 | 确认并实现 `solvePose()`/`drawNeutralRider()`；`PelicanPose` 升到 v2：保留全部冻结字段，新增颈/喙/喉囊/羽冠/尾羽/蹼足/链条/踏板平台等可选字段；新增 `transformPose()`（全字段映射）与 `RIG_LAYERS` 分层接口；记录轮半径差异与"坡度只施加一次"规则 |

---

## §1 输入：RiderState（来自 F1，未改动）

```js
// src/world/riderTrack.js riderStateAt(t) 的输出，F2 全部接受
{t, worldX, speed, speedRatio, dist, pedalPhase, wheelAngle, crankAngle, groundY, slopeAngle, localX}
```

- F2 **只使用** `dist` 与 `pedalPhase`（其余作为 `meta` 透传）。
- `pedalPhase` = 圈数（`dist / (PITCH/6)`，1 秒 1 圈）；`crankAngle = 2π·pedalPhase` 由 F2 自己算。
- **`wheelAngle` 传入值被忽略**：F2 的轮半径是 60（不是 F1 占位骑手的 38），转角由 `dist / 60` 求得，保证"不打滑"。见 §4.4。
- 允许最小输入 `{dist, pedalPhase}`；缺省值见 `normalizeRiderState()`。

## §2 输出：PelicanPose v2

```js
{
  version: 2,
  rigId: 'pelican-bike-v2',
  origin: {x: 0, y: 0},      // rig 本地恒为 (0,0)；transformPose 后 = (localX, groundY)
  scale: 1,
  slopeAngle: 0,             // solvePose 恒输出 0；transformPose 写入实际坡度
  bike: {...}, pelican: {...}, meta: {...}
}
```

### §2.1 bike（冻结字段 + 扩展）

| 字段 | 类型 | 说明 |
|---|---|---|
| `rearWheel` | `{x,y,r,angle}` | 后轮心 = `(-92,-60)`，`r=60`，`angle=mod(dist/60, 2π)` |
| `frontWheel` | `{x,y,r,angle}` | 前轮心 = `(92,-60)`，角度同上 |
| `crank` | `{x,y,r,angle}` | 五通 `(-22,-52)`，`r=30`，`angle=mod(2π·pedalPhase, 2π)` |
| `pedalNear` / `pedalFar` | `{x,y}` | 踏板轴心；远侧严格 `θ+π` |
| `seat` | `{x,y}` | 座面参考点 |
| `handlebarGrip` | `{x,y}` | **近侧翼合拢点**（把立延长线上的握把位） |
| `frameLines` | `[{x1,y1,x2,y2,kind}]` | kind ∈ chainStay/seatStay/seatTube/downTube/topTube/headTube/fork/stem/seatPost/chainTop/chainBottom |
| `rearHub,frontHub,bottomBracket,headTube,seatCluster,headTubeTop,stemClamp,barApex,gripFar,gripEnd` | `{x,y}` | 扩展锚点 |
| `chainring`/`cog` | `{x,y,r,teeth,angle}` | 22T / 9T |
| `chain` | `{points,top,bottom}` | 真实外公切线 + 包角弧 |
| `pedalPlatformNear/Far` | `{x,y,angle,halfLen,thickness,topA,topB}` | 平台**保持水平**；`topA/topB` = 顶面两端点 |
| `crankArmNear/Far` | `{a,b}` | 曲柄端点 |
| `tubes` | `[{a,b,kind,w}]` | 带线宽的管件（绘制用） |
| `barPath,forkPath,seatPath,saddleRear,saddleNose,saddleTop` | 点/点列 | 造型路径 |
| `wheelbase,wheelRadius,crankRadius,tireRadius,rimRadius,tyreWidth,spokeCount,tubeWidth` | 数 | 尺寸参数（长度，随 scale 缩放） |
| `meta` | 对象 | `{wheelAngle,crankAngle,pedalNearAngle,pedalFarAngle,dist}`，不参与变换 |

### §2.2 pelican（冻结字段 + 扩展）

| 字段 | 类型 | 说明 |
|---|---|---|
| `hip` | 点 | 腿根/躯干根 `(-38,-180)`（含起伏偏移） |
| `torso` | `{x,y,angle,width,height}` | 冻结字段：hip→shoulder 的中点/轴角/厚/长 |
| `shoulder` | 点 | 躯干轴末端 |
| `neck` | 点 | 颈中段（F1 草案允许 null；F2 恒给出） |
| `head` | `{x,y,r,angle}` | 头心、半径 23、朝向 |
| `beak` | `{x,y,length,angle}` | **上喙基**、长 76、角（屏幕系，正=向下） |
| `pouch` | `{x,y,rx,ry,angle}` | 喉囊最深点与包围椭圆 |
| `legNear/legFar` | `{hip,knee,ankle,heel,toe}` | 两段 IK；`ankle` = 踏板轴 + `(-5,-11)` |
| `wingNear/wingFar` | `{shoulder,elbow,wrist,grip}` | 两段 IK；`grip` 与 `bike.handlebarGrip` 重合 |
| `body` | `{outline,smooth,backLine,featherRows,scapulars,pitch}` | 躯干轮廓（14 锚点）、平滑采样、背线、3 排覆羽、肩羽 |
| `neckDetail` | `{from,to,ctrl1,ctrl2,path,widths,coverts}` | S 颈三次贝塞尔 + 变宽带（21 点/宽度） |
| `headDetail` | `{outline,smooth,eye,occiput}` | 头轮廓、眼、枕点 |
| `beakDetail` | `{tip,hookTip,center,ridge,gape,topOutline,pouch}` | 上喙轮廓/脊线/啮合线；`pouch.outline/throat/inner` 为囊体 |
| `crest` | `{root,plumes:[{base,ctrl,tip,width,angle}]}` | 4 枚羽冠 |
| `tail` | `{root,feathers:[...]}` | 5 枚尾羽 |
| `wingNear/wingFar` 扩展 | `outline,primaries,gripFeathers,coverts,leading,trailing` | 翼形轮廓、初级飞羽、握把羽、覆羽、前后缘 |
| `leg*` 扩展 | `foot:{heel,ball,toeA,toeB,toeC,ankleBase,clawA,clawB,clawC,outline,soleRear,soleFront,pedal}`、`kneeAngle,reach` | 蹼足轮廓与贴踏板信息 |
| `motion` | 对象 | 次级运动分量（诊断/风格可用，不参与变换） |

### §2.3 字段种类登记（transformPose 用）

每个数值字段都必须能按 `src/rig/transform.js` 的 `KEY_KINDS` 分类，否则 `transformPose()` **抛错**（新字段不会被静默漏变换）。当前种类：

- `len`（× scale）：`r, rx, ry, width, widths, length, halfLen, thickness, radius, clawLen, offset, scale, wheelbase, wheelRadius, crankRadius, tireRadius, rimRadius, tyreWidth, w, height, main, rear, fork, stem, bar, chain, head`
- `ang`（+ slopeAngle）：`angle, angles, pitch`
- `slope`（直接写入）：`slopeAngle`
- `raw`（原样）：`version, dist, pedalPhase, wheelAngle, crankAngle, t, worldX, speed, speedRatio, groundY, localX, panelIndex, teeth, spokeCount, rigId, reach, kneeAngle, motion.*`

---

## §3 `solvePose(riderState)` 语义（`src/rig/pose.js`）

- **纯函数**：仅依赖入参；无时间、无随机、无 DOM、无跨帧状态（`scripts/test-rig.mjs` T12 静态扫描 + T09 乱序/重复一致）。
- **每秒 1 圈**：`pedalPhase` 增加 1，除轮/飞轮绝对转角外，**整具姿态逐字段完全复现**（T02，1e-13）。
- **半圈对称**：`legFar(p) ≡ legNear(p+0.5)`，`pedalFar(p) ≡ pedalNear(p+0.5)`（T03，1e-13）。
- **骨长恒定**：大腿 86、小腿 84、翅上臂 46、翅前臂 44 全程不变（T04）；IK 死点由 `twoBoneIK` 的 `eps` 夹紧，膝内角 62.6°–121.6°（T05/T06）。
- **无坡度**：`solvePose` 不读 `slopeAngle/groundY/localX`（只透传到 `meta`），坡度只在 `transformPose` 施加一次（T10）。
- **角度归一到一圈**（`mod(·,2π)`）使姿态严格周期；曲线是否闭合由该归一化保证。

## §4 变换：`transformPose(pose, {localX, groundY, slopeAngle, scale})`

- 与 F1 `toPanelPose()` **在所有冻结字段上逐位一致**（T11，误差 0）。
- 额外字段（颈带、囊体、尾羽、蹼足、翼形……）按 §2.3 规则映射：点旋转+缩放+平移，长度 ×scale，角度 +slope。
- 输入不被修改，返回新对象；所有点必须有限（T11/T15）。
- 兼容包装：`src/rig/index.js` 同时导出 `toPanelPose`（F1）与 `transformPose`（F2）。

### §4.1 双轮接地拟合（F2 场景桥）

F1 `ctx` 只给参考点处的坡度。曲线地形上单点切线会让另一只轮离地，因此 `src/rig/f1Scene.js` 的 `groundFit(ctx, scene)` 在场景提供 `overrides.groundYAt` 时，用**两接地点割线**求 `slopeAngle` 与 `groundY`：

```
half = wheelbase/2
y1 = groundYAt(localX - half), y2 = groundYAt(localX + half)
slopeAngle = atan2(y2 - y1, 2*half); groundY = (y1 + y2)/2
```

接缝区（`localX≤120 / ≥880`）地线为常数，割线退化为 0 坡度，因此跨缝两侧仍严格一致（T15 复算：跨缝关节点世界坐标差 0）。实测 F1 山丘面板两轮贴合误差 ≤ 0.10 单位（T08）。

---

## §5 绘制：`drawNeutralRider(g, pose, options)`（`src/rig/draw/neutral.js`）

```js
drawNeutralRider(g, panelPose, {
  palette,       // 可只给部分键，自动与 PALETTE 合并（T18）
  farPalette,    // 远侧色盘（默认 FAR_PALETTE：降饱和+压暗，不降透明度）
  inkScale,      // 线宽整体系数
  only, skip,    // 按图层名绘制/跳过
});
drawRigLayer(g, panelPose, 'body', opts);   // 单层重绘，供时代画风接管
RIG_LAYERS = ['farWing','farLeg','farCrank','wheels','frame','nearCrank','nearLeg','tail','body','neck','neckCoverts','head','bill','nearWing']
```

- **只消费 pose**，不读 `ctx`、不读时间、不写状态（T13：干净版 0 个文本操作；不 import 诊断模块）。
- 诊断层独立：`src/rig/draw/diagnostics.js` 的 `drawRigDiagnostics(g, pose, opts)`（关节点、骨链、曲柄圆、接地/贴踏标记、HUD 数值）。干净展示与诊断**不得**混用同一次调用。
- 时代画风建议：先读 `pose.pelican/wing/leg` 关节与轮廓，再按本时代语言重画；**不要**只给 `drawNeutralRider` 换色（`01-总规格` §5 明确禁止）。

---

## §6 与 F1 舞台接入（F3/F4 照此调用）

```js
import {makePelicanScene, PELICAN_PANELS} from '../rig/f1Scene.js';

const scene = makePelicanScene(baseScene);  // 保留原背景/前景/地线/镜头，只换 drawRider
renderStage(g, t, {scenes: PELICAN_PANELS});
```

- `makePelicanScene(baseScene)` 内部：`pelicanPanelPose(ctx, baseScene)` → `transformPose` → `drawNeutralRider`。F1 的 `stageRenderer`、`riderTrack`、`timeline` **一行未改**。
- 正式版块（S01–S20）可继续用这个桥，也可以在自己的 `drawRider` 里直接调用 `transformPose(solvePose(...))`。
- 若 F4 想给 `stageRenderer` 加 `options.solvePose` 钩子，属**非破坏性扩展**，需在 F4 契约中记录；F2 不擅自修改 F1 文件。

---

## §7 F2 验收证据（本契约的一部分）

| 编号 | 要求 | 证据 |
|---|---|---|
| B1 | `solvePose` 纯函数、周期、半圈对称、骨长稳定、无奇异 | `reports/F2/rig-test-results.json` T02/T02b/T03/T04/T05/T06 |
| B2 | 蹼足贴踏板、双轮接地（含坡道） | T07/T08（贴踏板 ≤0.5 单位；山丘 ≤0.10 单位） |
| B3 | 确定性、乱序一致、入参不被修改 | T09 + `render-report.json` 的 `stillDeterminism` |
| B4 | 坡度只施加一次、与 F1 `toPanelPose` 逐位一致 | T10/T11 |
| B5 | 禁用 API 扫描、诊断层与干净版分离 | T12/T13 |
| B6 | F1 舞台回归未受影响 | T16（F1 自带 40/40）+ `F2-f1-stage-*.png` |
| B7 | 16 相位接触表（干净 + 关节点） | `output/previews/F2/F2-rig-16phases-clean-v001.png` / `-joints-` |
| B8 | 4 主相位特写 | `F2-phase-{up,front,down,back}-closeup-v001.png` + `F2-phase-legs-grid-2x2-v001.png` |
| B9 | 6 s 常速 + 0.25× 慢放 | `F2-rig-ride-60fps-v001.mp4` / `F2-rig-ride-slowmo-0p25x-60fps-v001.mp4` |
| B10 | 与 F1 舞台（含坡道/跨缝）接入 | `F2-f1-stage-hill-t08.00-v001.png`、`F2-f1-stage-seam-t11.00-v001.png` |

## §8 未决 / 给后续会话

1. **骑手尺度**：F2 木偶比 F1 占位骑手大约 30%（轮距 184 vs 170，轮半径 60 vs 38）。F1 已验收的 TEST-A/B/C 仍画自己的占位骑手，不受影响；S01–S20 请用 F2 木偶。
2. **轮半径**：`kit/constants.R_WHEEL=38` 属占位骑手；F2 用 `bike.wheelRadius=60` 并由 `dist` 推导转角。不要给 F2 传 F1 的 `wheelAngle`。
3. **坡道姿态**：整套木偶随坡度旋转（F1 §6.3 冻结语义）；踏板平台随车体倾斜，而非保持重力水平。若后续要做"骑手上身保持竖直"，应作为新的可选变换参数，不得改 `transformPose` 默认行为。
4. **羽毛/材质**：中性画法只提供一层基础语言；20 个时代各自重画，禁止只换色。
5. **F3 三画幅**：直接用 `PELICAN_PANELS` 即可得到"F1 舞台 + F2 木偶"；跨缝左右半身已在 T15 验证世界坐标一致。
