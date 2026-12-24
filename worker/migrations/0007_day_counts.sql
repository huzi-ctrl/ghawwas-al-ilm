-- Visitors and players per day, counted without identifying anyone. Each browser keeps its own
-- count of the days it has been used and sends, at most once a day for each event, which day of
-- its own this is: "a visit, my 3rd day". Rows hold only how many browsers said the same thing.
-- Apply with: npm run db:migrate
CREATE TABLE IF NOT EXISTS day_counts (
  -- The UK date of the daily dive (days turn at midnight UK time).
  day TEXT NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('visit', 'play')),
  -- How many different days that browser has now visited or played on, this one included.
  days INTEGER NOT NULL,
  -- 1 the first time a browser is counted for the event (an earlier player may start above day 1).
  first INTEGER NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, days, first)
);
