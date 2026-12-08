// Reads a photo's own quality — size, light and focus — from its pixels.
//
// Used when the face model finds no face: the visitor still gets a real
// answer about the file they chose (why it could not be rated and what to
// change) instead of a dead end. Pure functions: the component hands in the
// RGBA bytes of a small canvas copy of the photo.

export type PhotoQuality = {
  /** Pixel size of the original photo. */
  width: number;
  height: number;
  /** Mean luma of the frame, 0–100. */
  light: number;
  /** High-frequency detail (Laplacian variance), 0–100. */
  focus: number;
};

/** Verdict thresholds, said as words a visitor can act on. */
export const QUALITY_BOUNDS = {
  smallSide: 480, // below this a face has too few pixels to measure
  dark: 25,
  bright: 88,
  sharp: 25,
  soft: 8,
} as const;

/**
 * @param data RGBA bytes, row-major, `w × h`.
 * @param fullW/`fullH` the original photo's size, reported as is.
 */
export function analyzePixels(
  data: Uint8ClampedArray | Uint8Array,
  w: number,
  h: number,
  fullW: number,
  fullH: number,
): PhotoQuality {
  const n = Math.max(0, w * h);
  const luma = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const p = i * 4;
    const v = 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
    luma[i] = v;
    sum += v;
  }
  const mean = n ? sum / n : 0;

  // Laplacian variance: sharp edges raise it, a soft or blurred frame keeps
  // it near zero. Scaled onto 0–100 so the readout is a score, not a raw
  // float nobody can place.
  let s = 0;
  let s2 = 0;
  let c = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = 4 * luma[i] - luma[i - 1] - luma[i + 1] - luma[i - w] - luma[i + w];
      s += lap;
      s2 += lap * lap;
      c++;
    }
  }
  const variance = c ? s2 / c - (s / c) * (s / c) : 0;

  return {
    width: Math.round(fullW),
    height: Math.round(fullH),
    light: Math.round(Math.min(100, Math.max(0, (mean / 255) * 100))),
    focus: Math.round(Math.min(100, Math.max(0, variance / 6))),
  };
}

export type QualityVerdict = "sizeOk" | "sizeSmall" | "lightDark" | "lightEven" | "lightBright" | "focusSoft" | "focusOk";

export function qualityVerdicts(q: PhotoQuality): QualityVerdict[] {
  return [
    Math.min(q.width, q.height) >= QUALITY_BOUNDS.smallSide ? "sizeOk" : "sizeSmall",
    q.light < QUALITY_BOUNDS.dark ? "lightDark" : q.light > QUALITY_BOUNDS.bright ? "lightBright" : "lightEven",
    q.focus >= QUALITY_BOUNDS.sharp ? "focusOk" : "focusSoft",
  ];
}
