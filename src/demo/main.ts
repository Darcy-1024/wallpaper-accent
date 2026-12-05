import { applyHue, extractHueFromHexList, extractHueFromImage } from '../index.ts';
import './style.css';

type Preset = { name: string; stops: [string, string, string]; orb: string };

const PRESETS: Preset[] = [
  { name: 'Sakura Dusk', stops: ['#2d193c', '#c8558b', '#f8a5c2'], orb: '#ff7eb3' },
  { name: 'Deep Ocean', stops: ['#0b1e3b', '#0e7490', '#38bdf8'], orb: '#22d3ee' },
  { name: 'Emerald Mist', stops: ['#0d2b22', '#059669', '#6ee7b7'], orb: '#34d399' },
  { name: 'Golden Hour', stops: ['#3b1d0a', '#d97706', '#fcd34d'], orb: '#fb923c' },
  { name: 'Iris Twilight', stops: ['#1e1b4b', '#4f46e5', '#a78bfa'], orb: '#818cf8' },
];

function makeWallpaperDataUrl(preset: Preset): string {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 400;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 640, 400);
  grad.addColorStop(0, preset.stops[0]);
  grad.addColorStop(0.55, preset.stops[1]);
  grad.addColorStop(1, preset.stops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 400);

  const glow = ctx.createRadialGradient(460, 120, 15, 460, 120, 220);
  glow.addColorStop(0, preset.orb);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 640, 400);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 310);
  ctx.quadraticCurveTo(180, 235, 360, 295);
  ctx.quadraticCurveTo(510, 345, 640, 265);
  ctx.lineTo(640, 400);
  ctx.lineTo(0, 400);
  ctx.closePath();
  ctx.fill();

  return canvas.toDataURL('image/png');
}

const activeImg = document.getElementById('active-wallpaper') as HTMLImageElement;
const presetsEl = document.getElementById('presets')!;
const hueValueEl = document.getElementById('hue-value')!;
const sourceBadgeEl = document.getElementById('source-badge')!;
const cssSnippetEl = document.getElementById('css-snippet')!;
const hexInput = document.getElementById('hex-input') as HTMLInputElement;
const applyHexBtn = document.getElementById('apply-hex') as HTMLButtonElement;
const fileInput = document.getElementById('file-input') as HTMLInputElement;

function setThemeHue(hue: number, sourceLabel: string) {
  applyHue(hue, '--hue');
  hueValueEl.textContent = String(hue);
  sourceBadgeEl.textContent = sourceLabel;
  cssSnippetEl.textContent = `:root {\n  --hue: ${hue};\n  --accent: oklch(0.62 0.19 var(--hue));\n}`;
}

const presetUrls = PRESETS.map(makeWallpaperDataUrl);
const presetButtons: HTMLButtonElement[] = [];

function selectPreset(index: number) {
  presetButtons.forEach((btn, i) => btn.classList.toggle('active', i === index));
  activeImg.onload = () => {
    const hue = extractHueFromImage(activeImg);
    if (hue !== null) setThemeHue(hue, `Canvas · ${PRESETS[index].name}`);
  };
  activeImg.src = presetUrls[index];
}

PRESETS.forEach((preset, index) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'preset-btn';
  btn.title = preset.name;
  btn.innerHTML = `<img src="${presetUrls[index]}" alt="${preset.name}" />`;
  btn.addEventListener('click', () => selectPreset(index));
  presetsEl.appendChild(btn);
  presetButtons.push(btn);
});

applyHexBtn.addEventListener('click', () => {
  const colors = hexInput.value.split(',').map(s => s.trim()).filter(Boolean);
  const hue = extractHueFromHexList(colors);
  if (hue !== null) {
    presetButtons.forEach(btn => btn.classList.remove('active'));
    setThemeHue(hue, 'Hex Palette (Weighted OKLCH)');
  }
});

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  presetButtons.forEach(btn => btn.classList.remove('active'));
  activeImg.onload = () => {
    const hue = extractHueFromImage(activeImg);
    if (hue !== null) setThemeHue(hue, `Uploaded · ${file.name}`);
    URL.revokeObjectURL(url);
  };
  activeImg.src = url;
});

selectPreset(0);
