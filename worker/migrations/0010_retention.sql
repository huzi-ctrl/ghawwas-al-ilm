-- Whether players come back, and how many begin and finish each daily dive, counted without
-- identifying anyone. A browser keeps its own first and last day of play and sends only how many
-- days ago they were. The numbers one browser sends are added to separate rows, so they cannot be
-- put together again. (0009 belongs to another change.) Apply with: npm run db:migrate
CREATE TABLE IF NOT EXISTS play_returns (
  -- The UK date a player came back on.
  day TEXT NOT NULL,
  -- 'first': days since that browser first played. 'second': the same, only on its second day of play.
  -- 'last': days since it last played (1: the day before; 3: it missed two days).
  since TEXT NOT NULL CHECK (since IN ('first', 'second', 'last')),
  days INTEGER NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, since, days)
);
CREATE TABLE IF NOT EXISTS dive_counts (
  -- The daily dive number, made negative for the easy-mode dive (as in dive_scores).
  dive INTEGER NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('start', 'finish')),
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (dive, event)
);
