-- Created in every service's own schema. State change + event row commit in ONE transaction.
CREATE TABLE IF NOT EXISTS outbox (
  id           BIGSERIAL PRIMARY KEY,
  event_id     UUID NOT NULL UNIQUE,
  type         TEXT NOT NULL,
  version      INT  NOT NULL DEFAULT 1,
  payload      JSONB NOT NULL,
  trace_id     TEXT NOT NULL,
  occurred_at  TIMESTAMPTZ NOT NULL,
  published_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS outbox_unpublished ON outbox (id) WHERE published_at IS NULL;

-- Consumer dedup: (consumer, event_id) processed at most once.
CREATE TABLE IF NOT EXISTS inbox (
  consumer     TEXT NOT NULL,
  event_id     UUID NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (consumer, event_id)
);
