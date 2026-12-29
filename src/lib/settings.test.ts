/**
 * settings.ts 单元测试：配置读写、异常回退、边界校验
 * 重点：配置损坏/缺字段/无效值时都必须安全回退默认，不抛错
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	loadSettings,
	phoneticVoice,
	PHONETIC_DEFAULT_VOICE,
	saveSettings,
	clampMultiplier,
	isAiConfigured,
	DEFAULT_SETTINGS,
	VOICES,
	ENGLISH_VOICES,
	CHINESE_VOICES,
	ENGLISH_DEFAULT_VOICE,
	CHINESE_DEFAULT_VOICE,
	dictationVoice,
	groupWordsByVoice,
	isChineseVoice,
	type AppSettings,
} from "./settings";

const KEY = "mds.settings.v1";

function mockStorage(): {
	getItem: ReturnType<typeof vi.fn>;
	setItem: ReturnType<typeof vi.fn>;
} {
	const store = new Map<string, string>();
	const getItem = vi.fn((k: string) => store.get(k) ?? null);
	const setItem = vi.fn((k: string, v: string) => void store.set(k, v));
	vi.stubGlobal("localStorage", {
		getItem,
		setItem,
		removeItem: () => {},
		clear: () => {},
	});
	return { getItem, setItem };
}

describe("loadSettings", () => {
	beforeEach(() => {
		vi.stubGlobal("localStorage", undefined);
	});
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("无 localStorage（SSR）返回默认", () => {
		expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
	});

	it("无存储内容返回默认", () => {
		mockStorage();
		expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
	});

	it("自定义清单地址：缺省为空串，非字符串回退，首尾空白去掉", () => {
		mockStorage();
		expect(loadSettings().bankManifestUrl).toBe("");

		const { setItem } = mockStorage();
		saveSettings({ ...DEFAULT_SETTINGS, bankManifestUrl: " https://example.test/m.json " });
		expect(setItem).toHaveBeenCalled();
		const stored = JSON.parse(
			String((setItem.mock.calls.at(-1)?.[1] as string) ?? "{}"),
		) as AppSettings;
		expect(stored.bankManifestUrl).toBe(" https://example.test/m.json ");

		mockStorage();
		localStorage.setItem(KEY, JSON.stringify({ bankManifestUrl: 42 }));
		expect(loadSettings().bankManifestUrl).toBe("");
	});

	it("JSON 损坏回退默认不抛错", () => {
		mockStorage().getItem.mockReturnValue("{broken json!!");
		expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
	});

	it("部分字段合并默认值", () => {
		mockStorage().getItem.mockReturnValue(
			JSON.stringify({ aiModel: "my-model" }),
		);
		const s = loadSettings();
		expect(s.aiModel).toBe("my-model");
		expect(s.aiBaseUrl).toBe("");
		expect(s.multiplier).toBe(1);
		expect(s.voice).toBe(DEFAULT_SETTINGS.voice);
		expect(s.chineseVoice).toBe(DEFAULT_SETTINGS.chineseVoice);
	});

	it("multiplier 越界被 clamp 到 [0.3, 3]", () => {
		mockStorage().getItem.mockReturnValue(
			JSON.stringify({ multiplier: 99, voice: "en-US-AvaNeural" }),
		);
		expect(loadSettings().multiplier).toBe(3);
		mockStorage().getItem.mockReturnValue(
			JSON.stringify({ multiplier: 0.01, voice: "en-US-AvaNeural" }),
		);
		expect(loadSettings().multiplier).toBe(0.3);
	});

	it("multiplier 非数字回退 1", () => {
		mockStorage().getItem.mockReturnValue(
			JSON.stringify({ multiplier: "abc", voice: "en-US-AvaNeural" }),
		);
		expect(loadSettings().multiplier).toBe(1);
	});

	it("无效 voice 回退默认音色", () => {
		mockStorage().getItem.mockReturnValue(
			JSON.stringify({ voice: "en-US-NoSuchVoice" }),
		);
		expect(loadSettings().voice).toBe(DEFAULT_SETTINGS.voice);
	});

	it("有效 voice 保留", () => {
		mockStorage().getItem.mockReturnValue(
			JSON.stringify({ voice: "en-US-ChristopherNeural" }),
		);
		expect(loadSettings().voice).toBe("en-US-ChristopherNeural");
	});

	it("英文与中文音色分别读取并各自校验", () => {
		mockStorage().getItem.mockReturnValue(
			JSON.stringify({
				voice: "en-GB-RyanNeural",
				chineseVoice: "zh-CN-YunjianNeural",
			}),
		);
		const s = loadSettings();
		expect(s.voice).toBe("en-GB-RyanNeural");
		expect(s.chineseVoice).toBe("zh-CN-YunjianNeural");
	});

	it("旧版单一下拉选中的 zh-* 音色迁移为中文音色，英文回落默认", () => {
		mockStorage().getItem.mockReturnValue(
			JSON.stringify({ voice: "zh-CN-YunxiNeural" }),
		);
		const s = loadSettings();
		expect(s.voice).toBe(ENGLISH_DEFAULT_VOICE);
		expect(s.chineseVoice).toBe("zh-CN-YunxiNeural");
	});

	it("旧版英文音色保留，中文音色使用默认", () => {
		mockStorage().getItem.mockReturnValue(
			JSON.stringify({ voice: "en-US-JennyNeural" }),
		);
		const s = loadSettings();
		expect(s.voice).toBe("en-US-JennyNeural");
		expect(s.chineseVoice).toBe(CHINESE_DEFAULT_VOICE);
	});

	it("中文音色字段填了英文音色时按白名单回落中文默认", () => {
		mockStorage().getItem.mockReturnValue(
			JSON.stringify({ voice: "en-US-AvaNeural", chineseVoice: "en-US-AvaNeural" }),
		);
		const s = loadSettings();
		expect(s.chineseVoice).toBe(CHINESE_DEFAULT_VOICE);
	});

	it("生成级别：缺省/非法回落初中，合法值保留", () => {
		mockStorage().getItem.mockReturnValue(JSON.stringify({ aiModel: "my-model" }));
		expect(DEFAULT_SETTINGS.contentLevel).toBe("junior");
		expect(loadSettings().contentLevel).toBe("junior");

		mockStorage().getItem.mockReturnValue(
			JSON.stringify({ contentLevel: "college" }),
		);
		expect(loadSettings().contentLevel).toBe("college");

		mockStorage().getItem.mockReturnValue(
			JSON.stringify({ contentLevel: "大学" }),
		);
		expect(loadSettings().contentLevel).toBe("junior");
	});
});

describe("saveSettings", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("写入完整 JSON", () => {
		const { setItem } = mockStorage();
		const s: AppSettings = { ...DEFAULT_SETTINGS, aiModel: "x" };
		saveSettings(s);
		expect(setItem).toHaveBeenCalledWith(
			KEY,
			JSON.stringify({ ...DEFAULT_SETTINGS, aiModel: "x" }),
		);
	});

	it("localStorage 抛错时静默", () => {
		vi.stubGlobal("localStorage", {
			setItem: () => {
				throw new Error("quota");
			},
		});
		expect(() => saveSettings({ ...DEFAULT_SETTINGS })).not.toThrow();
	});
});

describe("clampMultiplier", () => {
	it("边界值", () => {
		expect(clampMultiplier(0.3)).toBe(0.3);
		expect(clampMultiplier(3)).toBe(3);
		expect(clampMultiplier(0.29)).toBe(0.3);
		expect(clampMultiplier(3.01)).toBe(3);
		expect(clampMultiplier(1)).toBe(1);
	});
});

describe("isAiConfigured", () => {
	it("两端都填才为 true", () => {
		expect(
			isAiConfigured({
				...DEFAULT_SETTINGS,
				aiBaseUrl: "http://x",
				aiApiKey: "k",
			}),
		).toBe(true);
		expect(
			isAiConfigured({
				...DEFAULT_SETTINGS,
				aiBaseUrl: "http://x",
				aiApiKey: "",
			}),
		).toBe(false);
		expect(
			isAiConfigured({ ...DEFAULT_SETTINGS, aiBaseUrl: "", aiApiKey: "k" }),
		).toBe(false);
		expect(
			isAiConfigured({ ...DEFAULT_SETTINGS, aiBaseUrl: "  ", aiApiKey: "  " }),
		).toBe(false);
	});
});

describe("phoneticVoice", () => {
	it("已是 en-GB 时尊重用户选择，否则用英式默认", () => {
		expect(phoneticVoice("en-GB-RyanNeural")).toBe("en-GB-RyanNeural");
		expect(phoneticVoice("en-US-AvaNeural")).toBe(PHONETIC_DEFAULT_VOICE);
		expect(phoneticVoice("")).toBe(PHONETIC_DEFAULT_VOICE);
	});
});

describe("中英文音色独立设置与听写分组", () => {
	it("英文/中文下拉各自只含对应语言音色，默认值都在列表内", () => {
		expect(ENGLISH_VOICES.every((v) => !isChineseVoice(v.id))).toBe(true);
		expect(CHINESE_VOICES.map((v) => v.id)).toEqual([
			"zh-CN-XiaoxiaoNeural",
			"zh-CN-YunxiNeural",
			"zh-CN-YunjianNeural",
		]);
		expect(ENGLISH_VOICES.some((v) => v.id === ENGLISH_DEFAULT_VOICE)).toBe(true);
		expect(CHINESE_VOICES.some((v) => v.id === CHINESE_DEFAULT_VOICE)).toBe(true);
		expect(VOICES).toEqual([...ENGLISH_VOICES, ...CHINESE_VOICES]);
	});

	it("isChineseVoice 认 zh-CN / zh-TW / zh-HK，不认 en-*", () => {
		expect(isChineseVoice("zh-CN-XiaoxiaoNeural")).toBe(true);
		expect(isChineseVoice("zh-TW-HsiaoChenNeural")).toBe(true);
		expect(isChineseVoice("en-US-AvaNeural")).toBe(false);
		expect(isChineseVoice("en-GB-SoniaNeural")).toBe(false);
	});

	it("dictationVoice：含汉字用中文音色设置，其余用英文音色设置", () => {
		const voices = {
			voice: "en-US-JennyNeural",
			chineseVoice: "zh-CN-YunjianNeural",
		};
		expect(dictationVoice("图书馆", voices)).toBe("zh-CN-YunjianNeural");
		expect(dictationVoice("提心吊胆", voices)).toBe("zh-CN-YunjianNeural");
		expect(dictationVoice("apple", voices)).toBe("en-US-JennyNeural");
	});

	it("groupWordsByVoice：中英文分别用对应设置音色分组，顺序稳定", () => {
		const voices = {
			voice: "en-US-JennyNeural",
			chineseVoice: "zh-CN-YunjianNeural",
		};
		expect(
			groupWordsByVoice(
				["apple", "图书馆", "happy", "提心吊胆"],
				voices,
			),
		).toEqual([
			{ voice: "en-US-JennyNeural", words: ["apple", "happy"] },
			{ voice: "zh-CN-YunjianNeural", words: ["图书馆", "提心吊胆"] },
		]);
		// 纯英文/纯中文都只有一组（请求数与以前一致）
		expect(groupWordsByVoice(["apple", "banana"], voices)).toEqual([
			{ voice: "en-US-JennyNeural", words: ["apple", "banana"] },
		]);
		expect(groupWordsByVoice(["图书馆"], voices)).toEqual([
			{ voice: "zh-CN-YunjianNeural", words: ["图书馆"] },
		]);
		expect(groupWordsByVoice([], voices)).toEqual([]);
	});

	it("保存后可读回中英文两个独立音色", () => {
		const { setItem } = mockStorage();
		loadSettings();
		const stored: AppSettings = {
			...DEFAULT_SETTINGS,
			voice: "en-US-MichelleNeural",
			chineseVoice: "zh-CN-YunxiNeural",
		};
		setItem.mockClear();
		saveSettings(stored);
		const loaded = loadSettings();
		expect(loaded.voice).toBe("en-US-MichelleNeural");
		expect(loaded.chineseVoice).toBe("zh-CN-YunxiNeural");
	});

	it("白名单之外的中文变体仍回落中文默认音色", () => {
		mockStorage();
		vi.stubGlobal("localStorage", {
			getItem: () =>
				JSON.stringify({
					voice: "en-US-AvaNeural",
					chineseVoice: "zh-CN-liaoning-XiaobeiNeural",
				}),
			setItem: () => {},
			removeItem: () => {},
			clear: () => {},
		});
		expect(loadSettings().chineseVoice).toBe(CHINESE_DEFAULT_VOICE);
	});
});
