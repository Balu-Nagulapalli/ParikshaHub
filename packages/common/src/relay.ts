import amqp from 'amqplib';
import type { Pool } from 'pg';

export const EXCHANGE = 'events';

/**
 * Polls the outbox and publishes with broker confirms. At-least-once; consumers dedupe via inbox.
 * If the broker is down, events simply wait in the outbox and the relay reconnects with back-off.
 */
export function startRelay(pool: Pool, amqpUrl: string, opts = { batch: 100, idleMs: 200 }) {
  let stopped = false;
  let current: { conn: amqp.ChannelModel; ch: amqp.ConfirmChannel } | null = null;

  const run = async () => {
    let backoff = 500;
    while (!stopped) {
      try {
        const conn = await amqp.connect(amqpUrl);
        const ch = await conn.createConfirmChannel();
        await ch.assertExchange(EXCHANGE, 'topic', { durable: true });
        current = { conn, ch };
        let broken = false;
        conn.on('error', () => { broken = true; });
        conn.on('close', () => { broken = true; });
        backoff = 500;
        while (!stopped && !broken) {
          const n = await relayOnce(pool, ch, opts.batch);
          if (n === 0) await new Promise(r => setTimeout(r, opts.idleMs));
        }
      } catch (e) {
        console.error('relay: broker unavailable, retrying', (e as Error).message);
      }
      if (!stopped) { await new Promise(r => setTimeout(r, backoff)); backoff = Math.min(backoff * 2, 10_000); }
    }
  };
  run();
  return { stop: async () => { stopped = true; await current?.conn.close().catch(() => {}); } };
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
