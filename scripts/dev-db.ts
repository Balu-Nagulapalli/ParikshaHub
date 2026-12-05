import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';

const dir = './.pgdata';
const pg = new EmbeddedPostgres({
  databaseDir: dir, user: 'postgres', password: 'dev', port: 5432, persistent: true,
});
if (!existsSync(`${dir}/PG_VERSION`)) await pg.initialise();
await pg.start();
console.log('postgres ready on localhost:5432 (user postgres / password dev)');
process.on('SIGINT', async () => { await pg.stop(); process.exit(0); });