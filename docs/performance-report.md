# Performance report

**Result:** village name search was the bottleneck. Adding trigram indexes and restructuring the search query cut read latency by an order of magnitude and **doubled read throughput**, with no measurable cost to writes.

| Read-heavy, 150 virtual users | Before | After | Change |
| --- | --- | --- | --- |
| Throughput | 169.5 req/s | **342.3 req/s** | **2.0× higher** |
| Average response time | 384.8 ms | **14.2 ms** | 27× faster |
| p95 latency | 739.6 ms | **40.8 ms** | 18× faster |
| Error rate | 0% | 0% | — |
| p95 thresholds (500 ms) | **failed** | passed | |

**Second optimization:** at 300 users the single Node.js process became the limit. Running four API processes (`npm run start:cluster`) cut median p95 latency from 37.7 ms to 14.1 ms (2.7× faster) and median average latency from 14.0 ms to 6.3 ms, over three alternating runs each (section 9).

## 1. Environment and method

| | |
| --- | --- |
| Machine | Intel Core i7-12650H (16 logical CPUs), 16 GB RAM, Windows 11 |
| Database | PostgreSQL 17.11 on the same machine, default configuration, `max_connections` 100 |
| API | One Node.js 22.12 process (four processes in section 9), `NODE_ENV=production`, Prisma 7 with the `pg` driver (default pool: 10 connections) |
| Load tool | k6 v2.4.0 on the same machine |
| Data | `prisma/seed.js --villages 20000`: 16 governorates, 20,000 villages (90% approved), 18,541 alternative names, 53,973 population records, 34,016 agricultural products |

- **Why local:** the shared Neon database is in another region, so network latency would hide the API's own behavior, and load tests would pollute shared data.
- **Same data every run:** the seed uses a fixed random seed, so every run sees identical data. The database was reseeded before each measured run.
- **Before and after are comparable:** they ran on the same machine and data with the same scripts. Only the indexes and the search query changed.
- **Limitation:** each number comes from one run, and the load generator shares the machine with the API and database. Treat differences of about 1 ms as noise.

## 2. Scenarios

Scripts and instructions: [`tests/performance/`](../tests/performance/README.md).

| Scenario | Traffic | Load |
| --- | --- | --- |
| **Read-heavy** (`read-heavy.js`) | Anonymous visitors: 40% name search, 20% filtered and sorted browsing, 25% village details, 15% nearby villages | Ramp to 50 users (and 150 for the stress run), hold 1 minute, 0.2–0.5 s pause between requests |
| **Write-oriented** (`write-heavy.js`) | Authenticated: 35% editor updates a village, 35% editor adds a product, 30% viewer submits a village. Every write also writes an audit entry in the same transaction | Ramp to 20 users, hold 1 minute, 0.3–0.7 s pause |

## 3. Baseline results

**Read-heavy, 50 users** (101.3 req/s, 0% errors):

| Endpoint | Average | p95 | Max |
| --- | --- | --- | --- |
| **search** | **126.9 ms** | **265.8 ms** | 442.3 ms |
| browse | 10.8 ms | 54.1 ms | 222.7 ms |
| details | 7.0 ms | 49.6 ms | 202.9 ms |
| nearby | 25.4 ms | 117.4 ms | 377.9 ms |
| **overall** | 58.6 ms | 218.7 ms | 442.3 ms |

**Read-heavy, 150 users** (169.5 req/s, 0% errors, p95 threshold failed):

| Endpoint | Average | p95 |
| --- | --- | --- |
| search | 410.3 ms | 601.3 ms |
| browse | 295.2 ms | 472.9 ms |
| details | 292.8 ms | 464.3 ms |
| nearby | 592.4 ms | 906.0 ms |
| **overall** | 384.8 ms | 739.6 ms |

**Write-oriented, 20 users** (33.8 req/s, 0% errors): average 5.3 ms, p95 9.8 ms. Writes were not a bottleneck.

## 4. Finding the bottleneck

**Symptom.** At 50 users, search was 18× slower than village details. At 150 users, *every* endpoint slowed down, including details, which is a single primary-key lookup. That pattern means requests were **queueing** for a shared resource.

**Which resource.** CPU sampled during the 150-user run:

| Process | CPU (100% = one core) |
| --- | --- |
| Node.js API | 22–47% |
| PostgreSQL (all processes) | **~960%**, about 10 cores fully busy |

Ten busy cores matches the **10-connection pool**: every connection was busy running CPU-heavy queries, so even cheap queries waited for a free connection. The API process itself was mostly idle.

**Which queries.** Execution time per query (median of 5 `EXPLAIN ANALYZE` runs, no load), weighted by the traffic mix:

| Query | DB time per request | Share of traffic | Weighted cost |
| --- | --- | --- | --- |
| **search (page + count)** | **37.6 ms** | 40% | **15.0 ms, about 96% of DB time** |
| nearby (raw SQL) | 2.7 ms | 15% | 0.4 ms |
| browse (page + count) | 0.9 ms | 20% | 0.2 ms |
| details | 0.01 ms | 25% | ~0 ms |

## 5. Root cause

Search matches `arabicName`, `englishName`, or any alternative name with `ILIKE '%term%'`. The query plan showed three compounding problems:

1. **A leading wildcard can't use a B-tree index.** The existing `arabicName` and `englishName` indexes were ignored, so Postgres evaluated `ILIKE` on every row.
2. **The count query filtered every approved village.** Each search page also runs `COUNT(*)` for pagination, which checked all ~18,000 approved villages: 26–28 ms on its own.
3. **The alternative-name subquery scanned the whole table.** Each search also scanned all 18,541 alternative names.

```text
Index Scan using "Village_status_idx" on "Village"  (actual time=7.0..26.2 rows=1344)
  Filter: (("arabicName" ~~* '%beit%') OR ("englishName" ~~* '%beit%') OR (hashed SubPlan 2))
  Rows Removed by Filter: 16647
  SubPlan 2
    ->  Seq Scan on "AlternativeVillageName"  Rows Removed by Filter: 18541
Execution Time: 26.381 ms
```

## 6. Optimization

**Trigram GIN indexes (`pg_trgm`)** on `Village.arabicName`, `Village.englishName` and `AlternativeVillageName.name` let Postgres answer `ILIKE '%term%'` from an index. Migration: `prisma/migrations/20261126120000_trigram_name_search`.

**Indexes alone weren't enough.** Before changing the code, three query shapes were tested on the seeded data with the indexes in place:

| Query shape | Execution time | Plan |
| --- | --- | --- |
| Existing: `name ILIKE … OR EXISTS (alternative-name subquery)` | 22.9 ms | Still filters every row: an `OR` containing a subquery can't be turned into a combined index scan |
| `… OR id IN (alternative-name subquery)` | 21.8 ms | Same problem |
| **Two steps: look up matching alternative-name village ids, then `name ILIKE … OR id = ANY(ids)`** | **2.4 ms** | `BitmapOr` of the two trigram indexes and the primary key; only matching rows are read |

So the search was restructured (`findIdsByAlternativeName` and `buildSearchFilter` in `src/modules/villages/village.repository.js`). Step 1 uses the trigram index on alternative names; step 2 is an `OR` of plain conditions that Postgres can serve entirely from indexes.

**Correctness check.** For 12 search terms (English, Arabic, prefixes, and alternative-name-only spellings like `bayt` and `kufr`), the new API returned exactly the same villages in the same order as the old query: 591 to 2,551 matches per term, compared id by id across every page.

## 7. Results after optimization

**Read-heavy, 50 users:**

| Endpoint | Avg before | Avg after | p95 before | p95 after |
| --- | --- | --- | --- | --- |
| **search** | 126.9 ms | **9.8 ms** | 265.8 ms | **17.6 ms** |
| browse | 10.8 ms | 3.9 ms | 54.1 ms | 8.2 ms |
| details | 7.0 ms | 1.4 ms | 49.6 ms | 3.5 ms |
| nearby | 25.4 ms | 8.6 ms | 117.4 ms | 16.0 ms |
| **overall** | 58.6 ms | **6.4 ms** | 218.7 ms | **15.3 ms** |
| throughput | 101.3 req/s | 116.9 req/s | | |

At 50 users, throughput is limited mostly by the users' pauses between requests, so the gain shows up as latency. The other endpoints also got faster, even though only search changed, because they no longer wait behind slow searches for a pool connection.

**Read-heavy, 150 users:**

| Endpoint | Avg before | Avg after | p95 before | p95 after |
| --- | --- | --- | --- | --- |
| search | 410.3 ms | 21.1 ms | 601.3 ms | 50.3 ms |
| browse | 295.2 ms | 12.2 ms | 472.9 ms | 35.4 ms |
| details | 292.8 ms | 4.5 ms | 464.3 ms | 14.5 ms |
| nearby | 592.4 ms | 15.0 ms | 906.0 ms | 33.7 ms |
| **overall** | 384.8 ms | **14.2 ms** | 739.6 ms | **40.8 ms** |
| **throughput** | 169.5 req/s | **342.3 req/s** | | |
| errors | 0% | 0% | | |

CPU during the 150-user run afterwards: PostgreSQL ~720% while serving about 300 req/s, versus ~960% at 165 req/s before. That's **less than half the database CPU per request**.

**Write-oriented, 20 users:**

| Endpoint | Avg before | Avg after | p95 before | p95 after |
| --- | --- | --- | --- | --- |
| update-village | 5.2 ms | 6.1 ms | 9.7 ms | 11.2 ms |
| add-product | 4.9 ms | 5.8 ms | 9.4 ms | 10.4 ms |
| submit-village | 5.7 ms | 6.7 ms | 10.5 ms | 11.9 ms |
| **overall** | 5.3 ms | 6.2 ms | 9.8 ms | 11.2 ms |
| throughput | 33.8 req/s | 33.5 req/s | | |

The write differences are about 1 ms and appear equally on `add-product`, which touches none of the new indexes. They are within run-to-run noise. Inserting a village does have to update three GIN indexes, but this test didn't detect any cost.

## 8. Trade-offs

- **Write and storage cost:** GIN indexes are larger than B-tree indexes and must be updated whenever a name is inserted or changed. Names change rarely and reads far outnumber writes on this platform, so this is a good trade.
- **Very short search terms:** trigrams need at least 3 characters to be selective. One- or two-character searches still fall back to scanning. That's acceptable for a name search; a minimum search length could be added later.
- **Two queries instead of one:** the alternative-name lookup now runs before the page query. Both are index lookups, so the total is still far cheaper than the single slow query.
- **Extension dependency:** this relies on the `pg_trgm` extension, which ships with PostgreSQL and is available on Neon.

## 9. Second optimization: several Node.js processes

After the search fix, our list of next bottlenecks named the single Node.js process (it ran at 70–96% of one core at 150 users) as the next limit. We tested that prediction at 300 virtual users.

**Signal.** With one process at 300 users, village details averaged 5.3 ms (p95 17.6 ms) although its query takes about 0.01 ms, so requests were waiting, not running. `node.exe` used 4–6% of total CPU on 16 logical CPUs (one core = 6.25%) while PostgreSQL stayed low: the single JavaScript thread was the limit, not the database.

**Fix.** `src/cluster.js` starts `WEB_CONCURRENCY` workers (default 4) with Node's built-in `cluster` module and hands connections to them in turn. Each worker is the normal API server with its own 10-connection pool (40 in total, under PostgreSQL's `max_connections` of 100). Start it with `npm run start:cluster`.

**Method.** Same seeded data and `read-heavy.js` script, 300 virtual users. PostgreSQL ran as its own process, the laptop was on its charger with the high-performance power plan, other programs were closed, one warm-up run was discarded, and the two configurations were alternated three times each. We compare medians.

| Run | Configuration | Throughput | Average | p95 | Details p95 |
| --- | --- | --- | --- | --- | --- |
| S1 | 1 process | 683.9 req/s | 13.9 ms | 37.7 ms | 17.6 ms |
| C1 | 4 processes | 699.0 req/s | 6.2 ms | 14.0 ms | 2.8 ms |
| S2 | 1 process | 682.5 req/s | 14.0 ms | 36.9 ms | 17.2 ms |
| C2 | 4 processes | 699.6 req/s | 6.5 ms | 14.8 ms | 3.1 ms |
| S3 | 1 process | 679.7 req/s | 16.6 ms | 44.2 ms | 21.6 ms |
| C3 | 4 processes | 699.7 req/s | 6.3 ms | 14.1 ms | 2.9 ms |
| **Median, 1 process** | | **682.5 req/s** | **14.0 ms** | **37.7 ms** | **17.6 ms** |
| **Median, 4 processes** | | **699.6 req/s** | **6.3 ms** | **14.1 ms** | **2.9 ms** |

All runs had 0% errors.

Per endpoint, median p95:

| Endpoint | 1 process | 4 processes | Change |
| --- | --- | --- | --- |
| search | 44.3 ms | 16.8 ms | 2.6× faster |
| browse | 27.6 ms | 7.5 ms | 3.7× faster |
| details | 17.6 ms | 2.9 ms | 6.2× faster |
| nearby | 38.5 ms | 13.3 ms | 2.9× faster |

**Analysis.**

- The ranges do not overlap: the worst four-process p95 (14.8 ms) is far below the best single-process p95 (36.9 ms).
- Details gained most, which confirms the diagnosis: its query is trivial, so its time was almost all waiting for the single JavaScript thread.
- Throughput rose only 2.5% because each k6 user pauses 0.2–0.5 s between requests, so with 300 users throughput is capped by those pauses and the gain shows up as latency.
- The single slowest request was slightly higher with four processes (171–202 ms against 140–150 ms), likely from the primary process handing connections to workers. Average and p95, which describe what most users see, improved strongly.

**Trade-offs and decision.** `npm start` stays a single process for now, and cluster mode is opt-in, because two limits are counted per process:

- **Login and registration rate limit:** with four workers a client could make up to 40 attempts per 15 minutes instead of 10.
- **Geocoding spacing:** four workers could send OpenStreetMap about four requests per second instead of one, against its usage policy.

Before enabling cluster mode in production, these counters move to a shared store such as Redis, or each worker's limit is divided by the worker count. Per-process caches (geocoding) also stop being shared, which lowers their hit rate.

## 10. Next bottlenecks

Measured, but not fixed yet:

1. **Nearby villages scan the table.** The bounding-box filter is a sequential scan (2.7 ms over 20,000 villages). An index on `(latitude, longitude)` would turn it into an index range scan.
2. **A count on every list page.** Each list request runs a full `COUNT(*)`. With much more data, cursor pagination or an estimated count would remove it.
3. **Connection pool and `max_connections`.** Four workers already use 40 of PostgreSQL's 100 connections; more workers or instances need the pool and `max_connections` tuned together, or a connection pooler.
4. **Shared state for multiple processes.** Rate-limit counters and the geocoding cache must move to a shared store before cluster mode or several instances are enabled in production (section 9).

## 11. Reproduce

See [`tests/performance/README.md`](../tests/performance/README.md). Raw results for every run are in [`tests/performance/results/`](../tests/performance/results/):

- `read-heavy-baseline.json`, `read-heavy-optimized.json`: 50 users
- `read-heavy-baseline-150vus.json`, `read-heavy-optimized-150vus.json`: 150 users
- `write-heavy-baseline.json`, `write-heavy-optimized.json`
- `read-heavy-ctl-S1.json` to `read-heavy-ctl-S3.json` (one process) and `read-heavy-ctl-C1.json` to `read-heavy-ctl-C3.json` (four processes): 300 users, section 9