import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { createWallpaperAccent, extractHueFromHexList, extractHueFromPixels, rgbToOklch } from "./index.ts";

test("converts sRGB primaries to OKLCH", () => {
	const primaries = [
		{ rgb: [255, 0, 0], expected: [0.62796, 0.25768, 29.234] },
		{ rgb: [0, 255, 0], expected: [0.86644, 0.29483, 142.495] },
		{ rgb: [0, 0, 255], expected: [0.45201, 0.31321, 264.052] },
	] as const;
	for (const { rgb, expected: [lightness, chroma, hue] } of primaries) {
		const { l, c, h } = rgbToOklch(rgb[0], rgb[1], rgb[2]);
		assert.ok(Math.abs(l - lightness) < 0.0001);
		assert.ok(Math.abs(c - chroma) < 0.0001);
		assert.ok(Math.abs(h - hue) < 0.01);
	}
});

test("extracts a circular hue and filters dark, light, and gray colors", () => {
	const excluded = ["#050000", "#ffff80", "#888888"];
	assert.equal(extractHueFromHexList(excluded), null);
	assert.equal(extractHueFromHexList(["#cd4686"]), 355);
	assert.equal(extractHueFromHexList(["#d24572"]), 5);
	assert.equal(extractHueFromHexList(["#cd4686", "#d24572", ...excluded]), 0);
});

test("ignores RGBA pixels below half opacity", () => {
	assert.equal(extractHueFromPixels(new Uint8Array([0, 0, 255, 127])), null);
	assert.equal(extractHueFromPixels(new Uint8ClampedArray([
		0, 0, 255, 127,
		255, 0, 0, 128,
	])), 29);
});

class MockImage extends EventTarget {
	complete = true;
	naturalWidth = 1;
	naturalHeight = 1;
	ownerDocument = {
		createElement: () => ({
			getContext: () => ({
				drawImage: () => {},
				getImageData: () => ({ data: this.pixels }),
			}),
		}),
	};
	pixels: Uint8Array;

	constructor(pixels: number[]) {
		super();
		this.pixels = new Uint8Array(pixels);
	}

	getAttribute() { return null; }
	querySelector() { return null; }

	finishLoading() {
		this.complete = true;
		this.dispatchEvent(new Event("load"));
	}
}

function mockBrowser(t: TestContext) {
	const properties = new Map<string, string>();
	const style = {
		setProperty: (key: string, value: string) => properties.set(key, value),
		getPropertyValue: (key: string) => properties.get(key) ?? "",
	};
	const preferences = new Map([["autoWallpaperHue", "true"]]);
	const storage = {
		getItem: (key: string) => preferences.get(key) ?? null,
		setItem: (key: string, value: string) => preferences.set(key, value),
	};
	const media = new Map<string, EventTarget>();
	const changes: { hue: number; auto: boolean }[] = [];
	const mockWindow = Object.assign(new EventTarget(), {
		localStorage: storage,
		getComputedStyle: () => style,
		matchMedia: (query: string) => {
			if (!media.has(query)) media.set(query, new EventTarget());
			return media.get(query)!;
		},
	});
	const mockDocument = Object.assign(new EventTarget(), {
		documentElement: { style },
		readyState: "complete",
	});
	for (const [key, value] of Object.entries({
		window: mockWindow,
		document: mockDocument,
		HTMLImageElement: MockImage,
	})) {
		const original = Object.getOwnPropertyDescriptor(globalThis, key);
		Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
		t.after(() => {
			if (original) Object.defineProperty(globalThis, key, original);
			else Reflect.deleteProperty(globalThis, key);
		});
	}
	mockWindow.addEventListener("wallpaper-hue-change", (event) => {
		changes.push((event as CustomEvent).detail);
	});
	return { style, storage, preferences, media, changes, mockWindow };
}

test("keeps the last hue until an incomplete wallpaper loads, with one listener per image", (t) => {
	const { style, changes } = mockBrowser(t);
	let active = new MockImage([255, 0, 0, 255]);
	const controller = createWallpaperAccent({
		fallbackHue: 180,
		resolveActiveElement: () => active as unknown as HTMLImageElement,
	});
	assert.equal(controller.apply(), 29);
	active = new MockImage([0, 0, 255, 255]);
	active.complete = false;
	assert.equal(controller.apply(), 29);
	assert.equal(controller.apply(), 29);
	assert.equal(style.getPropertyValue("--hue"), "29");
	assert.deepEqual(changes, [{ hue: 29, auto: true }]);
	active.finishLoading();
	assert.equal(style.getPropertyValue("--hue"), "264");
	assert.deepEqual(changes, [{ hue: 29, auto: true }, { hue: 264, auto: true }]);
	active.pixels = new Uint8Array([128, 128, 128, 255]);
	assert.equal(controller.apply(), 264);
	assert.equal(style.getPropertyValue("--hue"), "264");
	assert.equal(controller.setEnabled(false), 180);
	assert.equal(style.getPropertyValue("--hue"), "180");
	assert.deepEqual(changes.at(-1), { hue: 180, auto: false });
});

test("preserves an existing CSS hue, including zero, and uses the fallback before any valid hue exists", (t) => {
	const { style } = mockBrowser(t);
	const controller = createWallpaperAccent({ cssVar: "--accent-hue", fallbackHue: 180 });
	style.setProperty("--accent-hue", "0");
	assert.equal(controller.apply(), 0);
	assert.equal(style.getPropertyValue("--accent-hue"), "0");
	style.setProperty("--accent-hue", "");
	assert.equal(controller.apply(), 0);
	assert.equal(style.getPropertyValue("--accent-hue"), "0");
	const fresh = createWallpaperAccent({ fallbackHue: 180 });
	style.setProperty("--hue", "invalid");
	assert.equal(fresh.apply(), 180);
	assert.equal(style.getPropertyValue("--hue"), "180");
});

test("does not reapply the hue when an inactive image or an image after disabling loads", (t) => {
	const { style, changes } = mockBrowser(t);
	const first = new MockImage([255, 0, 0, 255]);
	first.complete = false;
	let active = first;
	const controller = createWallpaperAccent({
		fallbackHue: 180,
		resolveActiveElement: () => active as unknown as HTMLImageElement,
	});
	controller.apply();
	active = new MockImage([0, 0, 255, 255]);
	active.complete = false;
	controller.apply();
	first.finishLoading();
	assert.equal(changes.length, 1);
	controller.setEnabled(false);
	active.finishLoading();
	assert.equal(style.getPropertyValue("--hue"), "180");
	assert.equal(changes.length, 2);
});

test("syncs responsive wallpapers when a watched media query changes and cleans up on unmount", (t) => {
	const { style, media } = mockBrowser(t);
	const query = "(max-width: 768px)";
	let active = new MockImage([255, 0, 0, 255]);
	const controller = createWallpaperAccent({
		fallbackHue: 180,
		mediaQueries: [query],
		resolveActiveElement: () => active as unknown as HTMLImageElement,
	});
	const cleanup = controller.mount();
	assert.equal(style.getPropertyValue("--hue"), "29");
	active = new MockImage([0, 0, 255, 255]);
	media.get(query)!.dispatchEvent(new Event("change"));
	assert.equal(style.getPropertyValue("--hue"), "264");
	controller.setEnabled(false);
	active = new MockImage([255, 0, 0, 255]);
	media.get(query)!.dispatchEvent(new Event("change"));
	assert.equal(style.getPropertyValue("--hue"), "180");
	controller.setEnabled(true);
	active = new MockImage([0, 0, 255, 255]);
	active.complete = false;
	media.get(query)!.dispatchEvent(new Event("change"));
	cleanup();
	active.finishLoading();
	media.get(query)!.dispatchEvent(new Event("change"));
	assert.equal(style.getPropertyValue("--hue"), "29");
});

test("uses in-memory preference when both storage reads and writes throw SecurityError", (t) => {
	const { style, storage } = mockBrowser(t);
	const denyAccess = () => { throw new DOMException("Storage blocked", "SecurityError"); };
	storage.getItem = denyAccess;
	storage.setItem = denyAccess;
	const image = new MockImage([255, 0, 0, 255]);
	const controller = createWallpaperAccent({
		fallbackHue: 180,
		resolveActiveElement: () => image as unknown as HTMLImageElement,
	});
	assert.equal(controller.isEnabled(), false);
	assert.equal(controller.setEnabled(true), 29);
	assert.equal(controller.isEnabled(), true);
	assert.equal(controller.setEnabled(false), 180);
	assert.equal(controller.isEnabled(), false);
	assert.equal(style.getPropertyValue("--hue"), "180");
});

test("a failed storage write overrides stale readable values until a write succeeds", (t) => {
	const { storage } = mockBrowser(t);
	const setItem = storage.setItem;
	storage.setItem = () => { throw new DOMException("Storage blocked", "SecurityError"); };
	const controller = createWallpaperAccent({ fallbackHue: 180 });
	assert.equal(controller.isEnabled(), true);
	controller.setEnabled(false);
	assert.equal(controller.isEnabled(), false);
	assert.equal(storage.getItem("autoWallpaperHue"), "true");
	controller.setEnabled(true);
	assert.equal(controller.isEnabled(), true);
	storage.setItem = setItem;
	controller.setEnabled(false);
	assert.equal(storage.getItem("autoWallpaperHue"), "false");
	storage.setItem("autoWallpaperHue", "true");
	assert.equal(controller.isEnabled(), true);
});
