// The site's measurement, in one place.
//
// The measurement kit (lib/shipsite-events.ts, components/SiteEvents.tsx and lib/shipsite-steps.ts) is
// platform-owned and rewritten on every build. It reports what it can see itself — page_view on every
// page, and the tool's task_start / task_complete / task_error from a ToolFrame's data-state — and the
// plan says the site never writes those.
//
// This site's rating tool is NOT a ToolFrame: components/native/RatingTool.tsx renders its own
// `div.tool-card.rating-tool[data-state]`, so the kit's watcher (which only ever looks at
// `.ss-tool[data-state]`) cannot see a run. The PRD's four core events — task_start, task_complete,
// export and model_ready — therefore have to be reported by the site itself, at the moment they
// really happen.
//
// So: every event this site reports goes through this one helper, which calls the kit's own track().
// There is no second reporting path, no second payload shape and no second id scheme: the kit
// builds the id ("evt_" + 16 hex), the path, the props and the session, and posts to
// POST /api/_site/events.
//
// When to report:
//   task_start   the visitor starts a run (the analysis press), never on page load
//   task_complete the score, tier name and percentile have been rendered
//   task_error   the run ended in the error state
//   model_ready  the measurement library and model have loaded for the first time
//   export       a result card was saved or a share link was copied, after it really worked
//
// The helper never reports a page_view: the kit's own watcher does that, on every page, with the
// entrance and referrer it reads from the document.

import { track } from "@/lib/shipsite-events";

/** The run's own moment, in the buckets the plan asks for. */
export type DurationBucket = "lt_1s" | "lt_3s" | "lt_6s" | "gte_6s";

/** A duration in milliseconds as the bucket the plan's table names. */
export function durationBucket(ms: number): DurationBucket {
  if (ms < 1000) return "lt_1s";
  if (ms < 3000) return "lt_3s";
  if (ms < 6000) return "lt_6s";
  return "gte_6s";
}

/** A load time in milliseconds as the bucket the plan's table names. */
export function loadBucket(ms: number): DurationBucket {
  return durationBucket(ms);
}

/** The visitor pressed the analysis button: the run starts here. */
export function reportTaskStart(props: { input_source: "upload" | "sample"; retry?: boolean }): void {
  track("task_start", props);
}

/** The score, its tier name and its percentile are on the screen. */
export function reportTaskComplete(props: { tier_name: string; duration_bucket: DurationBucket }): void {
  track("task_complete", props);
}

/** The run ended in the tool's error state. */
export function reportTaskError(props: { reason: string }): void {
  track("task_error", props);
}

/** The measurement library and model are loaded and ready to detect. */
export function reportModelReady(props: { delegate: "gpu" | "wasm"; load_ms_bucket: DurationBucket }): void {
  track("model_ready", props);
}

/** A result card was saved, or a share link was copied. Only after it really worked. */
export function reportExport(props: { export_method: "save_image" | "copy_link" }): void {
  track("export", props);
}
