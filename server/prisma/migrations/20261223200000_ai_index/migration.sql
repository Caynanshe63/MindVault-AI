
-- AlterTable
ALTER TABLE "Resource" ADD COLUMN     "aiSummary" TEXT,
ADD COLUMN     "aiSummaryAt" TIMESTAMP(3),
ADD COLUMN     "indexHash" TEXT,
ADD COLUMN     "indexedAt" TIMESTAMP(3);

