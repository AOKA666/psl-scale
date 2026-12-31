import { Cards, Container, Points, Section } from "@/components/Layout";
import { renderCopy } from "@/lib/render-copy";
import type { PageContent, PageSection } from "@/lib/content";

// The renderer every page's approved sections share: it maps
// content.<key>.sections in their stored order and renders each part the
// system's way (prose at 80ch, items as Points, steps as an ordered list,
// tables as real tables). Pages compose their hero and closing themselves;
// this is the middle of every page.

function Table({ table }: { table: NonNullable<PageSection["table"]> }) {
  return (
    <figure className="copy-table">
      {/* The kit's scroll frame (Layout.tsx wraps its own tables the same
          way): a wide table scrolls inside its box on a phone. */}
      <div className="ss-scroll">
        <table>
          {table.caption ? <caption>{table.caption}</caption> : null}
          <thead>
            <tr>
              {table.columns.map((c, i) => (
                <th key={i} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr key={i}>
                {/* The column head travels with its cell, so a phone can set the term above its value. */}
                {row.cells.map((cell, j) => (
                  <td key={j} data-label={table.columns[j]}>{renderCopy(cell)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.lastCheckedAt ? (
        <figcaption className="copy-table-note">
          Tier definitions last checked{" "}
          {new Date(table.lastCheckedAt).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
          , source:{" "}
          <a href={table.rows[0]?.sourceUrl ?? "https://incels.wiki/w/PSL_rating"}>
            incels.wiki
          </a>
        </figcaption>
      ) : null}
    </figure>
  );
}

export function SectionBody({ section }: { section: PageSection }) {
  return (
    <div className="ss-flow">
      {section.body ? renderCopy(section.body) : null}
      {section.steps ? (
        <ol className="ss-points copy-steps">
          {section.steps.map((step, i) => (
            <li key={i}>
              <div>
                <p className="ss-point-title">{step.title}</p>
                {step.body ? <div>{renderCopy(step.body)}</div> : null}
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {section.items ? (
        <Points
          items={section.items.map((item, i) => ({
            key: String(i),
            title: item.title,
            text: renderCopy(item.body),
          }))}
        />
      ) : null}
      {section.table ? <Table table={section.table} /> : null}
      {section.image ? (
        <figure className="copy-figure">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={section.image.src} alt={section.image.alt} loading="lazy" />
          {section.image.caption ? <figcaption>{section.image.caption}</figcaption> : null}
        </figure>
      ) : null}
    </div>
  );
}

/** Every section of a page, in its stored order, inside the page container. */
export function PageSections({ sections, asides }: { sections: PageContent["sections"]; asides?: Record<string, React.ReactNode> }) {
  return (
    <>
      {sections.map((section) => (
        <Section key={section.id} id={section.id} title={section.title} lead={undefined} aside={asides?.[section.id]}>
          <SectionBody section={section} />
        </Section>
      ))}
    </>
  );
}

/** The page's question-and-answer list, when the copy carries one. */
export function FaqList({ faq }: { faq: NonNullable<PageContent["faq"]> }) {
  return (
    <dl className="faq-list">
      {faq.map((entry, i) => (
        <div key={i} className="faq-item">
          <dt>{entry.question}</dt>
          <dd>{renderCopy(entry.answer)}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Every section of a page in its stored order, with the copy's FAQ list
 * rendered inside the section the copy reserves for it, so the questions are
 * answered once and the section order stays the owner's.
 */
export function PageBody({
  sections,
  faq,
}: {
  sections: PageContent["sections"];
  faq?: PageContent["faq"];
}) {
  return (
    <>
      {sections.map((section) =>
        section.id === "faq" && faq && faq.length > 0 ? (
          <Section key={section.id} id={section.id} title={section.title}>
            <div className="ss-flow">
              {section.body ? renderCopy(section.body) : null}
              <FaqList faq={faq} />
            </div>
          </Section>
        ) : (
          <Section key={section.id} id={section.id} title={section.title}>
            <SectionBody section={section} />
          </Section>
        ),
      )}
    </>
  );
}

/** The page's question-and-answer block, when the copy carries one. */
export function PageFaq({ faq, id = "faq", title = "Questions people ask", aside }: { faq: PageContent["faq"]; id?: string; title?: string; aside?: React.ReactNode }) {
  if (!faq?.length) return null;
  return (
    <Section id={id} title={title} aside={aside}>
      <div className="ss-flow">
        <dl className="faq-list">
          {faq.map((entry, i) => (
            <div key={i} className="faq-item">
              <dt>{entry.question}</dt>
              <dd>{renderCopy(entry.answer)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}

/**
 * A page's related-links line: one muted row at the end of the body, before
 * the closing band. Links only — it adds no body copy, so pages under a
 * content observation window can carry it without touching their approved
 * prose.
 */
export function RelatedLinks({ links }: { links: { href: string; label: string }[] }) {
  return (
    <Container className="related-links">
      <p className="privacy-line">
        Related:{" "}
        {links.map((link, i) => (
          <span key={link.href}>
            {i > 0 ? " · " : null}
            <a href={link.href}>{link.label}</a>
          </span>
        ))}
      </p>
    </Container>
  );
}

/** Kept for pages that need a standalone band; most pages use Section directly. */
export function Band({ children }: { children: React.ReactNode }) {
  return (
    <div className="ss-section ss-band">
      <Container>{children}</Container>
    </div>
  );
}

// Re-export so pages import their whole section kit from one place.
export { Cards, Section };
