-- The answer checker's explanation in Arabic, shown to players who chose Arabic. Null for answers
-- checked before 20 December 2026, for reviewers' own reasons and for the game's fixed messages
-- (the game translates those itself). Apply with: npm run db:migrate
ALTER TABLE archive_answers ADD COLUMN reason_ar TEXT;
