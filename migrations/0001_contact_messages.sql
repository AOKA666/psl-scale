-- The contact form's store: one row per message a visitor sends through
-- /api/_site/contact. ip_hash keeps the per-visitor rate limit without a
-- cross-session identifier beyond the connection IP the edge already sends.
CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contact_messages_recent ON contact_messages (ip_hash, created_at);
