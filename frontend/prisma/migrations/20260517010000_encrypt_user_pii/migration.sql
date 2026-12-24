ALTER TABLE "User" ADD COLUMN "phoneNumberEncrypted" TEXT;
ALTER TABLE "User" ADD COLUMN "phoneNumberHash" TEXT;
ALTER TABLE "User" ADD COLUMN "emailEncrypted" TEXT;
ALTER TABLE "User" ADD COLUMN "emailHash" TEXT;

CREATE UNIQUE INDEX "User_emailHash_key" ON "User"("emailHash");
CREATE INDEX "User_phoneNumberHash_idx" ON "User"("phoneNumberHash");
