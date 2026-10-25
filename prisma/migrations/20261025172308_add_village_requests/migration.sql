-- CreateEnum
CREATE TYPE "VillageRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "VillageRequest" (
    "id" SERIAL NOT NULL,
    "arabicName" TEXT NOT NULL,
    "englishName" TEXT NOT NULL,
    "nameOrigin" TEXT,
    "locationDescription" TEXT,
    "latitude" DECIMAL(65,30),
    "longitude" DECIMAL(65,30),
    "elevation" DOUBLE PRECISION,
    "landArea" DOUBLE PRECISION,
    "historicalOverview" TEXT,
    "governorateId" INTEGER NOT NULL,
    "submittedById" INTEGER NOT NULL,
    "status" "VillageRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VillageRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VillageRequest_status_idx" ON "VillageRequest"("status");

-- CreateIndex
CREATE INDEX "VillageRequest_submittedById_idx" ON "VillageRequest"("submittedById");

-- AddForeignKey
ALTER TABLE "VillageRequest" ADD CONSTRAINT "VillageRequest_governorateId_fkey" FOREIGN KEY ("governorateId") REFERENCES "Governorate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VillageRequest" ADD CONSTRAINT "VillageRequest_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VillageRequest" ADD CONSTRAINT "VillageRequest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
