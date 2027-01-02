import { Closing, Container } from "@/components/Layout";
import { RelatedLinks, PageBody } from "@/components/site/CopyBlocks";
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
        <div className="ss-lines">
          <Container className="ss-hero">
            <h1>{content.h1}</h1>
            <div className="lede">{renderCopy(content.heroText)}</div>
          </Container>
        </div>
        {/* The tool's own anchor: pages point at /#tool, so the home page
            carries that id on the holder the card sits in. */}
        <div id="tool" className="tool-holder">
          <Container>
            <RatingTool t={t} />
          </Container>
        </div>
        {/* One plain reading link to the explainer, sitting after the tool and
            ahead of the sections, styled like the prose links in the body. */}
        <Container>
          <p className="ss-flow">
            <a href="/psl-scale-explained/">psl rating scale explained</a>
          </p>
        </Container>
        {/* The questions stay late: the reading sections run in the copy's
            order, the related-links line follows them, and the FAQ — the
            section the copy reserves for the questions — closes the body so
            the page ends back at the tool. */}
        {(() => {
          const faqAt = content.sections.findIndex((s) => s.id === "faq");
          const head = faqAt < 0 ? content.sections : content.sections.slice(0, faqAt);
          const tail = faqAt < 0 ? [] : content.sections.slice(faqAt);
          return (
            <>
              <PageBody sections={head} />
              <RelatedLinks links={[{ href: "/psl-scale-explained/", label: "PSL score" }]} />
              <PageBody sections={tail} faq={content.faq} />
            </>
          );
        })()}
        {/* The copy's own last-updated date, where the visitor can see it. */}
        {content.lastUpdated ? (
          <Container>
            <p className="privacy-line">
              Last updated{" "}
              {new Date(content.lastUpdated + "T00:00:00").toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </Container>
        ) : null}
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
