CREATE TABLE IF NOT EXISTS subscribers (
 id TEXT PRIMARY KEY,
 subscription TEXT NOT NULL,
 places TEXT NOT NULL,
 min_level INTEGER NOT NULL CHECK(min_level BETWEEN 2 AND 5),
 state TEXT NOT NULL DEFAULT '[]',
 updated INTEGER NOT NULL,
 lease INTEGER NOT NULL DEFAULT 0,
 last_cycle INTEGER NOT NULL DEFAULT 0,
 last_test INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS subscribers_lease ON subscribers(lease);
