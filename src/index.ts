export type OklchColor = { l: number; c: number; h: number };

export function rgbToOklch(r255: number, g255: number, b255: number): OklchColor {
	const toLinear = (v: number) => {
		const s = v / 255;
		return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	const r = toLinear(r255);
	const g = toLinear(g255);
	const b = toLinear(b255);

	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

	const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
	const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
	const bLab = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
	const hue = (Math.atan2(bLab, a) * 180) / Math.PI;
	return { l: lightness, c: Math.hypot(a, bLab), h: hue < 0 ? hue + 360 : hue };
}

export function parseHexColor(hex: string): [number, number, number] | null {
	const clean = hex.trim().replace(/^#/, "");
	if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
	return [
		Number.parseInt(clean.slice(0, 2), 16),
		Number.parseInt(clean.slice(2, 4), 16),
		Number.parseInt(clean.slice(4, 6), 16),
	];
}

export function weightedCircularMeanHue(samples: OklchColor[]): number | null {
	let sinSum = 0;
	let cosSum = 0;
	let totalWeight = 0;

	for (const { l, c, h } of samples) {
		if (l < 0.14 || l > 0.92 || c < 0.025) continue;
		const weight = c * c * (1 - Math.abs(l - 0.55));
		const rad = (h * Math.PI) / 180;
		sinSum += Math.sin(rad) * weight;
		cosSum += Math.cos(rad) * weight;
		totalWeight += weight;
	}

	if (totalWeight <= 0) return null;
	const deg = (Math.atan2(sinSum, cosSum) * 180) / Math.PI;
	return Math.round(deg < 0 ? deg + 360 : deg) % 360;
}

export function extractHueFromHexList(hexColors: string[]): number | null {
	const samples: OklchColor[] = [];
	for (const hex of hexColors) {
		const rgb = parseHexColor(hex);
		if (rgb) samples.push(rgbToOklch(...rgb));
	}
	return weightedCircularMeanHue(samples);
}

export function extractHueFromPixels(data: Uint8ClampedArray | Uint8Array): number | null {
	const samples: OklchColor[] = [];
	for (let i = 0; i + 3 < data.length; i += 4) {
		if (data[i + 3] < 128) continue;
		samples.push(rgbToOklch(data[i], data[i + 1], data[i + 2]));
	}
	return weightedCircularMeanHue(samples);
}

export function extractHueFromImage(img: HTMLImageElement, sampleSize = 24): number | null {
	if (!img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) return null;

	const canvas = img.ownerDocument.createElement("canvas");
	canvas.width = sampleSize;
	canvas.height = sampleSize;
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!ctx) return null;
	ctx.drawImage(img, 0, 0, sampleSize, sampleSize);

	let pixels: ImageData;
	try {
		pixels = ctx.getImageData(0, 0, sampleSize, sampleSize);
	} catch (error) {
		// A cross-origin image can be displayed but unreadable by canvas.
		if (error instanceof DOMException && error.name === "SecurityError") return null;
		throw error;
	}
	return extractHueFromPixels(pixels.data);
}

export type WallpaperAccentOptions = {
	storageKey?: string;
	cssVar?: string;
	fallbackHue?: number | (() => number);
	eventName?: string;
	resolveActiveElement?: () => HTMLElement | null;
	isDisabled?: () => boolean;
	mediaQueries?: readonly string[];
};

export function applyHue(hue: number, cssVar = "--hue", target?: HTMLElement): void {
	const element = target ?? (typeof document === "undefined" ? undefined : document.documentElement);
	element?.style.setProperty(cssVar, String(hue));
}

function findImage(el: HTMLElement): HTMLImageElement | null {
	return el instanceof HTMLImageElement ? el : el.querySelector("img");
}

export function extractHueFromElement(el: HTMLElement, sampleSize?: number): number | null {
	const img = findImage(el);
	if (img) {
		const hue = extractHueFromImage(img, sampleSize);
		if (hue !== null) return hue;
	}

	const colors = el.getAttribute("data-lqip-colors")
		?? el.querySelector("[data-lqip-colors]")?.getAttribute("data-lqip-colors");
	return colors ? extractHueFromHexList(colors.split(",")) : null;
}

export function createWallpaperAccent({
	storageKey = "autoWallpaperHue",
	cssVar = "--hue",
	fallbackHue,
	eventName = "wallpaper-hue-change",
	resolveActiveElement,
	isDisabled,
	mediaQueries = [],
}: WallpaperAccentOptions = {}) {
	let enabledInMemory = false;
	let storageWriteFailed = false;
	let lastAppliedHue: number | null = null;
	let pendingImages = new WeakSet<HTMLImageElement>();
	let loadController = new AbortController();
	let mountCount = 0;

	function isEnabled(): boolean {
		if (typeof window === "undefined") return false;
		if (!storageWriteFailed) {
			try {
				enabledInMemory = window.localStorage.getItem(storageKey) === "true";
			} catch {
				// Keep the last known preference when storage cannot be read.
			}
		}
		return enabledInMemory;
	}

	function watchImage(img: HTMLImageElement): void {
		if (img.complete || pendingImages.has(img)) return;
		pendingImages.add(img);
		img.addEventListener("load", () => {
			pendingImages.delete(img);
			if (!isEnabled()) return;
			const active = resolveActiveElement?.();
			if (active && findImage(active) === img) apply();
		}, { once: true, signal: loadController.signal });
	}

	function apply(): number | null {
		if (typeof window === "undefined") return null;

		const auto = isEnabled() && !isDisabled?.();
		const active = auto ? resolveActiveElement?.() : null;
		const img = active ? findImage(active) : null;
		if (img) watchImage(img);
		const extracted = active ? extractHueFromElement(active) : null;
		if (auto && extracted === null) {
			const root = document.documentElement;
			const current = window.getComputedStyle(root).getPropertyValue(cssVar).trim();
			if (current && Number.isFinite(Number(current))) {
				lastAppliedHue = Number(current);
				return lastAppliedHue;
			}
			if (lastAppliedHue !== null) {
				applyHue(lastAppliedHue, cssVar);
				return lastAppliedHue;
			}
		}
		const hue = extracted ?? (typeof fallbackHue === "function" ? fallbackHue() : fallbackHue);
		if (hue === undefined) return null;

		applyHue(hue, cssVar);
		if (Number.isFinite(hue)) lastAppliedHue = hue;
		window.dispatchEvent(new CustomEvent(eventName, { detail: { hue, auto: extracted !== null } }));
		return hue;
	}

	function setEnabled(enabled: boolean): number | null {
		if (typeof window === "undefined") return null;
		enabledInMemory = enabled;
		try {
			window.localStorage.setItem(storageKey, String(enabled));
			storageWriteFailed = false;
		} catch {
			// A stale stored value must not override the in-memory preference.
			storageWriteFailed = true;
		}
		return apply();
	}

	function mount(events: readonly string[] = []): () => void {
		const controller = new AbortController();
		const { signal } = controller;
		if (typeof window === "undefined") return () => controller.abort();
		mountCount++;
		const cleanup = () => {
			if (signal.aborted) return;
			controller.abort();
			if (--mountCount === 0) {
				loadController.abort();
				loadController = new AbortController();
				pendingImages = new WeakSet<HTMLImageElement>();
			}
		};

		const sync = () => {
			if (isEnabled()) apply();
		};
		for (const event of events) {
			window.addEventListener(event, sync, { capture: true, signal });
		}
		for (const query of mediaQueries) {
			window.matchMedia(query).addEventListener("change", sync, { signal });
		}
		document.addEventListener("load", (event) => {
			if (!(event.target instanceof HTMLImageElement) || !isEnabled()) return;
			if (pendingImages.has(event.target)) return;
			const active = resolveActiveElement?.();
			if (active && event.target === findImage(active)) apply();
		}, { capture: true, signal });
		if (document.readyState === "loading") {
			document.addEventListener("DOMContentLoaded", sync, { once: true, signal });
		} else {
			sync();
		}
		return cleanup;
	}

	return { isEnabled, setEnabled, apply, mount };
}
