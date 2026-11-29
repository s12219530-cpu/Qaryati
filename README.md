
# Qaryati

Qaryati is an API backend for organizing structured information about Palestinian villages. It is an Advanced Software Engineering course project for Fall 2026, built with Node.js, Express 5, PostgreSQL, Prisma 7, and Zod.

The API covers village discovery and moderation, population, alternative names, historical events, landmarks, heritage, agriculture, economy, facilities, governorates, sources, audit logs, authentication, and geocoding. Start with the [submission documentation](docs/README.md) for the full API and design references.

## Project structure
```text
src/
├── app.js                 Express app: middleware order, routes, 404 + global error handler
├── server.js              DB connection, server startup, graceful shutdown
├── config/
│   ├── db.js              Shared Prisma client and withTransaction()
│   ├── env.js             Validated JWT / password settings
│   ├── security.js        CORS origins, login/registration rate limits, trusted proxies
│   └── geocoding.js       Geocoding timeouts, request spacing, and cache limits
├── middleware/
│   ├── auth.js            authenticate (JWT) and authorize(...roles)
│   ├── validate.js        Zod validation → req.validated.{body,query,params}
│   ├── cors.js            Allow-list CORS
│   ├── rateLimit.js       Per-IP fixed-window rate limiter
│   ├── requestContext.js  X-Request-Id and safe error logging
│   └── errorHandler.js    Consistent { error: { code, message, details? } }
├── utils/
│   ├── AppError.js        Expected, client-facing errors
│   ├── dbErrors.js        The only place that knows ORM error codes
│   ├── pagination.js      Shared page/limit parsing and response metadata
│   └── geo.js             Distance and bounding-box helpers
└── modules/
    ├── auth/              register, login, me
    ├── audit/             read-only audit trail of every data change
    ├── sources/           references cited by population and history data
    ├── villages/          villages, search, nearby villages, submission/approval workflow
    ├── alternativeNames/  former names, spellings, transliterations
    ├── governorates/      governorate reads
    ├── geography/         municipalities, cities, nearby-city links
    ├── population/        population history with sources
    ├── historicalEvents/  timeline entries with sources
    ├── heritage/          crafts, foods, traditions
    ├── landmarks/         springs, religious sites, archaeological places
    ├── agriculture/       crops and agricultural products
    ├── economy/           economic activities
    ├── facilities/        schools, clinics, community centers
    └── geocoding/         external geocoding (service + Nominatim client)
```
Database-backed modules have the same five files: `*.routes.js`, `*.controller.js`, `*.service.js`, `*.repository.js`, `*.validation.js`. The geocoding module has no repository; its `nominatim.client.js` adapter takes that place for the external provider.

```text
HTTP request → routes (auth + validation) → controller → service → repository → Prisma → PostgreSQL
```

## Local setup

Use Node.js 22.12 or later in the 22.x release line, or Node.js 24 or later, npm, and a running PostgreSQL database.

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Create a private `.env` file in the project root:

   ```dotenv
   DATABASE_URL="postgresql://qaryati_user:replace_me@localhost:5432/qaryati?schema=public"
   PORT=3000
   JWT_SECRET="<at least 32 random characters>"
   JWT_EXPIRES_IN="1h"
   ```

   See `.env.example` for every variable. Generate a JWT secret with:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```

   The server refuses to start if `JWT_SECRET` is missing or shorter than 32 characters. Keep `.env` out of version control.

3. Generate the Prisma client:

   ```sh
   npx prisma generate --config prisma7.config.ts
   ```

4. Check the schema and migration state:

   ```sh
   npx prisma validate --config prisma7.config.ts
   npx prisma migrate status --config prisma7.config.ts
   ```

   Schema validation checks the model definitions. Migration status connects to the configured database and reports whether its migrations are up to date; it does not apply changes.

5. For a development database that needs the checked-in migrations, apply them:

   ```sh
   npx prisma migrate deploy --config prisma7.config.ts
   ```

   Confirm that `DATABASE_URL` points to the intended database before applying migrations. Creating a village requires an existing governorate. For a local synthetic dataset, see the [seed instructions](tests/performance/README.md).

6. Start the API:

   ```sh
   npm run dev
   ```

   The default address is `http://localhost:3000`; `PORT` overrides the port. Use `npm start` to run without automatic restarts.
## Environments

The same code runs in every environment; only environment variables change. Nothing environment-specific is hard-coded.

| Environment | How it runs | `NODE_ENV` | Configuration and data |
| --- | --- | --- | --- |
| Development | `npm run dev` on the host | `development` (optional) | Private `.env` from `.env.example`; local or personal database. `development` turns on Prisma query logging, so use it only with sanitized local data. |
| Test | `npm test` locally and in GitHub Actions | unset | Unit tests need no database. The integration suite uses a disposable database via `QARYATI_INTEGRATION_URL`; CI creates one per run. |
| Production-like | Docker Compose (`docker compose up`) | `production` (set by the image) | Secrets come from the environment, never from the image; no query logging; separate database volume. |

Use different credentials and databases for each environment.
## Docker setup (backend + PostgreSQL)

Docker Compose starts the Express backend and a **local, isolated PostgreSQL database** together. The backend is exposed on `http://localhost:3001` by default; port `3000` remains available for other local applications. PostgreSQL is published only on `127.0.0.1:55432` for optional local tools. Docker Compose stores the data in a named volume so regular restarts do not erase records.

### Requirements and private configuration

1. Install and start Docker Desktop (or Docker Engine with Docker Compose).
2. In the repository root, create a private `.env` file if needed. Set the following values (use your **own**, private credentials, not the examples literally):

   ```dotenv
   QARYATI_DB_PASSWORD=replace_with_a_local_db_password
   JWT_SECRET=replace_with_a_random_secret_of_at_least_32_characters
   JWT_EXPIRES_IN=1h
   # Optional: host port used for the API; default is 3001
   QARYATI_PORT=3001
   ```

   Generate a suitable JWT secret with:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```

   **Never commit `.env` or real credentials.** `.env` is ignored by Git and excluded from the Docker build context. Use a URL-safe database password (or percent-encode special URL characters), because it is included in a PostgreSQL connection URL. Use a new password for a fresh local database. Changing `QARYATI_DB_PASSWORD` later does **not** change the password of an already-initialized PostgreSQL volume.

   You may also have `DATABASE_URL` in `.env` for non-Docker development. **The Docker backend uses the local PostgreSQL service (`db:5432`) via its Compose-provided `DATABASE_URL`, not that external URL.** Do not run Prisma migration commands from the host against an unverified database URL.

### Start the services

From the project root:

```sh
docker compose up -d --build
docker compose ps
```

Both `db` and `backend` should be running; the database health check should show `healthy`.

### First-time database initialization

For a **new, empty local Docker database**, apply the checked-in Prisma migrations before using database-dependent routes:

```sh
docker compose exec backend npx prisma migrate deploy --config prisma7.config.ts
```

The Docker image generates Prisma Client during build. You do not need to re-run `prisma generate` for ordinary startup. The migration command above executes **inside the backend container**, against the local database configured by Compose. Do **not** use `prisma migrate reset` or `docker compose down -v` on data you want to keep.

For synthetic governorates and villages, follow the [seed instructions](tests/performance/README.md) with an isolated local database.

### Verify the API

PowerShell:

```powershell
Invoke-RestMethod "http://localhost:3001/api/v1/villages" | ConvertTo-Json -Depth 5
```

Or use the endpoint in an API client: `GET http://localhost:3001/api/v1/villages`.

An empty `data` array is expected on a new database until villages are submitted and approved. The public list shows only approved villages.

### Stop, restart, and inspect logs

```sh
docker compose logs --tail=100 backend
docker compose stop
docker compose up -d
```

`docker compose down` removes the containers and network but **keeps the named database volume**; avoid adding `-v` unless you deliberately want to delete the local database data.

The file `compose.local.yaml`, if present on a developer's computer, is for local experimentation and is ignored by Git. The shareable configuration is `compose.yaml`.

## Authentication

JWT bearer tokens (HS256). Register or log in to get an `accessToken`, then send it as `Authorization: Bearer <token>`.

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | `201` user + token. New accounts get the `VIEWER` role |
| `POST` | `/api/v1/auth/login` | Public | `200` user + token |
| `GET` | `/api/v1/auth/me` | Authenticated | `200` current user |

```json
{
  "data": {
    "user": { "id": 2, "name": "Sara", "email": "sara@example.com", "role": "VIEWER" },
    "accessToken": "eyJhbGciOi...",
    "tokenType": "Bearer",
    "expiresIn": "1h"
  }
}
```

The user is reloaded on every request, so deactivating an account or changing a role takes effect immediately. Passwords are hashed with bcrypt (8–72 characters).


### Security settings

| Variable | Default | Meaning |
| --- | --- | --- |
| `CORS_ORIGINS` | empty (no cross-origin access) | Comma-separated browser origins allowed to call the API |
| `AUTH_RATE_LIMIT_MAX` | `10` | Login or registration attempts per client IP per window |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `900000` | Rate-limit window (15 minutes) |
| `TRUST_PROXY` | `0` | Number of reverse proxies in front of the API, so `req.ip` is the real client |

Login and registration have separate counters. Exceeding the limit returns `429 TOO_MANY_REQUESTS` with a `Retry-After` header.
### Roles

| Role | Can |
| --- | --- |
| `VIEWER` | Submit villages, see their own submissions |
| `EDITOR` | + edit villages and their population / agriculture / economy data, create and edit sources |
| `ADMIN` | + approve/reject submissions, delete data, read the audit log |

## Village API

Villages go through a moderation workflow. Any authenticated user can submit one; it starts as `PENDING` and is only publicly visible once an `ADMIN` approves it. Population, agriculture, and economy records can only be attached to approved villages.

```text
POST /villages ──► PENDING ──approve──► APPROVED (public)
                      └─────reject────► REJECTED (with reason)
```

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| `GET` | `/api/v1/villages` | Public | Approved villages, paginated |
| `GET` | `/api/v1/villages/:id` | Public | One approved village |
| `GET` | `/api/v1/villages/:id/nearby` | Public | Approved villages within a radius, nearest first (see below) |
| `POST` | `/api/v1/villages` | Authenticated | `201`, village created as `PENDING` |
| `GET` | `/api/v1/villages/mine` | Authenticated | Your own submissions (any status) |
| `GET` | `/api/v1/villages/review-queue` | `ADMIN` | Submissions by status (default `PENDING`) |
| `PATCH` | `/api/v1/villages/:id/approve` | `ADMIN` | `PENDING` → `APPROVED` |
| `PATCH` | `/api/v1/villages/:id/reject` | `ADMIN` | `PENDING` → `REJECTED`, body `{ "reason": "..." }` |
| `PATCH` | `/api/v1/villages/:id` | `ADMIN`, `EDITOR` | Update village fields |
| `DELETE` | `/api/v1/villages/:id` | `ADMIN` | Delete village (cascades to its sub-resources) |

List endpoints accept `search`, `governorateId`, `page`, `limit` (max 100), `sortBy` (`id`, `arabicName`, `englishName`, `createdAt`), and `sortOrder` (`asc`, `desc`). `/mine` and `/review-queue` also accept `status`. Responses look like `{ "data": [...], "pagination": { "total", "page", "limit", "totalPages" } }`.

Approving or rejecting a village that is no longer `PENDING` returns `409 ALREADY_REVIEWED`; the status check and the update are a single atomic query, so two admins cannot review the same submission twice.

### Nearby villages (raw SQL)

`GET /api/v1/villages/:id/nearby?radiusKm=10&limit=10`

| Query | Default | Allowed |
| --- | --- | --- |
| `radiusKm` | `10` | 0.1 to 100 |
| `limit` | `10` | 1 to 50 |

```json
{
  "data": [
    { "id": 3, "arabicName": "عورتا", "englishName": "Awarta", "governorateId": 1,
      "latitude": 32.16, "longitude": 35.285, "distanceKm": 1.9 }
  ],
  "meta": {
    "origin": { "id": 1, "englishName": "Beita", "latitude": 32.143, "longitude": 35.287 },
    "radiusKm": 10,
    "count": 1
  }
}
```

Only approved villages are considered, and the origin is excluded. A village without coordinates returns `422 COORDINATES_MISSING`.

**Why raw SQL here.** Results are ordered by great-circle (haversine) distance, a computed trigonometric expression that Prisma's query builder can't express. The query lives in `village.repository.js` (`findNearby`) and uses Prisma's `$queryRaw` tagged template, so every value is a bound parameter and never concatenated into the SQL.

**How it stays fast.** A latitude/longitude bounding box (`src/utils/geo.js`) filters on plain column ranges first, so the distance formula only runs for nearby candidates. An outer `WHERE` then trims the box's corners down to the true circle. The box is computed to fully contain the circle, so no village inside the radius is dropped; `tests/geo.test.js` checks this. Distances use a spherical Earth (radius 6371.0088 km), which is accurate to well under 0.5% at village scale.

### Village fields

`POST` requires `arabicName` and `governorateId`. Omit `englishName` or send `null` when no English name is available. `PATCH` requires at least one field. Omit `englishName` to keep its current value or send `null` to clear it.

| Field | Accepted value |
| --- | --- |
| `arabicName` | Non-empty string |
| `englishName` | Optional non-empty string or `null` |
| `governorateId` | Positive integer referencing an existing governorate |
| `municipalityId` | Optional ID for a municipality in the same governorate, or `null` |
| `nameOrigin`, `locationDescription`, `historicalOverview` | Text or `null` |
| `nameOriginSourceId`, `historicalOverviewSourceId` | Optional positive source IDs or `null`. A cited field must contain nonblank text. |
| `latitude` / `longitude` | −90..90 / −180..180, or `null` |
| `elevation` | Finite number or `null` |
| `landArea` | Non-negative number or `null` |

Unknown fields are rejected. Moderation fields (`status`, `submittedById`, reviewer data) cannot be set by clients and are hidden from public responses.

### Municipalities and nearby cities

List municipalities with `GET /api/v1/municipalities?governorateId=1` and cities with `GET /api/v1/cities`. Both catalogs support list and detail reads and let editors and administrators register entries. A village can set `municipalityId` when submitted or updated. Village lists can filter by that ID. If an editor changes the governorate, the same request must clear an incompatible affiliation with `municipalityId: null` or select a municipality in the new governorate.

`GET /api/v1/villages/:villageId/nearby-cities` lists curated city links for an approved village. Editors and administrators can POST a `cityId` and optional `note` to the same route. Administrators can remove a link with `DELETE /api/v1/villages/:villageId/nearby-cities/:cityId`. A city may be linked across governorate boundaries. The existing `/nearby` route searches villages by distance independently.

The migration keeps existing affiliations empty. Add reference entries from verified data before assigning municipalities or linking cities. See the [API reference](docs/openapi.json) for schemas and examples.

## Sources API

Sources record where historical and population data comes from. Population records must cite one.

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| `GET` | `/api/v1/sources` | Public | Paginated list. `search` matches title, author, or publisher; `sortBy` is `id`, `title`, `publicationYear`, or `createdAt` |
| `GET` | `/api/v1/sources/:id` | Public | One source plus `usage`, the number of records that cite it |
| `POST` | `/api/v1/sources` | `ADMIN`, `EDITOR` | `201` with the created source |
| `PATCH` | `/api/v1/sources/:id` | `ADMIN`, `EDITOR` | Update any subset of fields |
| `DELETE` | `/api/v1/sources/:id` | `ADMIN` | Only if nothing cites it, otherwise `409 SOURCE_IN_USE` |

Fields: `title` (required), `author`, `publisher`, `url` (http or https), `publicationYear` (not in the future), `notes`.

Village naming origins and historical overviews can cite separate sources. Edit either citation with the matching source ID field. Send `null` to clear a citation. When clearing the cited text, clear its citation in the same request. Existing uncited records remain valid. Source detail reports the counts by field and in total. PostgreSQL blocks deleting any source that still has a citation, and the API returns `409 SOURCE_IN_USE`. Clear or replace the citations first.

## Audit log

Every create, update, delete, approve, and reject on villages, sources, population, agriculture, and economy writes an audit entry **in the same database transaction** as the change. Either both are saved or neither is.

Each entry stores who made the change (`userId`), when (`createdAt`), what (`entityType`, `entityId`, `action`), and `changes`:

| Action | `changes` |
| --- | --- |
| `CREATE` | `{ "after": { ...new record } }` |
| `DELETE` | `{ "before": { ...removed record } }` |
| `UPDATE`, `APPROVE`, `REJECT` | Only changed fields: `{ "englishName": { "from": "Beita", "to": "Beita Town" } }` |

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| `GET` | `/api/v1/audit-logs` | `ADMIN` | Paginated, newest first. Filters: `entityType`, `entityId`, `userId`, `action`, `from`, `to` (ISO 8601), `sortOrder` |

For example, `GET /api/v1/audit-logs?entityType=Village&entityId=12` returns a village's full history. The log is read-only; the API has no way to edit or delete entries.

### Errors

All errors share one format:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Invalid request body", "details": [] } }
```

| Status | Code(s) |
| --- | --- |
| `400` | `VALIDATION_ERROR`, `INVALID_JSON` |
| `401` | `UNAUTHORIZED`: missing, invalid, or expired token |
| `403` | `FORBIDDEN`: role not allowed |
| `404` | `NOT_FOUND`, `ROUTE_NOT_FOUND` |
| `409` | `ALREADY_REVIEWED`, `EMAIL_TAKEN`, `SOURCE_IN_USE`, `DUPLICATE_RECORD`, `FOREIGN_KEY_CONFLICT` |
| `413` | `PAYLOAD_TOO_LARGE` |
| `429` | `TOO_MANY_REQUESTS`: too many login or registration attempts; see `Retry-After` |
| `422` | `COORDINATES_MISSING`: the village has no coordinates for a distance search |
| `500` | `INTERNAL_SERVER_ERROR` |
## Explorer page (optional demo)

`npm start`, then open http://localhost:3000/explorer/ for a read-only page that searches villages, shows them on an OpenStreetMap map, and displays a village's population history, timeline, landmarks, heritage, and nearby villages. It is one static HTML file that only calls the public `/api/v1` endpoints, so it adds no server logic. User interface work is outside the project's mandatory scope; the API remains the product.
## Tests

```sh
npm test
```

GitHub Actions also runs the database integration suite against disposable PostgreSQL. To run it locally, create a disposable database named `qaryati_integration` on loopback. Set `QARYATI_INTEGRATION_URL` to its connection URL, use that URL as `DATABASE_URL` when applying the Prisma migrations, then run `npm test`. The suite creates test records in that database. Keep it separate from shared development and deployed databases.

Tests use Node's built-in runner. They cover authentication on every protected route, role checks, validation, the error format, and how audit entries describe changes. They need no database.

## Performance

Load tests use k6 against a local database filled by the seed script (`npm run db:seed`, local databases only). The full analysis, with method, bottleneck evidence, the optimization and before/after numbers, is in [docs/performance-report.md](docs/performance-report.md). To reproduce the runs, see [tests/performance/README.md](tests/performance/README.md).

| Read-heavy, 150 virtual users | Before | After |
| --- | --- | --- |
| Throughput | 169.5 req/s | 342.3 req/s |
| p95 latency | 739.6 ms | 40.8 ms |
| Error rate | 0% | 0% |

The bottleneck was village name search (`ILIKE '%term%'` can't use B-tree indexes). It was fixed with `pg_trgm` trigram GIN indexes plus a two-step query that lets PostgreSQL combine them.

## Submission documentation

The [documentation index](docs/README.md) links the OpenAPI reference, architecture diagram and component guide, database ERD, four ADRs, and performance evidence.

The submission includes village-level citations and database integration coverage. The architecture guide documents operational controls still needed for a public deployment.

## External API Integration — Geocoding

Qaryati integrates with OpenStreetMap Nominatim to search for Palestinian locations and retrieve geographical coordinates.

### Endpoint

**GET** `/api/v1/geocoding/search`

Example:

`GET /api/v1/geocoding/search?q=Beita`

### Query Parameters

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| q | string | Yes | Location name, 2–100 characters |

### Example Response

```json
{
  "data": {
    "query": "Beita",
    "results": [
      {
        "osmId": 332792443,
        "name": "بيتا, منطقة ب, الضفة الغربية, Palestinian Territories",
        "latitude": 32.142272,
        "longitude": 35.2856583,
        "type": "town"
      }
    ],
    "provider": "OpenStreetMap Nominatim",
    "attribution": "© OpenStreetMap contributors",
    "cached": false
  }
}
```

### Reliability and Performance

- Input validation using Zod.
- Five-second timeout for external requests.
- One retry for transient provider failures.
- In-memory caching for 24 hours.
- Maximum of 200 cached queries per server instance.
- Request scheduling with a minimum 1.1-second interval between external requests per server instance.
- Maximum of 10 pending external requests per server instance.
- Structured error responses for provider failures, timeouts, rate limits, and invalid responses.
- Duplicate concurrent queries share the same in-flight request.

The integration uses the Nominatim public API with results restricted to the Palestinian Territories.

### Configuration

Set the following variable in the local `.env` file:

```dotenv
NOMINATIM_USER_AGENT="Qaryati/1.0 (contact: YOUR_TEAM_EMAIL)"
```

Replace `YOUR_TEAM_EMAIL` with the team's actual contact address.


The remaining settings are optional; the defaults are shown:

| Variable | Default | Meaning |
| --- | --- | --- |
| `NOMINATIM_BASE_URL` | `https://nominatim.openstreetmap.org` | Provider address, e.g. a self-hosted Nominatim |
| `GEOCODING_TIMEOUT_MS` | `5000` | Timeout per provider request |
| `GEOCODING_MIN_INTERVAL_MS` | `1100` | Minimum gap between provider requests |
| `GEOCODING_MAX_PENDING` | `10` | Queued requests before `503 GEOCODING_BUSY` |
| `GEOCODING_CACHE_TTL_MS` | `86400000` | How long a result stays cached (24 h) |
| `GEOCODING_CACHE_MAX_ENTRIES` | `200` | Cached queries per server instance |

### Design

- `nominatim.client.js` is the only file that knows Nominatim (URL, parameters, headers, response format).
- `geocoding.service.js` handles caching, retries, and request spacing for any provider that offers `name`, `attribution`, and `search(query)`. The provider is injected through `createGeocodingService({ provider, config })`.
- Replacing Nominatim means writing another client with the same contract and changing the one line that wires it.

The Nominatim public API requires an identifying User-Agent, appropriate attribution, caching, and compliance with its usage policy. This endpoint is not intended for autocomplete or load testing against the public provider.

The rate limiter and cache are in-memory and operate per application instance. A distributed deployment would need shared coordination.

### Testing

The integration includes automated tests covering:

- Successful coordinate retrieval and caching.
- Provider rate limiting (HTTP 429).
- Timeout and retry handling.
- Invalid provider responses.

The application test suite includes mocked geocoding scenarios. Run the current suite with npm test.

The Express endpoint was also tested successfully using a real Nominatim request for Beita.
