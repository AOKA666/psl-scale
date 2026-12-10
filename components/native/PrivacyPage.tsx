import { Container } from "@/components/Layout";
import { PageSections } from "@/components/site/CopyBlocks";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "./registry";

// The privacy policy: read top to bottom or scanned for one clause, so it is
// one calm reading column with the one-line answer up front.
export default function PrivacyPage({ content, config }: NativeRouteProps) {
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
        {/* Every section carries the page container itself; a Container here would put a second gutter on them. */}
        <div className="policy-page">
          <PageSections sections={content.sections} />
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
