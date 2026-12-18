CREATE TABLE "StaffSetup" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "firstName" VARCHAR(100),
    "lastName" VARCHAR(100),
    "tokenHash" CHAR(64) NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "roleId" TEXT,
    "userId" TEXT,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMPTZ(3),
    "cancelledAt" TIMESTAMPTZ(3),
    CONSTRAINT "StaffSetup_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StaffSetup_target_check" CHECK (
      ("roleId" IS NOT NULL AND "firstName" IS NOT NULL AND "lastName" IS NOT NULL AND ("userId" IS NULL OR "acceptedAt" IS NOT NULL))
      OR ("roleId" IS NULL AND "userId" IS NOT NULL AND "firstName" IS NULL AND "lastName" IS NULL)
    ),
    CONSTRAINT "StaffSetup_terminal_check" CHECK ("acceptedAt" IS NULL OR "cancelledAt" IS NULL),
    CONSTRAINT "StaffSetup_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StaffSetup_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StaffSetup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "StaffSetup_tokenHash_key" ON "StaffSetup"("tokenHash");
CREATE INDEX "StaffSetup_email_createdAt_idx" ON "StaffSetup"("email", "createdAt");
CREATE INDEX "StaffSetup_actorUserId_idx" ON "StaffSetup"("actorUserId");
CREATE INDEX "StaffSetup_roleId_idx" ON "StaffSetup"("roleId");
CREATE INDEX "StaffSetup_userId_idx" ON "StaffSetup"("userId");
