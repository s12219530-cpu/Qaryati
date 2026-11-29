# Qaryati submission documentation

Qaryati organizes Palestinian village records, supporting evidence, and community information through a versioned REST API. The public API serves approved villages. Registered users can propose records, and authorized reviewers control publication.

| Document | Contents |
| --- | --- |
| [API reference](openapi.json) | Importable OpenAPI 3.0 specification for every explicit HTTP operation. Includes roles, parameters, JSON schemas, request examples, and error responses. |
| [Architecture and operations](architecture.md) | Components, dependency flow, deployment, credentials, external integration, and verification. |
| [Database design](database.md) | Entity relationship diagram, keys, nullability, provenance, and retention. |
| [Architecture decisions](adr/README.md) | Four decisions on feature modules, moderated writes and audits, indexed name search, and conflicting or incomplete data. |
| [Performance report](performance-report.md) | k6 read and authenticated write scenarios, bottleneck analysis, and before/after evidence. |
| [Project setup](../README.md) | Installation, Docker Compose, environment configuration, testing, and usage examples. |

## Use the API reference

Import `openapi.json` as an OpenAPI file in Apidog or a compatible viewer. Select `http://localhost:3000` for a host-run API or `http://localhost:3001` for the default Compose port. Adjust the base URL if you changed the configured port.

1. Register through `POST /api/v1/auth/register` or sign in through `POST /api/v1/auth/login`.
2. Copy `data.accessToken` into the client's Bearer Token field. `GET /api/v1/auth/me` returns the active account's public fields.
3. Use `GET /api/v1/governorates` to obtain an existing `governorateId`. An authenticated account can submit a village. An administrator approves it before public reads can retrieve it.

JSON requests use `Content-Type: application/json`. Successful resource responses contain `data`. Paginated operations also include `pagination`. The specification distinguishes the deletion operations that return a JSON acknowledgment from those that return an empty `204` response. The API uses `{ "error": { "code": "…", "message": "…", "details": [] } }` for errors, with `details` included when available. IDs in request bodies are integers. Coordinates written as JSON numbers may be returned as decimal strings on Prisma-backed routes; nearby results contain numeric coordinates and distances.

The specification reflects the current checkout, including nullable village English names from `3e34d37`. Importing the file does not apply database migrations or publish an Apidog workspace.
