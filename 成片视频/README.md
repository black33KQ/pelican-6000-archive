# 成片视频

## 成片文件与获取方式

- **文件名**：`pelican-6000-v001.mp4`
- **文件大小**：`268,121,786 B`（`255.70 MiB`）
- **SHA-256 校验值**：见 [pelican-6000-v001.sha256.txt](./pelican-6000-v001.sha256.txt)（`E967FD2EC9549BB0530355FBD50B488A624C6A6B85B5F14C20E37D52E4FAA6D6`）
- **下载位置**：由于 GitHub 普通 Git 单文件上限为 `100 MiB`（Release 单附件上限为 `2 GiB`），完整成片视频托管在本仓库 **GitHub Releases (`v1.0.0`)** 中：
  - Release 页面：[v1.0.0](https://github.com/black33KQ/pelican-6000-archive/releases/tag/v1.0.0)
  - 直链下载：[pelican-6000-v001.mp4](https://github.com/black33KQ/pelican-6000-archive/releases/download/v1.0.0/pelican-6000-v001.mp4)（下载后可用上方 SHA-256 校验）

## 成片实测技术规格

| 项目 | 实测值 |
|---|---|
| 输出分辨率 / 帧率 | `1920 × 1080`（16:9，以画幅高占屏高 `87%` / `BASE_SCALE = 0.9396` 居中缩放 `1500×1000` 3:2 场景画布，单幅 `1409.4 × 939.6 px`，上下各留 `70.2 px` 画廊墙边、左右自然预显相邻版块）/ `60 fps` |
| 总时长 / 总帧数 | `177.000 s` / `10,620 帧`（5s Intro + 20×8s 版块 + 12s Outro） |
| 视频编码 | `H.264 High` / `yuv420p` / `BT.709` |
| 音频编码 | `AAC` `48,000 Hz` 立体声 `261.9 kbps` |
| 响度与峰值 | `-15.9 LUFS` / `-2.0 dBTP`（0 削波） |
| 无损立体声母带 | 见 [`../原代码/output/audio/pelican-6000-soundtrack-v001.wav`](../原代码/output/audio/pelican-6000-soundtrack-v001.wav)（`48 kHz / 24-bit PCM / 50,976,044 B` / `48.61 MiB`） |
| 过框总览与文字拼图 | 见 [`../原代码/output/previews/Q1/all-21-crossings.png`](../原代码/output/previews/Q1/all-21-crossings.png) 与 [`../原代码/output/previews/Q1/all-20-era-texts.png`](../原代码/output/previews/Q1/all-20-era-texts.png) |
