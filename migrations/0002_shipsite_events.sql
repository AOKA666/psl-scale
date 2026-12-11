-- The site's event record: one row per event the page reports through
-- POST /api/_site/events (the measurement kit's route). props holds a short
-- JSON object, occurred_at the moment the visitor's action happened, sid the
-- visit's id, visitor the address the event came from (used only to rate-limit
-- a burst from one visitor; it is never read as a metric). Rows older than
-- 90 days are deleted by the route on write.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  sid TEXT,
  visitor TEXT
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_name ON shipsite_events (name);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_visitor ON shipsite_events (visitor, occurred_at);
