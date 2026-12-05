/**
 * SegmentedSlider — 可滑动、可扩展的选择条组件。
 *
 * - 通用：options 传入任意字符串值选项（可带图标），点击或左右拖动滑块切换
 * - 键盘：焦点在组件上时 ←/→/Home/End 切换（键盘流铁律）
 * - 纯计算逻辑见 lib/segmented-slider.ts（可单测）
 */
import { For, Show, createSignal, onCleanup, onMount, type Component } from "solid-js";
import { commitIndexAtPointer, indexAtPointer } from "~/lib/segmented-slider";

export interface SliderOption<T extends string> {
	value: T;
	label: string;
	icon?: Component<{ class?: string }>;
}

/** 指针位移超过该像素才算拖拽（否则视为点击，切换走过渡动画） */
const DRAG_THRESHOLD_PX = 6;

interface Props<T extends string> {
	options: SliderOption<T>[];
	value: T;
	onChange: (value: T) => void;
	ariaLabel?: string;
	/** 附加到根容器的类（如宽度控制） */
	class?: string;
}

export default function SegmentedSlider<T extends string>(props: Props<T>) {
	let trackRef!: HTMLDivElement;
	const [dragIndex, setDragIndex] = createSignal<number | null>(null);
	const dragging = () => dragIndex() !== null;
	/** 指针按下位置与是否已进入拖拽（超过阈值才跟手，纯点击留给过渡动画） */
	let pointerDown = false;
	let pointerStartX = 0;
	let dragStarted = false;
	let activePointerId: number | null = null;

	/** 复位拖拽状态（幂等）：pointerup / pointercancel / 丢捕获 / 窗口失焦共用 */
	const resetPointer = () => {
		setDragIndex(null);
		dragStarted = false;
		pointerDown = false;
		activePointerId = null;
	};

	onMount(() => {
		// 失焦、切走、指针捕获被收回时不一定会再派发 pointerup：
		// 不复位就会把「按下中」粘住，之后纯悬停也能让滑块跟着鼠标跑，
		// 下一次点击再按抬起位置提交 —— 看起来就是模式自己乱跳。
		window.addEventListener("blur", resetPointer);
		document.addEventListener("visibilitychange", resetPointer);
		onCleanup(() => {
			window.removeEventListener("blur", resetPointer);
			document.removeEventListener("visibilitychange", resetPointer);
		});
	});

	const currentIndex = () => {
		const drag = dragIndex();
		if (drag !== null) return drag;
		const i = props.options.findIndex((o) => o.value === props.value);
		return Math.max(0, i);
	};

	const indexFromPointer = (clientX: number) => {
		const rect = trackRef.getBoundingClientRect();
		return indexAtPointer({
			clientX,
			rectLeft: rect.left,
			rectWidth: rect.width,
			optionCount: props.options.length,
		});
	};

	const onPointerDown = (e: PointerEvent) => {
		if (props.options.length <= 1) return;
		// 上一轮若漏了 pointerup（窗口失焦、系统弹窗等），以这次按下重新开始
		if (pointerDown) resetPointer();
		activePointerId = e.pointerId;
		pointerDown = true;
		pointerStartX = e.clientX;
		dragStarted = false;
		// 状态先就绪再抓指针：pointerup 只认「按下过」的状态，
		// 捕获失败（合成事件等）时不能让整次点击失效
		try {
			trackRef.setPointerCapture(e.pointerId);
		} catch {
			// 没抓到：退化为普通点击（抬起必须仍落在轨道上才会提交）
		}
	};
	const onPointerMove = (e: PointerEvent) => {
		// 未按下（悬停移动）不响应，避免误判拖拽
		if (!pointerDown) return;
		// 另一根手指/笔不参与当前这次拖拽（与 pointerup 的判定保持一致）
		if (activePointerId !== null && e.pointerId !== activePointerId) return;
		// 未进入拖拽：位移超过阈值才算滑动（否则视为点击，切换交给过渡动画）
		if (!dragStarted) {
			if (Math.abs(e.clientX - pointerStartX) < DRAG_THRESHOLD_PX) return;
			dragStarted = true;
		}
		setDragIndex(indexFromPointer(e.clientX));
	};
	const onPointerUp = (e: PointerEvent) => {
		// 没有按下过程（悬停、从别的元素拖进来、上一个 pointerup 漏了）不提交
		if (!pointerDown) return;
		if (activePointerId !== null && e.pointerId !== activePointerId) return;
		const startX = pointerStartX;
		const dragMode = dragStarted;
		resetPointer();
		const rect = trackRef.getBoundingClientRect();
		// 纯点击：提交**按下**位置的槽位（手抖几像素不改邻居）；拖拽：跟手按抬起位置。
		// 不能依赖按钮 click 事件：指针捕获会把 click 重定向到轨道容器。
		const target = commitIndexAtPointer({
			dragStarted: dragMode,
			downX: startX,
			upX: e.clientX,
			rectLeft: rect.left,
			rectWidth: rect.width,
			optionCount: props.options.length,
		});
		// 焦点交给轨道：方向键只由轨道自己响应（焦点留在模式按钮上会被跨按钮连跳）
		trackRef.focus({ preventScroll: true });
		if (target !== currentIndex()) {
			props.onChange(props.options[target].value);
		}
	};
	const onKeyDown = (e: KeyboardEvent) => {
		// 长按方向键的连发不连续切换模式（一次按键走一格足够了）；
		// 只接受轨道自己持有焦点时的方向键，避免焦点落在某个模式按钮上时被跨按钮切换。
		if (e.repeat) return;
		if (e.target !== trackRef) return;
		const i = currentIndex();
		let next: number | null = null;
		if (e.key === "ArrowRight") next = Math.min(props.options.length - 1, i + 1);
		else if (e.key === "ArrowLeft") next = Math.max(0, i - 1);
		else if (e.key === "Home") next = 0;
		else if (e.key === "End") next = props.options.length - 1;
		if (next === null) return;
		e.preventDefault();
		props.onChange(props.options[next].value);
	};

	return (
		<div
			ref={trackRef}
			role="radiogroup"
			tabIndex={0}
			aria-label={props.ariaLabel}
			class={`relative flex min-h-9 select-none rounded-full bg-soft p-1 shadow-inner outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${props.class ?? ""}`}
			style={{ "touch-action": "none" }}
			onPointerDown={onPointerDown}
			onPointerMove={onPointerMove}
			onPointerUp={onPointerUp}
			onPointerCancel={resetPointer}
			onLostPointerCapture={resetPointer}
			onKeyDown={onKeyDown}
		>
			{/* 滑动滑块：宽度=槽宽，translateX(索引×100%) 逐槽滑动 */}
			<div
				class="absolute bottom-1 left-1 top-1 rounded-full bg-brand shadow-sm"
				style={{
					width: `calc((100% - 8px) / ${Math.max(1, props.options.length)})`,
					transform: `translateX(${currentIndex() * 100}%)`,
					transition: dragging()
						? "none"
						: "transform 0.22s cubic-bezier(0.22, 0.61, 0.36, 1)",
				}}
			/>
			<For each={props.options}>
				{(o, i) => {
					const active = () => currentIndex() === i();
					return (
						<button
							type="button"
							role="radio"
							tabIndex={-1}
							aria-checked={active()}
							class={`relative z-10 flex flex-1 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold transition-colors duration-150 ${
								active()
									? "text-white"
									: "text-ink-faint hover:text-ink"
							}`}
							onClick={() => props.onChange(o.value)}
						>
							<Show when={o.icon}>
								{(icon) => {
									const Icon = icon();
									return <Icon class="h-4 w-4" />;
								}}
							</Show>
							{o.label}
						</button>
					);
				}}
			</For>
		</div>
	);
}
