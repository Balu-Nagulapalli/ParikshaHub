import { s01 } from './s01-payment.js';
import type { Scenario } from './lib.js';

const registry: Scenario[] = [s01];
const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };

const which = arg('scenario') ?? 'all';
const seed = Number(arg('seed') ?? Date.now() % 100000);
const picked = which === 'all' ? registry : registry.filter(s => String(s.id) === which);
if (!picked.length) { console.error(`unknown scenario ${which}`); process.exit(2); }

console.log(`seed=${seed}  (re-run with --seed ${seed} to repeat)`);
let failed = 0;
for (const s of picked) {
  console.log(`\nScenario ${s.id}: ${s.title}`);
  try {
    for (const c of await s.run(seed)) {
      console.log(`  ${c.ok ? 'PASS' : 'FAIL'}  ${c.name}${c.ok || !c.detail ? '' : `  [${c.detail}]`}`);
      if (!c.ok) failed++;
    }
  } catch (e) { console.log(`  FAIL  ${(e as Error).message}`); failed++; }
}
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
