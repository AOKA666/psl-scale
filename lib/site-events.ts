// The site's own event record: one helper for every event the site's code
// reports.
//
// The platform kit (lib/shipsite-events.ts) owns the transport — it posts to
// POST /api/_site/events, keeps the site's event record, and forwards the same
// event to the analytics platforms and window.__shipsiteEvents. This module
// does not send anything itself: it gives the site's components one named
// place to report from, so every event the product promises (task_start,
// task_complete, export, model_ready) leaves the page the same way.
//
// Two rules this module keeps, because the PRD fixes them:
//   1. An event is reported when it happens, never on page load. The caller
//      decides the moment; nothing here fires by itself.
//   2. An event carries no content and no cross-session identifier: only the
//      names, buckets and counts the measurement plan asks for.

import { track } from "@/lib/shipsite-events";

/** The event names this site reports. */
export type SiteEventName =
  | "task_start"
  | "task_complete"
  | "task_error"
  | "export"
  | "model_ready";

/** The properties each event may carry. No photo, no score, no identity. */
export type SiteEventProps = Record<string, string | number | boolean>;

/** Report one event through the site's one helper.
 *
 * `name` is the event, `props` the few properties the measurement plan names
 * for it. The transport is the platform's, so the site's event record, the
 * analytics platforms and window.__shipsiteEvents all see the same event.
 */
export function siteEvent(name: SiteEventName, props: SiteEventProps = {}): void {
  track(name, props);
}

/** How long a job took, as a bucket rather than a number: the plan asks for a
 * bucket, and a bucket carries nothing that identifies a visitor. */
export function durationBucket(ms: number): string {
  if (ms < 1_000) return "lt_1s";
  if (ms < 3_000) return "1_3s";
  if (ms < 6_000) return "3_6s";
  if (ms < 10_000) return "6_10s";
  if (ms < 20_000) return "10_20s";
  return "gte_20s";
}

/** How long the model took to load, as a bucket. */
export function loadBucket(ms: number): string {
  if (ms < 1_000) return "lt_1s";
  if (ms < 3_000) return "1_3s";
  if (ms < 6_000) return "3_6s";
  if (ms < 10_000) return "6_10s";
  return "gte_10s";
}
