import { Footer, Header } from "@/components/Layout";
import { siteConfig } from "@/lib/site-config";

// The site's shared chrome: the header and footer every page renders.
// Composed from the layout primitives (Header/Footer in components/Layout.tsx)
// and styled by the site's own variables in globals.css.

const nav = siteConfig.nav ?? [];

export function SiteHeader({ active }: { active?: string }) {
  return (
    <Header
      brand={
        <a className="brand" href="/" aria-label={`${siteConfig.brandName} — home`}>
          <svg className="mark" viewBox="0 0 64 64" aria-hidden="true">
            <rect width="64" height="64" rx="14" fill="var(--accent, #1F5B4E)" />
            <rect x="16" y="14" width="4" height="36" rx="2" fill="var(--accent-ink, #EAF0EC)" />
            <rect x="16" y="20" width="16" height="4" rx="2" fill="var(--paper, #F7F8F3)" />
            <rect x="16" y="30" width="24" height="4" rx="2" fill="var(--paper, #F7F8F3)" />
            <rect x="16" y="40" width="16" height="4" rx="2" fill="var(--paper, #F7F8F3)" />
          </svg>
          <span>{siteConfig.brandName}</span>
        </a>
      }
      links={nav.map((l, i) => (
        <a key={`${i}-${l.href}`} href={l.href} aria-current={l.href === active ? "page" : undefined}>
          {l.label}
        </a>
      ))}
      actions={
        <a className="nav-cta" href="/#rate">
          Rate a face
        </a>
      }
      menuLabel="Menu"
    />
  );
}

export function SiteFooter({ note }: { note?: string }) {
  const groups = siteConfig.footerGroups ?? [];
  const small = note ?? siteConfig.footerNote;
  return (
    <Footer>
      <div className="ss-footer-columns">
        {groups.map((g) => (
          <div key={g.title}>
            <h2 className="ss-footer-title">{g.title}</h2>
            {g.links.map((l) => (
              <a key={`${g.title}-${l.href}-${l.label}`} href={l.href}>
                {l.label}
              </a>
            ))}
          </div>
        ))}
      </div>
      <div className="ss-footer-small">
        {small ? <span>{small}</span> : null}
      </div>
    </Footer>
  );
}
