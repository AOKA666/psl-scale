import { Closing, Container, Section } from "@/components/Layout";
import { PageFaq, PageSections } from "@/components/site/CopyBlocks";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "./registry";
import RatingTool from "./RatingTool";

// The PSL scale guide: the copy's sections in their stored order inside the
// reading system's indexed-page container, its questions answered once, and
// the browser scorer itself last on the page — the copy reserves its final
// section for the tool, so the section's text sits below the card. Same
// family as the history guide beside it.
export default function PslScaleExplainedPage({ content, config }: NativeRouteProps) {
  const cta = content.ctas?.[0];
  const t = uiStringsFor(config.language);
  const toolSection = content.sections.find((s) => s.id === "score-in-browser");
  const sections = toolSection
    ? content.sections.filter((s) => s.id !== toolSection.id)
    : content.sections;
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Container className="ss-hero">
          <h1>{content.h1}</h1>
          <div className="lede">{renderCopy(content.heroText)}</div>
          {cta ? (
            <p className="policy-cta">
              <a href={cta.href}>{cta.label}</a>
            </p>
          ) : null}
        </Container>
        {/* Every section carries the page container itself; a Container here would put a second gutter on them. */}
        <div className="policy-page">
          <PageSections sections={sections} />
          <PageFaq faq={content.faq} />
          {toolSection ? (
            <Section id={toolSection.id} title={toolSection.title}>
              <RatingTool t={t} />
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
