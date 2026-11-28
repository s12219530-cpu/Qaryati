-- AlterTable
ALTER TABLE "Village" ADD COLUMN     "municipalityId" INTEGER;

-- CreateTable
CREATE TABLE "Municipality" (
    "id" SERIAL NOT NULL,
    "arabicName" TEXT NOT NULL,
    "englishName" TEXT,
    "governorateId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Municipality_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "City" (
    "id" SERIAL NOT NULL,
    "arabicName" TEXT NOT NULL,
    "englishName" TEXT,
    "governorateId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "City_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VillageNearbyCity" (
    "id" SERIAL NOT NULL,
    "villageId" INTEGER NOT NULL,
    "cityId" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VillageNearbyCity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Municipality_id_governorateId_key" ON "Municipality"("id", "governorateId");

-- CreateIndex
CREATE UNIQUE INDEX "Municipality_governorateId_arabicName_key" ON "Municipality"("governorateId", "arabicName");

-- CreateIndex
CREATE UNIQUE INDEX "City_governorateId_arabicName_key" ON "City"("governorateId", "arabicName");

-- CreateIndex
CREATE INDEX "VillageNearbyCity_cityId_idx" ON "VillageNearbyCity"("cityId");

-- CreateIndex
CREATE UNIQUE INDEX "VillageNearbyCity_villageId_cityId_key" ON "VillageNearbyCity"("villageId", "cityId");

-- CreateIndex
CREATE INDEX "Village_municipalityId_governorateId_idx" ON "Village"("municipalityId", "governorateId");

-- AddForeignKey
ALTER TABLE "Village" ADD CONSTRAINT "Village_municipalityId_governorateId_fkey" FOREIGN KEY ("municipalityId", "governorateId") REFERENCES "Municipality"("id", "governorateId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Municipality" ADD CONSTRAINT "Municipality_governorateId_fkey" FOREIGN KEY ("governorateId") REFERENCES "Governorate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "City" ADD CONSTRAINT "City_governorateId_fkey" FOREIGN KEY ("governorateId") REFERENCES "Governorate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VillageNearbyCity" ADD CONSTRAINT "VillageNearbyCity_villageId_fkey" FOREIGN KEY ("villageId") REFERENCES "Village"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VillageNearbyCity" ADD CONSTRAINT "VillageNearbyCity_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
