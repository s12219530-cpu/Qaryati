-- Change citation constraints atomically. Existing unknown citations remain null.
BEGIN;

-- DropForeignKey
ALTER TABLE "PopulationRecord" DROP CONSTRAINT "PopulationRecord_sourceId_fkey";

-- DropForeignKey
ALTER TABLE "HistoricalEvent" DROP CONSTRAINT "HistoricalEvent_sourceId_fkey";

-- DropForeignKey
ALTER TABLE "Landmark" DROP CONSTRAINT "Landmark_sourceId_fkey";

-- DropForeignKey
ALTER TABLE "HeritageItem" DROP CONSTRAINT "HeritageItem_sourceId_fkey";

-- AlterTable
ALTER TABLE "Village" ADD COLUMN     "historicalOverviewSourceId" INTEGER,
ADD COLUMN     "nameOriginSourceId" INTEGER;

-- CreateIndex
CREATE INDEX "Village_nameOriginSourceId_idx" ON "Village"("nameOriginSourceId");

-- CreateIndex
CREATE INDEX "Village_historicalOverviewSourceId_idx" ON "Village"("historicalOverviewSourceId");

-- CreateIndex
CREATE INDEX "PopulationRecord_sourceId_idx" ON "PopulationRecord"("sourceId");

-- CreateIndex
CREATE INDEX "HistoricalEvent_sourceId_idx" ON "HistoricalEvent"("sourceId");

-- CreateIndex
CREATE INDEX "Landmark_sourceId_idx" ON "Landmark"("sourceId");

-- CreateIndex
CREATE INDEX "HeritageItem_sourceId_idx" ON "HeritageItem"("sourceId");

-- AddForeignKey
ALTER TABLE "Village" ADD CONSTRAINT "Village_nameOriginSourceId_fkey" FOREIGN KEY ("nameOriginSourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Village" ADD CONSTRAINT "Village_historicalOverviewSourceId_fkey" FOREIGN KEY ("historicalOverviewSourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PopulationRecord" ADD CONSTRAINT "PopulationRecord_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoricalEvent" ADD CONSTRAINT "HistoricalEvent_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Landmark" ADD CONSTRAINT "Landmark_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HeritageItem" ADD CONSTRAINT "HeritageItem_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A citation may only be attached to a non-blank claim.
ALTER TABLE "Village"
ADD CONSTRAINT "Village_nameOriginSource_requires_text"
CHECK ("nameOriginSourceId" IS NULL OR ("nameOrigin" IS NOT NULL AND "nameOrigin" !~ '^[[:space:]]*$')),
ADD CONSTRAINT "Village_historicalOverviewSource_requires_text"
CHECK ("historicalOverviewSourceId" IS NULL OR ("historicalOverview" IS NOT NULL AND "historicalOverview" !~ '^[[:space:]]*$'));

COMMIT;
