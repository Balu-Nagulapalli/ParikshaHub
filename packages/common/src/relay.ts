import amqp from 'amqplib';
import type { Pool } from 'pg';

export const EXCHANGE = 'events';

/** Polls the outbox and publishes with broker confirms. At-least-once; consumers dedupe via inbox. */
export async function startRelay(pool: Pool, amqpUrl: string, opts = { batch: 100, idleMs: 200 }) {
  const conn = await amqp.connect(amqpUrl);
  const ch = await conn.createConfirmChannel();
  await ch.assertExchange(EXCHANGE, 'topic', { durable: true });
  let stopped = false;

  const loop = async () => {
    while (!stopped) {
      const n = await relayOnce(pool, ch, opts.batch).catch(e => { console.error('relay error', e); return 0; });
      if (n === 0) await new Promise(r => setTimeout(r, opts.idleMs));
    }
  };
  loop();
  return { stop: async () => { stopped = true; await ch.close(); await conn.close(); } };
}

export async function relayOnce(pool: Pool, ch: amqp.ConfirmChannel, batch: number) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    // SKIP LOCKED: several relay replicas can run without double-publishing the same row
    const { rows } = await c.query(
      `SELECT id, event_id, type, version, payload, trace_id, occurred_at FROM outbox
       WHERE published_at IS NULL ORDER BY id LIMIT $1 FOR UPDATE SKIP LOCKED`, [batch]);
    for (const r of rows) {
      const body = Buffer.from(JSON.stringify({
        eventId: r.event_id, type: r.type, version: r.version, payload: r.payload,
        traceId: r.trace_id, occurredAt: r.occurred_at,
      }));
      await new Promise<void>((res, rej) =>
        ch.publish(EXCHANGE, r.type, body, { persistent: true, messageId: r.event_id,
          headers: { 'x-trace-id': r.trace_id } }, err => err ? rej(err) : res()));
    }
    if (rows.length) await c.query('UPDATE outbox SET published_at = now() WHERE id = ANY($1)', [rows.map(r => r.id)]);
    await c.query('COMMIT');
    return rows.length;
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
