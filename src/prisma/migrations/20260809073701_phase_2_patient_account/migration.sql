-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Patient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT,
    "userId" TEXT,
    "fullName" TEXT NOT NULL,
    "nationalId" TEXT NOT NULL,
    "birthDate" TEXT,
    "gender" TEXT NOT NULL DEFAULT 'male',
    "phoneNumber" TEXT,
    "addressCity" TEXT,
    "medicalHistoryUnderlyingDiseases" TEXT,
    "medicalHistoryPreviousSurgeries" TEXT,
    "medicalHistoryHospitalization" TEXT,
    "medicalHistoryInfectiousDisease" TEXT,
    "drugAllergies" TEXT,
    "foodAllergies" TEXT,
    "currentMedications" TEXT,
    "supplements" TEXT,
    "bloodPressure" TEXT,
    "weight" TEXT,
    "height" TEXT,
    "bmi" TEXT,
    "smokingAlcohol" TEXT,
    "activityLevel" TEXT,
    "files" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Patient_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Patient_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Patient" ("activityLevel", "addressCity", "birthDate", "bloodPressure", "bmi", "createdAt", "currentMedications", "doctorId", "drugAllergies", "files", "foodAllergies", "fullName", "gender", "height", "id", "medicalHistoryHospitalization", "medicalHistoryInfectiousDisease", "medicalHistoryPreviousSurgeries", "medicalHistoryUnderlyingDiseases", "nationalId", "phoneNumber", "smokingAlcohol", "supplements", "updatedAt", "weight") SELECT "activityLevel", "addressCity", "birthDate", "bloodPressure", "bmi", "createdAt", "currentMedications", "doctorId", "drugAllergies", "files", "foodAllergies", "fullName", "gender", "height", "id", "medicalHistoryHospitalization", "medicalHistoryInfectiousDisease", "medicalHistoryPreviousSurgeries", "medicalHistoryUnderlyingDiseases", "nationalId", "phoneNumber", "smokingAlcohol", "supplements", "updatedAt", "weight" FROM "Patient";
DROP TABLE "Patient";
ALTER TABLE "new_Patient" RENAME TO "Patient";
CREATE UNIQUE INDEX "Patient_userId_key" ON "Patient"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
