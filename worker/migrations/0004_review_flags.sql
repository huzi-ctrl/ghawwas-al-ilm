-- Answers the checker accepted but wants a person to confirm (rated specialist-level, or the
-- checker was not fully sure), and why. Cleared by any review decision.
-- Apply with: npm run db:migrate
ALTER TABLE archive_answers ADD COLUMN flagged INTEGER NOT NULL DEFAULT 0;
ALTER TABLE archive_answers ADD COLUMN flag_reason TEXT;
CREATE INDEX IF NOT EXISTS archive_answers_flagged ON archive_answers (flagged, status);
