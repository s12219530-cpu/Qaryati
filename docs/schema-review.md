# Schema and database review

Reviewed on 24 October 2026 against the supplied Advanced Software Engineering course project requirements. This review does not change the schema, migration, application logic, or database records.

## Verdict

The schema is valid and provides a good foundation, but it does not yet cover every required data-modeling outcome. It already separates villages, alternative names, population history, historical events, landmarks, heritage, agriculture, economic activities, public facilities, sources, users/roles, and audit logs. The initial migration reflects these models.

The local Code Review plugin exposes pull-request CI diagnostics only. This local schema and requirements review was performed directly against the repository.

## Findings to resolve before feature implementation

### 1. Population provenance can be absent or removed — P2

Location: `prisma/schema.prisma:89–90`.

`PopulationRecord.sourceId` is optional, and deleting its source sets the reference to null. A record can therefore lack the source/reference information required for every population figure, or lose it later. `notes` is optional too, so it does not guarantee an alternative reference.

Require source/reference information when accepting population records, and preserve it for the life of the record. A required source relation with restricted deletion is one possible solution; an immutable citation snapshot is another. Choose and document the policy before implementing writes.

### 2. Local administrative and geographic relationships are missing — P2

Location: `prisma/schema.prisma:38–48`.

The only administrative relationship is `governorate`. There is no structured municipal/local-authority affiliation or nearby village/city relationship. A free-text location description does not provide those relationships for consistent queries.

Add an appropriate representation for local authority and related places. A self-relation can represent other villages, while cities or other place types may need a broader place model or separately structured references. The course does not prescribe a particular design.

### 3. English village names are required even when unavailable — P2

Location: `prisma/schema.prisma:29`; corresponding request validation in `src/server.js:119–120`.

The requirements describe an English representation when available, but the schema and current create endpoint require it. An otherwise valid village with only an Arabic name would be rejected or need fabricated data. Make the optionality consistent across the schema and future request validation. Decide separately whether the same policy should apply to governorate English names, which are also currently mandatory.

### 4. Village-level historical claims cannot link to sources — P2

Location: `prisma/schema.prisma:30–36`.

Events, landmarks, and heritage can reference `Source`, but `Village.nameOrigin` and `Village.historicalOverview` cannot. Documented name origins and historical summaries therefore have no structured citation link.

Provide source associations for those claims or move sourced historical content into an entity that supports citations. A village-wide bibliography alone may be insufficient when individual claims come from different references; choose the level of detail deliberately.

### 5. Deleting a user can erase audit attribution — P2

Location: `prisma/schema.prisma:282–283`.

`AuditLog.userId` is nullable and uses `onDelete: SetNull`. Hard-deleting a user removes the only structured actor reference, making it impossible to reliably identify who made that change from the remaining audit record.

Use the existing `User.isActive` to deactivate accounts and prevent deletion of referenced actors, or retain an immutable actor identifier/snapshot. This is a schema deletion-policy risk; it is not a claim that a user-delete endpoint already exists.

## Decisions that still need to be documented

- **Conflicting population figures:** `@@unique([villageId, year])` can be correct if one accepted figure is stored and conflicting submissions are rejected or reviewed explicitly. It is not automatically a defect. If multiple competing estimates must coexist, introduce a suitable proposal/revision/source design first.
- **Incomplete data:** define which fields may remain unknown and how verification is represented. Do not invent values to satisfy required fields.
- **Validation:** define nonnegative population values, acceptable reference years, coordinate ranges/pairs, nonnegative land area, and consistency between historical event dates and years. Services may enforce these rules; database checks can add protection. Current village creation already checks coordinate ranges and nonnegative land area.
- **Verification and permissions:** define who may create, update, verify, and remove each type of information. The existing three roles can support a policy; a separate verifier role is not explicitly required by the specification.
- **Audit contents and transactions:** decide what each audit entry records and keep important writes and their audit entries in the same transaction. Before/after values are useful for conflict investigation but are an implementation choice.
- **Search and indexing:** measure actual filtering/search queries before selecting additional indexes. Existing indexes alone do not demonstrate the required performance improvement.

## Existing application gaps relevant to these models

- **P1 — Village creation is unauthenticated and unaudited.** `src/server.js:101` registers the POST endpoint without authentication or authorization, and `src/server.js:187` creates the village without an audit entry. The presence of `User`, `Role`, and `AuditLog` tables does not enforce those requirements. Implement the permissions and audit workflow before exposing write access.
- Village listing supports a governorate filter and name search, but has no pagination or caller-selected sorting. Population-history retrieval and most other domain endpoints are not implemented yet.
- The new files are empty scaffolding. They do not implement Docker, external API resilience, validation layers, API documentation, load tests, or the remaining course deliverables.

## Database check results

| Check | Result |
| --- | --- |
| Prisma schema validation | Passed |
| PostgreSQL connection and `SELECT 1` | Passed |
| Migration status | Up to date |
| Initial migration | `20261007172146_initial_schema` applied successfully |
| Tables | All 13 model tables plus `_prisma_migrations` present |
| Existing Prisma client | Read checks passed for all 13 models in a read-only transaction |
| Village with governorate relationship | Read query succeeded |
| Current data | 16 governorates and 28 villages |
| Remaining 11 model tables | Empty, including users, sources, and audit logs |

The initial connection attempt encountered sandbox DNS restrictions; the permitted network retry succeeded. No database records, migrations, or services were changed. These checks confirm connection and read functionality; insert/update/delete behavior was not exercised.
