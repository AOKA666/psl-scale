import { Closing, Container } from "@/components/Layout";
import { PageFaq, PageSections } from "@/components/site/CopyBlocks";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "./registry";
import RatingTool from "./RatingTool";

// The home page: headline, one line, and the tool — the rating card fills the
// first screen; the sections below answer the questions in the copy's order.
export default function HomePage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Container className="ss-hero">
          <h1>{content.h1}</h1>
          <div className="lede">{renderCopy(content.heroText)}</div>
          <p className="privacy-line">{t.privacyLine}</p>
        </Container>
        <div id="rate-holder" className="tool-holder">
          <Container>
            <RatingTool t={t} />
          </Container>
        </div>
        <PageSections sections={content.sections} />
        <PageFaq faq={content.faq} title={t.faqTitle} />
        <Closing
          id="rate-again"
          title={t.closingTitle}
          line={t.closingLine}
          action={
            <a className="btn btn-primary" href="#rate">
              {t.rateAgainLabel}
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
