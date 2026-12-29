# 2026-12-29T18:08+08:00 — 设置里的英文/中文音色改为独立选择，中文音色新增 6 句专属试听

- **设置模型拆分**：`AppSettings` 新增 `chineseVoice`，与原有的 `voice`（英文音色）独立；`loadSettings` 分别按 `ENGLISH_VOICES` / `CHINESE_VOICES` 白名单校验，并把旧版单一下拉里选中过的 `zh-*` 音色自动迁移到 `chineseVoice`（英文回落默认 Ava）。
- **按语言分派音色**：`dictationVoice` / `groupWordsByVoice` 改为接收 `{ voice, chineseVoice }`；单词模式含汉字的词统一使用设置里的中文音色，其余用英文音色；音标模式仍走 `phoneticVoice`（en-GB 兜底），其它模式沿用英文音色。
- **设置面板**：语音卡拆成「英文发音 / 中文发音」两行，各自一个下拉 + `试听` 按钮；共享一条恒定高度提示行，避免新增第二行提示顶动布局。
- **双试听编排**：`createVoicePreviewPair` 管理中英文两套试听，点另一语言会先停掉当前任务（不叠播），各自维护合成中/播放中/失败状态；关闭面板仍由 `onCleanup` 停止全部。
- **中文试听台词**：`PREVIEW_SENTENCES_ZH` 替换为崔总提供的 6 句（逐字保留标点），英文仍 5 句；两边都按「不与上一句重复」随机选取。
- **设计稿**：`.design/mds.ptr` 新增第十批 **48**（中英文音色·空闲）/ **49**（中文音色试听·播放中），截图 `.design/voice-language-settings.png` / `.design/voice-language-settings-playing.png`，注解同步 `.design/mds.md`；`paintress validate` 0 error / 0 warning。
- **文档**：`AGENTS.md`、`README.md`、`FUTURE.md` 同步中英文音色独立设置、试听双行与 6 句中文台词口径。

## 验证

- `pnpm check` 全绿：Vitest 91 文件 / **1028 用例**通过 → `tsc --noEmit` → Web 生产构建 → 生产冒烟 HTTP 200。
- 单元测试新增/更新：设置白名单与旧 zh 音色迁移、中英文音色独立分组、中文 6 句逐字校验与不重复、双语试听互斥（点另一边停止前一边）与迟到任务隔离。
- 浏览器实测（dev 5199，无头 Chromium）：设置面板出现英文/中文两个下拉与两个试听按钮；中文试听合成中 → 播放中提示「问世间情为何物，直教人生死相许」；切换中文音色并关闭面板后 localStorage 同时保存 `voice` 与 `chineseVoice`。

## 后续

- 实现面板沿用既有间距，较设计稿多出内部滚动（设计稿已在第十批注明），未做额外收紧。
- 试听音频继续落 `word-cache/`、无引用清理的延期项已在 `FUTURE.md` 更新为英文 5 句 / 中文 6 句口径。
