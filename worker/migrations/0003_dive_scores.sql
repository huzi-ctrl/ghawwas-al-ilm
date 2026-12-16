-- How many players finished each daily dive with each total, for "deeper than X% of divers".
-- Only the dive number, the points total and a count: nothing about who played.
-- Apply with: npm run db:migrate
CREATE TABLE IF NOT EXISTS dive_scores (
  dive INTEGER NOT NULL,
  points INTEGER NOT NULL,
  plays INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (dive, points)
);
