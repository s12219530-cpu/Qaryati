# Course requirements status

Reviewed 28 November 2026 against the supplied Qaryati Fall 2026 project specification (deadline: 1 December 2026). Code baseline: main commit `db1bc78`, incorporating performance commit `91f68ce`. This is a review of implementation and checked-in evidence, not a claim that every flow has been verified against a live database.

The table below records the original review. Subsequent changes added optional English village names, municipal affiliation, curated nearby-city relationships, village-history citations and source retention, database integration tests, OpenAPI documentation, an ERD, and three ADRs. See the [current documentation](README.md).

## What was implemented at the time of review

| Requirement | Evidence in the repository | Status / limits |
| --- | --- | --- |
| Structured village identity and names | `prisma/schema.prisma`, village and alternative-name modules | CRUD and alternative-name search exist. English name is still mandatory. |
| Search, filtering, sorting, pagination | Village validation/repository, shared pagination utilities | Implemented, including Arabic, English, and alternative-name matching. |
| Geographic data and nearby villages | Coordinates/location fields; `findNearby` in village repository; `src/utils/geo.js` | Parameterized raw SQL computes distance between approved villages. Municipal affiliation and city relationships are not represented. |
| Population history | Population module; village/year uniqueness | History reads, validation, source checks, and duplicate rejection exist. API requires a source, but the database relation remains nullable. |
| History, heritage, landmarks | Historical-event, heritage, and landmark modules | Routes, services, validation, source associations, and audited writes exist. Village-level historical overview/name origin lack structured source links. |
| Agriculture, economy, facilities | Agriculture, economy, facilities modules | Implemented as village resources. |
| Governorates | Governorate module | List/detail reads implemented; a governorate management API is not explicitly mandated. |
| External API | Geocoding service and tests | Nominatim integration includes timeout, one transient retry, bounded cache, request spacing, queue cap, and shared in-flight requests. Provider-specific code is isolated to the module, but remains mixed with cache/retry logic in one service. |
| Relational database, ORM, native SQL | PostgreSQL, Prisma, migrations, nearby query | Implementation present. No live database or migration deployment was performed in this review. |
| Versioned REST, validation, errors | `src/app.js`, middleware, module validation | `/api/v1` routes and JSON errors present. Per-resource successful/error contracts still need complete API documentation. |
| Authentication and authorization | Auth module, JWT/role middleware | Registration/login/me, password hashing, active-user checks, and role restrictions exist. |
| Verification and change history | Village moderation, audit services | Pending/approved/rejected workflow; mutations and audit writes use transactions. Audit attribution can still be lost on hard user deletion at schema level. |
| Conflicting data | Population unique constraint and 409 response; conditional moderation update | Some conflict rules exist. No general strategy for competing edits, conflicting sources, or incomplete claims is documented. |
| Docker | Dockerfile, Compose, README | Application/database configuration exists; clean-start behavior was not rerun in this review. |
| Performance analysis | `docs/performance-report.md`, k6 scripts, six result files | Read-heavy and authenticated write scenarios, average/p95/throughput/error metrics, bottleneck explanation, and before/after results are checked in. These are existing measurements, not new runs. |
| Git workflow | Feature branches and merged PR history | Traceable development exists; individual contribution evaluation remains for the team/instructor. |

## Highest-priority remaining work

1. **Complete API documentation.** No API-Dog export or OpenAPI specification is tracked. README covers several endpoints, but not complete request/response schemas, errors, and examples for every module. Add the agreed documentation artifact or link an existing external workspace if one already exists.
2. **Add an ERD and architecture documentation.** The README explains layer flow, but the required ERD and modeling rationale are absent. Explain why the selected stack and architecture fit maintainability, security, testability, scalability, and team efficiency, including alternatives considered.
3. **Write at least three ADRs.** No ADR files are tracked. Suitable topics grounded in the implementation are module/layer boundaries, transactional auditing plus moderation, and PostgreSQL trigram search. Team members should document their actual decisions and trade-offs rather than inventing historical deliberations.
4. **Investigate the failing GitHub check.** Main commit `db1bc78` displayed a failure indicator in GitHub. Local tests pass; that does not establish the hosted workflow is healthy. Inspect its job log and reproduce the failing step.
5. **Add database integration coverage.** Test successful authenticated CRUD, cross-village ID scoping, moderation races, source deletion races, and rollback when audit creation fails. Current tests do not prove those database guarantees. Use an isolated database.

## Modeling and consistency gaps

- **English names:** the specification says English representation when available. `Village.englishName` and write validation still require it; decide how unknown names are represented and migrate consistently.
- **Local administrative affiliation:** governorates exist, but municipalities/local authorities do not. Nearby-village calculation addresses distance, not administrative membership or city relationships.
- **Provenance:** source associations exist for population/events/heritage/landmarks. Add an appropriate citation model for `Village.nameOrigin` and `historicalOverview`.
- **Source retention:** API population writes require sources and source deletion checks usage. However, the database uses nullable `sourceId` with `ON DELETE SET NULL`. A usage check followed by delete at the default transaction isolation does not by itself prevent a concurrent citation insert from losing provenance. Prefer a database deletion restriction or a deliberately tested locking/isolation policy.
- **Audit retention:** `AuditLog.userId` becomes null on user deletion. Define account deactivation/retention or an immutable actor identity policy. There is no demonstrated user-delete endpoint, so this is a retention risk rather than a reproduced API bug.
- **Concurrent updates:** transactions pair writes with audits, but do not automatically reject competing edits. Several services read the previous value before writing; population reads it before opening the write transaction. Define an explicit concurrency policy and test that audit before-values reflect the committed predecessor.
- **Cascade deletion:** deleting a village cascades to related content. The village audit snapshot does not by itself preserve all child records. Decide whether the required change history should retain those details.

## Engineering decisions still needing evidence

Document CORS policy, login/API rate limits, logging levels and sensitive-data redaction, request correlation, environment separation, and which data is cached. The external-provider rate limiter does not protect login or general API routes. Cache/rate coordination is currently per process; explain the implications for multiple instances. A full user interface is outside mandatory course scope.

## Review scope

This update corrects documentation and records findings. It does not implement the outstanding features, modify schema or records, rerun load tests, or verify live provider availability. See [verification results](verification-results.md) for exact checks.
