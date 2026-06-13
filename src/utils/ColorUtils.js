// ColorUtils.js
// Color helpers for the neon/glow aesthetic. PixiJS wants colors as 0xRRGGBB
// integers, but design work (hue rotation, lerping) is far easier in HSL or
// per-channel RGB, so these functions convert back and forth.

import { clamp, lerp } from './MathUtils.js';

/** 0xRRGGBB → {r, g, b} with each channel 0–255. */
export function hexToRgb(hex) {
  return {
    r: (hex >> 16) & 0xff,
    g: (hex >> 8) & 0xff,
    b: hex & 0xff,
  };
}

/** {r, g, b} (0–255 each) → 0xRRGGBB. Channels are clamped for safety. */
export function rgbToHex({ r, g, b }) {
  return (
    (clamp(Math.round(r), 0, 255) << 16) |
    (clamp(Math.round(g), 0, 255) << 8) |
    clamp(Math.round(b), 0, 255)
  );
}

/**
 * HSL → 0xRRGGBB.
 * h: 0–360 degrees, s and l: 0–1.
 * This is the workhorse for rainbow/hue-cycling effects (Prismatica, the
 * Party mode TODOs): increment `h` each frame and you get a smooth rainbow.
 */
export function hslToHex(h, s, l) {
  // Normalize hue into [0, 360).
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s; // chroma
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60)       { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else              { r = c; b = x; }
  return rgbToHex({ r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 });
}

/**
 * Lerp between two hex colors per RGB channel. t=0 → a, t=1 → b.
 * Note: RGB lerp can pass through muddy midpoints for very different hues;
 * for rainbow effects prefer hslToHex with an animated hue instead.
 */
export function hexLerp(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex({
    r: lerp(ca.r, cb.r, t),
    g: lerp(ca.g, cb.g, t),
    b: lerp(ca.b, cb.b, t),
  });
}

/**
 * Additive blend of two hex colors (channel-wise sum, clamped to white).
 * Mirrors what PIXI.BLEND_MODES.ADD does on the GPU — useful when you want
 * to precompute the "hot" color two overlapping glows would produce.
 */
export function additiveBlend(a, b) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex({ r: ca.r + cb.r, g: ca.g + cb.g, b: ca.b + cb.b });
}
