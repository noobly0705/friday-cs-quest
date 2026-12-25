CREATE TABLE IF NOT EXISTS learning_progress (
  user_id TEXT PRIMARY KEY NOT NULL,
  version INTEGER NOT NULL DEFAULT 0,
  progress_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
