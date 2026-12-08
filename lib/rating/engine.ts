// The measuring engine: facial landmarks → proportions → a 0–8 PSL score.
//
// Pure functions, no DOM and no MediaPipe import here: the tool component
// hands it the 468 normalized landmarks FaceLandmarker found and gets back
// the measurements, the per-feature scores and the final result. Every
// distance is a fraction of the face's own width, so photo size and
// resolution cancel out; angles are degrees.

export type Pt = { x: number; y: number };

/** MediaPipe FaceMesh landmark indices used by the measurements. */
export const IDX = {
  headTop: 10,
  glabella: 9,
  noseTip: 1,
  subnasale: 2,
  chin: 152,
  eyeLOuter: 33,
  eyeLInner: 133,
  eyeRInner: 362,
  eyeROuter: 263,
  mouthL: 61,
  mouthR: 291,
  faceL: 234,
  faceR: 454,
  gonionL: 172,
  gonionR: 397,
  lipTop: 0,
  lipBottom: 17,
} as const;

/** Paired landmarks mirrored across the midline, for the symmetry measure. */
const MIRROR_PAIRS: Array<[number, number]> = [
  [IDX.eyeLOuter, IDX.eyeROuter],
  [IDX.eyeLInner, IDX.eyeRInner],
  [IDX.mouthL, IDX.mouthR],
  [105, 334], // brows
  [50, 280], // cheeks
  [205, 425],
  [IDX.gonionL, IDX.gonionR],
  [IDX.faceL, IDX.faceR],
];

export type Measurements = {
  /** Mean deviation of mirrored points from the face's midline, as a share of face width. */
  symmetryDeviation: number;
  /** How far the three vertical bands are from equal thirds, as a share of face height. */
  thirdsDeviation: number;
  /** Bigonial width / bizygomatic width. Community ideal sits near 0.75. */
  jawRatio: number;
  /** Mean canthal tilt in degrees; positive means the outer corner sits higher. */
  canthalTilt: number;
  /** Interocular distance / bizygomatic width. Community ideal sits near 0.46. */
  eyeSpacing: number;
};

export type FeatureScore = {
  key: "symmetry" | "thirds" | "jaw" | "canthal" | "harmony";
  value: number;
};

export type Rating = {
  /** Final 0–8 score, snapped to half points. */
  score: number;
  tierLabel: string;
  tierMeaning: string;
  /** Estimated share of the population at or below this score, 0–100. */
  percentile: number;
  features: FeatureScore[];
  measurements: Measurements;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function measure(pts: Pt[]): Measurements {
  const p = (i: number) => pts[i];
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  const faceWidth = dist(p(IDX.faceL), p(IDX.faceR));
  const faceHeight = dist(p(IDX.headTop), p(IDX.chin));

  // Midline: the mean x of the points that sit on it in a straight-on face.
  const midlineX =
    [IDX.headTop, IDX.glabella, IDX.noseTip, IDX.subnasale, IDX.chin].reduce((s, i) => s + p(i).x, 0) / 5;

  // Symmetry: how far each mirrored point-pair's centre drifts off the
  // midline (yaw shows up here), plus how uneven the pairs are.
  const pairDrifts = MIRROR_PAIRS.map(([a, b]) => {
    const c = mid(p(a), p(b));
    return Math.abs(c.x - midlineX) / faceWidth;
  });
  const widthAsymmetry = MIRROR_PAIRS.map(
    ([a, b]) => Math.abs(dist(p(IDX.headTop), p(a)) - dist(p(IDX.headTop), p(b))) / faceWidth,
  );
  const symmetryDeviation =
    (pairDrifts.reduce((s, d) => s + d, 0) + widthAsymmetry.reduce((s, d) => s + d, 0)) /
    (pairDrifts.length + widthAsymmetry.length);

  // Facial thirds: hairline→glabella, glabella→subnasale, subnasale→chin,
  // compared with equal thirds of face height.
  const thirds = [
    dist(p(IDX.headTop), p(IDX.glabella)),
    dist(p(IDX.glabella), p(IDX.subnasale)),
    dist(p(IDX.subnasale), p(IDX.chin)),
  ].map((seg) => seg / faceHeight);
  const thirdsDeviation =
    thirds.reduce((s, seg) => s + Math.abs(seg - 1 / 3), 0) / 3;

  const jawRatio = dist(p(IDX.gonionL), p(IDX.gonionR)) / faceWidth;

  // Canthal tilt: angle of inner→outer canthus vs horizontal, both eyes.
  const tiltOf = (inner: Pt, outer: Pt) => {
    const dx = Math.abs(outer.x - inner.x);
    const dy = inner.y - outer.y; // positive when the outer corner is higher
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  };
  const canthalTilt =
    (tiltOf(p(IDX.eyeLInner), p(IDX.eyeLOuter)) + tiltOf(p(IDX.eyeRInner), p(IDX.eyeROuter))) / 2;

  const eyeSpacing = dist(mid(p(IDX.eyeLOuter), p(IDX.eyeLInner)), mid(p(IDX.eyeRInner), p(IDX.eyeROuter))) / faceWidth;

  return { symmetryDeviation, thirdsDeviation, jawRatio, canthalTilt, eyeSpacing };
}

/** One feature's 0–8 score from its measurement. Each curve is centred on
 * the proportion the community calls good and falls away from it. */
function featureScores(m: Measurements): FeatureScore[] {
  const symmetry = clamp(7.6 - m.symmetryDeviation * 90, 1, 8);
  const thirds = clamp(7.6 - m.thirdsDeviation * 18, 1, 8);
  const jaw = clamp(7.6 - Math.abs(m.jawRatio - 0.75) * 22, 1, 8);
  // A negative (downward) tilt costs more than a shallow positive one.
  const canthal = clamp(
    6.6 + (m.canthalTilt - 5) * 0.35 + Math.min(0, m.canthalTilt) * 1.6,
    0.5,
    8,
  );
  const eyeSpacing = clamp(7.2 - Math.abs(m.eyeSpacing - 0.46) * 22, 1, 8);
  const harmony =
    0.26 * symmetry + 0.24 * thirds + 0.2 * jaw + 0.16 * canthal + 0.14 * eyeSpacing;
  return [
    { key: "symmetry", value: snapHalf(symmetry) },
    { key: "thirds", value: snapHalf(thirds) },
    { key: "jaw", value: snapHalf(jaw) },
    { key: "canthal", value: snapHalf(canthal) },
    { key: "harmony", value: snapHalf(harmony) },
  ];
}

const snapHalf = (v: number) => Math.round(clamp(v, 0, 8) * 2) / 2;

/** The standard normal CDF (Abramowitz & Stegun 7.1.26 is overkill here;
 * this erf approximation is good to ~1e-4, far finer than half a point). */
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p =
    d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z >= 0 ? 1 - p : p;
}

export function rate(pts: Pt[]): Rating {
  const measurements = measure(pts);
  const features = featureScores(measurements);
  const harmony = features.find((f) => f.key === "harmony")!.value;
  // A result that cannot sit on the ladder is pulled to the ladder's ends;
  // scores below 1 or above 7.5 mean the photo, not the face, is talking.
  const score = snapHalf(clamp(harmony, 1, 7.5));
  // The community treats 4 as the population median; ±1.1 points is one
  // standard deviation, which keeps percentiles honest rather than flattering.
  const percentile = clamp(normalCdf((score - 4) / 1.1) * 100, 0.01, 99.9);
  return { score, percentile, features, measurements, ...tierText(score) };
}

function tierText(score: number): { tierLabel: string; tierMeaning: string } {
  const base = Math.min(8, Math.max(0, Math.floor(score)));
  const tiers = TIERS_LAZY();
  return { tierLabel: tiers[base].label, tierMeaning: tiers[base].meaning };
}

import { TIERS } from "./ladder";
const TIERS_LAZY = () => TIERS;
