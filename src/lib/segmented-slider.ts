/**
 * SegmentedSlider 的纯计算逻辑（可单测）
 *
 * 拖拽/点击位置 → 选项索引：按指针在轨道内的相对位置取整。
 * 边界外（左/右超出轨道）一律 clamp 到最近选项，不产生越界索引。
 */

export interface PointerGeometry {
	/** 指针相对视口的 X（clientX） */
	clientX: number;
	/** 轨道矩形左边缘 */
	rectLeft: number;
	/** 轨道宽度（px） */
	rectWidth: number;
	/** 选项数量（至少 1） */
	optionCount: number;
}

export function indexAtPointer(opts: PointerGeometry): number {
	const { clientX, rectLeft, rectWidth, optionCount } = opts;
	if (optionCount <= 0 || rectWidth <= 0) return 0;
	const ratio = (clientX - rectLeft) / rectWidth;
	const raw = Math.floor(ratio * optionCount);
	return Math.min(optionCount - 1, Math.max(0, raw));
}

export interface CommitGeometry {
	/** 按下后是否已进入拖拽（位移超过阈值） */
	dragStarted: boolean;
	/** 按下时的 X（clientX） */
	downX: number;
	/** 抬起时的 X（clientX） */
	upX: number;
	/** 轨道矩形左边缘 */
	rectLeft: number;
	/** 轨道宽度（px） */
	rectWidth: number;
	/** 选项数量（至少 1） */
	optionCount: number;
}

/**
 * 抬起时提交哪个槽位：
 * - 拖拽（已过阈值）：跟手，用抬起位置
 * - 纯点击：用**按下**位置 —— 按下与抬起的几像素抖动（触摸板、手掌、手抖）
 *   不该把选择改到邻居槽
 */
export function commitIndexAtPointer(opts: CommitGeometry): number {
	return indexAtPointer({
		clientX: opts.dragStarted ? opts.upX : opts.downX,
		rectLeft: opts.rectLeft,
		rectWidth: opts.rectWidth,
		optionCount: opts.optionCount,
	});
}
