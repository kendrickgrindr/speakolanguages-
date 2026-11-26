-- Speako Languages — D1 Migration 0003: Mindmap Player Objectives (5a–5d) & Feature Flags
CREATE TABLE IF NOT EXISTS feature_flags (
  key TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO feature_flags (key, enabled, updated_at) VALUES
  ('MINDMAP_5A', 1, '2026-11-24T00:00:00Z'),
  ('MINDMAP_5B', 1, '2026-11-24T00:00:00Z'),
  ('MINDMAP_5C', 1, '2026-11-24T00:00:00Z'),
  ('MINDMAP_5D_SOCIAL', 1, '2026-11-24T00:00:00Z'),
  ('CAMPAIGNS_SCHEDULER', 0, '2026-11-24T00:00:00Z'),
  ('CAMPAIGNS_DRY_RUN', 1, '2026-11-24T00:00:00Z'),
  ('CAMPAIGNS_KILL_SWITCH', 1, '2026-11-24T00:00:00Z'),
  ('MARKETING_EMAIL_SENDING', 0, '2026-11-24T00:00:00Z');

CREATE TABLE IF NOT EXISTS word_vault (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  lesson_number INTEGER NOT NULL DEFAULT 1,
  phrase TEXT NOT NULL,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(user_id, course_id, phrase)
);

CREATE TABLE IF NOT EXISTS user_activity_days (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  activity_date TEXT NOT NULL,
  activity_type TEXT NOT NULL,
  ref_id TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(user_id, activity_date, activity_type, ref_id)
);

CREATE TABLE IF NOT EXISTS user_streaks (
  user_id TEXT PRIMARY KEY,
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  last_active_date TEXT DEFAULT '',
  timezone TEXT DEFAULT 'Asia/Bangkok',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_xp_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  event_key TEXT NOT NULL,
  event_type TEXT NOT NULL,
  stars INTEGER NOT NULL DEFAULT 0,
  xp INTEGER NOT NULL DEFAULT 0,
  description TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(user_id, event_key)
);

CREATE TABLE IF NOT EXISTS user_badges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  badge_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT DEFAULT '🏅',
  earned_at TEXT NOT NULL,
  UNIQUE(user_id, badge_id)
);

CREATE TABLE IF NOT EXISTS voice_recordings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  course_id TEXT NOT NULL DEFAULT 'thai',
  lesson_number INTEGER NOT NULL DEFAULT 1,
  phrase TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'audio/webm',
  audio_b64 TEXT NOT NULL,
  byte_size INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS phrase_scores (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  phrase TEXT NOT NULL,
  best_score REAL NOT NULL DEFAULT 0,
  last_score REAL NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  improved INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, course_id, phrase)
);

CREATE TABLE IF NOT EXISTS custom_decks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  course_id TEXT NOT NULL DEFAULT 'thai',
  items_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY,
  mascot_outfit TEXT NOT NULL DEFAULT 'default',
  mascot_accessory TEXT NOT NULL DEFAULT 'none',
  mascot_mood TEXT NOT NULL DEFAULT 'happy',
  favorite_topics_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS social_profiles (
  user_id TEXT PRIMARY KEY,
  leaderboard_opt_out INTEGER NOT NULL DEFAULT 0,
  group_id TEXT NOT NULL DEFAULT 'global',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS study_notes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  group_id TEXT NOT NULL DEFAULT 'global',
  content TEXT NOT NULL,
  cheers_count INTEGER NOT NULL DEFAULT 0,
  is_hidden INTEGER NOT NULL DEFAULT 0,
  removed_by_teacher INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS note_cheers (
  id TEXT PRIMARY KEY,
  note_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  reaction TEXT NOT NULL DEFAULT '👏',
  created_at TEXT NOT NULL,
  UNIQUE(note_id, user_id)
);

CREATE TABLE IF NOT EXISTS note_reports (
  id TEXT PRIMARY KEY,
  note_id TEXT NOT NULL,
  reporter_id TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(note_id, reporter_id)
);

CREATE TABLE IF NOT EXISTS peer_practice_sessions (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL DEFAULT 'global',
  creator_id TEXT NOT NULL,
  creator_name TEXT NOT NULL,
  partner_id TEXT DEFAULT '',
  partner_name TEXT DEFAULT '',
  topic TEXT NOT NULL DEFAULT 'Daily Conversation',
  mode TEXT NOT NULL DEFAULT 'text',
  messages_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
