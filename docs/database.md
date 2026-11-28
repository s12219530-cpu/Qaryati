# Database design

The [Prisma schema](../prisma/schema.prisma) and checked-in migrations define the PostgreSQL model. The diagram shows the current tables and relationship columns. Timestamp and optional content fields are summarized in the text below.

```mermaid
erDiagram
    GOVERNORATE ||--o{ VILLAGE : contains
    USER |o--o{ VILLAGE : submits
    USER |o--o{ VILLAGE : reviews
    USER |o--o{ AUDIT_LOG : acts
    VILLAGE ||--o{ ALTERNATIVE_VILLAGE_NAME : has
    VILLAGE ||--o{ POPULATION_RECORD : has
    VILLAGE ||--o{ HISTORICAL_EVENT : has
    VILLAGE ||--o{ LANDMARK : has
    VILLAGE ||--o{ HERITAGE_ITEM : has
    VILLAGE ||--o{ AGRICULTURAL_PRODUCT : has
    VILLAGE ||--o{ ECONOMIC_ACTIVITY : has
    VILLAGE ||--o{ PUBLIC_FACILITY : has
    SOURCE |o--o{ POPULATION_RECORD : cited_by
    SOURCE |o--o{ HISTORICAL_EVENT : cited_by
    SOURCE |o--o{ LANDMARK : cited_by
    SOURCE |o--o{ HERITAGE_ITEM : cited_by

    GOVERNORATE {
        int id PK
        string arabicName UK
        string englishName UK
    }
    VILLAGE {
        int id PK
        int governorateId FK
        string arabicName
        string englishName "nullable"
        decimal latitude "nullable"
        decimal longitude "nullable"
        enum status
        int submittedById FK "nullable"
        int reviewedById FK "nullable"
        datetime reviewedAt "nullable"
        string rejectionReason "nullable"
    }
    ALTERNATIVE_VILLAGE_NAME {
        int id PK
        int villageId FK
        string name
        string language "nullable"
        string nameType "nullable"
    }
    POPULATION_RECORD {
        int id PK
        int villageId FK
        int sourceId FK "nullable in the database"
        int population
        int year
    }
    HISTORICAL_EVENT {
        int id PK
        int villageId FK
        int sourceId FK "nullable"
        string title
        string description
        datetime eventDate "nullable"
        int eventYear "nullable"
    }
    LANDMARK {
        int id PK
        int villageId FK
        int sourceId FK "nullable"
        string name
        string type "nullable"
        decimal latitude "nullable"
        decimal longitude "nullable"
    }
    HERITAGE_ITEM {
        int id PK
        int villageId FK
        int sourceId FK "nullable"
        string name
        string category "nullable"
    }
    AGRICULTURAL_PRODUCT {
        int id PK
        int villageId FK
        string name
    }
    ECONOMIC_ACTIVITY {
        int id PK
        int villageId FK
        string name
        string category "nullable"
    }
    PUBLIC_FACILITY {
        int id PK
        int villageId FK
        string name
        string type
    }
    SOURCE {
        int id PK
        string title
        string url "nullable"
        int publicationYear "nullable"
    }
    USER {
        int id PK
        string email UK
        string passwordHash
        enum role
        boolean isActive
    }
    AUDIT_LOG {
        int id PK
        int userId FK "nullable"
        enum action
        string entityType
        int entityId "logical target ID"
        json changes "nullable"
        datetime createdAt
    }
```

## Modeling choices

- **Village identity.** The village holds its current Arabic name, optional English name, naming origin, location description, coordinates, elevation, area, and historical overview. Alternative names are independent records with optional language and type. The governorate relation is required. Public results use the village's approval state.
- **Population history.** `UNIQUE(villageId, year)` protects the one-figure-per-year rule. Application validation requires a valid source for new records and rejects negative figures and future years. The underlying foreign key can still be null, so the database alone does not guarantee provenance.
- **Citations.** Sources can be reused across population records, events, landmarks, and heritage items. The source API checks references before allowing deletion. The foreign keys are `SET NULL`, so a database-level delete or a concurrent insert/delete race can still remove a reference. A future change should decide how to retain cited sources and support direct citations for a village's `nameOrigin` and `historicalOverview`.
- **Deletion and auditing.** Deleting a governorate is restricted while villages reference it. Deleting a village cascades to its child records. Audit entries store a logical entity type and ID, which allows them to survive deletion of the target. They store scalar snapshots on create/delete and changes by field on updates and decisions. Hard user deletion can clear audit attribution through `SET NULL`; consider a documented deactivation and retention policy. Cascading database deletes do not create individual child audit entries.
- **Indexes.** Foreign keys used in village child lookups are indexed. Name search uses GIN trigram indexes on current and alternative names. Ordinary name and status indexes serve common filters and sorting, and audit indexes support actor/entity/time queries. See the [performance report](performance-report.md) for recorded evidence.

## Remaining data-model work

Governorates cover one level of affiliation. Nearby villages are computed by distance rather than stored as links. Municipal authorities and explicit city relationships remain outside the current schema. The database also needs a defined policy for competing historical claims and simultaneous updates. These are documented gaps in the current implementation.
