# Load tests (k6)

Two scenarios, run against a **local** PostgreSQL database filled by the seed script. Results land in `results/` as JSON. The analysis lives in [`docs/performance-report.md`](../../docs/performance-report.md).

| Script | What it simulates | Load |
| --- | --- | --- |
| `read-heavy.js` | Anonymous visitors: 40% name search, 20% filtered/sorted browsing, 25% village details, 15% nearby villages | Ramps to 50 virtual users, holds 1 minute |
| `write-heavy.js` | Logged-in contributors: editors updating villages and adding products, viewers submitting villages (each write also writes an audit entry) | Ramps to 20 virtual users, holds 1 minute |

## Why a local database

The shared Neon database is in another region, so network latency would hide the API's own behavior, and load tests would pollute shared data. A local PostgreSQL with deterministic seed data gives repeatable numbers.

## Run it

1. Install [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) and have PostgreSQL running locally.

2. Create `.env.perf` in the project root (it is gitignored):

   ```dotenv
   DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@127.0.0.1:5432/qaryati_perf"
   JWT_SECRET="any-random-string-of-at-least-32-characters"
   PORT=3000
   ```

3. Create the database, apply migrations, and seed 20,000 villages:

   ```sh
   createdb -U postgres qaryati_perf
   node --env-file=.env.perf node_modules/prisma/build/index.js migrate deploy --config prisma7.config.ts
   node --env-file=.env.perf prisma/seed.js --villages 20000 --reset
   ```

   `createdb` ships with PostgreSQL (on Windows: `C:\Program Files\PostgreSQL\17\bin`). Running Prisma through `node --env-file` makes it use `.env.perf` instead of `.env`. The seed script refuses to run against anything except `localhost`, `127.0.0.1`, or the Compose `db` host, so it can't touch the shared database.

4. Start the API in another terminal (production mode, so Prisma doesn't log every query):

   ```sh
   NODE_ENV=production node --env-file=.env.perf src/server.js
   ```

   In PowerShell: `$env:NODE_ENV="production"; node --env-file=.env.perf src/server.js`

5. Run a scenario, labelling the run:

   ```sh
   k6 run -e RUN_LABEL=baseline tests/performance/read-heavy.js
   k6 run -e RUN_LABEL=baseline tests/performance/write-heavy.js
   ```

   Optional settings: `-e VUS=100` (virtual users), `-e HOLD=2m` (steady-state duration), `-e BASE_URL=http://localhost:3001`.

6. **Reseed before each write run** (step 3's seed command), so every run starts from the same data.

Each run prints average, p95, maximum, and error rate per endpoint, plus overall throughput, and writes `results/<scenario>-<label>.json`.

## Thresholds

A run fails if more than 1% of requests error, or p95 latency exceeds 500 ms for reads or 800 ms for writes, overall or for any single endpoint. These targets assume a single API instance on a developer laptop.
