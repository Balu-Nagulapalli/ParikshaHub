import type { Pool, PoolClient } from 'pg';

/** Run handler at most once per (consumer,eventId); dedupe row and handler effects commit together. */
export async function consumeOnce(pool: Pool, consumer: string, eventId: string,
  handler: (c: PoolClient) => Promise<void>): Promise<'processed' | 'duplicate'> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const r = await c.query('INSERT INTO inbox (consumer,event_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [consumer, eventId]);
    if (r.rowCount === 0) { await c.query('ROLLBACK'); return 'duplicate'; }
    await handler(c);
    await c.query('COMMIT');
    return 'processed';
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
