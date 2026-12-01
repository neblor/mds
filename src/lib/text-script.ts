/**
 * 文本语言判定（纯逻辑，可单测）
 *
 * 单词模式要按内容语言分派三件事：音色、计时、判定。
 * 「这段文本算不算汉字内容」因此必须有**唯一**判据，不能各处各写一份正则：
 * AI 释义/中文词的返回值校验、音色解析、计时公式、结果页判定说明都从这里取。
 *
 * 判据只看有没有汉字：中文诗里夹一个英文词（"维他命 C"）仍按汉字口径处理，
 * 因为要写的是汉字；纯英文/纯数字/纯符号一律走英文口径。
 */

/** 是否含汉字（Unicode Han script；覆盖简繁与扩展区） */
export function hasHan(text: string): boolean {
	return /\p{Script=Han}/u.test(text);
}

/** 作答语言：只用于界面文案分派，不携带任何答案内容 */
export type AnswerScript = "latin" | "cjk";

export function answerScriptOf(text: string): AnswerScript {
	return hasHan(text) ? "cjk" : "latin";
}
