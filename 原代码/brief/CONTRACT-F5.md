# CONTRACT-F5 · 共用水墨渲染工具包（Ink Kit v1.1.0 · 3:2 宽幅）

- 项目：`20261124-doubaowork-baseline-3x2-8s`（继承 `20261118-dsh-dsf-f5` 的工具包）
- 适用：S03 汉画像石拓片 / S04 唐代白描 / S05 宋代山水 / S06 清明上河图 / S09 八大山人写意，以及后续任何需要“水墨基调”的段落
- 上位契约：`brief/CONTRACT.md`（F1）§5 场景模块接口、§9 Canvas 2D 约束；`brief/CONTRACT-F4.md`（F4）§2 PelicanPose 容错
- 本文件锁的是**工具包的对外契约**：能拿到什么、保证什么、代价多少、怎么用不会翻车。改工具包必须同时改本文件的 §12。
- **v1.1.0 变更（2026-11-25）**：`paperSpec()` 默认尺寸由 `1000×1000` 改为 `PANEL_WIDTH×PANEL_HEIGHT = 1500×1000`；新增 `drawInkWidePanel` / `drawInkWideSheet`（五格样张的宽幅装裱入口，1500×1000 单幅 / 3000×3000 五格 + 图例）；旧 `drawInkSheet` 的 1920×1080 五格展示构图保留，作为回归基线。`scripts/check-ink.mjs` 6 项自检全绿。

---

## 1. 目标与非目标

**目标**：把“水墨”从“每个段落各自调 canvas 发光/模糊滤镜”变成一套**可复用、可测、确定性**的绘制原语，让 S03/S04/S05/S06/S09 五个时代共享同一套笔法，同时保持各自可辨识。

**非目标**（F5 不做，明确移交下游）：
- 不做任何 `src/scenes/**` 场景、不做音乐、不做 S03–S09 的成片；
- 不做字体排版系统（只提供 `columnLabel` / `cartouche` 两个题签原语，排版由段落负责）；
- 不做图像素材的“水墨化滤镜”（禁止把位图滤镜当水墨，见 §3.4）；
- 不引入任何 npm 依赖（只用 Canvas 2D + 现有 F1 PRNG）。

---

## 2. 模块地图

`src/kit/ink/` 共 12 个文件，全部 ES module、无副作用、import 时不触碰 DOM：

| 文件 | 职责 | 关键导出 |
|---|---|---|
| `prng.js` | 确定性随机（复用 F1） | `inkRng`, `hashUnit`, `hashSigned`, `noise1`, `noise2`, `fbm2`, `jitter` |
| `palette.js` | 五阶墨 + 矿物色 + 纸色 | `INK_FIVE`, `INK_ORDER`, `MINERAL`, `ink()`, `parseColor`, `withAlpha`, `mixHex`, `luma` |
| `geometry.js` | 曲线/多边形工具 | `catmullRom`, `resample`, `offsetPolyline`, `ribbonPath`, `blobPoints`, `pointInPoly`, `taperProfile` |
| `brush.js` | 毛笔笔画 | `stroke`（压力/速度锥度 + 飞白 + 湿晕）, `contour`, `dot`, `hatch`, `waveLines` |
| `wash.js` | 墨/色渲染 | `washBlob`（`mode:'hard'` 泼墨）, `washPoly`, `wetBloom`, `mist`, `gradientWash`, `softFill` |
| `cun.js` | 皴法 | `rainDropCun`(雨点), `axeCutCun`(斧劈), `hempCun`(披麻), `cun`, `rockOutline`, `mossOnRidge` |
| `paper.js` | 纸/绢/拓片底 | `paperSpec`（默认 1500×1000）, `paperOps`, `drawPaper`, `createPaperCache`, `clearPaperCaches`, `paperCacheStats` |
| `seal.js` | 印章/题签 | `seal`（朱文/白文）, `sealSupports`, `columnLabel`, `cartouche` |
| `rubbing.js` | 拓片拓印 | `reliefStroke`, `reliefFill`, `reliefHatch`, `flaking`, `pitting`, `chiselMarks`, `cloudScroll` |
| `pelican.js` | PelicanPose → 五种水墨重绘 | `drawInkPelican`, `drawInkRider`, `readRig`, `INK_PELICAN_STYLES` |
| `showcase.js` | 五格样张（参考构图 / 宽幅装裱） | `drawInkPanel`, `drawInkSheet`, `drawInkCloseup`, `drawInkWidePanel`, `drawInkWideSheet`, `panelAnchors`, `INK_PANEL_STYLES`, `WIDE_PANEL_W/H` |
| `index.js` | 桶文件 + 版本 | `KIT_NAME`, `KIT_VERSION`, `KIT_CAPABILITIES` |

---

## 3. 确定性契约（【必须】条款）

### 3.1 规则
同一 `(参数, seed)` ⇒ 同一绘制指令流 ⇒ 同一像素。**在任何调用顺序、任何帧率、任何缓存状态下都成立**。

### 3.2 禁止
```
Math.random() / Date.now() / new Date() / performance.now() / frameCount
requestAnimationFrame / setTimeout / setInterval / window.* / document.* / localStorage / navigator.*
模块级可变计数（“第几次调用”决定形状）
```
工具包内**零使用**，由 `scripts/test-ink.mjs` 的 `A2.no-host-api` 静态扫描（先剥离注释与字符串再匹配，避免把文案里的 “no Math.random” 误判）。

### 3.3 随机
一切随机经由 `makePrng(seed + ':' + branch)` 或 `hashUnit(seed, i, salt)`。
- **不依赖调用次序**：每个子部件用自己的 branch seed，画 A 不会改变 B。
- 新增部件必须新增 branch seed，禁止共享同一 `random()` 序列。

### 3.4 位图禁令
不允许把照片/截图/渲染帧当作水墨素材贴上去再“调色”。五格样张与五式鹈鹕**全部**是几何 + 笔触实时绘制；`readRig()` 只读取 PelicanPose 的几何，不读取任何像素。

### 3.5 缓存不改变像素
`paperOps`/`paperBitmap` 是**纯 memo**：冷帧（首次）与热帧（命中缓存）必须逐像素一致，由 `B5.paper-memo` 与 `C1/C2` 双重验证。

---

## 4. 离屏缓存契约（【必须】条款）

纸/绢/拓片底是**每段落固定不变**的高成本层，必须缓存：

| API | 说明 |
|---|---|
| `paperSpec(kind, {width, height, seed, tone, grain})` | 生成确定性 spec；`kind ∈ {shengXuan 生宣, shuXuan 熟宣, guJuan 古绢, wuJinTuo 乌金拓, chanYiTuo 蝉翼拓}` |
| `paperKey(spec)` | 纯字符串键（用于段落自己的 Map 缓存） |
| `paperOps(spec)` | 确定性显示列表（memo，不依赖 canvas） |
| `drawPaper(g, spec, {x,y,w,h})` | 有 OffscreenCanvas 时 **blit 缓存位图**，否则重放 ops；两条路径像素一致 |
| `createPaperCache(kind, overrides)` | 段落级便捷封装 |
| `clearPaperCaches()` / `paperCacheStats()` | 测试/诊断；LRU 上限 14 条，防显存泄漏 |
| `setCanvasFactory(fn)` | 宿主自备离屏画布工厂（Remotion 无 OffscreenCanvas 时用） |

**约束**：一个段落最多 1–3 个 paperSpec（每个都按像素面积付一次光栅化成本）。**禁止**每帧新建 spec（例如把帧号塞进 seed）。

实测（1920×1080，Chromium 157）：
- 冷启动光栅化 `drawPaper` ≈ **139–234 ms**（只发生一次/spec）；
- 命中缓存 blit ≈ **1.6–2.8 ms**。

---

## 5. 能力清单（【推荐】六项 → 落地 API）

### ① 纸/绢底
`paperSpec` + `drawPaper`。生宣=纤维 + 洇晕，熟宣=平滑 + 仿古调，古绢=经纬 + 温润，乌金拓=黑底 + 擦痕，蝉翼拓=薄墨。

### ② 五阶墨 + 淡彩
`INK_FIVE`：焦 `#0A0807` / 浓 `#17120F` / 重 `#2E251D` / 淡 `#6B5C4A` / 清 `#A89A85`（亮度严格单调，`A5.palette` 断言）。
`MINERAL`：赭石 `#A85C33` / 花青 `#2F5D6B` / 藤黄 `#D2A02A` / 朱砂 `#B23327` / 石绿 `#4E7A63` / 石青 `#3E5F7A` / 胭脂 `#9C3457` / 白粉 `#F6F1E6` / 泥金 `#C8A24A` / 螺青 `#33465C`。
`ink(level, alpha)` 取五阶墨，`withAlpha`/`fade`/`mixHex` 做透明与调和。

### ③ 笔法
- 压力/速度锥度：`stroke(points, {width: [起, 中, 收], taperIn, taperOut, belly})`；
- 干笔飞白：`dry: 0.2–0.8`（**真实留白**，不是画纸色，见 `brush.js paintDry`）；
- 湿笔晕染：`wet: 0.1–0.6` + `wetBloom`；
- 皴：`rainDropCun` / `axeCutCun` / `hempCun`，或 `cun('raindrop' | 'axecut' | 'hemp', ...)`。

### ④ 拓片
`reliefStroke`（阳刻=墨线 + 白壁，阴刻=白槽 + 单侧阴影）、`reliefFill`（阳刻实体 + 内部阴刻）、`reliefHatch`（**默认裁剪在形内**）、`flaking`（斑驳剥落）、`pitting`（石花）、`chiselMarks`（凿痕）、`cloudScroll`（云气边）。

### ⑤ 印章与题签
`seal(g, {x, y, size, chars, mode: 'zhu'|'bai', columns, seed})`，字形表 `SEAL_GLYPH_LIST`（14 字），`sealSupports(ch)` 供段落自检；`columnLabel` 竖排题签框，`cartouche` 匾额框。

### ⑥ PelicanPose 重绘
`drawInkPelican(g, pose, {style, seed, ...})` —— **重画**而非调色：读 pose 的几何（关节、轮廓、羽毛数组），按目标画种的笔法重新落笔。

---

## 6. 五式风格契约

`INK_PELICAN_STYLE_IDS = ['baimiao', 'rubbing', 'shanshui', 'jiehua', 'xieyi']`

| style | 画种 | 结构性规则（可测） | 默认底 |
|---|---|---|---|
| `baimiao` | 唐白描 | **只线不填**；游丝描等宽无抖动；轮辐均分 12；无任何 fill | 生宣 |
| `rubbing` | 汉画像石拓片 | 阳刻实体 + 白壁；内部阴刻沟；斑点/剥落/凿痕；黑底白线 | 乌金拓 |
| `shanshui` | 宋山水 | 减笔 + 斧劈/雨点皴 + 赭石花青淡彩 + 点苔 + 云气留白 | 熟宣（仿古） |
| `jiehua` | 界画（清明上河图基调） | 铁线描等宽、圆规级正圆、平涂矿物色、绢本底 | 古绢 |
| `xieyi` | 八大山人写意 | 3–5 块泼墨（硬边）+ 1 笔干扫飞白 + 几乎无轮廓 | 生宣 |

**“不同”的可测口径**（`D1.pairwise`）：五格两两比较 10 对，要求 `MAD > 6`、差异像素占比 `> 20%`、亮度直方图 L1 距离 `> 0.08`。当前实测最接近的一对是 baimiao/xieyi（MAD 25.6，差异像素 23%），仍远超阈值。

---

## 7. PelicanPose 消费规则

```js
import {solvePose} from '../../rig/pose.js';
import {transformPose} from '../../rig/transform.js';

const pose = transformPose(solvePose(riderState), {localX, groundY, slopeAngle, scale});
drawInkPelican(g, pose, {style: 'shanshui', seed: 's05-rider'});
```

- **坐标**：`g` 必须已经处于 pose 的坐标系（`transformPose` 之后的画布空间）。工具包不改变换，只在当前坐标系里画。
- **读取**：`bike.*`（车架/轮/曲柄/链/把/座）、`pelican.body/neckDetail/headDetail/beakDetail/legNear/legFar/wingNear/wingFar/crest/tail/torso`。
- **容错**（继承 F4 §6.2）：`neckDetail`/`beakDetail`/喉囊缺失时回退到关节点；`readRig({})` 抛 `TypeError`（空 pose 是编程错误，不静默）。
- **喙**：`beakDetail.topOutline` 是“上喙 + 回程喙缝”的闭合数组，`pouch.outline` 是完整喉囊环。工具包内部用 `readRig` 切成 `topEdge`（到喙尖）/ `gapeEdge`（从喙尖）/ `pouchLower`（从喉部到喙尖的下垂袋）三段；白描对头顶轮廓做了**隐藏线消除**（被喉囊遮住的弧不画）。
- **禁止**：不要自己给 pose 数组排序/简化；不要传“已缩放的 pose”（工具包内部按 U 缩放线宽，比例会双重生效）。

---

## 8. 性能契约

测量口径：Chromium 157 headless，1920×1080，`scripts/test-ink.mjs` E1/E2。

| 场景 | 冷 | 热（缓存命中） |
|---|---:|---:|
| 代表性 1080p 段帧（纸 + 1 块淡墨坡 + 骑手 + 印章） | ≤ 245 ms | **≤ 58 ms** |
| 五格样张单格 640×540（美术级构图，全部能力叠加） | 33–155 ms | 13–135 ms |

**条款**：
1. **禁止 `ctx.filter`**。F5 实测：`filter = 'blur()'` 在 Chromium 里按**整个裁剪面**计算，一帧 50 笔湿晕 = 700 ms。工具包已全部改为多层叠加模拟（`brush.js paintWet`、`wash.js wetBloom`）。**任何段落也不得重新引入 filter/blur**。
2. 纸底必须走缓存；每帧新建 spec 会让一帧回到 200 ms+。
3. `detail`（0.2–2）只缩放“枯笔装饰”（石花/剥落/凿痕/沟槽密度）。`detail: 0.45` 让拓片骑手绘制指令 −31%（实测 16744 → 11538 ops）。60 fps 段落用 `detail ≤ 0.6`。
4. 单帧墨层数建议 ≤ 6 层（wash/cun）；超过请预烘焙到 paper 层或降低 `detail`。

---

## 9. 接入配方

```js
// 场景模块内（只读使用工具包，不改工具包）
import {drawPaper, paperSpec, drawInkPelican, seal, columnLabel, washPoly} from '../../kit/ink/index.js';

const SPEC = paperSpec('shuXuan', {width: 1500, height: 1000, seed: 's05-xuan'}); // 模块级常量：一场景一份

export const S05 = {
  id: 'S05', slot: 5,
  drawBackground(g, ctx) {
    drawPaper(g, SPEC);                       // 命中缓存 ≈ 2 ms
    washPoly(g, mountainPoly, {...});          // 淡墨远山
    // 皴 + 云气 ...
  },
  drawRider(g, pose, ctx) {
    drawInkPelican(g, pose, {style: 'shanshui', seed: 's05-rider', detail: 0.6});
  },
  drawForeground(g, ctx) { /* 前景树/水纹 */ },
};
```

**Do**：spec 提到模块级；seed 用段落前缀 + 部件名；印章用 `seal` 而不是贴图；题签用 `columnLabel`。
**Don't**：每帧 `paperSpec`；在 `drawRider` 里画纸；用 filter 做“水墨味”；把五格样张整段抄进场景（样张是 640×540 的展示构图，不是 1500×1000 panel 布局；需要宽幅展示时用 `drawInkWidePanel` 的装裱入口）。

---

## 10. 验收

`scripts/check-ink.mjs` 6 项（详见 `reports/F5/ink-check.json`）：

- **INK-01** 默认纸幅 1500×1000；
- **INK-02** 5 种子纸在宽幅下 op 流有限、重复确定；
- **INK-03** guJuan 1500×1000 回放无 NaN / save-restore 平衡；
- **INK-04** 五种画法各装裱到 1500×1000 宽幅；
- **INK-05** 旧 1920×1080 五格样张仍可组合（无回归）；
- **INK-06** 宽幅五格 2×3 布局几何（3000×3000）。

连同基线：F1 40/40、F2 19/19、F3 30/30、F4 36/36 不回归。

---

## 11. 已知边界（诚实记录）

1. **拓片树的树冠**是“云头 + 阴刻线”的汉画像石程式化处理，不是写实树；在 1500×1000 场景里若树是主体，需要段落自己补枝干结构。
2. **山水主峰**是“单块山体 + 阴影面 + 单侧斧劈”，能读成宋人剪影式山，但不是范宽式的复合山系；需要多层山请叠 2–3 次不同 seed 的 `washPoly + rockOutline`。
3. **雨点皴**在小尺度（< 120 px）会退化成点状纹理，建议 `scale ≥ 9`。
4. **印章字表只有 14 字**（一 二 三 山 水 石 白 工 心 印 天 木 日 月）。段落要别的字必须先扩 `SEAL_GLYPHS` 并同步本文件；未知字自动跳过（不报错）。
5. **字体不在工具包内**：样张通过 canvas 字体回退链 `"Noto Sans SC" → "Microsoft YaHei" → "PingFang SC" → sans-serif` 使用系统字体，未复制或嵌入字体文件；正式版块若需固定字形，须自带 OFL 字体并用 `@font-face` 或 Remotion 文字层，同时登记到 `THIRD_PARTY_NOTICES.md`。
6. 样张的 `detail` 默认 1（美术优先）。场景若跑 60 fps 需显式降档。

---

## 12. 变更政策

- `KIT_VERSION` 采用语义化：**改像素** = minor 升级（1.x），**改 API 签名** = major（2.0）。任何改动都必须：跑 `scripts/check-ink.mjs` 6/6、更新 `reports/F5/ink-check.json`、在本文件 §5/§8/§11 同步。
- 段落**不得**修改 `src/kit/ink/**`；需要新笔法请在本文件登记需求，由工具包 owner 合并（避免五段各自长出一套）。
- `INK_PANEL_*`（样张）属于**展示层**，段落可读不可改；`panelAnchors()` 可用来对齐样张与场景的构图比例。
