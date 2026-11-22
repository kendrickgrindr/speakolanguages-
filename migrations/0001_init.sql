CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'student',
  timezone TEXT DEFAULT 'Thailand (GMT+7)',
  learning_goal TEXT DEFAULT '',
  thai_credits INTEGER DEFAULT 0,
  english_credits INTEGER DEFAULT 0,
  trial_used INTEGER DEFAULT 0,
  avatar TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  post_permission TEXT DEFAULT 'approval',
  is_deleted INTEGER DEFAULT 0,
  deleted_at TEXT DEFAULT '',
  teacher_id TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS teachers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  bio TEXT NOT NULL,
  languages TEXT NOT NULL,
  specialties TEXT NOT NULL,
  rating REAL DEFAULT 5.0,
  reviews_count INTEGER DEFAULT 64,
  location TEXT DEFAULT 'Bangkok, Thailand',
  avatar TEXT DEFAULT 'portrait.png',
  whatsapp TEXT DEFAULT '+66 80 848 0032',
  availability_json TEXT NOT NULL,
  updated_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  student_email TEXT NOT NULL,
  teacher_id TEXT NOT NULL,
  teacher_name TEXT NOT NULL,
  course_id TEXT NOT NULL,
  course_title TEXT NOT NULL,
  lesson_number INTEGER NOT NULL,
  lesson_title TEXT NOT NULL,
  date_str TEXT NOT NULL,
  time_slot TEXT NOT NULL,
  timezone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  meeting_link TEXT NOT NULL,
  student_notes TEXT DEFAULT '',
  teacher_feedback TEXT DEFAULT '',
  homework_status TEXT DEFAULT 'pending',
  created_at TEXT NOT NULL,
  updated_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  invoice_no TEXT NOT NULL,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  student_email TEXT NOT NULL,
  package_id TEXT NOT NULL,
  package_title TEXT NOT NULL,
  course_type TEXT NOT NULL,
  lessons_added INTEGER NOT NULL,
  amount_thb INTEGER NOT NULL,
  payment_method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'paid',
  created_at TEXT NOT NULL,
  updated_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  student_name TEXT DEFAULT '',
  student_email TEXT DEFAULT '',
  student_phone TEXT DEFAULT '',
  booking_id TEXT DEFAULT '',
  emailed_to TEXT DEFAULT '',
  is_read INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Culture',
  format TEXT NOT NULL DEFAULT 'update',
  excerpt TEXT DEFAULT '',
  author_id TEXT NOT NULL DEFAULT 'kendrick',
  author_name TEXT DEFAULT 'Kendrick',
  author_handle TEXT DEFAULT '@kendrick',
  author_role TEXT DEFAULT 'teacher',
  author_badge TEXT DEFAULT 'Lead Teacher',
  author_avatar TEXT DEFAULT '/schedule/portrait.png',
  date_str TEXT NOT NULL,
  read_time TEXT DEFAULT '2 min read',
  featured INTEGER DEFAULT 0,
  cover_mode TEXT DEFAULT 'gradient',
  cover_json TEXT DEFAULT '{}',
  photos_json TEXT DEFAULT '[]',
  phrases_json TEXT DEFAULT '[]',
  body_text TEXT DEFAULT '',
  body_html TEXT DEFAULT '',
  pull_quote TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'approved',
  ai_status TEXT DEFAULT '',
  ai_reason TEXT DEFAULT '',
  reviewed_by TEXT DEFAULT '',
  reviewed_at TEXT DEFAULT '',
  is_deleted INTEGER DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
