import express from 'express';
/**
 * Payment gateway simulator. Switches (POST /admin/config):
 *  timeoutMs      : delay create-order response (client sees timeout)
 *  duplicateCallbacks : N extra identical callbacks
 *  lateCallbackMs : delay for the duplicate (simulated "an hour late", scaled)
 *  statusLies     : status query returns PENDING even though paid (callback/query disagree)
 */
const cfg = { timeoutMs: 0, duplicateCallbacks: 0, lateCallbackMs: 0, statusLies: false };
const orders = new Map<string, { txnId: string; status: string; callbackUrl: string }>();
const app = express(); app.use(express.json());

app.post('/admin/config', (req, res) => { Object.assign(cfg, req.body); res.json(cfg); });
app.post('/admin/reset', (_q, res) => { orders.clear(); Object.assign(cfg, { timeoutMs: 0, duplicateCallbacks: 0, lateCallbackMs: 0, statusLies: false }); res.json(cfg); });

app.post('/orders', async (req, res) => {
  const { orderId, callbackUrl } = req.body;
  const o = orders.get(orderId) ?? { txnId: `txn_${orderId}`, status: 'SUCCESS', callbackUrl };
  orders.set(orderId, o);
  const send = () => fetch(callbackUrl, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ paymentId: orderId, status: o.status, gatewayTxnId: o.txnId }) }).catch(() => {});
  setTimeout(send, 50);
  for (let i = 0; i < cfg.duplicateCallbacks; i++) setTimeout(send, cfg.lateCallbackMs + i * 10);
  await new Promise(r => setTimeout(r, cfg.timeoutMs));
  res.status(202).json({ orderId });
});

app.get('/orders/:id/status', (req, res) => {
  const o = orders.get(req.params.id);
  if (!o) return res.json({ status: 'PENDING' });
  res.json({ status: cfg.statusLies ? 'PENDING' : o.status, txnId: o.txnId });
});
app.listen(4001, () => console.log('gateway-sim :4001'));
