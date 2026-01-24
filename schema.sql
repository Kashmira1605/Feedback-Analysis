CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  source TEXT,
  message TEXT,
  sentiment TEXT,
  created_at TEXT
);

ALTER TABLE feedback ADD COLUMN embedding TEXT;
