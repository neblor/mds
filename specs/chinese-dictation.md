# SPEC: 中文内容听写（并入单词模式）

## Context

现在的「单词」模式已经是「随机念一遍 → 写下来」的通用形态：准备阶段只做 TTS 合成与建轮，不调 AI，词条允许是词组或短句。中文内容因此并不是缺一个功能，而是同一件事被当成英文处理，有三处直接坏掉。

第一处是音色：`startDictation` 把设置里的音色（默认 `en-US-AvaNeural`）原样交给 `/api/tts`，中文文本被英文音色念。第二处是计时：`timing.wordLength` 只数 `[a-zA-Z0-9]`，中文恒得 1，于是「图书馆」按 3 字母算，倒计时只有 4.6s，连一遍音频都放不完。第三处是判定：`results.buildFields` 用 `isStrictMatch`（trim 后全等），中文标点与空格会影响对错。

书写模式今天勉强可用（结果页只显示答案，不判定），所以中文用户的真实体验是「音念不对、时间不够」。这份 spec 把这三处按语言修正，赛博与书写两条通道因此同时成立。

## Goal

用户把中文词、成语或诗句丢进词表，选「单词」模式，点开始：听到的是中文音色的朗读，倒计时按写汉字的真实速度给够，赛博作答逐字判定（忽略中文标点与空格），书写作答照旧在纸上写完看答案。中英混排的同一批词里，英文词仍按今天的行为念与计时。

## Scope

**做**：单词模式下的按内容语言识别；中文音色与自动切换；中文计时与遍数；中文判定与结果页判定说明；输入法（IME）合成保护；中文语音缓存文件名的哈希长度修正；设置里音色试听的台词按音色语言切换；词库页对「本批含中文」的提示。

**不做**：不新增内容模式滑块项（不加第八项）；不改释义/中文词/短句/音标/组句/混合模式对中文词表的行为（只给提示，不改逻辑）；不做中文释义、AI 批改、多音字宽容、拼音提示；不做逐字标错的红字 diff；不改 SRS 调度与词汇唯一性口径；不新增设计稿批次（只加一行提示文案，不新增控件）。

## Decisions

**D1 不新开模式，做进「单词」模式**：新模式的准备链路与单词模式完全同构（TTS + 建轮 + 判定），只是多一个选择动作；而且独立模式整场只能一个音色，中英混排必然出错，按词识别天然正确。另有一层语义原因：现有「中文词」= 听英文写中文，旁边再放名字相近的模式会让界面语言混淆。

**D2 语言识别的生效范围 = 只有单词模式**：含汉字的判据是 `\p{Script=Han}`。释义/中文词/短句/音标/组句/混合维持今天的处理，不因本次改动漂移；词库页给中文词表一句「中文内容请用单词模式」的提示来兜住误用。

**D3 中文音色在设置里可选，按内容自动切换**：`VOICES` 增加 `zh-CN-XiaoxiaoNeural`（女声，清晰）、`zh-CN-YunxiNeural`（男声，年轻）、`zh-CN-YunjianNeural`（男声，浑厚）三项。含汉字的词用 `chineseVoice(voice)` 解析：用户当前本来就是 `zh-*` 就尊重，否则回落到 `zh-CN-XiaoxiaoNeural`。这套写法规格与现有 `phoneticVoice` 完全同构。

**D4 中文计时口径**：`≤2 字 2 遍、≥3 字 3 遍`；每遍 `思考 2s + 1.2s × 字数`；再乘三档速率与倍率调整（双重缩放照旧）。每字 1.2s 是新常量 `CJK_CHAR_SECONDS`，与「中文词」模式第二步用的 `CHINESE_CHAR_SECONDS = 1.5s` 分开——后者同时含「想同义词」的时间，不能直接复用。

**D5 计时示例（中档 ×1.0，含对上一轮结论的数值更正）**：1 字 6.4s、2 字 8.8s、3 字（图书馆）16.8s、4 字（提心吊胆）20.4s、5 字（床前明月光）24s、7 字（两个黄鹂鸣翠柳）31.2s。作为对照，英文 9 字母（transform）是 14.1s。上一轮我口头给的「图书馆 ≈ 13.2s」算错了，规则用 D4 的公式，示例以本节为准（实现时又发现「床前明月光」是 5 字而非 7 字，31.2s 对应 7 字，此处一并纠正）。

**D6 中文判定忽略中文标点与空格**：复用现有 `normalizeChinese` / `isChineseMatch`（该实现今天已服务于「中文词」模式的第二步，有测试）。因此「床前明月光，疑是地上霜。」与不带标点的输入等价；错字、漏字、多字仍然判错。

**D7 统计口径不变**：中文场次的 `session.content_mode` 与 `review_log.mode` 仍写 `word`，学习档案最近场次显示「单词」。不加 `REVIEW_MODES` 白名单值、无 schema 迁移。

**D8 输入法合成保护必须纳入**：`DictatingView` 两个输入框的 `Enter` 今天直接提交，全仓没有 `isComposing` 判断。中文赛博听写时「回车选候选词」会被当作提交本轮，这是功能上线首日必然出现的 bug，与中文支持捆绑交付。

**D9 中文语音缓存文件名改用 8 位哈希**：`escapeWordForFilename` 会把非 ASCII 整段剔掉，纯中文词的文件名恒为 `word_<voice>_<6位哈希>.mp3`，区分能力只剩 24 bit（1000 词约 3% 概率撞车，撞了就是静默放错音）。规则：当清洗结果为回退值**且原文含非 ASCII** 时改用 8 位哈希；其它情况保持 6 位，英文既有缓存名一个都不变。

**D10 试听台词按音色语言取**：设置里「试听」现在是 5 句英文电影台词，中文音色会念英文。改为按 `voiceLocale(voice)` 取对应语言的一组台词，中文音色念中文诗句。

## Approach

新增一个极小的语言判定模块，把「这段文本是不是汉字内容」收敛成唯一事实来源：`hasHan(text)` 用 `\p{Script=Han}` 判定，`src/lib/definition-provider.ts` 里现有的两个私有函数（`isLikelyEnglish` / `isChineseText`）改为 import 它，行为不变。

计时层不动英文既有函数，只在其旁边增补一组「按内容语言分派」的入口：`dictationLength`（汉字数字符、否则走 `wordLength`）、`dictationRepeatCount`、`dictationIntervals`、`dictationCountdown`。英文分支直接调用现有实现，保证既有单测的数值一个字节都不变；中文分支用 D4 的公式。间隔的形状沿用现有英文口径（第一遍后只思考，中间遍思考 + 书写，最后一遍只书写）。

准备阶段在 `runPreparation` 的通用分支里，当 `content === "word"` 时按 `dictationVoice(word, settings().voice)` 把词表分成若干组，逐组调用 `requestTtsAll` 并合并 `nameMap` 与进度（同一组的词共享音色，纯中文词表因此只有一次调用，混排是两次）。建轮时用 `dictation*` 系列算 `repeatCount` / `countdownSec` / `gapSec`。

判定层在 `results.buildFields` 的单词字段处改用 `matchDictationAnswer(answer, expected)`：期望文本含汉字走 `isChineseMatch`，否则仍走 `isStrictMatch`。结果页的判定说明从常量 `JUDGEMENT_NOTES[contentMode]` 改为 `judgementNote(contentMode, { hasCjk })`，`hasCjk` 由 `ResultsView` 从 `rows` 自行推导（不需要新 prop），中文场次显示「逐字比对；中文标点与空格不参与判定」。

视图层给 `DictatingView` 增加一个 `answerScript: "latin" | "cjk"` prop，由 `index.tsx` 从**本轮答案文本的字符集**推导——只传语言，不传内容，避免视图拿到答案。它只影响两处文案：赛博状态行（「听语音写汉字，写完按回车」）与输入占位符（「输入汉字…」）。

## Data & contracts

```ts
// src/lib/text-script.ts（新增，纯函数）
export function hasHan(text: string): boolean;      // /\p{Script=Han}/u.test(text)

// src/lib/timing.ts（新增；汉字口径，D4/D5）
export const CJK_THINK_SECONDS = 2;
export const CJK_CHAR_SECONDS = 1.2;
export function cjkLength(text: string): number;    // 汉字数（复用 chineseLength 的去空白口径）
export function dictationLength(text: string): number;
export function dictationRepeatCount(text: string): number;   // 汉字 ≤2 → 2，≥3 → 3
export function dictationIntervals(text: string, count: number): number[];
export function dictationCountdown(opts: {
  text: string;
  level: SpeedLevel;
  multiplier?: number;
}): number;

// src/lib/settings.ts（新增；D3）
export const CHINESE_DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural";
export function chineseVoice(voice: string): string;   // zh-* 尊重，否则回落默认
export function dictationVoice(voice: string, word: string): string;

// src/lib/results.ts（新增；D6）
export function matchDictationAnswer(answer: string, expected: string): boolean;
export function judgementNote(
  contentMode: ContentMode,
  opts?: { hasCjk?: boolean },
): string;

// src/components/DictatingView.tsx（新增 prop；只传语言不传答案）
answerScript?: "latin" | "cjk";
```

语音缓存文件名（D9）：

```text
今天：word_zh-cn-xiaoxiaoneural_1a2b3c.mp3        // 纯中文词恒用 "word" 前缀 + 6 位哈希
改后：word_zh-cn-xiaoxiaoneural_1a2b3c4d.mp3      // 回退值且原文含非 ASCII → 8 位哈希
不变：apple_en-us-avaneural_9f8e7d.mp3            // 英文/ASCII 词保持 6 位，既有缓存不失效
```

写回契约不变：`content_mode = "word"`、`gen_mode` 照赛博/书写，`review_log.mode = "word"`（D7）。

## Files

- `src/lib/text-script.ts`（新增）：`hasHan`，语言判定的唯一事实来源。
- `src/lib/definition-provider.ts`：删掉本地两个汉字判定，改为 import，行为不变。
- `src/lib/timing.ts`：`dictationLength` / `dictationRepeatCount` / `dictationIntervals` / `dictationCountdown` 与 `CJK_*` 常量，英文分支复用既有实现。
- `src/lib/settings.ts`：`VOICES` 加三个 zh-CN 音色、`CHINESE_DEFAULT_VOICE`、`chineseVoice`、`dictationVoice`。
- `src/lib/use-dictation.ts`：`buildRounds` 走 `dictation*`；`runPreparation` 单词模式按音色分组合成并合并进度；暴露 `answerScript` 给视图。
- `src/lib/results.ts`：`matchDictationAnswer`、`judgementNote`（`JUDGEMENT_NOTES` 保留为单一模式的静态兜底）。
- `src/lib/dictation-input.ts`：`isComposingEvent(event)` 纯判定，供输入框与 window 键流共用。
- `src/components/DictatingView.tsx`：`answerScript` 文案分支 + 两个 `Enter` 处理加 IME 守卫。
- `src/routes/index.tsx`：推导并传 `answerScript`；其余键流分支补 `isComposingEvent` 守卫。
- `src/components/ResultsView.tsx`：判定说明改用 `judgementNote`，`hasCjk` 从 `rows` 推导。
- `src/components/WordBank.tsx` / `src/components/ModeActions.tsx`：本批含中文时的一行提示（单词模式说明「按汉字听写 · 中文音色 · 按字计时」，其它模式提示「请用单词模式」）。
- `src/lib/tts-filename.ts`：D9 的哈希长度规则（含「英文 word 不误判为回退」的边界）。
- `src/lib/voice-preview.ts`、`src/lib/voice-preview-player.ts`、`src/components/SettingsPanel.tsx`：试听台词按音色语言取（D10）。
- `scripts/get-tts.mjs`：不改代码，已支持 `MDS_TTS_VOICE`；只在文档里给出中文验证命令。
- `AGENTS.md`、`FUTURE.md`、`specs/PLAN.md`：系统功能节补一条中文听写口径；延期项登记；工作项登记。

## Milestones

**M1 语言判定与计时**：`text-script.ts` + `timing.ts` 的 `dictation*` 系列 + 单测。验收：既有英文计时断言全部原样通过；新增用例覆盖 1/2/3/4/7 字的 `repeatCount`、`countdown`、`intervals`（数值对齐 D5），并覆盖英文输入走原函数。

**M2 音色与准备期分组**：`settings.ts` 的音色与解析函数、`use-dictation` 的分组合成与进度合并、`voice-preview` 的语言台词。验收：单测断言纯中文词表只发一次 TTS 且音色为 `zh-CN-XiaoxiaoNeural`；混排词表分两次、英文组用设置音色；中文音色下试听取到中文台词且不与上一句重复。

**M3 判定与视图**：`results` 的 `matchDictationAnswer` / `judgementNote`、`DictatingView` 的 `answerScript` 文案、`dictation-input` 的 IME 守卫、`index.tsx` 接线。验收：单测覆盖中文标点/空格/错字三态判定与两种判定说明；IME 守卫单测覆盖 `isComposing` 与 `keyCode 229`；`answerScript` 只影响文案，不改变提交行为。

**M4 缓存文件名**：`tts-filename.ts` 的哈希规则。验收：两个不同中文词生成不同文件名；`apple`、`word`（英文同名）、`ice cream` 的文件名与今天完全一致（用快照断言）。

**M5 提示、文档与登记**：词库页提示、`AGENTS.md` 系统功能节、`FUTURE.md` 延期项、`specs/PLAN.md` 工作项、变更记录。验收：`pnpm check` 全绿；`FUTURE.md` 里能查到「长中文结果行换行」「逐字标错」「多音字宽容」三条；变更记录按 `.agents/implementations/` 命名规范落盘。

## Verification

- `pnpm test:run`：新增与回归单测全绿（计时、判定、音色分组、IME、文件名、试听台词）。
- `pnpm check`：Vitest → `tsc --noEmit` → Web 生产构建 → 生产冒烟全过。
- 手工 1（书写）：录入「图书馆 提心吊胆 春」→ 单词模式 + 书写，听到中文音色、倒计时分别约 16.8s / 20.4s / 6.4s，结果页只显示答案。
- 手工 2（赛博）：同批词 + 赛博，故意带中文标点与空格提交，判定为对；故意写错一个字，判定为错。
- 手工 3（IME）：赛博场次用拼音输入法打「图书馆」，**用回车选候选词不得提交本轮**；组合结束后再按回车才提交。
- 手工 4（混排）：词表 `apple 图书馆 happy 提心吊胆`，确认英文用设置音色、中文用中文音色，计时各按各自口径。
- 合成链路诊断（fish 语法）：
```fish
env MDS_TTS_VOICE=zh-CN-XiaoxiaoNeural pnpm get:tts 图书馆 提心吊胆 床前明月光
```

## Risks

**中文音色与文本的实际合成质量**：Edge 的中文音色可用性与断句方式是外部事实，代码里无法自证。缓解：M2 之前先用上面的诊断命令跑通三个音色，失败就换音色候选，不带着疑点往下做。

**IME 在不同系统/浏览器上的行为不一致**：`keyCode === 229` 不是所有环境都填，`isComposing` 在部分 IME 的组合结束时机也不同。缓解：两个判据同时检查，并且把「选词不提交」写成交付验收项（手工 3），不靠单测代替。

**长中文（>10 字）的展示**：结果行现在用 `truncate` 单行显示，诗句这类长条目会被截断。缓解：本 spec 不扩展结果行渲染，登记到 `FUTURE.md`，等真的出现长句需求再按短句行的 `break-words` 方式处理。

## Open questions

无。四点拍板项已固化为 D3/D4/D6/D7；实现中出现新的不确定点，先回到本文件补一条 Decision 再改代码。
