import { describe, expect, it } from "vitest";
import { clozeLimitHint, sentenceRefreshMessage } from "./mode-actions";

describe("更新短句的提示文案", () => {
	it("清掉若干条时说明会重新生成", () => {
		expect(sentenceRefreshMessage(20, 20)).toBe(
			"已清掉 20 个词的短句，下次准备会重新生成",
		);
	});

	it("本来就没缓存时说明准备时会直接生成", () => {
		expect(sentenceRefreshMessage(0, 20)).toBe(
			"这些词还没有短句缓存，准备时会直接生成",
		);
	});

	it("队列为空时提示没有可更新的词", () => {
		expect(sentenceRefreshMessage(0, 0)).toBe("还没有可用的词");
	});
});

describe("组句候选池上限提示", () => {
	const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`);

	it("不超上限时不提示", () => {
		expect(clozeLimitHint(words(24), 24)).toBeNull();
		expect(clozeLimitHint([], 24)).toBeNull();
	});

	it("超上限时说明裁到前几个、剩下留给下一场", () => {
		expect(clozeLimitHint(words(30), 24)).toBe(
			"本批 30 词超过组句上限 24：本场只出前 24 个词，其余 6 个留给下一场",
		);
	});
});
