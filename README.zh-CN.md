# wallpaper-accent

[English](./README.md) | 简体中文

[![CI](https://github.com/Darcy-1024/wallpaper-accent/actions/workflows/ci.yml/badge.svg)](https://github.com/Darcy-1024/wallpaper-accent/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-A855F7)](https://darcy-1024.github.io/wallpaper-accent/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

一个零依赖的 TypeScript OKLCH 壁纸自适应强调色相提取器与浏览器控制器，采用色度加权的循环均值计算，并提供交互式预览演示。

👉 **[在线体验 Demo](https://darcy-1024.github.io/wallpaper-accent/)**

- 零外部依赖，直接将 sRGB 颜色转换为标准 OKLCH（`L`、`C`、`H`）。
- 计算按色度与明度加权的循环均值色相（可正确处理跨越 `355°` / `5°` 的环绕），并自动过滤接近纯黑、纯白及低色度的灰色像素。
- 支持对图片（`HTMLImageElement`）进行降采样 `<canvas>` 提取、读取原始 RGBA 像素缓冲区，以及解析十六进制色板（为受 CORS 保护的图片提供 `data-lqip-colors` 回退）。
- 提供解耦的浏览器控制器（`createWallpaperAccent`），用于写入 CSS 自定义属性（默认 `--hue`）、持久化自动模式偏好并派发自定义变更事件。
- 在壁纸图片加载期间保留上一个有效色相，并在 `localStorage` 不可用时优雅地回退到内存状态。

## v0.2.0 新增内容

- **图片加载期间保留上一个有效色相** —— 当新的壁纸图片尚未加载完成时，控制器会保持当前 CSS 色相（包括已有的 `0` 等值），而不会重置为回退色。每个待加载图片只注册一次 `load` 监听，并在当前生效的图片加载完成后重新应用色相。
- **通过 `mediaQueries` 响应式切换壁纸** —— 向 `createWallpaperAccent` 传入媒体查询字符串列表；在挂载期间，控制器会监听 `matchMedia` 的变更事件，并重新从当前生效元素中提取色相，从而在桌面端 / 移动端壁纸切换时自动更新。卸载时会移除监听器。
- **优雅的 `localStorage` 回退** —— 存储访问均包裹在 `try`/`catch` 中。当读写抛出异常（例如在隐私模式或受限环境中的 `SecurityError`）时，控制器会使用内存中的偏好；在后续写入成功之前，写入失败会优先于可能过期的已存储值。

## 快速开始

需要 Node.js 22.18+ 或 24+。

```sh
npm install
npm run dev
```

运行 `npm run check` 进行 TypeScript 类型检查，运行 `npm test` 执行 `node:test` 测试套件，或运行 `npm run build` 构建库与静态演示页面。

## 用法

```ts
import { applyHue, extractHueFromImage, extractHueFromHexList } from "wallpaper-accent";

const hue = extractHueFromImage(imgElement) ?? extractHueFromHexList(["#1e1b4b", "#6366f1"]);
if (hue !== null) {
  applyHue(hue, "--hue");
}
```

## API

| 导出 | 用途 |
| --- | --- |
| `rgbToOklch(r, g, b)` | 将 sRGB（`0–255`）转换为 OKLCH 空间中的 `{ l, c, h }`。 |
| `weightedCircularMeanHue(samples)` | 计算按 `c² × (1 - \|l - 0.55\|)` 加权的 `0–359°` 循环均值色相（取整）。 |
| `extractHueFromHexList(hexColors)` | 从 6 位十六进制颜色字符串列表中提取 OKLCH 色相。 |
| `extractHueFromPixels(rgba)` | 从 RGBA 像素缓冲区中提取 OKLCH 色相（忽略 alpha `< 128` 的像素）。 |
| `extractHueFromImage(img, sampleSize?)` | 在 canvas 上对 `HTMLImageElement` 降采样（默认 `24×24`）并提取强调色相；遇到 CORS `SecurityError` 时返回 `null`。 |
| `extractHueFromElement(el, sampleSize?)` | 优先尝试图片 canvas 提取，失败时回退到 `data-lqip-colors`。 |
| `applyHue(hue, cssVar?, target?)` | 将提取的色相度数写入 CSS 自定义属性（默认写入 `:root` 的 `--hue`）。 |
| `createWallpaperAccent(options?)` | 创建带状态的控制器（`isEnabled`、`setEnabled`、`apply`、`mount`），可配置回退色相、存储键、DOM 解析器、`isDisabled` 检查以及用于响应式壁纸的 `mediaQueries`。 |

## 参与贡献

Issue → 分支 → PR → CI 流程请参阅 [CONTRIBUTING.md](CONTRIBUTING.md)。

提取自 [Darcy-1024/dcelysion-blog](https://github.com/Darcy-1024/dcelysion-blog)。基于 [MIT License](LICENSE) 发布。
