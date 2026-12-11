import { Closing, Container } from "@/components/Layout";
import { PageFaq, PageSections } from "@/components/site/CopyBlocks";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "./registry";

// The PSL scale guide: the copy's sections in their stored order inside the
// reading system's indexed-page container, its questions answered once at the
// end, and one closing action into the scorer (the copy's own CTA words). Same
// family as the history guide beside it.
export default function PslScaleExplainedPage({ content, config }: NativeRouteProps) {
  const cta = content.ctas?.[0];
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
          <PageSections sections={content.sections} />
          <PageFaq faq={content.faq} />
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
