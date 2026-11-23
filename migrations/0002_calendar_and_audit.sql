-- Migration 0002: Google Calendar/Meet OAuth tokens, booking calendar metadata, USD pricing columns, and admin audit trail

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  target_id TEXT DEFAULT '',
  target_email TEXT DEFAULT '',
  previous_value TEXT DEFAULT '',
  new_value TEXT DEFAULT '',
  metadata_json TEXT DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS oauth_tokens (
  provider TEXT PRIMARY KEY,
  account_email TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  access_token TEXT DEFAULT '',
  expires_at INTEGER DEFAULT 0,
  scope TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

ALTER TABLE bookings ADD COLUMN duration_min INTEGER DEFAULT 60;
ALTER TABLE bookings ADD COLUMN calendar_event_id TEXT DEFAULT '';
ALTER TABLE bookings ADD COLUMN calendar_status TEXT DEFAULT '';
ALTER TABLE bookings ADD COLUMN calendar_error TEXT DEFAULT '';
ALTER TABLE bookings ADD COLUMN calendar_html_link TEXT DEFAULT '';
ALTER TABLE bookings ADD COLUMN credit_used INTEGER DEFAULT -1;

ALTER TABLE transactions ADD COLUMN amount_usd REAL DEFAULT 0;
ALTER TABLE transactions ADD COLUMN currency TEXT DEFAULT 'USD';
ALTER TABLE transactions ADD COLUMN duration_min INTEGER DEFAULT 60;
ALTER TABLE transactions ADD COLUMN validity_days INTEGER DEFAULT 60;
