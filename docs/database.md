# Database design

The [Prisma schema](../prisma/schema.prisma) and checked-in migrations define the PostgreSQL model. The diagram shows the current tables and relationship columns. Timestamp and optional content fields are summarized in the text below.

```mermaid
erDiagram
    GOVERNORATE ||--o{ VILLAGE : contains
    GOVERNORATE ||--o{ MUNICIPALITY : contains
    GOVERNORATE ||--o{ CITY : contains
    MUNICIPALITY |o--o{ VILLAGE : affiliates
    VILLAGE ||--o{ VILLAGE_NEARBY_CITY : links
    CITY ||--o{ VILLAGE_NEARBY_CITY : linked_from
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
    SOURCE |o--o{ VILLAGE : cites_name_origin
    SOURCE |o--o{ VILLAGE : cites_history

    GOVERNORATE {
        int id PK
        string arabicName UK
        string englishName UK
    }
    VILLAGE {
        int id PK
        int governorateId FK
        int municipalityId FK "nullable"
        string arabicName
        string englishName "nullable"
        int nameOriginSourceId FK "nullable"
        int historicalOverviewSourceId FK "nullable"
        decimal latitude "nullable"
        decimal longitude "nullable"
        enum status
        int submittedById FK "nullable"
        int reviewedById FK "nullable"
        datetime reviewedAt "nullable"
        string rejectionReason "nullable"
    }
    MUNICIPALITY {
        int id PK
        int governorateId FK
        string arabicName
        string englishName "nullable"
    }
    CITY {
        int id PK
        int governorateId FK
        string arabicName
        string englishName "nullable"
    }
    VILLAGE_NEARBY_CITY {
        int id PK
        int villageId FK
        int cityId FK
        string note "nullable"
        datetime createdAt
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
- **Administrative affiliation.** A village can have one municipality. The composite foreign key `(municipalityId, governorateId)` ensures the municipality belongs to the same governorate. An unknown municipality is stored as null. Municipalities and cities each have a unique Arabic name within their governorate.
- **Nearby cities.** `VillageNearbyCity` saves a curated relationship and an optional note. The unique pair `(villageId, cityId)` prevents duplicate links. Cities can belong to another governorate. Deleting a village removes its links, and a referenced city cannot be deleted while links remain.
- **Population history.** `UNIQUE(villageId, year)` protects the one-figure-per-year rule. Application validation requires a valid source for new records and rejects negative figures and future years. The underlying foreign key can still be null, so the database alone does not guarantee provenance.
- **Citations.** Sources can be reused across population records, events, landmarks, heritage items, village naming origins, and village historical overviews. Each village text field has its own optional source ID. A source ID requires nonblank text in that field. PostgreSQL uses `ON DELETE RESTRICT` for all six citations, including requests that race with deletion. An administrator must clear or replace the citations before deleting a source. The migration leaves existing unknown citations null.
- **Deletion and auditing.** Deleting a governorate is restricted while villages reference it. Deleting a village cascades to its child records. Audit entries store a logical entity type and ID, which allows them to survive deletion of the target. They store scalar snapshots on create/delete and changes by field on updates and decisions. Hard user deletion can clear audit attribution through `SET NULL`; consider a documented deactivation and retention policy. Cascading database deletes do not create individual child audit entries.
- **Indexes.** Foreign keys used in village child lookups are indexed. Name search uses GIN trigram indexes on current and alternative names. Ordinary name and status indexes serve common filters and sorting, and audit indexes support actor/entity/time queries. See the [performance report](performance-report.md) for recorded evidence.

## Remaining data-model work

Nearby villages are calculated by distance. Nearby city links are curated separately. Village edits lock the row before reading the values used for validation and audit. The project stores one current value per historical field. Editors must review competing evidence before correction and can trace changes through audit history. A future model could retain alternative historical claims side by side.
