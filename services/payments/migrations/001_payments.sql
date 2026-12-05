CREATE TABLE payments (
  id             UUID PRIMARY KEY,
  applicant_id   TEXT NOT NULL,
  purpose        TEXT NOT NULL,              -- 'exam_fee' | 'objection:<id>'
  amount_paise   INT  NOT NULL,
  status         TEXT NOT NULL CHECK (status IN ('PENDING','SUCCEEDED','FAILED')),
  gateway_txn_id TEXT,
  paid_at        TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL,
  -- Invariant 1 enforced by the database, not by application checks:
  UNIQUE (applicant_id, purpose)
);
-- Audit log of every callback / status-query result, duplicates included.
CREATE TABLE gateway_events (
  id BIGSERIAL PRIMARY KEY, payment_id UUID NOT NULL, source TEXT NOT NULL,
  gateway_txn_id TEXT, status TEXT NOT NULL, received_at TIMESTAMPTZ NOT NULL, trace_id TEXT NOT NULL
);
-- A second DISTINCT successful gateway txn for one payment = customer charged twice; needs a refund.
CREATE TABLE payment_anomalies (
  id BIGSERIAL PRIMARY KEY, payment_id UUID NOT NULL, kind TEXT NOT NULL,
  gateway_txn_id TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (payment_id, gateway_txn_id)
);
