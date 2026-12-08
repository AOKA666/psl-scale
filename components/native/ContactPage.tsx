import { Container } from "@/components/Layout";
import { SectionBody } from "@/components/site/CopyBlocks";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import ContactForm from "@/components/site/ContactForm";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "./registry";

// The contact page: a person lands here with something to say, so the form
// sits where the eye lands, directly under one line of what to send. The
// sections answer what to include, what to expect, and what cannot be helped.
export default function ContactPage({ content, config }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Container className="ss-hero">
          <h1>{content.h1}</h1>
          <div className="lede">{renderCopy(content.heroText)}</div>
        </Container>
        <Container className="contact-layout">
          <div className="contact-form-col">
            <ContactForm />
          </div>
          <div className="contact-copy-col ss-flow">
            {content.sections.map((section) => (
              <section key={section.id} id={section.id} className="contact-section">
                <h2>{section.title}</h2>
                <SectionBody section={section} />
              </section>
            ))}
          </div>
        </Container>
        <Container className="contact-back">
          <a className="btn btn-primary" href={content.ctas?.[0]?.href ?? "/"}>
            {content.ctas?.[0]?.label ?? "Go back to the rating tool"}
          </a>
        </Container>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
