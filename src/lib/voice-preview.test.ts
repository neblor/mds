import { describe, expect, it } from "vitest";
import {
	PREVIEW_IDLE_HINT,
	PREVIEW_SENTENCES,
	PREVIEW_SENTENCES_ZH,
	pickPreviewSentence,
	previewSentencesFor,
	previewButtonLabel,
	previewHintText,
} from "~/lib/voice-preview";

describe("试听台词", () => {
	it("台词逐字保留（崔总提供的 5 句）", () => {
		expect([...PREVIEW_SENTENCES]).toEqual([
			"May the force be with you.",
			"Everything that has a beginning, has an end.",
			"You want a piece of me, boy?",
			"Greetings, my friend. Stay awhile and listen!",
			"A woman's heart is a deep ocean of secrets.",
		]);
	});

	it("取到的句一定来自台词表", () => {
		for (let i = 0; i < 50; i++) {
			expect(PREVIEW_SENTENCES).toContain(pickPreviewSentence(null));
		}
	});

	it("不与上一句重复（连点试听换句）", () => {
		const previous = PREVIEW_SENTENCES[2];
		for (let i = 0; i < 200; i++) {
			expect(pickPreviewSentence(previous)).not.toBe(previous);
		}
	});

	it("随机源越界/NaN 时仍返回台词，不抛错", () => {
		expect(PREVIEW_SENTENCES).toContain(pickPreviewSentence(null, () => 1));
		expect(PREVIEW_SENTENCES).toContain(pickPreviewSentence(null, () => -3));
		expect(PREVIEW_SENTENCES).toContain(
			pickPreviewSentence(null, () => Number.NaN),
		);
		expect(PREVIEW_SENTENCES).toContain(pickPreviewSentence(null, () => 0));
	});

	it("确定性随机源下走过滤器后的下标（跳过上一句后依然在范围内）", () => {
		const previous = PREVIEW_SENTENCES[0];
		const picked = pickPreviewSentence(previous, () => 0);
		expect(picked).toBe(PREVIEW_SENTENCES[1]);
		expect(picked).not.toBe(previous);
	});
});

describe("试听按钮与提示行文案", () => {
	it("按阶段给按钮文案", () => {
		expect(previewButtonLabel("idle")).toBe("试听");
		expect(previewButtonLabel("error")).toBe("试听");
		expect(previewButtonLabel("synthesizing")).toBe("合成中");
		expect(previewButtonLabel("playing")).toBe("停止");
	});

	it("空闲回到缓存说明（原文案不变）", () => {
		expect(previewHintText("idle", null, "")).toBe(PREVIEW_IDLE_HINT);
		expect(PREVIEW_IDLE_HINT).toBe("不同音色缓存互不冲突");
	});

	it("合成中提示正在生成", () => {
		expect(previewHintText("synthesizing", "May the force be with you.", "")).toBe(
			"正在生成试听音频…",
		);
	});

	it("播放中显示正在念的这句原文", () => {
		const sentence = "Greetings, my friend. Stay awhile and listen!";
		expect(previewHintText("playing", sentence, "")).toBe(sentence);
	});

	it("播放中发现没有句子时退回缓存说明（不出现空白行）", () => {
		expect(previewHintText("playing", null, "")).toBe(PREVIEW_IDLE_HINT);
	});

	it("失败显示具体原因，没有原因时给兜底文案", () => {
		expect(previewHintText("error", null, "试听失败：语音服务暂时不可用")).toBe(
			"试听失败：语音服务暂时不可用",
		);
		expect(previewHintText("error", null, "")).toBe("试听失败，请再试一次");
	});
});

describe("试听台词按音色语言取（中文 6 句 · 英文 5 句）", () => {
	it("中文音色用中文台词组，英/美/英式音色仍用英文台词组", () => {
		expect(previewSentencesFor("zh-CN-XiaoxiaoNeural")).toBe(
			PREVIEW_SENTENCES_ZH,
		);
		expect(previewSentencesFor("zh-TW-HsiaoChenNeural")).toBe(
			PREVIEW_SENTENCES_ZH,
		);
		expect(previewSentencesFor("en-US-AvaNeural")).toBe(PREVIEW_SENTENCES);
		expect(previewSentencesFor("en-GB-SoniaNeural")).toBe(PREVIEW_SENTENCES);
	});

	it("英文 5 句、中文 6 句，各自都不重复", () => {
		expect(PREVIEW_SENTENCES_ZH).toHaveLength(6);
		expect(new Set(PREVIEW_SENTENCES_ZH).size).toBe(6);
		expect(PREVIEW_SENTENCES).toHaveLength(5);
		expect(new Set(PREVIEW_SENTENCES).size).toBe(5);
	});

	it("中文试听 6 句逐字正确（崔总提供，不改写标点）", () => {
		expect([...PREVIEW_SENTENCES_ZH]).toEqual([
			"问世间情为何物，直教人生死相许",
			"我的头快要裂开了！",
			"沉重的大门随着一声‘喀嗒’在他们背后紧紧关闭",
			"承德其父多情志，来日登峰浴紫袍",
			"我，即是虫群！",
			"我家门前有两棵树，一棵是枣树，另一颗也是枣树",
		]);
	});

	it("指定中文台词池时只在中文 6 句里选，且不与上一句重复", () => {
		for (const previous of PREVIEW_SENTENCES_ZH) {
			for (const r of [0, 0.3, 0.99, 1, -2]) {
				const picked = pickPreviewSentence(
					previous,
					() => r,
					PREVIEW_SENTENCES_ZH,
				);
				expect(PREVIEW_SENTENCES_ZH).toContain(picked);
				expect(picked).not.toBe(previous);
			}
		}
	});

	it("不传台词池时保持旧行为（英文组）", () => {
		expect(PREVIEW_SENTENCES).toContain(pickPreviewSentence(null));
	});
});
