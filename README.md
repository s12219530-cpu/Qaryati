
# Qaryati

Qaryati is an API backend for organizing structured information about Palestinian villages. It is an Advanced Software Engineering course project for Fall 2026, built with Node.js, Express 5, PostgreSQL, Prisma 7, and Zod.

REST APIs are implemented for authentication, village moderation, sources, audit logs, population records, agriculture, economy, alternative names, historical events, heritage, landmarks, facilities, governorate reads, and geocoding. Village search includes alternative names; nearby-village retrieval uses parameterized raw SQL.

See [requirements status](docs/requirements-status.md) for implemented features and remaining submission work, and [verification results](docs/verification-results.md) for the checks performed on 28 November 2026 and their limits.

## Project structure

```text
src/
├── app.js                 Express app: routes, 404 + global error handler
├── server.js              DB connection and server startup
├── config/
│   ├── db.js              Shared Prisma client
│   └── env.js             Validated JWT / password settings
├── middleware/
│   ├── auth.js            authenticate (JWT) and authorize(...roles)
│   ├── validate.js        Zod validation → req.validated.{body,query,params}
│   └── errorHandler.js    Consistent { error: { code, message, details? } }
├── utils/
│   ├── AppError.js        Expected, client-facing errors
│   └── pagination.js      Shared page/limit parsing and response metadata
└── modules/
    ├── auth/              register, login, me
    ├── audit/             read-only audit trail of every data change
    ├── sources/           references cited by population and history data
    ├── villages/          villages + submission/approval workflow
    ├── population/
    ├── agriculture/
    ├── economy/
    ├── alternativeNames/
    ├── historicalEvents/
    ├── heritage/
    ├── landmarks/
    ├── facilities/
    ├── governorates/      read-only reference data
    └── geocoding/         external location lookup
```

Database-backed modules use routes, controllers, services, repositories, and validation. Geocoding calls its external provider from a service and does not have a database repository.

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

   Confirm that `DATABASE_URL` points to the intended database before applying migrations. Creating a village requires an existing governorate. `npm run db:seed` generates synthetic development/load-test data and only accepts local database hosts; see [the performance setup](tests/performance/README.md) before using it. It refuses to seed a database that already has villages unless the destructive `--reset` option is explicitly supplied.

6. Start the API:

   ```sh
   npm run dev
   ```

   The default address is `http://localhost:3000`; `PORT` overrides the port. Use `npm start` to run without automatic restarts.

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

`prisma/seed.js` can populate an isolated local development database with synthetic reference data and villages. A governorate must exist before creating a village that references it. Follow the seed instructions in [the performance setup](tests/performance/README.md); do not reset a database containing data you need.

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

`POST` requires `arabicName`, `englishName`, and `governorateId`; `PATCH` accepts any subset (at least one).

| Field | Accepted value |
| --- | --- |
| `arabicName`, `englishName` | Non-empty strings |
| `governorateId` | Positive integer referencing an existing governorate |
| `nameOrigin`, `locationDescription`, `historicalOverview` | Text or `null` |
| `latitude` / `longitude` | −90..90 / −180..180, or `null` |
| `elevation` | Finite number or `null` |
| `landArea` | Non-negative number or `null` |

Unknown fields are rejected. Moderation fields (`status`, `submittedById`, reviewer data) cannot be set by clients and are hidden from public responses.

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

A cited source can't be deleted, because that would silently remove the provenance from the records that cite it. Re-point or remove those records first.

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
| `422` | `COORDINATES_MISSING`: the village has no coordinates for a distance search |
| `500` | `INTERNAL_SERVER_ERROR` |

## Tests

```sh
npm test
```

Tests use Node's built-in runner. The 28 November 2026 run passed all 54 tests. Coverage includes selected protected routes, role middleware, validation, structured errors, audit-change formatting, geographic calculations, and mocked geocoding failures/caching. These checks do not exercise every resource or prove real database transaction behavior. See [verification results](docs/verification-results.md).

## Performance

Load tests use k6 against a local database filled by the seed script (`npm run db:seed`, local databases only). The full analysis, with method, bottleneck evidence, the optimization and before/after numbers, is in [docs/performance-report.md](docs/performance-report.md). To reproduce the runs, see [tests/performance/README.md](tests/performance/README.md).

| Read-heavy, 150 virtual users | Before | After |
| --- | --- | --- |
| Throughput | 169.5 req/s | 342.3 req/s |
| p95 latency | 739.6 ms | 40.8 ms |
| Error rate | 0% | 0% |

The bottleneck was village name search (`ILIKE '%term%'` can't use B-tree indexes). It was fixed with `pg_trgm` trigram GIN indexes plus a two-step query that lets PostgreSQL combine them.

## Remaining course work

The main domain APIs, alternative-name search, raw SQL nearby search, Docker setup, and read/write load-test artifacts are present. Outstanding submission work includes complete API documentation, an ERD, at least three ADRs, fuller database integration tests, and explicit policies for conflicting/incomplete data, logging, and security configuration. Municipal affiliation, village-history citations, and optional English names still need modeling decisions. The [requirements checklist](docs/requirements-status.md) prioritizes these gaps. The latest main-branch commit displayed a failing GitHub check during review; its cause still needs investigation.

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

The Nominatim public API requires an identifying User-Agent, appropriate attribution, caching, and compliance with its usage policy. This endpoint is not intended for autocomplete or load testing against the public provider.

The rate limiter and cache are in-memory and operate per application instance. A distributed deployment would need shared coordination.

### Testing

The integration includes automated tests covering:

- Successful coordinate retrieval and caching.
- Provider rate limiting (HTTP 429).
- Timeout and retry handling.
- Invalid provider responses.

The complete application test suite passed on 28 November 2026: **54 tests, 0 failures**. Geocoding tests mock the provider; they do not contact the live service.

An earlier manual check reported a successful real Nominatim request for Beita. That external check was not repeated during the 28 November review.
