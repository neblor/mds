import { describe, expect, it } from "vitest";
import { commitIndexAtPointer, indexAtPointer } from "./segmented-slider";

const RECT = { rectLeft: 100, rectWidth: 300, optionCount: 3 };

describe("indexAtPointer", () => {
	it("按相对位置取整到选项槽位", () => {
		expect(indexAtPointer({ ...RECT, clientX: 100 })).toBe(0);
		expect(indexAtPointer({ ...RECT, clientX: 150 })).toBe(0);
		expect(indexAtPointer({ ...RECT, clientX: 200 })).toBe(1);
		expect(indexAtPointer({ ...RECT, clientX: 250 })).toBe(1);
		expect(indexAtPointer({ ...RECT, clientX: 300 })).toBe(2);
		expect(indexAtPointer({ ...RECT, clientX: 399 })).toBe(2);
	});

	it("轨道外左侧 clamp 到 0，右侧 clamp 到最后一个", () => {
		expect(indexAtPointer({ ...RECT, clientX: 0 })).toBe(0);
		expect(indexAtPointer({ ...RECT, clientX: 99 })).toBe(0);
		expect(indexAtPointer({ ...RECT, clientX: 400 })).toBe(2);
		expect(indexAtPointer({ ...RECT, clientX: 10000 })).toBe(2);
	});

	it("边界值：槽位分界点归属右槽", () => {
		// 300px / 3 = 100px 每槽；x=200 恰为第 1 槽末尾（比例 1/3 → floor(1)=1）
		expect(indexAtPointer({ ...RECT, clientX: 199 })).toBe(0);
		expect(indexAtPointer({ ...RECT, clientX: 200 })).toBe(1);
	});

	it("防御：零/负宽度或零选项 → 0", () => {
		expect(indexAtPointer({ clientX: 0, rectLeft: 0, rectWidth: 0, optionCount: 3 })).toBe(0);
		expect(indexAtPointer({ clientX: 0, rectLeft: 0, rectWidth: -10, optionCount: 3 })).toBe(0);
		expect(indexAtPointer({ clientX: 0, rectLeft: 0, rectWidth: 100, optionCount: 0 })).toBe(0);
	});

	it("两个选项与一个选项", () => {
		expect(indexAtPointer({ clientX: 110, rectLeft: 100, rectWidth: 200, optionCount: 2 })).toBe(0);
		expect(indexAtPointer({ clientX: 250, rectLeft: 100, rectWidth: 200, optionCount: 2 })).toBe(1);
		expect(indexAtPointer({ clientX: 0, rectLeft: 0, rectWidth: 500, optionCount: 1 })).toBe(0);
	});
});

describe("commitIndexAtPointer（抬起时提交哪个槽）", () => {
	const BASE = { rectLeft: 100, rectWidth: 700, optionCount: 7 };

	it("纯点击：用按下位置提交，按下与抬起间的手抖不改到邻居", () => {
		// 按下在「短句」槽（第 3 槽）靠左边缘，抬起时向右滑了 5px 仍在同一槽
		expect(
			commitIndexAtPointer({ ...BASE, dragStarted: false, downX: 305, upX: 310 }),
		).toBe(2);
		// 抬起恰好落在下一槽，但没开始拖拽（≤ 阈值）→ 仍按按下位置
		expect(
			commitIndexAtPointer({ ...BASE, dragStarted: false, downX: 390, upX: 405 }),
		).toBe(2);
	});

	it("拖拽：跟手，用抬起位置", () => {
		expect(
			commitIndexAtPointer({ ...BASE, dragStarted: true, downX: 305, upX: 605 }),
		).toBe(5);
	});

	it("拖到轨道外仍 clamp 到首尾槽", () => {
		expect(
			commitIndexAtPointer({ ...BASE, dragStarted: true, downX: 305, upX: -500 }),
		).toBe(0);
		expect(
			commitIndexAtPointer({ ...BASE, dragStarted: true, downX: 305, upX: 5000 }),
		).toBe(6);
	});
});
