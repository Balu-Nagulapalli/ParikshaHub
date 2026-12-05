import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { enqueueEvent, currentTraceId, type Clock } from '@ph/common';

export type GatewayStatus = 'SUCCESS' | 'FAILED' | 'PENDING';
export const EXAM_FEE_PAISE = 50000;

/** Idempotent: same (applicant, purpose) always returns the same payment. */
export async function createPayment(pool: Pool, clock: Clock, applicantId: string, purpose = 'exam_fee', amount = EXAM_FEE_PAISE) {
  const { rows } = await pool.query(
    `INSERT INTO payments (id, applicant_id, purpose, amount_paise, status, created_at)
     VALUES ($1,$2,$3,$4,'PENDING',$5)
     ON CONFLICT (applicant_id, purpose) DO UPDATE SET applicant_id = EXCLUDED.applicant_id
     RETURNING *`, [randomUUID(), applicantId, purpose, amount, clock.now()]);
  return rows[0];
}

/**
 * The ONE place gateway truth enters. Callbacks and status queries both call this, in any order,
 * any number of times. SUCCEEDED is terminal; the event is emitted only on the real transition.
 */
export async function applyGatewayResult(pool: Pool, clock: Clock, a: {
  paymentId: string; status: GatewayStatus; gatewayTxnId?: string; source: 'callback' | 'status_query' }) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const { rows } = await c.query('SELECT * FROM payments WHERE id=$1 FOR UPDATE', [a.paymentId]);
    const p = rows[0];
    if (!p) { await c.query('ROLLBACK'); return { outcome: 'unknown_payment' as const }; }
    await c.query(
      `INSERT INTO gateway_events (payment_id, source, gateway_txn_id, status, received_at, trace_id) VALUES ($1,$2,$3,$4,$5,$6)`,
      [p.id, a.source, a.gatewayTxnId ?? null, a.status, clock.now(), currentTraceId()]);

    let outcome: 'transitioned' | 'noop' | 'anomaly' = 'noop';
    if (a.status === 'SUCCESS') {
      if (p.status === 'SUCCEEDED') {
        if (a.gatewayTxnId && a.gatewayTxnId !== p.gateway_txn_id) {
          await c.query(`INSERT INTO payment_anomalies (payment_id, kind, gateway_txn_id, created_at)
                         VALUES ($1,'DOUBLE_CHARGE',$2,$3) ON CONFLICT DO NOTHING`, [p.id, a.gatewayTxnId, clock.now()]);
          await enqueueEvent(c, clock, 'payment.double_charge_detected', { paymentId: p.id, applicantId: p.applicant_id, gatewayTxnId: a.gatewayTxnId });
          outcome = 'anomaly';
        }
      } else {
        await c.query(`UPDATE payments SET status='SUCCEEDED', gateway_txn_id=$2, paid_at=$3 WHERE id=$1`,
          [p.id, a.gatewayTxnId ?? null, clock.now()]);
        await enqueueEvent(c, clock, 'payment.succeeded',
          { paymentId: p.id, applicantId: p.applicant_id, purpose: p.purpose, amountPaise: p.amount_paise });
        outcome = 'transitioned';
      }
    } else if (a.status === 'FAILED' && p.status === 'PENDING') {
      await c.query(`UPDATE payments SET status='FAILED' WHERE id=$1`, [p.id]);
      await enqueueEvent(c, clock, 'payment.failed', { paymentId: p.id, applicantId: p.applicant_id, purpose: p.purpose });
      outcome = 'transitioned';
    }
    await c.query('COMMIT');
    return { outcome };
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
