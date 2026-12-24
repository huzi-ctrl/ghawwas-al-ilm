-- An accepted answer's name in Urdu, and the answer checker's explanation in Urdu, shown to players
-- who chose Urdu. Null for answers checked before Urdu was added, for reviewers' own reasons and for
-- the game's fixed messages (the game translates those itself). Apply with: npm run db:migrate
ALTER TABLE archive_answers ADD COLUMN canonical_ur TEXT;
ALTER TABLE archive_answers ADD COLUMN reason_ur TEXT;
