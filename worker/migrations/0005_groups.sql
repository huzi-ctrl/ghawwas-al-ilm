-- Friends' groups: a private leaderboard of daily dive totals, joined with an invite code.
-- Nothing identifies a player but the nickname they choose; a member proves membership with
-- a secret kept on their device (only its SHA-256 is stored). Apply with: npm run db:migrate
CREATE TABLE IF NOT EXISTS groups (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS group_members (
  group_code TEXT NOT NULL REFERENCES groups (code) ON DELETE CASCADE,
  -- SHA-256 of the member's secret.
  member_key TEXT NOT NULL,
  nickname TEXT NOT NULL,
  joined_at TEXT NOT NULL,
  PRIMARY KEY (group_code, member_key),
  UNIQUE (group_code, nickname)
);

-- One total per member per daily dive; kept for 60 dives.
CREATE TABLE IF NOT EXISTS group_scores (
  group_code TEXT NOT NULL,
  member_key TEXT NOT NULL,
  dive INTEGER NOT NULL,
  points INTEGER NOT NULL,
  PRIMARY KEY (group_code, member_key, dive),
  FOREIGN KEY (group_code, member_key) REFERENCES group_members (group_code, member_key) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS group_scores_by_dive ON group_scores (group_code, dive);
