/**
 * 单词 → 语音缓存文件名转义（纯逻辑，可单测）
 *
 * 需求：语音按单词作为文件名保存，单词可能含 `'` 等怪字符，需转义。
 * 规则：保留 [a-z0-9]，其余替换为 `_`，去首尾下划线，小写；
 * 追加原始单词的 6 位 FNV 短哈希避免不同词碰撞。
 * 文件名同时含音色标识，防止同一单词不同音色间缓存冲突。
 */

export function escapeWordForFilename(word: string): string {
	const cleaned = word
		.trim()
		// 先剔除非 ASCII（全角/中文/emoji 等，避免残留导致音频路由校验失败）
		.replace(/[^\x00-\x7F]+/g, "_")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "_")
		.replace(/^_+|_+$/g, "")
		// 截断防止超长文件名（服务端音频路由限制文件名 ≤80 字符，含音色与哈希后缀）
		.slice(0, 40);
	return cleaned || "word";
}

/** 转义后退化成这个值，说明原文没有可读 ASCII 前缀（纯中文/纯净符号） */
const FALLBACK_STEM = "word";

/** FNV-1a 32 位全量（8 位十六进制）：非 ASCII 文本只剩哈希能区分时用它 */
function fullHash(word: string): string {
	// FNV-1a 32 位，良好的位分散避免相似词截断后碰撞
	let h = 0x811c9dc5;
	for (let i = 0; i < word.length; i++) {
		h ^= word.charCodeAt(i);
		h = Math.imul(h, 0x01000193) >>> 0;
	}
	return h.toString(16).padStart(8, "0");
}

export function shortHash(word: string): string {
	// 默认只取 6 位：英文文件名的可读前缀本身已经区分了大部分词
	return fullHash(word).slice(0, 6);
}

export function voiceSlug(voice: string): string {
	return (
		voice
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, "") || "voice"
	);
}

export function cacheFileName(word: string, voice: string): string {
	const stem = escapeWordForFilename(word);
	/**
	 * 哈希长度（spec chinese-dictation D9）：
	 * 纯中文词转义后没剩任何可读字符，前缀恒为 `word`，区分能力只剩哈希；
	 * 6 位（24 bit）在 1000 词规模下约有 3% 概率撞车，撞了就是静默放错音。
	 * 只有「退化成回退名 + 原文含非 ASCII」这一种情况改用 8 位，
	 * 英文既有缓存名（包括英文词 "word" 本身）一个都不变。
	 */
	const degraded = stem === FALLBACK_STEM && /[^\x00-\x7F]/u.test(word);
	const hash = degraded ? fullHash(word) : shortHash(word);
	return `${stem}_${voiceSlug(voice)}_${hash}.mp3`;
}
