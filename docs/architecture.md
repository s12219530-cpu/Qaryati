# Architecture and operations

## Scope

Qaryati provides public information on approved Palestinian villages and authenticated workflows for submitting, reviewing, and maintaining records. It covers geography, population, history, heritage, landmarks, agriculture, economy, facilities, and sources. The project exposes a backend API. A separate client can use the [OpenAPI contract](openapi.json).

## Components and responsibilities

```mermaid
flowchart LR
    Client[API client] --> Express[Express application]
    subgraph API[Qaryati modular backend]
        Express --> Routes[Feature routes]
        Routes --> Middleware[JWT, roles and validation]
        Middleware --> Controller[Controllers]
        Controller --> Service[Feature services]
        Controller -. errors .-> Error[JSON error handler]
        Service --> Repo[Repositories]
        Service --> Audit[Audit service]
        Audit --> Repo
        Repo --> Prisma[Prisma and bound raw SQL]
        Controller --> Geo[Geocoding service]
    end
    Prisma --> PG[(PostgreSQL)]
    Geo --> Nominatim[OpenStreetMap Nominatim]
```

`src/app.js` composes HTTP routes and middleware. `src/server.js` starts the server and manages the database connection. In each database-backed feature, routes assign middleware and HTTP handlers, controllers translate requests and responses, services coordinate business rules and transactions, and repositories define queries. Authentication middleware consults the auth module to validate bearer tokens. Services pass a transaction client to repositories and the audit service when writes must commit together.

Express provides a small routing layer and fits the team's JavaScript modules and Node test runner. Zod checks runtime input at the HTTP boundary. Services also enforce rules that depend on stored data, such as whether a village is visible or a source exists. Prisma keeps ordinary persistence close to the schema and migrations. PostgreSQL provides constraints, transactions, indexes, and a place to execute computed queries. The nearby endpoint uses bound raw SQL for distance calculations. A typed framework such as Nest could enforce more conventions, while separate services would allow independent scaling. The current single deployment keeps these related writes in one database transaction and reduces infrastructure for the project. See [ADR 001](adr/001-feature-modules.md).

The validated request body is the input contract. Every module validates path, query, and body input with the shared `validate` middleware, reads parsed values from `req.validated`, and raises expected failures as `AppError`. Controllers contain no error handling of their own: Express 5 forwards rejected promises to the global error handler, so all modules return the same error format. Services never inspect ORM error codes: `src/utils/dbErrors.js` is the only module that recognises Prisma's unique, foreign-key, and missing-record failures, and each service states what those failures mean for its resource. Most responses expose the resource's scalar columns. Auth maps users to `id`, `name`, `email`, and `role`, and public village queries omit internal review fields. Date-time values use ISO JSON strings, and Prisma Decimal values serialize as strings. The nearby query deliberately returns numeric coordinates. Responses and role rules are specified in the [API reference](openapi.json).
## Technology choices

The specification allows Spring Boot, Express or NestJS, or Django REST Framework or FastAPI. The team chose Node.js 22 with Express 5, PostgreSQL, Prisma 7, and Zod.

| Quality | How the stack supports it |
| --- | --- |
| Maintainability | One language for routes, validation, data access, tests, seed data, and k6 scripts. Feature modules keep each resource in one folder ([ADR 001](adr/001-feature-modules.md)). The Prisma schema and versioned migrations are the single description of the database. Zod schemas state each request contract in one place. |
| Security | Bcrypt password hashing with a configurable work factor, HS256 JWTs with a configured issuer and lifetime, roles reloaded from the database on every request, strict Zod schemas that reject unknown fields, parameterised queries from Prisma and bound raw SQL, allow-list CORS, and login and registration rate limits. Secrets come only from the environment. |
| Testability | Express apps start in-process on a random port, so HTTP tests need no deployment. Repositories accept an optional transaction client, the geocoding provider is injected, and the rate limiter and logger accept a clock and a writer, so tests replace them without mocking libraries. Node's built-in test runner adds no test framework dependency. |
| Scalability | The API is stateless apart from small per-process caches and counters: JWTs need no server session, so instances can be added behind a load balancer. PostgreSQL handles concurrency with transactions, constraints, and indexes, and trigram indexes kept search fast under 150 virtual users ([performance report](performance-report.md)). Per-process caches and limits are documented as the part that would move to a shared store. |
| Development efficiency | Express is small and familiar to the team, Prisma generates typed queries and migrations from the schema, Zod gives readable validation errors without hand-written checks, and Docker Compose starts the API and database with one command. |

The main trade-off is that Express imposes few conventions. NestJS or Spring Boot would enforce module structure and dependency injection, at the cost of more framework concepts for the team. The project compensates with the shared middleware, `AppError`, `translateDbError`, and the module layout recorded in ADR 001.
## Data quality and access

| Actor | Main permissions |
| --- | --- |
| Anonymous | Read public records and look up places with geocoding. |
| Viewer | Submit a village and read their own submissions. |
| Editor | Viewer access plus editing villages, creating or updating related records and sources, creating municipalities and cities, and linking nearby cities to approved villages. |
| Administrator | Editor access plus moderation, deletion, unlinking nearby cities, and audit-log reads. |

Registration creates viewers. The API signs HS256 bearer tokens using the configured JWT secret and reloads the user on protected requests to enforce current role and activity state. Bcrypt hashes passwords. Village submissions start pending and stay private until approval. An administrator's decision checks the pending state within the update, and the workflow rejects a second decision with a conflict. Audited writes and their entries share a transaction. See [ADR 002](adr/002-moderation-and-transactional-audit.md).

The population policy accepts one figure per village and year and rejects duplicates with `409`. An editor can correct an accepted figure through an audited update. English names, coordinates, municipality, and evidence can be unknown. Municipal affiliation must agree with the village's governorate. City links can represent nearby places in another governorate and are maintained by editors and administrators. Village history and naming origins can cite separate sources. The database blocks deletion of a cited source, and village edits lock the row before reading the values used in their audit entry. The [database design](database.md) describes constraints and the remaining limitations.

## External integration and performance

The geocoding service isolates the provider behind its module boundary. It normalizes query text, shares duplicate in-flight requests, keeps up to 200 results in a 24-hour in-memory cache, and limits the pending queue to 10. Requests start at least 1.1 seconds apart per instance, with a five-second timeout per attempt. Transient failures get one retry. Provider rate limiting and malformed responses map to structured errors. `nominatim.client.js` is the only file that knows Nominatim's URL, parameters, and response format. It implements a small provider contract (`name`, `attribution`, `search(query)`), and `geocoding.service.js` receives the provider through `createGeocodingService({ provider, config })`, so another provider can replace Nominatim without changing the caching, retry, or scheduling code. Timeout, spacing, queue, and cache limits come from `src/config/geocoding.js` and can be overridden in the environment. Multiple instances would need shared cache and request coordination before using a common public-provider allowance.

Village name search uses PostgreSQL trigram indexes. Nearby lookup narrows candidates by coordinate bounding box before calculating distance in SQL. Caching decisions are described in [Caching strategy](#caching-strategy). [ADR 003](adr/003-trigram-name-search.md) and the [performance report](performance-report.md) explain the search bottleneck, the chosen query shape, and recorded read and authenticated write results.

## Caching strategy

| Data | Cached? | Why |
| --- | --- | --- |
| Geocoding results | Yes: in memory, 24 hours, up to 200 queries, duplicate in-flight queries shared | The provider is external, slow compared with the database, and limited to about one request per second; its usage policy asks clients to cache. Place coordinates rarely change. |
| Village lists and details | No | Moderation and edits must be visible immediately: an approved village must appear and a corrected figure must not be served stale. Lists combine many filters, sorts, and pages, so invalidation would be complex. After the trigram indexes, read-heavy p95 latency was about 41 ms at 150 virtual users, so measurements did not justify a cache. With several instances, a per-process cache would also serve different data from each instance. |
| Authenticated user and role | No | The user is reloaded on every request so a deactivated account or a role change takes effect immediately instead of when the token expires. The lookup is by primary key. |
| Audit log and sources | No | Audit entries are evidence and must be exact; sources change rarely and are read less often than villages. |

If measurements later show a need, the next steps are HTTP validation caching (`ETag` with `304 Not Modified`) for public village reads, or a shared cache such as Redis that is cleared in the same service call that writes the village.
## Deployment and verification

Node runs the API with a PostgreSQL connection. The Docker Compose option starts the API and a local PostgreSQL service and exposes the API on loopback by default. Configure `DATABASE_URL`, `JWT_SECRET`, and `NOMINATIM_USER_AGENT` as appropriate for the runtime. Use separate local, test, and deployed credentials. The checked-in `.env.example` lists host settings, and the [project README](../README.md) explains the Compose variables, migration command, and synthetic seed process. Run migrations on the intended database and generate Prisma Client before starting an updated API. The `pg_trgm` extension is required by the search migration.

Run `npm test` for validation, authentication/authorization, audit formatting, geography, and provider failure/caching checks. Geocoding tests use a simulated provider. GitHub Actions also starts a disposable PostgreSQL database, applies the migrations, and tests authenticated citations, parent ownership, source deletion races, moderation races, and audit rollback. For local integration runs, see the [test instructions](../README.md#tests). The [k6 instructions](../tests/performance/README.md) describe the local synthetic dataset and repeatable load scenarios.

Logging is structured: `src/utils/logger.js` writes one JSON line per event with `time`, `level`, `event`, and chosen fields. `LOG_LEVEL` sets the lowest level written (default `info`); `warn` and `error` go to stderr.

| Level | Events |
| --- | --- |
| `error` | `request_failed` (unexpected 500, with request ID, method, and a safe error code), `database_connection_failed` |
| `warn` | `rate_limit_exceeded` (first rejection per window), `geocoding_retry` |
| `info` | `server_started`, `server_stopping`, `database_connected` |
| `debug` | Reserved for local troubleshooting; Prisma query logging is enabled separately with `NODE_ENV=development` |

Every response includes a server-generated `X-Request-Id`, and error entries include the same ID, so a client report can be matched to its log entry. Expected client errors (4xx) are returned to the caller and not logged. Logs never contain passwords, tokens, request bodies, headers, query text, client IP addresses, or raw exception messages. Domain changes are recorded in the audit log, not in application logs. Load tests can run with `LOG_LEVEL=warn` to keep log output out of the measurement.

Cross-origin access is off by default. `src/middleware/cors.js` sends CORS headers only to origins listed in `CORS_ORIGINS`, so a browser client must be added explicitly; non-browser clients such as Apidog and k6 are unaffected. `src/middleware/rateLimit.js` limits login and registration attempts per client IP (default 10 per 15 minutes, `AUTH_RATE_LIMIT_MAX` and `AUTH_RATE_LIMIT_WINDOW_MS`) and answers `429 TOO_MANY_REQUESTS` with `Retry-After`, which slows password guessing and mass sign-ups. Login and registration use separate counters. Behind a reverse proxy, set `TRUST_PROXY` to the number of proxies so limits apply to the real client address. Counts are kept per process; a multi-instance deployment needs a shared store or gateway limits, and a general API limit belongs at the gateway so it can be tuned from production traffic without affecting load tests. Use the reverse proxy for TLS. The backend's JWT lifetime and bcrypt work factor are environment settings.