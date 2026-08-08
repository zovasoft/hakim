-- CreateTable
CREATE TABLE "Profile" (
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

-- CreateTable
CREATE TABLE "Patient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT,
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
    CONSTRAINT "Patient_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DietPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "title" TEXT,
    "data" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'postOp',
    "status" TEXT NOT NULL DEFAULT 'APPROVED',
    "reviewedByDoctorId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DietPlan_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SurgeryGuide" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "surgeryType" TEXT,
    "preOp" TEXT NOT NULL DEFAULT '[]',
    "postOp" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'APPROVED',
    "reviewedByDoctorId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SurgeryGuide_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ChatSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "patientId" TEXT,
    "title" TEXT NOT NULL DEFAULT 'گفتگوی جدید',
    "messages" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ChatSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LabTest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "aiAnalysis" TEXT,
    "editedAnalysis" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewedByDoctorId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LabTest_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Profile_userId_key" ON "Profile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Profile_inviteToken_key" ON "Profile"("inviteToken");
