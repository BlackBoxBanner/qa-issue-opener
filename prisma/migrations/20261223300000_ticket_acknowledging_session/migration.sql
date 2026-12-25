-- AlterEnum
ALTER TYPE "TicketStatus" ADD VALUE 'ACKNOWLEDGING';

-- AlterTable
ALTER TABLE "Ticket"
ADD COLUMN "acknowledgingById" TEXT,
ADD COLUMN "acknowledgingStartedAt" TIMESTAMP(3);

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_acknowledgingById_fkey" FOREIGN KEY ("acknowledgingById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;