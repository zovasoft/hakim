-- CreateTable
CREATE TABLE "PatientDoctor" (
    "patientId" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "assignedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("patientId", "doctorId"),
    CONSTRAINT "PatientDoctor_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PatientDoctor_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PatientDoctor_doctorId_idx" ON "PatientDoctor"("doctorId");

-- Normalize existing role values to canonical UPPERCASE (PATIENT | DOCTOR | ADMIN)
UPDATE "Profile" SET "role" = 'DOCTOR' WHERE UPPER("role") = 'DOCTOR' AND "role" != 'DOCTOR';
UPDATE "Profile" SET "role" = 'PATIENT' WHERE UPPER("role") = 'PATIENT' AND "role" != 'PATIENT';
UPDATE "Profile" SET "role" = 'ADMIN' WHERE UPPER("role") = 'ADMIN' AND "role" != 'ADMIN';

-- Link existing patients to their primary doctor in the junction table
INSERT OR IGNORE INTO "PatientDoctor" ("patientId", "doctorId")
SELECT "id", "doctorId" FROM "Patient" WHERE "doctorId" IS NOT NULL;
