-- AlterTable
ALTER TABLE "LabTest" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "catalogId" TEXT,
ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'HAEMATOLOGY',
ADD COLUMN     "collectedAt" TIMESTAMP(3),
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "price" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "priority" TEXT NOT NULL DEFAULT 'ROUTINE',
ADD COLUMN     "referenceRange" TEXT,
ADD COLUMN     "resultSummary" TEXT,
ADD COLUMN     "resultedAt" TIMESTAMP(3),
ADD COLUMN     "sampleType" TEXT NOT NULL DEFAULT 'BLOOD',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "verifiedAt" TIMESTAMP(3),
ADD COLUMN     "verifiedById" TEXT;

-- CreateTable
CREATE TABLE "LabTestCatalog" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'HAEMATOLOGY',
    "sampleType" TEXT NOT NULL DEFAULT 'BLOOD',
    "price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "turnaroundHours" INTEGER NOT NULL DEFAULT 24,
    "referenceRange" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabTestCatalog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LabTestCatalog_name_key" ON "LabTestCatalog"("name");

-- CreateIndex
CREATE INDEX "LabTest_status_createdAt_idx" ON "LabTest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "LabTest_patientId_createdAt_idx" ON "LabTest"("patientId", "createdAt");

-- CreateIndex
CREATE INDEX "LabTest_doctorId_createdAt_idx" ON "LabTest"("doctorId", "createdAt");

-- AddForeignKey
ALTER TABLE "LabTest" ADD CONSTRAINT "LabTest_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabTest" ADD CONSTRAINT "LabTest_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabTest" ADD CONSTRAINT "LabTest_catalogId_fkey" FOREIGN KEY ("catalogId") REFERENCES "LabTestCatalog"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabTest" ADD CONSTRAINT "LabTest_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
