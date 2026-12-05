import express from 'express';
import type { Pool } from 'pg';
import { traceMiddleware, type Clock } from '@ph/common';
import { createPayment, applyGatewayResult } from './payments.js';

export function buildApp(pool: Pool, clock: Clock, gatewayUrl: string) {
  const app = express();
  app.use(express.json(), traceMiddleware);

  app.post('/payments', async (req, res) => {
    const p = await createPayment(pool, clock, String(req.body.applicantId));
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
  app.get('/healthz', (_q, r) => { r.send('ok'); });
  return app;
}
