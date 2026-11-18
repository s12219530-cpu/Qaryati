-- Merge "VillageRequest" into "Village": a submission is now a Village row
-- with a moderation status instead of a duplicated table.

-- CreateEnum
CREATE TYPE "VillageStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable: villages that already exist were created by trusted users,
-- so they are backfilled as APPROVED before the default switches to PENDING.
ALTER TABLE "Village"
    ADD COLUMN "status" "VillageStatus" NOT NULL DEFAULT 'APPROVED',
    ADD COLUMN "submittedById" INTEGER,
    ADD COLUMN "reviewedById" INTEGER,
    ADD COLUMN "reviewedAt" TIMESTAMP(3),
    ADD COLUMN "rejectionReason" TEXT;

ALTER TABLE "Village" ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- Carry over submissions that never became villages. APPROVED requests
-- already produced a "Village" row when they were approved.
INSERT INTO "Village" (
    "arabicName", "englishName", "nameOrigin", "locationDescription",
    "latitude", "longitude", "elevation", "landArea", "historicalOverview",
    "governorateId", "status", "submittedById", "reviewedById", "reviewedAt",
    "rejectionReason", "createdAt", "updatedAt"
)
SELECT
    "arabicName", "englishName", "nameOrigin", "locationDescription",
    "latitude", "longitude", "elevation", "landArea", "historicalOverview",
    "governorateId", "status"::text::"VillageStatus", "submittedById", "reviewedById", "reviewedAt",
    "rejectionReason", "createdAt", "updatedAt"
FROM "VillageRequest"
WHERE "status" <> 'APPROVED';

-- DropTable
DROP TABLE "VillageRequest";

-- DropEnum
DROP TYPE "VillageRequestStatus";

-- CreateIndex
CREATE INDEX "Village_status_idx" ON "Village"("status");

-- CreateIndex
CREATE INDEX "Village_submittedById_idx" ON "Village"("submittedById");

-- AddForeignKey
ALTER TABLE "Village" ADD CONSTRAINT "Village_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Village" ADD CONSTRAINT "Village_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
