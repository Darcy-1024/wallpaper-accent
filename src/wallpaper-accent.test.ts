import assert from "node:assert/strict";
import { test } from "node:test";
import { extractHueFromHexList, extractHueFromPixels, rgbToOklch } from "./index.ts";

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
