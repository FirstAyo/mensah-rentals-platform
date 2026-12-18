ALTER TABLE "ContactEnquiry" ADD COLUMN "assignedToUserId" TEXT;
ALTER TABLE "CartEnquiry" ADD COLUMN "assignedToUserId" TEXT;

ALTER TABLE "ContactEnquiry" ADD CONSTRAINT "ContactEnquiry_assignedToUserId_fkey"
  FOREIGN KEY ("assignedToUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CartEnquiry" ADD CONSTRAINT "CartEnquiry_assignedToUserId_fkey"
  FOREIGN KEY ("assignedToUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "ContactEnquiry_assignedToUserId_status_createdAt_idx" ON "ContactEnquiry"("assignedToUserId", "status", "createdAt");
CREATE INDEX "CartEnquiry_assignedToUserId_status_createdAt_idx" ON "CartEnquiry"("assignedToUserId", "status", "createdAt");
