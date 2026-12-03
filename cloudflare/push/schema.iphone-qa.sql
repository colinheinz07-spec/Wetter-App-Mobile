-- Apply only to a newly created, empty, dedicated iPhone-QA database.
CREATE TABLE qa_push_identity (
 role TEXT PRIMARY KEY CHECK(role='wetternah-iphone-qa-db-v1')
);
INSERT INTO qa_push_identity(role) VALUES('wetternah-iphone-qa-db-v1');
-- Optional guided one-shot, scoped to this dedicated database. Reruns require
-- removing the enrolled device first; no normal scheduler is enabled.
CREATE TABLE qa_push_scenario (
 id TEXT PRIMARY KEY,
 started INTEGER NOT NULL,
 step INTEGER NOT NULL DEFAULT -1
);
-- Atomically reserve a single subscription even if two clients race enrolment.
CREATE TRIGGER qa_single_subscription
BEFORE INSERT ON subscribers
WHEN EXISTS(SELECT 1 FROM subscribers WHERE id<>NEW.id)
BEGIN
 SELECT RAISE(ABORT, 'additional QA subscription forbidden');
END;
CREATE TRIGGER qa_same_endpoint
BEFORE UPDATE OF subscription ON subscribers
WHEN json_extract(OLD.subscription,'$.endpoint')<>json_extract(NEW.subscription,'$.endpoint')
BEGIN
 SELECT RAISE(ABORT, 'different QA endpoint forbidden');
END;
