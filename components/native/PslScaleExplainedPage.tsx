import type { ReactNode } from "react";
import { Closing, Container, Section } from "@/components/Layout";
import { PageFaq, PageSections } from "@/components/site/CopyBlocks";
import {
  ChangeableFigure,
  ConventionFigure,
  FaceZonesFigure,
  PercentileCurve,
  PrivacyBoundary,
  PslLetters,
  QuotedScoresFigure,
  RatingAtAGlance,
  ScaleCompareFigure,
  ScorerResult,
  SlangMap,
  TierLadder,
  WeightShiftFigure,
  type FeatureRow,
  type Tier,
} from "@/components/site/PslFigures";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "./registry";
import RatingTool from "./RatingTool";

type CopyTable = { columns: string[]; rows: { cells: string[] }[] };

function firstTable(content: NativeRouteProps["content"], ids: string[]): CopyTable | undefined {
  for (const id of ids) {
    const table = content.sections.find((s) => s.id === id)?.table;
    if (table) return table;
  }
  return undefined;
}

/** The cells of one named column, so a figure reads the table's own column and not a fixed position. */
function column(table: CopyTable | undefined, name: string): string[] {
  const i = table?.columns.indexOf(name) ?? -1;
  return i < 0 ? [] : (table?.rows ?? []).map((r) => r.cells[i] ?? "");
}

// Keep the scorer directly after the headline, with the guide copy in its stored order.
export default function PslScaleExplainedPage({ content, config }: NativeRouteProps) {
  const cta = content.ctas?.[0];
  const t = uiStringsFor(config.language);
  const toolSection = content.sections.find((s) => s.id === "score-in-browser");
  const sections = toolSection
    ? content.sections.filter((s) => s.id !== toolSection.id)
    : content.sections;

  // Figures are built from the page's own tables, so they cannot drift from the copy.
  const tiers: Tier[] = (firstTable(content, ["psl-rating-tiers"])?.rows ?? []).map((r) => ({
    score: r.cells[0] ?? "",
    name: r.cells[1] ?? "",
    pct: r.cells[2] ?? "",
  }));
  // The worked example's own "Score in the result" column: the five readings behind the 4.5.
  const example = firstTable(content, ["worked-example-4-5"]);
  const featureRows: FeatureRow[] = column(example, "Feature")
    .map((name, i) => ({ name, score: Number(column(example, "Score in the result")[i]) }))
    .filter((r) => r.name !== "" && Number.isFinite(r.score));

  const asides: Record<string, ReactNode> = {
    "what-the-score-is-built-from": <FaceZonesFigure />,
    "rating-men-and-women": <WeightShiftFigure />,
    "run-your-own-photo": <ScorerResult rows={featureRows} score="4.5" blend="4.70" />,
    "full-0-8-table": <TierLadder tiers={tiers} />,
    "half-steps-and-tier-names": <SlangMap />,
    "looksmaxxing-threads": <ChangeableFigure />,
    "psl-scale-looksmax": <QuotedScoresFigure />,
    "what-the-scale-is": (
      <PslLetters
        forums={[
          { letter: "P", name: "Puahate" },
          { letter: "S", name: "Sluthate" },
          { letter: "L", name: "Lookism" },
        ]}
      />
    ),
    "reading-the-bands": <PercentileCurve tiers={tiers} example={{ score: 4.5, label: "4.5 · 68th" }} />,
    "how-scores-are-used": <ConventionFigure />,
    "run-the-self-check": <PrivacyBoundary />,
  };

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Container className="ss-hero">
          <h1>{content.h1}</h1>
        </Container>
        <div className="tool-holder">
          <Container>
            <RatingTool t={t} />
          </Container>
        </div>
        {/* The opening answer is reading text like the rest of the guide, so it is a
            Section body (the guide's measure) with the key numbers beside it. */}
        <Section id="psl-rating-in-brief" aside={<RatingAtAGlance />}>
          <div className="ss-flow">
            {renderCopy(content.heroText)}
            {cta ? (
              <p className="policy-cta">
                <a href={cta.href}>{cta.label}</a>
              </p>
            ) : null}
          </div>
        </Section>
        {/* Every section carries the page container itself; a Container here would put a second gutter on them. */}
        <div className="policy-page">
          <PageSections sections={sections} asides={asides} />
          <PageFaq faq={content.faq} aside={<ScaleCompareFigure />} />
          {toolSection ? (
            <Section id={toolSection.id} title={toolSection.title}>
              <div className="ss-flow">{toolSection.body ? renderCopy(toolSection.body) : null}</div>
            </Section>
          ) : null}
        </div>
        {cta ? (
          <Closing
            id="try-the-tool"
            title={cta.label}
            action={
              <a className="btn btn-primary" href={cta.href}>
                {cta.label}
              </a>
            }
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
