-- Accounts made before email confirmation existed count as confirmed, so
-- nobody who already signs in is locked out.
UPDATE "User" SET "emailVerified" = NOW() WHERE "emailVerified" IS NULL;
