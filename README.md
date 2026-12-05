# wallpaper-accent

[![CI](https://github.com/Darcy-1024/wallpaper-accent/actions/workflows/ci.yml/badge.svg)](https://github.com/Darcy-1024/wallpaper-accent/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-A855F7)](https://darcy-1024.github.io/wallpaper-accent/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A zero-dependency TypeScript OKLCH wallpaper adaptive accent hue extractor and browser controller with chroma-weighted circular mean calculation and interactive preview demo.

👉 **[Try the Live Demo](https://darcy-1024.github.io/wallpaper-accent/)**

- Converts sRGB colors directly to standard OKLCH (`L`, `C`, `H`) with zero external dependencies.
- Computes a chroma- and lightness-weighted circular mean hue (correctly wrapping across `355°` / `5°`), automatically filtering near-black, near-white, and low-chroma gray pixels.
- Supports downsampled `<canvas>` extraction from images (`HTMLImageElement`), raw RGBA pixel buffers, and hex color palettes (`data-lqip-colors` fallback for CORS-protected images).
- Ships a decoupled browser controller (`createWallpaperAccent`) that writes a CSS custom property (default `--hue`), persists auto-mode preference, and dispatches custom change events.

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
| `createWallpaperAccent(options?)` | Create a stateful controller (`isEnabled`, `setEnabled`, `apply`, `mount`) with configurable fallback hue, storage key, and DOM resolver. |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the Issue → Branch → PR → CI workflow.

Extracted from [Darcy-1024/dcelysion-blog](https://github.com/Darcy-1024/dcelysion-blog). Released under the [MIT License](LICENSE).
