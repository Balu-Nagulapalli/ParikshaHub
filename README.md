# ParikshaHub (WIP)

Run: `docker compose up --build`
Tests: `DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres npm test`

Done: common outbox/inbox/relay/clock/trace, payments service, gateway simulator, scenario 1 tests.
Next: allocation (2), scan-ingest + hub sim (7), scoring + key revision (10), admit card worker (4), scenario runner.
