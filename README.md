# ParikshaHub (WIP)

Run platform: `docker compose up --build`
Tests: `DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres npm test`
Scenario runner (against running system): `npm run scenario -- --scenario 1 --seed 42` (or `--scenario all`)

Done: common outbox/inbox/relay (survives broker down)/clock/trace, payments service, gateway simulator,
scenario runner + scenario 1 (tested + runnable live).
Next: allocation (2), scan-ingest + hub sim (7), scoring + key revision (10), admit card worker (4).
