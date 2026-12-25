-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'TICKET_NEEDS_INFO';
ALTER TYPE "NotificationType" ADD VALUE 'TICKET_ACKNOWLEDGED';
ALTER TYPE "NotificationType" ADD VALUE 'TICKET_TRIAGED';

-- AlterTable
ALTER TABLE "Ticket" ADD COLUMN "infoRequestNote" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN "ticketId" TEXT;

-- CreateIndex
CREATE INDEX "Notification_ticketId_idx" ON "Notification"("ticketId");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "Ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
