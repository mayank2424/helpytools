-- HelpyTools D1 schema. Daily totals only: no IP addresses, user agents or identifiers are stored.
CREATE TABLE IF NOT EXISTS views (
  day TEXT NOT NULL,          -- YYYY-MM-DD (UTC)
  path TEXT NOT NULL,         -- page path, e.g. /merge-pdf
  kind TEXT NOT NULL,         -- 'human' or 'bot'
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path, kind)
);
CREATE TABLE IF NOT EXISTS clicks (
  day TEXT NOT NULL,
  app TEXT NOT NULL,          -- soundlane, unwrap, copse, tidzy
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, app)
);
CREATE TABLE IF NOT EXISTS recipes (
  day TEXT NOT NULL,
  steps TEXT NOT NULL,        -- comma separated tool slugs
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, steps)
);
CREATE TABLE IF NOT EXISTS notify (
  email TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL
);
