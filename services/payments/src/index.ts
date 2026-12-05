import { createPool, runMigrations, startRelay, SystemClock } from '@ph/common';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildApp } from './app.js';

const here = dirname(fileURLToPath(import.meta.url));
const url = process.env.DATABASE_URL!;
await runMigrations(url, 'payments', [join(here, '../../../packages/common/migrations'), join(here, '../migrations')]);
const pool = createPool('payments', url);
await startRelay(pool, process.env.AMQP_URL!);
buildApp(pool, new SystemClock(), process.env.GATEWAY_URL!).listen(3001, () => console.log('payments :3001'));
