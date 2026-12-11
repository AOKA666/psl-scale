-- The site's own event record: every visit and key action the measurement kit
-- reports (page_view, task_start, task_complete, task_error, model_ready, ...)
-- lands here. Read by the owner's data view (production) and by QA (preview).
--
-- id       "evt_" + 16 lowercase hex characters. The commerce event names
--          (purchase, refund, checkout_started, checkout_completed) are
--          refused by this route and written by the Worker itself, so they
--          never appear here.
-- name     ^[a-z][a-z0-9_]{1,39}$
-- path     the page the event happened on.
-- props    a JSON object of a few short values (never what the visitor typed
--          or uploaded).
-- occurred_at the Worker's own ISO time.
-- sid      the visit's id, only in the "session" mode after consent; empty
--          otherwise (this site measures in "aggregate" mode).
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT,
  visitor TEXT
);

CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at
  ON shipsite_events (occurred_at);

CREATE INDEX IF NOT EXISTS idx_shipsite_events_visitor
  ON shipsite_events (visitor, occurred_at);
