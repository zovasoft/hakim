-- CreateTable
CREATE TABLE "ScreeningResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "riskScore" INTEGER NOT NULL,
    "warnings" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScreeningResult_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Profile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "phone" TEXT,
    "age" INTEGER,
    "location" TEXT,
    "language" TEXT NOT NULL DEFAULT 'fa',
    "role" TEXT NOT NULL DEFAULT 'PATIENT',
    "specialization" TEXT,
    "level" TEXT,
    "department" TEXT,
    "inviteToken" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isSponsored" BOOLEAN NOT NULL DEFAULT false,
    "sponsorPriority" INTEGER NOT NULL DEFAULT 0,
    "sponsorExpiresAt" DATETIME,
    "gender" TEXT,
    "weight" TEXT,
    "height" TEXT,
    "bloodType" TEXT,
    "underlyingDiseases" TEXT,
    "drugAllergies" TEXT,
    "foodAllergies" TEXT,
    "currentMedications" TEXT,
    "previousSurgeries" TEXT,
    "smokingAlcohol" TEXT,
    "activityLevel" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Profile" ("activityLevel", "age", "bloodType", "createdAt", "currentMedications", "department", "drugAllergies", "firstName", "foodAllergies", "gender", "height", "id", "inviteToken", "language", "lastName", "level", "location", "phone", "previousSurgeries", "role", "smokingAlcohol", "specialization", "underlyingDiseases", "updatedAt", "userId", "weight") SELECT "activityLevel", "age", "bloodType", "createdAt", "currentMedications", "department", "drugAllergies", "firstName", "foodAllergies", "gender", "height", "id", "inviteToken", "language", "lastName", "level", "location", "phone", "previousSurgeries", "role", "smokingAlcohol", "specialization", "underlyingDiseases", "updatedAt", "userId", "weight" FROM "Profile";
DROP TABLE "Profile";
ALTER TABLE "new_Profile" RENAME TO "Profile";
CREATE UNIQUE INDEX "Profile_userId_key" ON "Profile"("userId");
CREATE UNIQUE INDEX "Profile_inviteToken_key" ON "Profile"("inviteToken");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
