# wallpaper-accent

English | [简体中文](./README.zh-CN.md)

[![CI](https://github.com/Darcy-1024/wallpaper-accent/actions/workflows/ci.yml/badge.svg)](https://github.com/Darcy-1024/wallpaper-accent/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-A855F7)](https://darcy-1024.github.io/wallpaper-accent/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A zero-dependency TypeScript OKLCH wallpaper adaptive accent hue extractor and browser controller with chroma-weighted circular mean calculation and interactive preview demo.

👉 **[Try the Live Demo](https://darcy-1024.github.io/wallpaper-accent/)**

- Converts sRGB colors directly to standard OKLCH (`L`, `C`, `H`) with zero external dependencies.
- Computes a chroma- and lightness-weighted circular mean hue (correctly wrapping across `355°` / `5°`), automatically filtering near-black, near-white, and low-chroma gray pixels.
- Supports downsampled `<canvas>` extraction from images (`HTMLImageElement`), raw RGBA pixel buffers, and hex color palettes (`data-lqip-colors` fallback for CORS-protected images).
- Ships a decoupled browser controller (`createWallpaperAccent`) that writes a CSS custom property (default `--hue`), persists auto-mode preference, and dispatches custom change events.
- Preserves the last valid hue while a new wallpaper image is still loading, and gracefully falls back to in-memory state when `localStorage` is unavailable.

## What's new in v0.2.0

- **Preserve the last valid hue during image loads** — while a new wallpaper image is incomplete, the controller keeps the current CSS hue (including an existing value such as `0`) instead of resetting to the fallback. It attaches a single `load` listener per pending image and reapplies once the active image finishes loading.
- **Responsive wallpaper switching with `mediaQueries`** — pass a list of media query strings to `createWallpaperAccent`; while mounted, the controller listens for `matchMedia` change events and re-extracts the hue from the active element, so desktop/mobile wallpapers update automatically. Listeners are removed on unmount.
- **Graceful `localStorage` fallback** — storage access is wrapped in `try`/`catch`. When reads or writes throw (for example, `SecurityError` in private or restricted contexts), the controller keeps an in-memory preference, and a failed write takes precedence over stale readable values until a later write succeeds.

## Quick start

Requires Node.js 22.18+ or 24+.

```sh
npm install
npm run dev
```

Run `npm run check` for TypeScript diagnostics, `npm test` for the `node:test` suite, or `npm run build` to build the library and static demo.

## Usage

```ts
import { applyHue, extractHueFromImage, extractHueFromHexList } from "wallpaper-accent";

const hue = extractHueFromImage(imgElement) ?? extractHueFromHexList(["#1e1b4b", "#6366f1"]);
if (hue !== null) {
  applyHue(hue, "--hue");
}
```

## API

| Export | Purpose |
| --- | --- |
| `rgbToOklch(r, g, b)` | Convert sRGB (`0–255`) to `{ l, c, h }` in OKLCH space. |
| `weightedCircularMeanHue(samples)` | Compute the rounded `0–359°` circular mean hue weighted by `c² × (1 - \|l - 0.55\|)`. |
| `extractHueFromHexList(hexColors)` | Extract an OKLCH hue from a list of 6-digit hex strings. |
| `extractHueFromPixels(rgba)` | Extract an OKLCH hue from an RGBA pixel buffer (ignoring alpha `< 128`). |
| `extractHueFromImage(img, sampleSize?)` | Downsample an `HTMLImageElement` on canvas (default `24×24`) and extract its accent hue; returns `null` on CORS `SecurityError`. |
| `extractHueFromElement(el, sampleSize?)` | Try image canvas extraction first, then fall back to `data-lqip-colors`. |
| `applyHue(hue, cssVar?, target?)` | Write the extracted hue degree to a CSS custom property (default `--hue` on `:root`). |
| `createWallpaperAccent(options?)` | Create a stateful controller (`isEnabled`, `setEnabled`, `apply`, `mount`) with configurable fallback hue, storage key, DOM resolver, `isDisabled` check, and `mediaQueries` for responsive wallpapers. |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the Issue → Branch → PR → CI workflow.

Extracted from [Darcy-1024/dcelysion-blog](https://github.com/Darcy-1024/dcelysion-blog). Released under the [MIT License](LICENSE).
