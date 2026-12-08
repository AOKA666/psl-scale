// The 0–8 PSL ladder, half-point steps, tier names as the site's tier table
// states them (content/home.json, "PSL scale tiers, per the community
// reference"). The engine and the ladder component both read from here so
// the score a visitor sees always names the tier the table names.

export type Tier = {
  /** The integer PSL score the tier starts at. */
  score: number;
  label: string;
  meaning: string;
};

export const TIERS: Tier[] = [
  { score: 0, label: "Bottom of scale", meaning: "Equivalent to the bottom 0.01% of people" },
  { score: 1, label: "Very low", meaning: "Severe disproportion across most features" },
  { score: 2, label: "Low", meaning: "Multiple notably unattractive features" },
  { score: 3, label: "Below median", meaning: "Some clearly below-average features" },
  { score: 4, label: "Median", meaning: "An average face, matching the midpoint of the population" },
  { score: 5, label: "Above median", meaning: "Clear, consistent above-average features" },
  { score: 6, label: "High", meaning: "Very attractive; modern recalibration puts the gigachad range around 6.5" },
  { score: 7, label: "Elite", meaning: "Modeled-level looks" },
  { score: 8, label: "Perfect", meaning: "A theoretical ceiling few if any faces reach" },
];

/** The tier a (half-point) score sits in. */
export function tierFor(score: number): Tier {
  const base = Math.min(8, Math.max(0, Math.floor(score)));
  return TIERS[base];
}
