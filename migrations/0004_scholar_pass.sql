-- Speako Languages — D1 Migration 0004: Weekly Founding Learner / Scholar Pass
CREATE TABLE IF NOT EXISTS scholar_passes (
  id TEXT PRIMARY KEY,
  week_key TEXT NOT NULL,
  session_key TEXT NOT NULL,
  user_id TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'held',
  bonus_lessons INTEGER NOT NULL DEFAULT 1,
  hold_expires_at TEXT NOT NULL,
  vault_expires_at TEXT DEFAULT '',
  trial_booking_id TEXT DEFAULT '',
  redeemed_tx_id TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scholar_passes_week ON scholar_passes(week_key, status);
CREATE INDEX IF NOT EXISTS idx_scholar_passes_session ON scholar_passes(session_key, week_key);
CREATE INDEX IF NOT EXISTS idx_scholar_passes_user ON scholar_passes(user_id, status);

CREATE TABLE IF NOT EXISTS scholar_pass_config (
  week_key TEXT PRIMARY KEY,
  quota_limit INTEGER NOT NULL DEFAULT 5,
  updated_at TEXT NOT NULL
);
