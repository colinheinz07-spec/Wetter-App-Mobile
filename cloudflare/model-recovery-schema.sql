CREATE TABLE IF NOT EXISTS model_recovery_slots (
  workflow TEXT PRIMARY KEY NOT NULL,
  slot_ms INTEGER NOT NULL CHECK (slot_ms >= 0)
) WITHOUT ROWID;
