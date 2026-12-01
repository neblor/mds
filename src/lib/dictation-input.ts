import type { RoundAsk } from "./mixed-mode";

/** 键盘事件里与输入法合成相关的两个字段（结构类型，便于单测直接传对象） */
export interface ComposingLike {
	isComposing?: boolean;
	keyCode?: number;
}

/**
 * 是否正处于输入法（IME）合成中（spec chinese-dictation D8）。
 *
 * 中文赛博听写要在拼音候选窗里按**回车**选词，而两个输入框的回车就是提交；
 * 不做这层判断就会把「选词」当成「提交本轮」。
 *
 * 两个判据同时看：`isComposing` 是标准字段；`keyCode === 229` 是
 * Safari / 部分输入法在合成期间给 keydown 的标记（Chrome 里两者不一定同时有）。
 * **必须在 preventDefault / stopPropagation 之前判断**：合成期间吞掉回车会弄坏候选窗。
 */
export function isComposingEvent(event: ComposingLike): boolean {
	return event.isComposing === true || event.keyCode === 229;
}

export interface TimedOutRoundInput {
	answer?: string;
	answerDef?: string;
}

/**
 * 赛博模式倒计时结束时一次性封口本轮输入。
 * 未提交的字段必须写成字符串（允许为空），避免停留在待输入状态。
 *
 * 封哪几格由**本轮的作答形态**决定（混合场次逐轮不同，不能再按场次模式猜）：
 * - `word` / `sentence`：只封单词格（整句也走这一格）
 * - `word+second`：两段式，单词 + 第二步都封
 * - `second`：只封第二步（第 2 次出现的释义/中文词轮不写单词）
 */
export function timedOutInputPatch(options: {
	round: TimedOutRoundInput;
	ask: RoundAsk;
	wordInput: string;
	definitionInput: string;
}): TimedOutRoundInput {
	const patch: TimedOutRoundInput = {};
	const wantsWord =
		options.ask === "word" ||
		options.ask === "word+second" ||
		options.ask === "sentence";
	if (wantsWord && options.round.answer === undefined) {
		patch.answer = options.wordInput.trim();
	}
	const wantsSecond =
		options.ask === "word+second" || options.ask === "second";
	if (wantsSecond && options.round.answerDef === undefined) {
		patch.answerDef = options.definitionInput.trim();
	}
	return patch;
}
