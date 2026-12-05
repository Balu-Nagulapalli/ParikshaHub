import pg from 'pg';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Each service owns one schema and (in compose) one DB role: no cross-service reads. */
export function createPool(schema: string, url = process.env.DATABASE_URL!) {
  return new pg.Pool({ connectionString: url, options: `-c search_path=${schema}`, max: 20 });
}

export async function runMigrations(url: string, schema: string, dirs: string[]) {
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  try {
    await admin.query('SELECT pg_advisory_lock(727274)'); // safe when many replicas boot together
    await admin.query(`CREATE SCHEMA IF NOT EXISTS ${schema}`);
    await admin.query(`SET search_path = ${schema}`);
    await admin.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)');
    for (const dir of dirs) {
      for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
        const name = `${dir}/${f}`;
        const done = await admin.query('SELECT 1 FROM schema_migrations WHERE name=$1', [name]);
        if (done.rowCount) continue;
        await admin.query('BEGIN');
        await admin.query(readFileSync(join(dir, f), 'utf8'));
        await admin.query('INSERT INTO schema_migrations(name) VALUES ($1)', [name]);
        await admin.query('COMMIT');
      }
    }
  } finally {
    await admin.query('SELECT pg_advisory_unlock(727274)').catch(() => {});
    await admin.end();
  }
}
