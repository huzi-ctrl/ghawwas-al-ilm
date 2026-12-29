-- Rarity levels reviewers chose on the review page for answers on a question's own list. They wait
-- here until they are downloaded and merged into the content files (npm run review:merge): nothing
-- in the game reads this table. One row per answer and question, holding the latest choice.
-- Apply with: npm run db:migrate
CREATE TABLE IF NOT EXISTS level_changes (
  question_id TEXT NOT NULL,
  answer_id TEXT NOT NULL,
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 6),
  -- The level the list gave it when the choice was made: if that has changed since, the choice is
  -- shown again instead of being merged over the newer level.
  from_level INTEGER NOT NULL CHECK (from_level BETWEEN 1 AND 6),
  changed_by TEXT NOT NULL,
  changed_at TEXT NOT NULL,
  PRIMARY KEY (question_id, answer_id)
);
