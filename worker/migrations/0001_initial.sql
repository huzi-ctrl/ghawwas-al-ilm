-- Ghawwas al-Ilm: the answer archive (answers that are not on a question's list) and its limits.
-- Apply with: npx wrangler d1 migrations apply ghawwas-al-ilm --remote

-- Answers that are not on a question's curated list, with what the answer checker or a
-- reviewer decided about them. AI decisions are provisional (ai_accepted / ai_rejected)
-- until a reviewer marks them verified or reviewer_rejected.
CREATE TABLE IF NOT EXISTS archive_answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question_id TEXT NOT NULL,
  -- The first text a player submitted for this answer.
  input TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'ai_accepted', 'ai_rejected', 'verified', 'reviewer_rejected', 'alias')),
  -- The answer's name as shown to players (accepted answers).
  canonical TEXT,
  canonical_ar TEXT,
  -- JSON array of other spellings.
  aliases TEXT NOT NULL DEFAULT '[]',
  -- For status 'alias': the curated answer this spelling belongs to.
  alias_of TEXT,
  -- Familiarity 1 (almost anyone) to 6 (specialists only), judged once, as for curated answers.
  level INTEGER CHECK (level IS NULL OR level BETWEEN 1 AND 6),
  reason TEXT,
  -- JSON array of {"title", "url"}.
  sources TEXT NOT NULL DEFAULT '[]',
  -- The model that checked it, or 'reviewer'.
  checked_by TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  times_submitted INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewer_note TEXT
);
CREATE INDEX IF NOT EXISTS archive_answers_by_question ON archive_answers (question_id, status);
CREATE INDEX IF NOT EXISTS archive_answers_by_status ON archive_answers (status, updated_at);

-- Every spelling that leads to an archive answer (folded as in src/lib/validation.ts).
CREATE TABLE IF NOT EXISTS archive_keys (
  question_id TEXT NOT NULL,
  key TEXT NOT NULL,
  answer_id INTEGER NOT NULL REFERENCES archive_answers (id) ON DELETE CASCADE,
  PRIMARY KEY (question_id, key)
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- What the answer checker cost each UTC day.
CREATE TABLE IF NOT EXISTS checker_usage (
  day TEXT PRIMARY KEY,
  calls INTEGER NOT NULL DEFAULT 0,
  searches INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0
);
