-- Village name search uses ILIKE '%term%'. A leading wildcard cannot use a
-- B-tree index, so every search scanned all villages and alternative names.
-- Trigram GIN indexes let PostgreSQL answer substring matches from an index.
-- Load-test evidence: docs/performance-report.md

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateIndex
CREATE INDEX "Village_arabicName_trgm_idx" ON "Village" USING GIN ("arabicName" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Village_englishName_trgm_idx" ON "Village" USING GIN ("englishName" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "AlternativeVillageName_name_trgm_idx" ON "AlternativeVillageName" USING GIN ("name" gin_trgm_ops);
