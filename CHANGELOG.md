# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-18

### Added

- `mediaQueries` option on `createWallpaperAccent` to watch responsive media queries (for example, desktop/mobile wallpaper switches) and re-extract the active hue when they change, with listeners cleaned up on unmount.
- Watch for pending active images and reapply the extracted hue once they finish loading.

### Changed

- Preserve the last valid hue (including an existing CSS custom property value such as `0`) while a wallpaper image is loading or yields no usable color, instead of resetting to the fallback hue.
- Guard `localStorage` reads and writes with `try`/`catch`; fall back to an in-memory preference when storage is blocked, and let a failed write override stale stored values until a later write succeeds.

## [0.1.0]

### Added

- Initial release: zero-dependency sRGB to OKLCH conversion, chroma- and lightness-weighted circular mean hue extraction, hex palette and RGBA pixel extraction, and downsampled canvas image extraction with `data-lqip-colors` fallback.
- `applyHue` helper and `createWallpaperAccent` browser controller with configurable storage key, CSS variable, fallback hue, DOM resolver, and custom change events.
- Interactive demo, TypeScript build, test suite, and CI workflow.
