"use client";

// The owner's analytics tags, from lib/site-config.json's analyticsTags.
// Shipsite keeps that config current from the owner's settings, so this reads
// the config at run time and never hard-codes an id: a later id change needs
// no code change here.
//
// It renders nothing and, on the production build only (never on a preview),
// appends each configured tag to <head>: GA4 (gtag.js), Microsoft Clarity,
// Google Tag Manager, Cloudflare Web Analytics and Plausible — each only when
// its key is present in the config.

import { useEffect } from "react";
import { siteConfig } from "../lib/site-config";

const isProductionBuild = process.env.NEXT_PUBLIC_BUILD_ENV === "production";

type AnalyticsTags = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};

type AnalyticsWindow = typeof window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
};

function appendScript(src: string, attributes: Record<string, string> = {}) {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [name, value] of Object.entries(attributes)) {
    script.setAttribute(name, value);
  }
  document.head.appendChild(script);
}

export default function AnalyticsTags() {
  useEffect(() => {
    if (!isProductionBuild) return;
    const tags = siteConfig.analyticsTags as AnalyticsTags | undefined;
    if (!tags) return;
    const w = window as AnalyticsWindow;

    if (tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag(...args: unknown[]) {
        w.dataLayer?.push(args);
      };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`);
    }

    if (tags.clarity) {
      w.clarity =
        w.clarity ||
        function clarity(...args: unknown[]) {
          const c = w.clarity as ((...args: unknown[]) => void) & { q?: unknown[] };
          c.q = c.q || [];
          c.q.push(args);
        };
      appendScript(`https://www.clarity.ms/tag/${tags.clarity}`);
    }

    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${tags.gtm}`);
    }

    if (tags.cloudflare) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    if (tags.plausible?.src) {
      const attributes: Record<string, string> = {};
      if (tags.plausible.domain) attributes["data-domain"] = tags.plausible.domain;
      appendScript(tags.plausible.src, attributes);
    }
  }, []);

  return null;
}
