# A1–A4 · 177.000 s 程序化配乐引擎

100% Web Audio 合成，无任何外部音频文件。实时预览与离线母带共用**同一份乐谱数据**与**同一个调度函数**：`renderer.scheduleRange()` → `scheduleEvent()`。

```
src/audio/
  constants.js   120 BPM / 177 s / 22 段 / 21 次过框
  theory.js      D 主音、14 种音阶、和弦与声位
  dsp.js         确定性噪声、程序卷积混响 IR、波表、包络、滑音
  balance.js     逐音色实测音量修整（浏览器 __CALIBRATE__ 测得）
  instruments.js 弦乐/人声/竖琴/琵琶/古琴/三味线/西塔琴/编钟/甘美兰/钢琴/管风琴/鼓…
  synths.js      芯片音乐、FM 电钢/萨克斯、聊天铃声、短视频流行音色、示波器正弦
  sfx.js         自行车铃/链条/辐条 + 22 段画面梗音效
  grooves.js     各时代节奏型（16 分步进，2 s 一小节）
  cues.js        逐段画面拍点 → 音效/重音提示表
  score.js       8 小节主题、22 段编配、绝对时间事件表（浏览器与 Node 都可运行）
  tape.js        S18「放慢的 80 年代商场磁带」四步法（嵌套 OfflineAudioContext）
  renderer.js    母线/混响/主控链 + scheduleEvent + 全片/窗口渲染
  player.js      实时控制器 createAudioController(...)
  demo.html/js   实时试听页（播放/暂停/seek/倍速/静音/音量）
  offline.html/js 离线渲染页（WAV 编码 + 下载 + 对拍探针）
  master.js      BS.1770-4 响度、真峰值估计、前瞻限幅
  wav.js         WAV 读写
```

## 乐谱结构

- **主题**：8 小节（16 s）一段 A–A′ 乐句。奇数版块（S01/S03/…/S19）为 antecedent，停在第 5 级（开放半终止）；偶数版块为 consequent，收在主音。过框时最后一个音（第 5 级）由**下一时代的乐器**在强拍上接住，旋律不断、不重来。
- **调式**：全片以 D 为主音；各段把同一串音级映射到自己的音阶（撒哈拉/玛雅/爪哇五声、日本平调子、宋代宫调、印度 Bhairavi、埃及和声小调、浪漫派多利亚/小调、现代大调）。主题轮廓不变，色彩随时代变。
- **和声**：每段 4 小节，段内按 `chords[]` 走；贝斯取根音/五度，pad/弹拨声部按声位排列。
- **织体**：每段声明 melody / bass / comp / groove / sparkle / chain 六层，S09/S15 刻意留白。
- **卡点**：`cues.js` 逐条对齐 `brief/scenes/S01..S20-design.md` 的拍点（如 S03 的 4.0 s 车铃+定格、S06 的 2.30 s 车铃、S16 的 0.78/1.02/1.27/1.52 s 金币、S17 的 4.0 s 窗口抖动、S19 的 3.8–4.6 s 点赞）。
- **自行车粘合层**：每次过框强拍双响车铃 + 入场前链条滚奏 + 出缝辐条闪光；段内每半拍一条轻链条 tick（S09/S15 减半）。

## S18 蒸汽波（四步法）

1. `tape.js` 在嵌套 `OfflineAudioContext` 里以 **151.2 BPM、F#（D+4 半音）** 渲染 16 拍 80s smooth jazz（FM 电钢大七/小九、无品贝斯、FM 萨克斯、门限混响鼓、暖 pad），得到 6.349206 s 的“录音”。
2. 以 `playbackRate = 0.7937 = 2^(-4/12)` 播放，正好落回 **120 BPM / D 调**；叠加 4.2 kHz 低通、长混响、0.5 Hz 磁带晃动（延迟线调制）与轻底噪。
3. 进框 140.4 s 起磁带从 1.12× 滑落到 0.7937×；出框 148.5–149.0 s 加速回 1.0×。
4. 143.0–144.0 s 把半拍切片循环 4 次（跳针），144.0 s 回到主带。

## 实时控制接口

```js
import {createAudioController} from './src/audio/player.js';
const audio = await createAudioController({volume: 0.85}); // 或传入已有 context
await audio.start(0);          // 从 t=0 播放（也可 start(t)）
audio.pause();                 // 冻结走带
audio.seek(93.0);              // 跳转（秒）
audio.setRate(1.5);            // 0.25–3.0，音高不变、事件间距按倍速重排
audio.setMuted(true);
audio.setVolume(0.6);
audio.getPosition();           // 当前乐谱时间
audio.getState();              // {playing, position, scheduledUntil, ...}
audio.subscribe(fn);           // UI 更新
await audio.dispose();
```

- 调度器每 110 ms 向前看 1.35 s；所有事件时间由 `transportTime(anchorScore, anchorCtx, rate, t)` 映射到 `AudioContext.currentTime`。
- 暂停不重建图；seek / 倍速会软淡出旧引擎、换新引擎并从当前位置续排，避免重影。
- 无人声、无采样、无网络请求；页面只加载本地 ES 模块。

## 离线母带

```bash
node scripts/render-audio.mjs
```

- 真实 Chromium `OfflineAudioContext(2, 8 496 000, 48 000)` 渲染 177.000 s → 32-bit float WAV → Node 做 BS.1770 归一与前瞻限幅 → 24-bit 母带。
- 目标：−15 LUFS、真峰值 ≤ −1.0 dBTP；实测见 `reports/Audio/check.json`。
- 无外部依赖：Chromium 复用 `scripts/lib/cdp.mjs`，服务复用 `scripts/lib/staticServer.mjs`。

## 确定性

- 所有“随机”来自 `mulberry32` / FNV-1a 字符串种子；不用 `Math.random`、时钟或跨帧状态。
- 噪声缓冲、卷积 IR 均按种子生成并按 context 缓存；同一小节重复渲染逐样本一致（Chromium 卷积器有约 −96 dBFS 的调度级浮动，见 check.json）。
- 事件表在 Node 侧可直接 `buildScore()` 审阅（2172 个事件 / 22 段）。

## 已知边界

- 实时倍速通过“重排事件时间 + 缩短音符时值”实现，不是采样级变速；母带导出始终 1.0×。
- 预览页若使用外部 AudioContext，`pause()` 只停调度与母线，不 suspend 外部 context。
- S18 磁带首次播放前需异步渲染一次（约 1 s），`createAudioController` 在 `start()` 前完成。
