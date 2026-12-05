# 2026-12-04T21:06+08:00 — 模式切换加固：准备完成 Esc 不再锁死模式、滑块键盘/指针防误触、组句上限明示

排摸「切换内容模式切不过去、模式自己来回跳、偶发随机」的反馈，怀疑与「打了很多单词」或键盘被压住有关。
结论是**两类独立原因**：一个是真实的模式状态泄漏缺陷（与词数无关），一个是键盘/指针交互缺少闸门。

## 改了什么

### 1. 回词库统一出口（根因）

`use-dictation.ts` 的显示模式是 `activeContentMode() = runContentMode() ?? contentMode()`。
开始一场会钉住 `runContentMode`，正常出口（中止准备 `:1428`、关闭结果 `:1762`）都会清；只有
`ready` 阶段按 Esc 走的是裸 `setPhase("idle")`，于是 `runContentMode` 留了下来：

- 词库页滑块读到旧值 → 点别的模式高亮不动（「切不过去」）；
- 开下一场用的是隐藏的 `contentMode`（`startDictation` 读 `contentMode()`），等 `runContentMode` 清零后滑块「自己跳」；
- 冻住期间连点几个模式，最后落地的是最后一次点击 → 看起来随机。

新增 `exitToIdle()`（清 `runContentMode` / `rounds` / `currentIndex` + 回 idle），
中止准备、关闭结果、ready 按 Esc、清空词表四个入口共用（清空词表原为裸 `setPhase("idle")`，评审时补齐）。

### 2. 滑块键盘/指针闸门

`SegmentedSlider`：

- `onKeyDown` 忽略 `e.repeat`（长按方向键一次只走一格），且只接受**轨道自己持焦**时的事件（`e.target === trackRef`）；
- 指针交互结束时把焦点交回轨道（`focus({preventScroll:true})`），保证键盘流连续且方向键不会被按钮焦点跨跳；
- 拖拽态补复位：`pointercancel` / `lostpointercapture` / `window blur` / `visibilitychange`，并在新的 pointerdown 前清残留
  （以前 `pointerup` 丢失后「按下中」会粘住，纯悬停就能让滑块跟着鼠标跑）；
- 提交槽位改为纯函数 `commitIndexAtPointer`：纯点击按**按下位置**提交，只有真正拖拽才跟手用抬起位置；
  按下状态先就绪再 `setPointerCapture`（捕获失败不让整次点击失效），`pointermove`/`pointerup` 按 pointerId 一致判定。

`SourceModeSwitch`（录入/词表）同样忽略 `e.repeat` 并限定事件来自标签按钮。

### 3. 组句 24 词上限明示

`clozeLimitHint()`（`mode-actions.ts`）+ `ModeActions` 的提示行：本批词数超过 `CLOZE_MAX_CANDIDATES`（24）时，
词库页写明「本场只出前 24 个词，其余留给下一场」，不再静默截断。

## 证据

- 回归用例 `use-dictation.test.ts`「准备完成按 Esc 回词库：模式不被上一场锁死」：修复前 `contentMode()` 停在上一场的 `word`，修复后立即跟随选择并能开成释义场；
  已验证该用例在旧实现下必失败（临时把 Esc 分支还原为 `setPhase("idle")` 跑出 1 failed）。
- 新增 `segmented-slider.test.ts` 的 `commitIndexAtPointer`（点击用按下位置 / 拖拽跟手 / 越界 clamp）与 `mode-actions.test.ts` 的 `clozeLimitHint`（不超上限不提示、30 词提示文案）。
- 「清空词表回词库走同一出口」用例同样经变异验证（还原成 `setPhase("idle")` 即 1 failed）。
- `pnpm test:run` 1023 passed / 91 files；`pnpm typecheck` 干净（评审后复跑）。
- 文档：AGENTS.md「系统基础功能」补组句 24 词上限与模式切换的键盘/指针规则。

## 没做的

- 组句上限本身（24）保持原样，只把静默截断变成明示；要调大是产品决定。
- 多指触控手势未额外处理：按 pointerId 忽略非当前指针，多指同时拖仍按最后按下的那根计。
- 滑块/词源开关的键盘闸门（`e.repeat` / 焦点归属）没有 DOM 级单测：仓库 vitest 环境是 `node`、无 jsdom/happy-dom 依赖，
  纯逻辑已抽到 `segmented-slider.ts` 并覆盖，事件层只能靠人工验证（见 hint）。
