import { Container } from "@/components/Layout";
import { PageSections } from "@/components/site/CopyBlocks";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "./registry";

// The terms of use: the same calm reading column as the privacy policy, with
// the cross-link to it at the top where a reader decides which one applies.
export default function TermsPage({ content, config }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Container className="ss-hero">
          <h1>{content.h1}</h1>
          <div className="lede">{renderCopy(content.heroText)}</div>
          {content.ctas?.[0] ? (
            <p className="policy-cta">
              <a href={content.ctas[0].href}>{content.ctas[0].label}</a>
            </p>
          ) : null}
        </Container>
        <Container className="policy-page">
          <PageSections sections={content.sections} />
        </Container>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
