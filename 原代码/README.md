# 《鹈鹕骑车6K年》（《鹈鹕测试》）终版全片源码

- **工作画布 / 成片规格**：场景工作画布 `1500×1000`（`3:2`）→ 16:9 高度贴合输出 `1920×1080` · `8 s/场` · `177.000 s`（`10,620 帧 @ 60 fps`）· `120 BPM`
- **提示词与文档对应关系**：
  - **终版全片实战派发文档（实际生成本目录源码）**：位于 [`brief/`](./brief/CONTRACT.md)（包含接口总契约 `CONTRACT.md`、22 个场景设计简报及早期 `6s/场` 阶段资料 `brief/source/`），实际通过 **`Remotion 4.0.538` + `HTML5 Canvas 2D` + `Chromium headless shell` + `FFmpeg`** 完成逐帧渲染与音画混流。
  - **整理版总控提示词（事后沉淀的通用复用版）**：位于 [`../新版提示词/全片制作总控提示词.md`](../新版提示词/全片制作总控提示词.md)，基于实战经验整理而成，面向无框架依赖复用抽离为原生 `JS/TS + HTML5 Canvas 2D + Headless Chromium / Playwright`；两者在场景纯函数接口、坐标公式与确定性契约上保持同源一致。

## 核心交付入口

- **完整有声成片**：见 [`../成片视频/README.md`](../成片视频/README.md)（`pelican-6000-v001.mp4`，`255.70 MiB` / `268,121,786 B`，托管于仓库 GitHub Releases `v1.0.0`）
- **母带无损音轨**：[`output/audio/pelican-6000-soundtrack-v001.wav`](output/audio/pelican-6000-soundtrack-v001.wav)（`48 kHz` 24-bit 立体声，`177.000 s`）
- **全片 21 次过框接触表**：[`output/previews/Q1/all-21-crossings.png`](output/previews/Q1/all-21-crossings.png)（与 [`output/previews/Q1/F4-all-21-crossings-detail.png`](output/previews/Q1/F4-all-21-crossings-detail.png)）
- **20 块时代文字融入拼图**：[`output/previews/Q1/all-20-era-texts.png`](output/previews/Q1/all-20-era-texts.png)
- **质检报告与许可文件**：
  - [`reports/Q1/qa-v001.md`](reports/Q1/qa-v001.md)（全片音画终检报告）
  - [`reports/Q1/usage.md`](reports/Q1/usage.md)（渲染耗时与分段基准统计）
  - [`reports/Q1/render-film-v001.json`](reports/Q1/render-film-v001.json)（成片媒体与响度机器实测结果）
  - [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)（第三方组件与字体声明）
  - [`FINAL_DELIVERY.md`](FINAL_DELIVERY.md)（交付清单与复现命令）

## 从克隆目录本地安装与运行

```bash
cd 原代码
npm install
npm run preview
# 打开终端提示的 http://127.0.0.1:8791/src/main/index.html 点击“播放”，即可实时预览同步画面与 Web Audio 配乐
```

更多测试与完整渲染命令见 [`FINAL_DELIVERY.md`](FINAL_DELIVERY.md)。
