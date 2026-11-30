# assets

F1 没有采用任何外部素材。

- 三个测试画框（TEST-A/B/C）、测试骑手、HUD、字体外的全部视觉元素由 `src/world/testPanels/` 与 `src/world/testRider.js` 程序化绘制。
- 没有图片、视频、音频、纹理、字体文件。
- 没有参考影片/仓库的素材。
- 依赖与字体许可说明见项目根目录 `THIRD_PARTY_NOTICES.md`。
- 后续正式版块若引入素材，必须在本目录存档来源、许可与文件，并在 `THIRD_PARTY_NOTICES.md` 登记。

## F3 追加说明（2026-11-17）

F3 三画幅跨框微样片同样**没有引入任何外部素材**：

- 三幅测试画框的纸底、网格、地面标尺、接缝带、标题块、速度曲线图、HUD 均由 `src/world/f3/chrome.js` / `hud.js` 程序化绘制（Canvas 2D + 固定字符串种子）。
- 三种骑手画法（中性实心 / 粗墨线飞白 / 荧光绿线框）均由 `src/world/f3/styles/*.js` 读取 `PelicanPose` 实时绘制，没有贴图、没有描摹素材。
- 字体仍只用系统字体名（Consolas / Microsoft YaHei / Arial），未复制或嵌入任何字体文件。
- 本目录除本说明外仍为空。

## F5 追加说明（2026-11-25）

F5 水墨工具包适配 1500×1000 宽幅，同样**没有引入任何外部素材**：

- 纸底、五种画法、宽幅装裱、2×3 样张布局均由 `src/kit/ink/**` 程序化绘制（Canvas 2D + 固定字符串种子 PRNG）。
- 字体使用系统回退链 `"Noto Sans SC" → "Microsoft YaHei" → "PingFang SC" → sans-serif`，未复制或嵌入字体文件。
- 本目录仍只有本说明文件；正式版块若引入字体/素材，须在本目录存档并在 `THIRD_PARTY_NOTICES.md` 登记。
