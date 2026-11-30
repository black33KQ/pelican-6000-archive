# F4 接口契约 · 177 秒全片占位骨架与预览/导出工具链（3:2 · 8 s）

- 契约版本：**v3.0（2026-11-25，3:2 横版 / 8 s 场 / F4-21 解封中段插槽）**
  - 前版：v1.2（2026-11-21，取消固定字框 + S01/S05/S19 文字重做）；v1.1（2026-11-18，gutter-v002）；v1.0（2026-11-17，F4 实测后写定）
- **v3.0 变更摘要（2026-11-25）**：
  1. 画幅 `1000×1000 → 1500×1000`（3:2），`PITCH 1010 → 1510`，全片 `137 s → 177.000 s / 10,620 帧`；
  2. 单场 `6 s（3 小节）→ 8 s（4 小节 16 拍）`，过框 `5+6(k−1) → 5+8(k−1)`（5..165 s）；
  3. **F4-21 解除中段死锁**：22 块只强制左右 `120` 单位接缝区 `840/0`，中段正式开放 `groundYAt`（拱桥/山坡）、`bar2SpeedFactor`、`quantizeFps`、`cameraAt`；新增中段曲线有限性 / `[200,960]` 画布安全检查；
  4. 切片 `8 s → 10 s`（8 s 场 + 前后各 1 s 过框缓冲），composition `F4-Slice-8s → F4-Slice-10s`；
  5. 22 块全部重置为干净的 `3:2 · 8s` 占位骨架（S01/S05/S19 旧 1:1 美术在本工程内删除，原件仍在旧工程归档）。
- 上位文件：`brief/task.md` > `brief/CONTRACT.md` v3.0 > `brief/CONTRACT-F2.md` v2.0 > `brief/CONTRACT-F3.md` v3.0。
- 适用范围：`src/scenes/**`、`src/main/F4Film.tsx`、`src/main/index.html` / `preview.js`、`scripts/*.mjs`、`src/kit/ink/**` 的 F5 宽幅适配。
- 回归门槛：F2 19/19、F1 40/40、F3 30/30、F4 36/36、确定性检查 0 违规、预览页无头校验 0 错误。

---

## §0 一句话

F4 把 F1 的舞台、F2 的木偶、F3 的 `f3PanelPose` 桥接，扩成 **22 个区间 / 177.000 s / 10,620 帧 @ 60 fps 的 3:2 全片骨架**：每块只是一张中性宽画板（底板 + 16 拍网格 + 标准地线 + 一枚极简居中无框中文标识 + 中性鹈鹕），外加切片渲染、21 次过框拼图、确定性校验、无头浏览器预览四套工具与实时预览页。

---

## §1 范围与非目标

| 做了 | 没做（明确留给后续） |
|---|---|
| 22 个占位模块与注册表、全片入口、Remotion 合成 | 20 个时代的任何美术、笔法、色盘、梗动画 |
| 4 个 overrides 插槽的接线与探针验证（中段已解封） | 片头/片尾正式设计（E-INTRO / E-OUTRO） |
| 切片/过框/确定性/预览四套工具 + 自动化测试 | 配乐、音效、音轨（A1–A4）；全片 MP4 |
| 预览页（播放、拖动、21 缝跳转、诊断开关） | 具体时代美术；S06 虹桥实做 |

**严禁在框架基线里提前画时代美术**。`src/scenes/kit/` 是占位工具包；时代会话**不得修改** `kit/**`，只能新增自己的文件并在自己的模块里引用。

---

## §2 场景模块接口（冻结）

每个版块一个独立目录 `src/scenes/<id>/index.js`，默认导出一个对象：

```js
{
  id: 'S01',
  slot: 1,
  titleZh: '撒哈拉岩画',
  titleEn: 'Saharan Rock Art',
  eraText: '约公元前4000年 · c.4000 BCE',
  freezeLocalT: 4.0,            // 8 s 正中间强拍
  overrides: {
    bar2SpeedFactor: 1,         // 0..2；中段（第 2–3 小节）变速
    quantizeFps: null,          // null 或 8..12
    groundYAt(localX) {},       // 中段可起伏；接缝区必须严格 840
    cameraAt(localT) {},        // {zoom, offsetX, offsetY}，接缝区权重自动归零
  },
  drawBackground(g, ctx) {},
  drawRider(g, pose, ctx) {},
  drawForeground(g, ctx) {},
}
```

- 附加字段：`indexLabel`、`eraZh`、`eraEn`、`accent`、`panelKind`、`status:'placeholder'`、`skeletonVersion`、`meta`。
- `g` 已 clip 到本画幅并 translate/scale 到版块本地坐标（**1500×1000**，`GROUND_Y=840`）；**禁止** `setTransform/resetTransform`。
- `ctx` 即 F1 §5.3 的冻结集合，v3.0 新增 `groundYAt`（本帧真正使用的地形曲线）。场景只读，全部纯函数。
- **一换一**：替换某块时只改该目录；不得 import 其他版块，不得改 `kit/**` 或 registry 语义。F4-06 / F4-29 守住边界。

### §2.1 注册表（`src/scenes/registry.js`）

- `SCENE_MODULES`：22 个模块，`index === slot`；`SCENE_TABLE = buildSceneTable({profile:'standard'})`。
- `buildSceneTable({profile})` 先合并 profile 覆盖，再跑 `validateSceneTable()`；失败直接抛错。
- **v3.0 校验语义（F4-21 新规则）**：
  - **接缝区死锁**：所有 22 块在 `[-120,120]` 与 `[1380,1620]` 逐 2 单位采样，必须 `groundY = 840`、斜率 `0`；`cameraAt` 覆盖权重 `0`；`speed === V_STD`。
  - **中段解封**：S01–S20 可在 `[120,1380]` 使用合法 `groundYAt`、`bar2SpeedFactor ∈ [0,2]`、`quantizeFps ∈ {null,8..12}`、`cameraAt`。
  - 中段安全：`groundYAt` 在 `[-120,1620]` 必须返回有限数值，且不越出画布合理范围 `[200,960]`；曲线须连续、无 NaN/Infinity。
  - 骨架模块默认平地 `840`、无覆盖；需要探针时用 `PROBE_PROFILE`。
- `PROBE_PROFILE`（只用于测试/预览诊断，不进交付成片）：S03 `f=0.4`、S07 `quantizeFps=12`、S11 中部 ±22 平滑山丘（`makeMidHill(360,1140,22)`）、S15 `{zoom:1.035, offsetX:-34, offsetY:-12}`。

### §2.2 全片 track（`src/scenes/track.js`）

- `factorsFromScenes(scenes)` 从 22 个声明里取 slot 1..20 的 `bar2SpeedFactor`，`buildFilmTrack()` 用 **F1 的 createRiderTrack()** 生成。
- **不使用** `F3_STAGE_TRACK`：`dist` 保留 F1 原点（`worldX(0)=300`），相位证据与 `reports/F1` 同口径。
- 工厂返回的 `track.factors` 必须与声明逐项相等，否则抛错。
- 骨架全部声明 `f=1`；F1 默认表里的 `arr[1]=0.0 / arr[2]=0.5` 只属于 TEST-B/TEST-C，不适用于正式版块。

---

## §3 22 个区间（177.000 s）

| slot | id | 名称 | 年代 | start–end (s) | 帧 @60（含首不含尾） | freezeLocalT |
|---:|---|---|---|---:|---:|---:|
| 0 | Intro | 序章·同一辆自行车 | 0–5 s | 0.000–5.000 | 0–299 | 2.0 |
| 1 | S01 | 撒哈拉岩画 | 约公元前 4000 | 5.000–13.000 | 300–779 | 4.0 |
| 2 | S02 | 埃及壁画 | 约公元前 1350 | 13.000–21.000 | 780–1259 | 4.0 |
| 3 | S03 | 汉画像石拓片 | 约 100 | 21.000–29.000 | 1260–1739 | 4.0 |
| 4 | S04 | 唐代白描 | 约 750 | 29.000–37.000 | 1740–2219 | 4.0 |
| 5 | S05 | 宋代山水 | 约 1000 | 37.000–45.000 | 2220–2699 | 4.0 |
| 6 | S06 | 清明上河图 | 约 1100 | 45.000–53.000 | 2700–3179 | 4.0 |
| 7 | S07 | 玛雅抄本 | 约 700 | 53.000–61.000 | 3180–3659 | 4.0 |
| 8 | S08 | 莫卧儿细密画 | 约 1600 | 61.000–69.000 | 3660–4139 | 4.0 |
| 9 | S09 | 八大山人写意 | 约 1690 | 69.000–77.000 | 4140–4619 | 4.0 |
| 10 | S10 | 爪哇皮影戏 | 约 1800 | 77.000–85.000 | 4620–5099 | 4.0 |
| 11 | S11 | 浮世绘 | 约 1830 | 85.000–93.000 | 5100–5579 | 4.0 |
| 12 | S12 | 星月夜 | 1889 | 93.000–101.000 | 5580–6059 | 4.0 |
| 13 | S13 | 新艺术运动 | 约 1900 | 101.000–109.000 | 6060–6539 | 4.0 |
| 14 | S14 | 包豪斯 | 约 1925 | 109.000–117.000 | 6540–7019 | 4.0 |
| 15 | S15 | 装饰艺术 | 约 1928 | 117.000–125.000 | 7020–7499 | 4.0 |
| 16 | S16 | 波普艺术 | 约 1965 | 125.000–133.000 | 7500–7979 | 4.0 |
| 17 | S17 | 像素艺术 | 约 1985 | 133.000–141.000 | 7980–8459 | 4.0 |
| 18 | S18 | 矢量扁平 | 约 2010 | 141.000–149.000 | 8460–8939 | 4.0 |
| 19 | S19 | 竖屏短视频 | 2020 年代 | 149.000–157.000 | 8940–9419 | 4.0 |
| 20 | S20 | AI 生成 | 2020 年代 | 157.000–165.000 | 9420–9899 | 4.0 |
| 21 | Outro | 尾声·二十份答卷 | 165–177 s | 165.000–177.000 | 9900–10619 | 6.0 |

- 总长 **177.000 s = 10,620 帧**；21 次过框 `tCross(k)=5+8(k−1)` 全部是奇数整数秒 / 整数帧。
- 每场 16 拍：`0,2,4,6` 秒四个小节强拍；`freezeLocalT=4.0` 是第 3 小节强拍（8 s 正中间）。

---

## §4 SDK 与常量

- `src/kit/constants.js`：`PANEL_WIDTH=1500`、`PANEL_HEIGHT=1000`、`GUTTER=10`、`PITCH=1510`、`GROUND_Y=840`、`SEAM_MARGIN=120`、`SCENE_DURATION=8`、`TOTAL_DURATION=177`、`V_STD=188.75`、`BASE_SCALE=0.9396`、`CAMERA_Y=500`。
- `PANEL_SIZE` 已删除；所有宽/高分别引用。F3 / F5 / 测试画框同步 `1500×1000`。
- `src/scenes/film.js`：`FILM = {id:'F4-Film-177s', 1920×1080, 60 fps, 10620 帧, 177 s}`；`SLICE = {id:'F4-Slice-10s', 600 帧, 10 s, buffer 1 s}`；`sliceWindowForSlot(slot) = [tCross(slot)−1, tCross(slot)+9]`。
- `src/main/Root.tsx`：composition `F4-Film-177s`、`F4-Slice-10s`、F1/F3 演示时长同步。

---

## §5 占位画板（`src/scenes/kit/skeleton.js`）

底板 1500×1000 单位（1 单位 ≈ 0.9396 px @1080p）：

1. **纸底**：暖纸色 + 细纤维 + 轻晕影；无框、无卡片。
2. **细网格**：25 单位辅格 / 100 单位主格；接缝区加斜线带与虚线边界。
3. **16 拍网格**：场景块 = 16 个拍列（每拍 `1500/16 = 93.75` 单位 = 标准速度 0.5 s 的位移），第 2–3 小节整段淡染并标注“梗”；Intro/Outro 用时间轴（每 0.5 s 一条），底栏注明 `TIME AXIS`。
4. **标准地线**：`y=840`，5.2 单位实线 + accent 细线；下方土色带 + 斜线填充；`0..1500` 每 20 单位刻度、每 100 标注；常驻 `GROUND_Y 840 · STANDARD` 铭牌。v3.0 地线/土色带由 `ctx.groundYAt` 逐点绘制，探针山坡时与车轮同一条曲线。
5. **居中无框标识**：`titleZh` 单行，居中 `cx=750`，字号 ≥20 单位（实测 31.9 px），无英文/年代/SLOT/图版号/大字框。
6. **背景水印**：两位版块号（如 `06`）淡灰，不抢标题。
7. **骨架页脚**：左 `F4 占位骨架 · 待时代美术替换`；右 `1500×1000 · X positions`；底 `PITCH 1510 · GUTTER 10 · SEAM_MARGIN 120 · 4 beats/bar`。

- `freezeLocalT=4.0`；Intro `2.0`；Outro `6.0`。`introCameraAt` 在 t=0 按 `INTRO_CAM_OFFSET=450` 让第 0 幅适度居中，并在 `4.2 s` C1 归零。

### §5.1 HUD（`src/scenes/hud.js`）

- 顶栏：左 `PELICAN 6000 · 177 s 占位骨架 / PLACEHOLDER SKELETON · F4`；右 `1920×1080 · 60 fps · 10620 frames · 177.000 s` + `t x / 177.000 s`；底部 3 px 金色进度条。
- 底栏：左 `t … s · frame nnnnn/10620 · 60 fps`（静止帧显示 `STILL`），骑手离开本画幅时追加 `RIDER OFF PLATE`；中 `slot · id 中文名 · section · localT · bar · beat ★`；右 `worldX · v · pedal · camX · zoom · →下一缝`。
- **片尾占位卡**：画幅覆盖率 <30% 时 C1 淡入；内容为交付事实（177.000 s / 10,620 帧 / 22 版块 / 21 缝、骑手约 173.5 s 骑出最后一格、最后一格约 175.4 s 离开画面）。它是交付诊断卡，不是片尾美术。

---

## §6 四套工具

### §6.1 切片渲染（`scripts/render-slice.mjs`）

- `--scene S06`：窗口 `[tCross−1, tCross+9]` = `10.000 s / 600 帧`；输出 `S06-10s-60fps-v001.mp4` + 9 宫格 + cross-in/out + keyframe。
- `--scene S11 --profile probe --out-dir output/previews/F4-probe --report-dir reports/F4-probe`：10 s 探针，验证中段山坡 `groundYAt` 与车轮贴合、左右接缝归位。
- `--steps` 可只跑 `stills,sheets`；`--version` 控制文件名；ffprobe 校验 H.264 / 1920×1080 / 60 fps / 600 帧 / yuv420p / BT.709 / 无音轨 / 全解码非黑。

### §6.2 21 缝总览（`scripts/render-crossings.mjs`）

- 输出 `output/previews/F4/F4-all-21-crossings.png`（21 缝缩略总览）与 `-detail.png`（逐缝详图）；`crossings/seam-XX-tYYY.png` 21 张全尺寸缝帧；报告 `reports/F4/render-crossings.json`。
- 每缝检查 `meanLuma>40`、`seamScreenX` 在屏内、两侧 `localX 1505/−5`、`ground 840/0`。

### §6.3 确定性（`scripts/check-determinism.mjs`）

- 固定帧 `[0,69,300,780,920,1571,1652,2083,4140,6369,6659,6990,9303,9660,10597,10619]` × 3 遍（升序 / 乱序 / 重复），16 帧哈希全一致；静态扫描 `src/scenes/**` 29 文件，0 违规。
- 报告 `reports/F4/determinism.json`：`staticScan.pass = true`、`renderProbe.pass = true`、`renderProbe.mismatches = 0`、`summary.probeFrames = 16`。

### §6.4 预览页（`scripts/check-preview.mjs`）

- 无头 Chromium 加载 `177 s` 预览页，检查 `[0,5,29,69,117,165,171,177]` 8 个时刻；拖动、21 缝跳转、probe 开关、键盘、单帧步进共 10 项交互。
- 与 Remotion 同帧逐像素一致：帧 `[300,4140]` / t `[5,69]`；UI 截图 `[0,69,177]`；0 错误。

---

## §7 验收与证据

| 编号 | 要求 | 证据 |
|---|---|---|
| F4-03 | 22 块各一个可读中文时代标识（≥20 单位），无英文/年代/SLOT/图版号/大字框 | `reports/F4/f4-test-results.json` |
| F4-06 | 22 块如实声明 placeholder，0 跨场景 import | 同上 |
| F4-21 | 接缝区死锁 + 中段地形/变速/量化/镜头解封 | 同上 |
| F4-25 | S11 山丘被舞台读取、双轮贴合、接缝 840/0 | 同上 |
| F4-32/33/34 | S01 自测切片、2 缝自测、确定性工具全绿 | `reports/F4/f4-test-results.json` |
| F4-35 | S06 10 s + S11 probe 10 s + 21 缝总览，ffprobe/尺寸 | `reports/F4/render-slice-S06.json`、`reports/F4-probe/render-slice-S11.json`、`reports/F4/render-crossings.json` |
| F4-36 | 预览页 8 检查点 / 10 交互 / 2 像素一致 / 0 错误 | `reports/F4/preview-check.json` |
| F5 | 水墨工具包 1500×1000 宽幅适配无回归 | `reports/F5/ink-check.json` |

**exit 0 / 文件存在不算验收**；技术数值与画面判断必须分开写，画面检查不得用数值代替。

---

## §8 未决与后续会话注意事项

1. **S06 虹桥**：中段已解封，S06 重做时可在 `[120,1380]` 内画拱桥；接缝区仍必须回 840/0。`groundYAt` 必须连续有限、不越 `[200,960]`。
2. **已有 6 场适配**：旧 1:1 / 6 s 美术不得直接复制；必须按 1500×1000 重排，标题仍遵守 F4-03（无框居中中文名）。
3. **全片 MP4**：本基线不渲染整片；只出代表切片与 21 缝证据。
4. **字体**：占位板用系统字体；正式时代美术的字体必须 OFL/可再分发并登记。
5. **接缝区**：只放低矮地面纹理，不放高前景；地线、坡度、缩放、速度不可被版块覆盖。
