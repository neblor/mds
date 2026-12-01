# 2026-12-01T22:40+08:00 — 单词模式内建中文内容听写（按内容语言识别音色/计时/判定）

按 `specs/chinese-dictation.md` 落地：中文内容听写不新开模式，做进「单词」模式按内容语言自动识别（D1/D2）。

## 做了什么

**M1 语言判定与中文计时**
- 新增 `src/lib/text-script.ts`：`hasHan()`（`\p{Script=Han}`）成为「这段文本算不算汉字内容」的唯一判据，另给 `answerScriptOf()` 供视图文案分派；`definition-provider.ts` 里两个私有汉字判定改为 import 它（行为不变）。
- `timing.ts` 增审 `isChineseDictation` / `dictationLength` / `dictationRepeatCount` / `dictationIntervals` / `dictationCountdown` 与 `CJK_THINK_SECONDS=2`、`CJK_CHAR_SECONDS=1.2`。中文口径：≤2 字 2 遍、≥3 字 3 遍，每遍 `2s + 1.2s×字数`，再乘档位×倍率；英文分支直接委托既有函数，数值一字未改（单测逐词比对 `countdownDuration`）。

**M2 音色与准备期分组**
- `settings.ts`：`VOICES` 加 `zh-CN-XiaoxiaoNeural` / `YunxiNeural` / `YunjianNeural`；新增 `CHINESE_DEFAULT_VOICE`、`isChineseVoice`、`chineseVoice`（已选 `zh-*` 则尊重）、`dictationVoice`（按词解析）、`groupWordsByVoice`（顺序稳定）。
- `use-dictation.runPreparation` 的通用分支：单词模式按解析后的音色分组合成，合并 `nameMap` 与进度；纯英文/纯中文都只有一组，请求数与以前一致。`buildRounds` 在单词模式改用 `dictation*` 系列。
- `voice-preview`：新增中文台词组 `PREVIEW_SENTENCES_ZH`（5 句）与 `previewSentencesFor(voice)`，`pickPreviewSentence` 增加台词池参数；播放器的台词选取器签名改为 `(previous, voice)`，生产默认按音色语言取池。

**M3 判定与视图**
- `results.ts`：新增 `matchDictationAnswer`（期望文本含汉字走 `isChineseMatch`，否则 `isStrictMatch`）与 `judgementNote(contentMode, { hasCjk })`；`buildFields` 的单词字段改用它；`JUDGEMENT_NOTES` 保留为静态兜底。
- `ResultsView`：判定说明改用 `judgementNote`，`hasCjk` 从 `rows` 推导（不加 prop）。
- `dictation-input.ts`：新增 `isComposingEvent`（`isComposing` 或 `keyCode 229`）；`DictatingView` 两个输入框的回车守卫**放在 preventDefault 之前**（合成期间吞回车会弄坏候选窗），`use-dictation.onRootKeyDown` 也加了同一守卫。
- `DictatingView` 增 `answerScript` prop（只传语言不传答案）：赛博状态行显示「听语音写汉字…（拼音选词的回车不算提交）」、占位符「输入汉字…」；`index.tsx` 在单词模式下用 `answerScriptOf(round.word)` 推导。

**M4 中文语音缓存名**
- `tts-filename.ts`：拆出 `fullHash`（8 位）；仅当转义结果退化为 `word` **且原文含非 ASCII** 时用 8 位哈希，其余（含英文词 `word`、符号词、超长词）保持 6 位 → 英文既有缓存名逐字不变，纯中文词不再挤在 24 bit 上撞车。

**M5 提示与文档**
- `WordBank` 计算中文词表提示、`ModeActions` 在控制行右侧显示一行（不新增控件）：单词模式说明「按汉字听写（中文音色 · 按字计时）」，其它模式提示「中文内容请用「单词」模式」。
- `AGENTS.md` §系统基础功能 补一条中文听写口径；`FUTURE.md` §十五 登记三项延期（长中文换行、逐字标错、多音字宽容）；`specs/PLAN.md` 登记 M-4（已实现待人工验收）。
- 场次记账不变：`content_mode`/`review_log.mode` 仍写 `word`（D7），无 schema 迁移。

## 证据

- `pnpm test:run`：**91 文件 / 1013 用例全绿**（新增：`text-script`、timing 中文口径 1/2/3/4/5/7 字与英文等价性、settings 音色解析与分组、results 中文三态判定与两种判定说明、dictation-input IME 双判据、tts-filename 中文 8 位哈希与英文名快照、use-dictation 中文场次与混排分组 + IME 不跳轮、voice-preview 语言台词）。
- `pnpm check`：Vitest → `tsc --noEmit` → Web 生产构建 → 生产冒烟全部通过。
- 合成链路实测（三条中文音色均可用，mp3 头合法）：
  - `MDS_TTS_VOICE=zh-CN-XiaoxiaoNeural pnpm get:tts 图书馆 提心吊胆 床前明月光` → 3/3 成功
  - `MDS_TTS_VOICE=zh-CN-YunxiNeural pnpm get:tts 图书馆` → ✓
  - `MDS_TTS_VOICE=zh-CN-YunjianNeural pnpm get:tts 图书馆` → ✓
- spec 中一处数值/事实错误已就地更正（D5：「床前明月光」是 5 字 → 24s；31.2s 对应 7 字）。

## 后续

- 人工验收 4 项（书写中文音色与倒计时 / 赛博标点与错字 / IME 选词 / 混排词表）见 `specs/PLAN.md` M-4。
- 延期项三条已进 `FUTURE.md` §十五。
