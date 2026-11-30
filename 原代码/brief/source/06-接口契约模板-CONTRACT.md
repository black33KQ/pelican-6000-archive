# 共用接口契约模板（`brief/CONTRACT.md` 基准）

> **用途与档位说明**：
> 因为新工序把全片拆成多个独立会话（舞台 F1、木偶 F2、水墨包 F5、20 个版块 S01–S20、配乐 A1–A4），如果各会话各自发明坐标系或函数名，拼装时就会报错或错位。
> - **【必须】（职责底线）**：全局共用一套单调递增的骑手世界坐标 `worldX(t)`、按画框裁切并分块绘制（实现“左旧右新”跨框拼接）、通用木偶向各版块输出关节点 `pose`、边缘接缝区归位、纯函数确定性。
> - **【推荐】（参考签名与数值）**：本文给出的常量数值（如 `1000×1000`、`GUTTER=60`、`GROUND_Y=840`）和具体字段/函数名均为**推荐基准**。由阶段 0 的 **F1 与 F2 会话**在此基础上敲定并写入项目 `brief/CONTRACT.md` 冻结；一旦冻结，后续会话统一按 `brief/CONTRACT.md` 调用。

---

## §1 全局空间与时间常量（推荐基准值，由 F1 冻结）

| 常量名 | 推荐基准值 | 含义与作用 |
|---|---|---|
| `PANEL_SIZE` | `1000` | 每个版块本地画布宽高（推荐正方形 `1000×1000`，左上角 `(0,0)`，`x` 向右，`y` 向下） |
| `GUTTER` | `60`（推荐 40–80） | 相邻两个版块画框之间的缝宽 |
| `PITCH` | `PANEL_SIZE + GUTTER`（如 `1060`） | 相邻两幅画左边缘的世界坐标间距；即骑手每 6 秒走完的水平世界距离 |
| `GROUND_Y` | `840`（推荐 800–880） | **标准地线高度**：每个版块在左右边缘接缝区的路面高度对齐到此值 |
| `SEAM_MARGIN` | `120`（约占画幅宽 10%–12%） | 版块左右两侧的“接缝归位区”宽度。在此区域内：地线高度 = `GROUND_Y`、骑手缩放 = `1.0`、骑手速度 = 标准速度 |
| `BPM` | `120` | 【必须】1 拍 = `0.5s`，1 小节 = 4 拍 = `2.0s` |
| `SCENE_DURATION` | `6.0` | 【必须】每个版块占 3 小节 = `6.0s` |
| `TOTAL_DURATION` | `137.0` | 【必须】Intro `5.0s` + 20 版块 × `6.0s` + Outro `12.0s` = `137.0s` |

---

## §2 节拍与时间轴模块（`src/beat/timeline.js`）

由 **F1** 实现，向全工程提供纯函数查询。以下为推荐返回结构：

```js
/**
 * 根据全局时间 t（秒，0 <= t <= 137）返回当前时间切片信息
 * @param {number} t
 * @returns {TimelineState}
 */
export function getTimelineState(t)
```

推荐 `TimelineState` 字段：
- `t`: 当前全局秒数
- `beat`: 全局拍号（从 0 起算，`beat = t / 0.5`）
- `bar`: 全局小节号（`t < 1.0` 为弱起 `0`，`t >= 1.0` 时 `bar = Math.floor((t - 1.0) / 2.0) + 1`）
- `beatInBar`: 小节内拍位（`1.0 <= beatInBar < 5.0`，等于 `1.0` 时为**强拍**）
- `isDownbeat`: 是否处于强拍窗口
- `downbeatPulse`: 强拍脉冲系数 `0.0 ~ 1.0`（在奇数秒强拍处达到峰值 `1.0`，供过框微推镜或版块踩点动画按需读取）
- `activeSection`: `'intro' | 'S01' .. 'S20' | 'outro'`
- `sceneIndex`: 当前主版块序号（Intro 为 `0`，S01..S20 为 `1..20`，Outro 为 `21`）
- `localT`: 当前主版块的局部秒数（`0.0 <= localT < 6.0`）
- `localBar`: 当前版块内第几小节（`1 | 2 | 3`）

---

## §3 骑手运动与参数化木偶接口（`src/rig/`）

由 **F2** 实现。核心职责是**把“算关节位置（运动与踩踏）”和“怎么画出来（各时代画风）”拆开**，让 20 个版块不用各自重算三角函数。

### 推荐姿势求解函数 `solvePose(riderState)`

```js
/**
 * 纯函数：根据骑手状态算出鹈鹕与自行车的关节点（局部坐标，以两轮接地中点为原点 (0,0)）
 * @param {RiderState} riderState - 含 travelDist、speed、pedalPhase（0~1）、slopeAngle、poseOverride
 * @returns {PelicanPose}
 */
export function solvePose(riderState)
```

推荐 `PelicanPose` 包含以下关节点（由 F2 在 `brief/CONTRACT.md` 中定稿）：
1. **参考原点**：`(0, 0)` 为前后轮接地点的中点（当骑手置于 `(localX, groundY)` 时，两轮正好压在 `groundY` 上）。
2. **自行车关键点**：
   - `rearWheel`, `frontWheel`: `{ x, y, r, angle }`（前后轮中心、半径、当前旋转角）
   - `crank`: `{ x, y, r, angle }`（牙盘中心、曲柄长、旋转角）
   - `pedalFar`, `pedalNear`: `{ x, y }`（远近踏板位置，相位差 `π`）
   - `seat`: `{ x, y }`（车座）
   - `handlebarGrip`: `{ x, y }`（车把握持点）
   - `frameLines`: 车架管线段集合
3. **鹈鹕身体关键点**：
   - `hip`: `{ x, y }`（髋部）
   - `legFar`, `legNear`: `{ hip, knee, ankle, heel, toe }`（远近双腿关节链与蹼足点）
   - `torso`: `{ x, y, angle, width, height }`（躯干中心与倾角）
   - `wingNear`, `wingFar`: `{ shoulder, elbow, wrist, grip }`（翅膀扶车把关节链）
   - `neck`, `head`, `beak`, `pouch`: 颈部、头部、眼睛、长喙、大喉囊控制点
4. **辅助坐标转换**：
   - `toPanelPose(pose, localX, groundY, scale)`: 将局部 `pose` 平移/缩放到当前版块画布坐标。

---

## §4 单个版块模块标准接口（`src/scenes/Sxx-*/index.js`）

每个版块会话（`S01`～`S20`）导出一个模块对象，只操作传入的画布 `g` 和只读上下文 `ctx`（以下为推荐结构）：

```js
export default {
  id: 'S01',                        // 版块编号 'S01' .. 'S20'
  titleZh: '撒哈拉岩画',             // 画面内展示的简短中文主题名
  titleEn: 'Saharan Rock Art',      // 仅供索引/元数据，不要求画在画面上
  eraText: '约公元前4000年',         // 仅供元数据或极简年代参考，不要求堆在画面上
  freezeLocalT: 2.8,                // 供片尾展墙定格展示的本块代表时刻（0~6 秒之间）

  /**
   * 版块可选开关（不填则全部使用默认标准值）
   */
  overrides: {
    // 版块中部速度倍率（如放慢/定格）：框架会自动在进出框前平滑补回距离，保证 localT=6.0s 准时过框
    bar2SpeedFactor: 1.0,

    // 内部画面抽帧量化（如皮影戏、8-bit、旧聊天窗动图可设为 8~12，其余为 null；只量化内部动画，不量化世界位置和镜头）
    quantizeFps: null,

    // 版块中部自定义地面高度函数（在左右接缝区 localX <= SEAM_MARGIN 或 >= PANEL_SIZE - SEAM_MARGIN 时必须回到 GROUND_Y）
    groundYAt(localX) { return 840; },

    // 版块中部镜头推拉（如宋代山水推近），进出接缝区时必须回到 { zoom: 1, offsetX: 0, offsetY: 0 }
    cameraAt(localT) { return { zoom: 1.0, offsetX: 0, offsetY: 0 }; }
  },

  /**
   * 1. 绘制背景层、远景、中景、路面、后景配角与巧妙融入场景的简短时代文字（不设固定独立大字框）
   */
  drawBackground(g, ctx) {},

  /**
   * 2. 用本版块的艺术风格绘制鹈鹕与自行车（根据传入的 pose 关节点重绘，禁止直接调默认木偶只换颜色）
   */
  drawRider(g, pose, ctx) {},

  /**
   * 3. 绘制前景遮挡物、前景特效或界面装饰（在骑手前方）
   */
  drawForeground(g, ctx) {}
};
```

### 这套分层接口对小模型的好处
1. **版块无需自己写过框切分**：舞台渲染器在调用各版块前，先对画幅矩形做 `clip()`，并把全局骑手位置换算成该版块的 `riderLocalX`。当骑手跨过画框时，左右两块画布各自画出自己框内的那半截鹈鹕，天然形成“左半边旧画风、右半边新画风”的切分效果。
2. **版块无需自己算变速补偿**：需要放慢或定格的版块只需设置 `bar2SpeedFactor`，舞台统一保证 `localT = 6.0s` 准时以标准速度过框。
3. **自带固定种子随机数 `ctx.prng()`**：避免误用 `Math.random()` 造成闪烁。
