CREATE TABLE IF NOT EXISTS subscribers (
 id TEXT PRIMARY KEY,
 subscription TEXT NOT NULL,
 places TEXT NOT NULL,
 min_level INTEGER NOT NULL CHECK(min_level BETWEEN 2 AND 5),
 state TEXT NOT NULL DEFAULT '[]',
 updated INTEGER NOT NULL,
 lease INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS subscribers_lease ON subscribers(lease);
CREATE TABLE IF NOT EXISTS push_cursor (id INTEGER PRIMARY KEY CHECK(id=1), cursor TEXT NOT NULL DEFAULT '');
INSERT OR IGNORE INTO push_cursor(id,cursor) VALUES(1,'');
