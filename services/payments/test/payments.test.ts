import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { join } from 'node:path';
import { createPool, runMigrations, ControlledClock } from '@ph/common';
import { createPayment, applyGatewayResult } from '../src/payments.js';

const url = process.env.DATABASE_URL ?? 'postgres://postgres:dev@localhost:5432/postgres';
const pool = createPool('payments_test', url);
const clock = new ControlledClock(new Date('2026-12-05T10:00:00Z'));

beforeAll(async () => {
  await runMigrations(url, 'payments_test', [join(__dirname, '../../../packages/common/migrations'), join(__dirname, '../migrations')]);
});
beforeEach(async () => { await pool.query('TRUNCATE payments, gateway_events, payment_anomalies, outbox'); });
afterAll(async () => { await pool.end(); });

const count = async (sql: string) => Number((await pool.query(sql)).rows[0].n);

describe('scenario 1 / invariant 1: exam fee charged once', () => {
  it('20 concurrent create calls for one applicant yield one payment', async () => {
    const ps = await Promise.all(Array.from({ length: 20 }, () => createPayment(pool, clock, 'A1')));
    expect(new Set(ps.map(p => p.id)).size).toBe(1);
    expect(await count('SELECT count(*) n FROM payments')).toBe(1);
  });

  it('duplicate + late callbacks (concurrent) emit exactly one payment.succeeded', async () => {
    const p = await createPayment(pool, clock, 'A2');
    const cb = () => applyGatewayResult(pool, clock, { paymentId: p.id, status: 'SUCCESS', gatewayTxnId: 'txn1', source: 'callback' });
    await Promise.all([cb(), cb(), cb()]);
    clock.advance(3600_000); // an hour later
    await cb();
    expect(await count(`SELECT count(*) n FROM outbox WHERE type='payment.succeeded'`)).toBe(1);
    expect((await pool.query('SELECT status FROM payments WHERE id=$1', [p.id])).rows[0].status).toBe('SUCCEEDED');
    expect(await count('SELECT count(*) n FROM gateway_events')).toBe(4); // audit keeps every delivery
  });

  it('callback and status query agree through the same state machine', async () => {
    const p = await createPayment(pool, clock, 'A3');
    await applyGatewayResult(pool, clock, { paymentId: p.id, status: 'PENDING', source: 'status_query' });
    await applyGatewayResult(pool, clock, { paymentId: p.id, status: 'SUCCESS', gatewayTxnId: 't', source: 'callback' });
    await applyGatewayResult(pool, clock, { paymentId: p.id, status: 'SUCCESS', gatewayTxnId: 't', source: 'status_query' });
    expect(await count(`SELECT count(*) n FROM outbox WHERE type='payment.succeeded'`)).toBe(1);
  });

  it('a late FAILED never downgrades a SUCCEEDED payment', async () => {
    const p = await createPayment(pool, clock, 'A4');
    await applyGatewayResult(pool, clock, { paymentId: p.id, status: 'SUCCESS', gatewayTxnId: 't', source: 'callback' });
    await applyGatewayResult(pool, clock, { paymentId: p.id, status: 'FAILED', source: 'callback' });
    expect((await pool.query('SELECT status FROM payments WHERE id=$1', [p.id])).rows[0].status).toBe('SUCCEEDED');
  });

  it('a second DISTINCT successful txn is flagged for refund, not applied', async () => {
    const p = await createPayment(pool, clock, 'A5');
    await applyGatewayResult(pool, clock, { paymentId: p.id, status: 'SUCCESS', gatewayTxnId: 't1', source: 'callback' });
    await applyGatewayResult(pool, clock, { paymentId: p.id, status: 'SUCCESS', gatewayTxnId: 't2', source: 'callback' });
    await applyGatewayResult(pool, clock, { paymentId: p.id, status: 'SUCCESS', gatewayTxnId: 't2', source: 'callback' });
    expect(await count('SELECT count(*) n FROM payment_anomalies')).toBe(1);
  });
});
