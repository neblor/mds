import { describe, it, expect } from "vitest";
import { answerScriptOf, hasHan } from "./text-script";

describe("hasHan", () => {
	it("识别简体与繁体汉字", () => {
		expect(hasHan("图书馆")).toBe(true);
		expect(hasHan("提心吊胆")).toBe(true);
		expect(hasHan("圖書館")).toBe(true);
		expect(hasHan("春")).toBe(true);
	});

	it("纯英文/数字/符号不算汉字内容", () => {
		expect(hasHan("apple")).toBe(false);
		expect(hasHan("give up")).toBe(false);
		expect(hasHan("don't")).toBe(false);
		expect(hasHan("2026")).toBe(false);
		expect(hasHan("！？，。")).toBe(false);
		expect(hasHan("")).toBe(false);
	});

	it("混排只要含汉字就算汉字内容（要写的就是汉字）", () => {
		expect(hasHan("维他命 C")).toBe(true);
		expect(hasHan("apple 苹果")).toBe(true);
		// 日文假名不是汉字，但同为非 ASCII，仍走英文口径（本项目的判据只看汉字）
		expect(hasHan("ひらがな")).toBe(false);
	});
});

describe("answerScriptOf", () => {
	it("给出视图文案用的作答语言，不带任何答案内容", () => {
		expect(answerScriptOf("图书馆")).toBe("cjk");
		expect(answerScriptOf("apple")).toBe("latin");
		expect(answerScriptOf("")).toBe("latin");
	});
});
