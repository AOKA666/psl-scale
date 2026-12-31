// Figures drawn in code for /psl-scale-explained/. Each one sits in a Section's
// aside and is built from numbers the page's own copy already states (the tier
// table, the worked example, the slang map), so a figure never says anything the
// prose does not.

export type Tier = { score: string; name: string; pct: string };
export type FeatureRow = { name: string; score: number };

function Figure({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <figure className="pf-fig">
      <figcaption>{caption}</figcaption>
      {children}
    </figure>
  );
}

/* The five numbers a visitor needs before reading the rest: range, step,
   midpoint, the span a photo's blend can reach, and how many features feed it. */
export function RatingAtAGlance() {
  const nums: [string, string][] = [
    ["0–8", "the range of a PSL rating"],
    ["0.5", "the smallest step between bands"],
    ["4", "the midpoint, the median face"],
    ["1–7.5", "the span a photo's blend can reach"],
    ["5", "features in one weighted blend"],
  ];
  return (
    <Figure caption="A PSL rating at a glance">
      <dl className="pf-nums">
        {nums.map(([n, label]) => (
          <div key={n}>
            <dt>{n}</dt>
            <dd>{label}</dd>
          </div>
        ))}
      </dl>
    </Figure>
  );
}

/* Nine whole-point tiers with the eight half steps between them: the table's
   own rows, laid on a rail so the half-step bands are visible. */
export function TierLadder({ tiers }: { tiers: Tier[] }) {
  return (
    <Figure caption="Nine tiers, seventeen half-step bands">
      <ol className="pf-ladder">
        {tiers.map((t, i) => (
          <li key={t.score}>
            <span className="pf-ladder-score">{t.score}</span>
            <span className="pf-ladder-name">{t.name}</span>
            <span className="pf-ladder-pct">{t.pct}</span>
            {i < tiers.length - 1 ? <span className="pf-ladder-half" aria-hidden="true" /> : null}
          </li>
        ))}
      </ol>
    </Figure>
  );
}

/* The community's slang mapped onto the table, as the half-steps section states it. */
export function SlangMap() {
  const rows: [string, string][] = [
    ["low-tier", "around 2–3"],
    ["normie", "around 4"],
    ["high-tier", "around 5–6"],
    ["chadlite", "around 6.5"],
    ["chad", "around 7+"],
  ];
  return (
    <Figure caption="Slang on the table">
      <table className="pf-map">
        <thead>
          <tr>
            <th scope="col">Slang</th>
            <th scope="col">Where it sits</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([word, where]) => (
            <tr key={word}>
              <th scope="row">{word}</th>
              <td>{where}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Figure>
  );
}

/* The shape of one result: the five feature readings behind the score, the
   blend they make and the half point it snaps to. Rows come from the page's
   worked-example table. */
export function ScorerResult({
  rows,
  score,
  blend,
}: {
  rows: FeatureRow[];
  score: string;
  blend: string;
}) {
  return (
    <Figure caption="What one photo returns">
      <p className="pf-result">
        <span className="pf-result-num">{score}</span>
        <span className="pf-result-note">snapped to half points from a {blend} blend</span>
      </p>
      <ul className="pf-bars">
        {rows.map((r) => (
          <li key={r.name}>
            <span className="pf-bar-name">{r.name}</span>
            <span className="bar" aria-hidden="true">
              <span style={{ inlineSize: `${Math.max(0, Math.min(100, (r.score / 8) * 100))}%` }} />
            </span>
            <span className="pf-bar-val">{r.score.toFixed(2)}</span>
          </li>
        ))}
      </ul>
    </Figure>
  );
}

/* What a re-score loop can and cannot move, from the looksmaxxing section. */
export function ChangeableFigure() {
  const rows: [string, string][] = [
    ["Bone structure", "No"],
    ["Soft features and hair", "Yes"],
    ["Proportions", "Partly"],
  ];
  return (
    <Figure caption="What a re-score can move">
      <table className="pf-map">
        <thead>
          <tr>
            <th scope="col">Feature</th>
            <th scope="col">Can it change?</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([feature, verdict]) => (
            <tr key={feature}>
              <th scope="row">{feature}</th>
              <td>{verdict}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="pf-out">Proportions move with hairstyle and body fat.</p>
    </Figure>
  );
}

/* The three forums the letters stand for, as the page names them. */
export function PslLetters({ forums }: { forums: { letter: string; name: string }[] }) {
  return (
    <Figure caption="Three forums, one shorthand">
      <ul className="pf-letters">
        {forums.map((f) => (
          <li key={f.letter}>
            <b>{f.letter}</b>
            <span>{f.name}</span>
          </li>
        ))}
      </ul>
      <p className="pf-out">P + S + L, read on a 0–8 table in half steps.</p>
    </Figure>
  );
}

/* The table's percentiles drawn as the curve they follow: a normal curve
   centred on 4 with a standard deviation of 1.1 points, which is what puts 5
   at about the 82nd percentile and 7 at about the 99.7th. */
export function PercentileCurve({ tiers, example }: { tiers: Tier[]; example?: { score: number; label: string } }) {
  const W = 320;
  const H = 152;
  const x0 = 16;
  const x1 = 304;
  const base = 118;
  const sigma = 1.1;
  const sx = (s: number) => x0 + (s / 8) * (x1 - x0);
  const sy = (s: number) => base - 92 * Math.exp(-((s - 4) * (s - 4)) / (2 * sigma * sigma));
  const pts: string[] = [];
  for (let i = 0; i <= 80; i++) {
    const s = i / 10;
    pts.push(`${sx(s).toFixed(1)},${sy(s).toFixed(1)}`);
  }
  const line = `M${pts.join(" L")}`;
  const area = `${line} L${sx(8).toFixed(1)},${base} L${sx(0).toFixed(1)},${base} Z`;
  return (
    <Figure caption="Where the nine tiers sit on the population">
      <svg
        className="pf-curve"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="A bell curve over the 0 to 8 scale with the nine tiers marked: 4 sits at the peak, 5 near the 82nd percentile, 8 at the far right end."
      >
        <path className="pf-curve-area" d={area} />
        <path className="pf-curve-line" d={line} />
        <line className="pf-curve-axis" x1={x0} y1={base} x2={x1} y2={base} />
        {tiers.map((t) => {
          const s = Number(t.score);
          if (!Number.isFinite(s)) return null;
          return (
            <g key={t.score}>
              <line className="pf-curve-mark" x1={sx(s)} y1={base} x2={sx(s)} y2={sy(s)} />
              <text className="pf-curve-score" x={sx(s)} y={base + 14} textAnchor="middle">
                {t.score}
              </text>
            </g>
          );
        })}
        {example ? (
          <g>
            <line className="pf-curve-mark is-example" x1={sx(example.score)} y1={base} x2={sx(example.score)} y2={sy(example.score)} />
            <text x={sx(example.score)} y={sy(example.score) - 6} textAnchor="middle">
              {example.label}
            </text>
          </g>
        ) : null}
        <text x={sx(4)} y={sy(4) - 8} textAnchor="middle">
          50th
        </text>
        <text x={x0} y={base + 30} textAnchor="start">
          below 1st
        </text>
        <text x={x1} y={base + 30} textAnchor="end">
          99.9th+
        </text>
      </svg>
    </Figure>
  );
}

/* The device boundary the self-check section promises: everything happens
   inside the tab, and nothing crosses it. */
export function PrivacyBoundary() {
  const steps = ["One front-facing photo", "Measured in this browser tab", "Score, band and feature readings"];
  return (
    <Figure caption="Where the photo stays">
      <div className="pf-boundary">
        <p className="pf-boundary-title">Inside your browser tab</p>
        <ol className="pf-flow">
          {steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </div>
      <p className="pf-out">Outside it: nothing. No upload, no storage, and closing the tab erases the photo.</p>
    </Figure>
  );
}

/* The two quoted numbers the looksmax section uses, read on the table. */
export function QuotedScoresFigure() {
  const rows: [string, string][] = [
    ["“he’s a 4.5”", "Median band, half a step up"],
    ["“PSL 6+”", "High, about the 97th percentile, and above"],
  ];
  return (
    <Figure caption="Two quoted numbers, read on the table">
      <table className="pf-map pf-map--text">
        <thead>
          <tr>
            <th scope="col">Quoted</th>
            <th scope="col">Reads as</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([quoted, reads]) => (
            <tr key={quoted}>
              <th scope="row">{quoted}</th>
              <td>{reads}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Figure>
  );
}

/* What the number is and is not, from the section on how scores are used. */
export function ConventionFigure() {
  const rows: [string, string][] = [
    ["Shorthand for a place on the table", "A validated scientific measure"],
    ["A community reference point", "A verdict"],
    ["A subculture convention", "A measure of a person’s worth"],
  ];
  return (
    <Figure caption="What the number is, and is not">
      <table className="pf-map pf-map--text">
        <thead>
          <tr>
            <th scope="col">It is</th>
            <th scope="col">It is not</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([is, isNot]) => (
            <tr key={is}>
              <th scope="row">{is}</th>
              <td>{isNot}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Figure>
  );
}

/* The three reasons the FAQ gives for the move from 1–10 to 0–8. */
export function ScaleCompareFigure() {
  const reasons = [
    "Half steps, so each step is a narrower slice",
    "A defined midpoint at 4",
    "A percentile attached to each band",
  ];
  return (
    <Figure caption="Why 0–8 replaced 1–10">
      <ol className="pf-flow">
        {reasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ol>
      <p className="pf-out">The 1–10 scale used whole numbers and crowded faces into a polite middle.</p>
    </Figure>
  );
}

/* The face schematic the two measurement figures share: a head outline divided
   into its three vertical thirds, with the centre axis the symmetry reading
   uses and the eye-corner line the tilt reading uses. Zones are marked only
   where a figure names them. */
type Zone = "lower" | "mid" | "brow" | "eyes";

function FaceSchematic({ id, zones = [], labels }: { id: string; zones?: Zone[]; labels?: boolean }) {
  const head =
    "M150 22 C205 22 242 60 242 118 C242 190 205 268 150 282 C95 268 58 190 58 118 C58 60 95 22 150 22 Z";
  const on = (z: Zone) => (zones.includes(z) ? "pf-face-on" : "pf-face-off");
  return (
    <svg
      className="pf-face"
      viewBox="0 0 300 300"
      role={labels ? "img" : "presentation"}
      aria-label={labels ? "Face outline divided into forehead, midface and lower face, with the symmetry axis, the eye-corner tilt and the jawline marked" : undefined}
      aria-hidden={labels ? undefined : true}
    >
      <defs>
        <clipPath id={id}>
          <path d={head} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect className={on("mid")} x="40" y="109" width="220" height="87" />
        <rect className={on("lower")} x="40" y="196" width="220" height="100" />
        <rect className={on("brow")} x="40" y="109" width="220" height="14" />
      </g>
      <path className="pf-face-line" d={head} />
      <path className="pf-face-dash" d="M58 109 H242 M58 196 H242" />
      <path className="pf-face-dash" d="M150 22 V282" />
      <path className="pf-face-key" d="M70 190 C80 250 115 275 150 282 C185 275 220 250 230 190" />
      <path className="pf-face-tilt" d="M94 148 L130 138 M170 138 L206 148" />
      <ellipse className={on("eyes")} cx="112" cy="143" rx="18" ry="7" />
      <ellipse className={on("eyes")} cx="188" cy="143" rx="18" ry="7" />
      {labels ? (
        <g>
          <text x="150" y="14" textAnchor="middle">Symmetry</text>
          <text x="248" y="70">Forehead</text>
          <text x="248" y="156">Midface</text>
          <text x="248" y="244">Lower face</text>
          <text x="150" y="170" textAnchor="middle">Canthal tilt</text>
          <text x="150" y="296" textAnchor="middle">Jawline</text>
        </g>
      ) : null}
    </svg>
  );
}

/* What the scorer measures, and where on the face each reading is taken: the
   five items of "What the PSL score is built from", drawn as one figure. */
export function FaceZonesFigure() {
  return (
    <Figure caption="Where each measurement is read">
      <FaceSchematic id="pf-face-zones" labels />
      <p className="pf-out">
        Five readings, then the overall harmony the result page shows beside them.
      </p>
    </Figure>
  );
}

/* Where a male and a female rating lean, as the section states it: the same
   table, a different feature mix. No weights are drawn, because the copy gives
   none; the marked zones are the ones each rating leans on. */
export function WeightShiftFigure() {
  return (
    <Figure caption="Same table, different feature mix">
      <div className="pf-shift">
        <div>
          <p className="pf-shift-title">Rating a man</p>
          <FaceSchematic id="pf-face-men" zones={["lower", "brow"]} />
          <p className="pf-out">Lower third · jaw · chin · brow ridge</p>
        </div>
        <div>
          <p className="pf-shift-title">Rating a woman</p>
          <FaceSchematic id="pf-face-women" zones={["mid", "eyes"]} />
          <p className="pf-out">Midface · eye area · skin</p>
        </div>
      </div>
      <p className="pf-out">
        A man&rsquo;s 5 and a woman&rsquo;s 5 sit near the same percentile of their own distributions.
      </p>
    </Figure>
  );
}
