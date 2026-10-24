# Qaryati

Qaryati is an API backend for organizing structured information about Palestinian villages. It is an Advanced Software Engineering course project for Fall 2026, built with Node.js, Express 5, PostgreSQL, Prisma 7, and Zod.

The village module supports listing, retrieving, creating, updating, and deleting villages. The database also models population history, alternative names, landmarks, heritage, agriculture, economic activities, facilities, sources, users, and audit logs. Those additional models do not yet have implemented APIs; the population module contains placeholders.

## Project structure

```text
Qaryati/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── prisma7.config.ts
├── src/
│   ├── app.js                         Express application and error handling
│   ├── server.js                      Database connection and server startup
│   ├── config/
│   │   └── db.js                      Shared Prisma client and connection helpers
│   └── modules/
│       ├── villages/
│       │   ├── village.routes.js      Routes and validation middleware
│       │   ├── village.auth.js        Shared token check for write access
│       │   ├── village.controller.js  HTTP responses
│       │   ├── village.service.js     Resource checks and operation rules
│       │   ├── village.repository.js  Database queries
│       │   └── village.validation.js  Request body and ID validation
│       └── population/               Future population API
├── tests/
│   ├── unit/
│   ├── integration/
│   └── performance/
└── docs/
    └── schema-review.md              Earlier schema review
```

Each feature keeps its routes, controller, service, repository, and validation together. Requests flow through these layers:

```text
HTTP request → routes + write access + validation → controller → service → repository → Prisma → PostgreSQL
```

Controllers handle HTTP responses, services coordinate village operations, and repositories own database access. This keeps database queries out of request handlers and makes village behavior easier to test. `app.js` composes the application separately from `server.js`, which connects to the database before listening for requests.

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
   VILLAGE_WRITE_TOKEN=""
   ```

   Replace the connection details with your PostgreSQL credentials. URL-encode special characters in the username and password, for example `@` as `%40`. The configured database user must have a password. Keep `.env` out of version control.

   To enable village creation, updates, and deletion, generate a random token locally:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   Set `VILLAGE_WRITE_TOKEN` to that generated value. The token must contain at least 32 characters; leaving it empty or shorter disables write operations. Keep it private and send it only to your own API. Restart the server after changing `.env`.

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

   Confirm that `DATABASE_URL` points to the intended database before applying migrations. There is no seed script yet. Creating a village requires a governorate record already present in the database.

6. Start the API:

   ```sh
   npm run dev
   ```

   The default address is `http://localhost:3000`; `PORT` overrides the port. Use `npm start` to run without automatic restarts.

## Village API

The canonical base path is `/api/v1/villages`. The existing `/v1/villages` path remains available as an alias. Reads are public. All `POST`, `PATCH`, and `DELETE` requests require `Authorization: Bearer <your-local-token>`, using the configured `VILLAGE_WRITE_TOKEN`. Send JSON request bodies with `Content-Type: application/json`.

This token is a temporary, shared credential for village write access. It does not identify individual users or implement the course's user roles and per-user audit history.

| Method | Path | Result |
| --- | --- | --- |
| `GET` | `/api/v1/villages` | `200` with the village list |
| `GET` | `/api/v1/villages/:id` | `200` with one village |
| `POST` | `/api/v1/villages` | `201` with the created village and a `Location` header |
| `PATCH` | `/api/v1/villages/:id` | `200` with the updated village |
| `DELETE` | `/api/v1/villages/:id` | `200` with a JSON confirmation and the deleted village ID |

All village responses use JSON. Successful reads and writes use a `{ "data": ... }` response envelope; deletion also includes a confirmation message. The `Location` header uses the canonical `/api/v1/villages/:id` path. The list endpoint currently has no search, filtering, pagination, or sorting controls.

### Create a village

`POST /api/v1/villages` requires `arabicName`, `englishName`, and `governorateId`. Use an existing governorate ID in place of the example value:

```http
POST /api/v1/villages
Authorization: Bearer <your-local-token>
Content-Type: application/json

{
  "arabicName": "قرية تجريبية",
  "englishName": "Example Village",
  "governorateId": 1,
  "latitude": 32.0,
  "longitude": 35.0,
  "locationDescription": "Example description for a development record"
}
```

| Field | Accepted value |
| --- | --- |
| `arabicName`, `englishName` | Required, nonempty strings |
| `governorateId` | Required positive integer referencing an existing governorate |
| `nameOrigin`, `locationDescription`, `historicalOverview` | Optional text or `null` |
| `latitude` | Optional number from −90 to 90, or `null` |
| `longitude` | Optional number from −180 to 180, or `null` |
| `elevation` | Optional finite number or `null`; negative elevations are allowed |
| `landArea` | Optional nonnegative finite number or `null` |

Use these field names exactly; `nameAr` and `nameEn` are not accepted. Body values for numeric fields must be JSON numbers, not quoted strings. IDs must be positive integers no greater than `2147483647`. The API rejects unknown fields, nested relation writes, and client-supplied IDs or timestamps.

### Update a village

`PATCH /api/v1/villages/:id` accepts one or more of the same editable fields. Omitted fields retain their existing values. Set an optional field to `null` to clear it:

```http
PATCH /api/v1/villages/123
Authorization: Bearer <your-local-token>
Content-Type: application/json

{
  "englishName": "Updated Example Village",
  "nameOrigin": null
}
```

An empty object is invalid. Required fields cannot be cleared with `null`; a changed `governorateId` must reference an existing governorate.

Replace `123` with the ID of the village you intend to update.

### Delete a village

`DELETE /api/v1/villages/:id` permanently removes the village. Under the current database schema, deletion also cascades to its alternative names, population records, historical events, landmarks, heritage items, agricultural products, economic activities, and public facilities. A successful response is `200 OK` with JSON:

```json
{
  "message": "Village deleted successfully",
  "data": { "id": 123 }
}
```

```http
DELETE /api/v1/villages/123
Authorization: Bearer <your-local-token>
```

Replace `123` with the ID of the village you intend to delete. No request body is needed.

### Errors

Errors use a consistent JSON envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "details": []
  }
}
```

The code and message describe the failure; validation responses may also include `details`.

| Status | Meaning |
| --- | --- |
| `400` | Invalid ID, malformed JSON, or invalid request body |
| `401` | Missing or incorrect Bearer token (`UNAUTHORIZED`) |
| `404` | Village or referenced governorate does not exist |
| `409` | A database relationship conflict prevents the operation |
| `413` | Request body exceeds the JSON parser's size limit |
| `500` | Unexpected server error |
| `503` | Write access is disabled because `VILLAGE_WRITE_TOKEN` is missing or too short (`WRITE_ACCESS_NOT_CONFIGURED`) |

## Tests and database checks

```sh
npm test
```

The automated tests use Node's built-in test runner and a mocked database to exercise village HTTP behavior, validation, and error handling. They do not require real database credentials or modify database records. Passing these tests does not prove that PostgreSQL is reachable; use the migration-status command above to check the configured database, and start the server to verify the application's connection.

## Remaining course work

User authentication, role-based authorization, and per-user audit recording remain unimplemented; the shared village-write token is temporary protection for mutation endpoints. Remaining work also includes village search and pagination, population and other resource APIs, external API integration, selected raw SQL use, Docker setup, API-Dog or equivalent API documentation, an ERD, architecture decisions, and measured load tests with a documented improvement.

The [earlier schema review](docs/schema-review.md) records outstanding modeling questions and a previous database check. Its file paths and implementation notes describe an older project structure; this README describes the current module layout.
