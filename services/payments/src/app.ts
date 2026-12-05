import cors from 'cors';
import express from 'express';
import type { Pool } from 'pg';
import { traceMiddleware, type Clock } from '@ph/common';
import { createPayment, applyGatewayResult } from './payments.js';

export function buildApp(pool: Pool, clock: Clock, gatewayUrl: string, selfUrl = process.env.SELF_URL ?? 'http://localhost:3001') {
  const app = express();
  app.use(cors({ origin: true, exposedHeaders: ['x-trace-id'] }), express.json(), traceMiddleware);

  app.post('/payments', async (req, res) => {
    const p = await createPayment(pool, clock, String(req.body.applicantId));
    if (p.status === 'PENDING') {
      // A gateway timeout is NOT a failure: the payment stays PENDING and is settled by callback or reconcile.
      await fetch(`${gatewayUrl}/orders`, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ orderId: p.id, callbackUrl: `${selfUrl}/gateway/callback` }),
        signal: AbortSignal.timeout(1000) }).catch(() => {});
    }
    res.status(p.status === 'PENDING' ? 202 : 200).json(p);
  });

  // Gateway callback: may repeat, may arrive an hour late. Always 200 once persisted, so it stops retrying.
  app.post('/gateway/callback', async (req, res) => {
    const { paymentId, status, gatewayTxnId } = req.body;
    const r = await applyGatewayResult(pool, clock, { paymentId, status, gatewayTxnId, source: 'callback' });
    res.json(r);
  });

  // Reconcile via status query (callback and query may disagree; both go through the same state machine).
  app.post('/payments/:id/reconcile', async (req, res) => {
    const r = await fetch(`${gatewayUrl}/orders/${req.params.id}/status`);
    const g: any = await r.json();
    res.json(await applyGatewayResult(pool, clock,
      { paymentId: req.params.id, status: g.status, gatewayTxnId: g.txnId, source: 'status_query' }));
  });

  app.get('/payments/:id', async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM payments WHERE id=$1', [req.params.id]);
    rows[0] ? res.json(rows[0]) : res.sendStatus(404);
  });
  // Read-only audit for the scenario runner: lets it check invariants without touching our DB directly.
  app.get('/admin/audit/:applicantId', async (req, res) => {
    const pay = (await pool.query('SELECT * FROM payments WHERE applicant_id=$1', [req.params.applicantId])).rows;
    const ids = pay.map(p => p.id);
    const succ = (await pool.query(
      `SELECT payload->>'paymentId' AS payment_id, count(*)::int AS n FROM outbox
       WHERE type='payment.succeeded' AND payload->>'paymentId' = ANY($1) GROUP BY 1`, [ids])).rows;
    const anomalies = (await pool.query('SELECT count(*)::int n FROM payment_anomalies WHERE payment_id = ANY($1)', [ids])).rows[0].n;
    const unpublished = (await pool.query('SELECT count(*)::int n FROM outbox WHERE published_at IS NULL')).rows[0].n;
    res.json({ payments: pay, succeededEvents: succ, anomalies, unpublishedOutbox: unpublished });
  });
  app.get('/healthz', (_q, r) => { r.send('ok'); });
  return app;
}
