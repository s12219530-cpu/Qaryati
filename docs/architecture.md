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

Village name search uses PostgreSQL trigram indexes. Nearby lookup narrows candidates by coordinate bounding box before calculating distance in SQL. The application does not cache village catalog results. [ADR 003](adr/003-trigram-name-search.md) and the [performance report](performance-report.md) explain the search bottleneck, the chosen query shape, and recorded read and authenticated write results.

## Deployment and verification

Node runs the API with a PostgreSQL connection. The Docker Compose option starts the API and a local PostgreSQL service and exposes the API on loopback by default. Configure `DATABASE_URL`, `JWT_SECRET`, and `NOMINATIM_USER_AGENT` as appropriate for the runtime. Use separate local, test, and deployed credentials. The checked-in `.env.example` lists host settings, and the [project README](../README.md) explains the Compose variables, migration command, and synthetic seed process. Run migrations on the intended database and generate Prisma Client before starting an updated API. The `pg_trgm` extension is required by the search migration.

Run `npm test` for validation, authentication/authorization, audit formatting, geography, and provider failure/caching checks. Geocoding tests use a simulated provider. GitHub Actions also starts a disposable PostgreSQL database, applies the migrations, and tests authenticated citations, parent ownership, source deletion races, moderation races, and audit rollback. For local integration runs, see the [test instructions](../README.md#tests). The [k6 instructions](../tests/performance/README.md) describe the local synthetic dataset and repeatable load scenarios.

Every response includes a server-generated `X-Request-Id`. Unexpected request failures emit a JSON error event with that ID, the method, the status, and a safe error code. Production logging excludes query text, raw exception messages, request bodies, credentials, and headers. Prisma query logging is an opt-in development setting for sanitized local data. Domain changes remain in the audit log.
Cross-origin access is off by default. `src/middleware/cors.js` sends CORS headers only to origins listed in `CORS_ORIGINS`, so a browser client must be added explicitly; non-browser clients such as Apidog and k6 are unaffected. `src/middleware/rateLimit.js` limits login and registration attempts per client IP (default 10 per 15 minutes, `AUTH_RATE_LIMIT_MAX` and `AUTH_RATE_LIMIT_WINDOW_MS`) and answers `429 TOO_MANY_REQUESTS` with `Retry-After`, which slows password guessing and mass sign-ups. Login and registration use separate counters. Behind a reverse proxy, set `TRUST_PROXY` to the number of proxies so limits apply to the real client address. Counts are kept per process; a multi-instance deployment needs a shared store or gateway limits, and a general API limit belongs at the gateway so it can be tuned from production traffic without affecting load tests. Use the reverse proxy for TLS. The backend's JWT lifetime and bcrypt work factor are environment settings.