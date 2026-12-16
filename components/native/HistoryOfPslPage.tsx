import { Closing, Container } from "@/components/Layout";
import { RelatedLinks, PageFaq, PageSections } from "@/components/site/CopyBlocks";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "./registry";

// The PSL history guide: the copy's sections in their stored order inside the
// reading system's indexed-page container, its questions answered once at the
// end, and one closing action back to the tool (the copy's own CTA words).
export default function HistoryOfPslPage({ content, config }: NativeRouteProps) {
  const cta = content.ctas?.[0];
  const closing = content.sections.find(section => section.id === "try-tool");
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
          <div id="forum-origins">
            <PageSections sections={content.sections.filter(section => section !== closing)} />
          </div>
          <PageFaq faq={content.faq} />
        </div>
        <RelatedLinks links={[{ href: "/psl-scale-explained/", label: "PSL score" }]} />
        {cta && closing ? (
          <div id="try-it">
            <Closing
              id={closing.id}
              title={closing.title}
              line={closing.body}
              action={
                <a className="btn btn-primary" href={cta.href}>
                  {cta.label}
                </a>
              }
            />
          </div>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
