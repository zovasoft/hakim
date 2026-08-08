# Implementation Plan

## Phase 0 — Critical Bug Fixes & Infrastructure

- [x] 1. Fix session ownership and update auth token to include role





  - Update `src/app/api/auth/login/route.ts` to fetch `Profile.role` after verifying credentials and embed `role` in the JWT payload alongside `userId` and `username`
  - Update `src/app/api/auth/register/route.ts` to do the same (default role `PATIENT` on new registration)
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 2. Create `requireRole` RBAC helper




  - Create `src/lib/rbac.ts` exporting `requireRole(session, allowedRoles)` that returns a `NextResponse` with 401 when session is null and 403 when the role is not in `allowedRoles`
  - _Requirements: 2.1, 2.5_

- [x] 3. Fix all `session.id` → `session.userId` references and apply RBAC





  - In `src/app/api/patients/route.ts`: replace `session.id` with `session.userId` and add `requireRole(session, ['DOCTOR'])` guard
  - In `src/app/api/patients/[id]/route.ts`: replace `session.id` with `session.userId` and add `requireRole(session, ['DOCTOR'])` guard
  - In `src/app/api/profile/route.ts`: replace `session.id` with `session.userId`
  - In `src/app/api/chat-sessions/route.ts`: replace `session.id` with `session.userId`
  - In `src/app/api/chat-sessions/[id]/route.ts`: replace `session.id` with `session.userId`
  - In `src/app/api/diet-plans/route.ts`: replace `session.id` with `session.userId` and add `requireRole(session, ['DOCTOR'])` guard
  - In `src/app/api/surgery-guides/route.ts`: replace `session.id` with `session.userId` and add `requireRole(session, ['DOCTOR'])` guard
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.2, 2.3_

- [x] 4. Migrate Prisma schema to PostgreSQL and add Role enum




  - In `src/prisma/schema.prisma`: change `datasource db` provider to `postgresql` and update `url` to `env("DATABASE_URL")`
  - Add `enum Role { PATIENT DOCTOR ADMIN }` and change `Profile.role` from `String @default("patient")` to `Role @default(PATIENT)`
  - Update `.env.example` with a PostgreSQL connection string placeholder
  - Run `prisma migrate dev --name phase-0-postgresql-rbac` to generate the migration
  - Update `README.md` with PostgreSQL setup instructions (Neon/Supabase links)
  - _Requirements: 2.4, 3.1, 3.2, 3.3, 3.4_

- [ ]* 4.1 Write unit tests for `requireRole`
  - Test 401 when session is null, 403 when role is wrong, null when role matches
  - _Requirements: 2.1, 2.5_

---

## Phase 1 — Doctor Invite QR/Link & Conversational Onboarding



- [x] 5. Add `inviteToken` to schema and generate on doctor profile save


  - Add `inviteToken String? @unique` to `Profile` model in `schema.prisma`
  - Run `prisma migrate dev --name phase-1-invite-token`
  - In `src/app/api/profile/route.ts`: when upserting a profile with `role = 'DOCTOR'`, generate a `crypto.randomUUID()` token if `inviteToken` is not already set
  - _Requirements: 4.1_
-

- [x] 6. Create invite resolution API and public join page




  - Create `src/app/api/invite/[token]/route.ts` — public `GET` handler that looks up `Profile` by `inviteToken` and returns `{ doctorId, doctorName }` or 404
  - Create `src/app/join/[inviteToken]/page.tsx` — client page that fetches doctor info from the invite API and renders the onboarding form with `referringDoctorId` pre-set as a query/state value
  - Update `src/app/api/auth/register/route.ts` to accept optional `referringDoctorId` and store it on the new `Patient` record when provided
  - _Requirements: 4.2, 4.3_

- [x] 7. Build QR code component and add to doctor dashboard









  - Install `qrcode@1.5.4` and `@types/qrcode@1.5.5`
  - Create `src/components/qr-invite.tsx` that renders the invite URL as a QR code on a `<canvas>`, with a "Download PNG" button and a "Copy Link" button
  - Add the `QrInvite` component to `src/app/doctor/page.tsx` in a new dashboard section
  - _Requirements: 4.4, 4.5_
-

- [x] 8. Implement conversational onboarding with AI field extraction




  - Create `src/components/conversational-onboarding.tsx` — a chat-bubble step-by-step UI that replaces the multi-field form; each step shows a question bubble and an answer input
  - For free-text steps (specialization, workplace/department), call `/api/chat` with a JSON-extraction system prompt and parse the response to populate the structured `OnboardingData` fields
  - Ensure patient flow uses minimum `text-xl` (18px) font and button-based multiple-choice options for non-text steps
  - Wire up the new component as the default onboarding path in `src/app/page.tsx` (or wherever `Onboarding` is currently rendered)
  - On completion, `PUT /api/profile` with all collected data including `role`
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

---

## Phase 2 — Lab Test Upload + AI Analysis + Doctor Review


- [x] 9. Add `LabTest` model and `ReviewStatus` enum, update `DietPlan` and `SurgeryGuide`




  - Add `enum ReviewStatus { PENDING_REVIEW APPROVED REJECTED }` to `schema.prisma`
  - Add `LabTest` model with fields: `id`, `patientId`, `fileUrl`, `fileType`, `aiAnalysis`, `editedAnalysis`, `status ReviewStatus @default(PENDING_REVIEW)`, `reviewedByDoctorId`, `createdAt`, `updatedAt`
  - Add `status ReviewStatus @default(APPROVED)` and `reviewedByDoctorId String?` to `DietPlan` and `SurgeryGuide`
  - Add `LabTest` relation to `Patient` model
  - Run `prisma migrate dev --name phase-2-lab-tests-review-status`
  - _Requirements: 6.3, 7.5_

- [x] 10. Create lab test upload and AI analysis API





  - Create `src/app/api/lab-tests/route.ts` with:
    - `POST` handler: accepts `multipart/form-data` with a file field; enforces 10 MB max; reads file as base64; calls OpenRouter (`qwen/qwen3-vl-235b`) with image + lab-extraction system prompt; saves `LabTest` with `status = PENDING_REVIEW`
    - `GET` handler: for `DOCTOR` role returns all patient lab tests for the doctor's patients; for `PATIENT` role returns only `APPROVED` results for the requesting patient
  - Create `src/app/api/lab-tests/[id]/review/route.ts` — `PUT` handler protected by `requireRole(['DOCTOR'])` that accepts `{ action: 'approve'|'reject', editedText?: string }` and updates `status`, `editedAnalysis`, and `reviewedByDoctorId`
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 7.3, 7.4_

- [x] 11. Build patient lab test upload UI





  - Create `src/components/lab-test-upload.tsx` — file input accepting `image/*` and `application/pdf`, shows upload progress, and displays the result once approved
  - Create `src/app/patient/lab-tests/page.tsx` — patient-facing page listing their approved lab test results and providing the upload component
  - _Requirements: 6.1, 6.5_


- [x] 12. Build doctor review panel for pending AI suggestions




  - Create `src/app/doctor/review/page.tsx` — lists all `PENDING_REVIEW` lab tests for the doctor's patients using the existing sidebar layout
  - Each row shows patient name, upload date, and a truncated preview of `aiAnalysis`
  - Clicking opens a modal/drawer with an editable `<textarea>` pre-filled with `aiAnalysis`; provides "Approve" and "Reject" buttons that call `/api/lab-tests/[id]/review`
  - Add "Review Suggestions" nav link to the doctor sidebar in `src/app/doctor/page.tsx`
  - _Requirements: 7.1, 7.2, 7.3, 7.4_

---

## Phase 3 — Triage, Screening, Admin Panel & Sponsored Ads
-

- [x] 13. Add screening, sponsorship, and admin fields to schema




  - Add `ScreeningResult` model: `id`, `patientId`, `riskScore Int`, `warnings String`, `createdAt`
  - Add to `Profile`: `inviteToken` (already added), `isActive Boolean @default(true)`, `isSponsored Boolean @default(false)`, `sponsorPriority Int @default(0)`, `sponsorExpiresAt DateTime?`
  - Add `ScreeningResult` relation to `Patient`
  - Run `prisma migrate dev --name phase-3-triage-screening-admin-sponsorship`
  - _Requirements: 9.3, 10.3, 11.1_

- [x] 14. Implement triage rules and API





  - Create `src/lib/triage-rules.ts` with a `TRIAGE_RULES` map (symptom tags → specialty) and a `matchSpecialty(tags: string[]): string` function
  - Create `src/app/api/triage/route.ts` — `POST` handler: sends free-text symptoms to OpenRouter to extract normalized tags, calls `matchSpecialty`, queries `Profile` for matching active doctors, applies sponsored sorting, returns `{ specialty, doctors }`
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [x] 15. Build triage UI for patients





  - Create `src/components/triage-wizard.tsx` — step-by-step symptom input (free-text + multiple-choice common symptoms), calls `/api/triage`, and displays the recommended specialty and doctor list with "Sponsored" badges
  - Create `src/app/patient/triage/page.tsx` mounting the wizard
  - _Requirements: 8.3, 8.4, 8.5_

- [x] 16. Implement screening questionnaire and scoring




  - Create `src/lib/screening-rules.ts` with `calculateRiskScore(answers): { riskScore: number, warnings: string[] }` — pure rule-based logic, no AI
  - Create `src/app/api/screening/route.ts` — `POST` handler: accepts questionnaire answers, calls `calculateRiskScore`, saves `ScreeningResult`, returns the result
  - Create `src/app/patient/screening/page.tsx` — multi-step questionnaire UI, posts to `/api/screening`, and displays the risk score and warnings
  - _Requirements: 9.1, 9.2, 9.3, 9.4_

- [x] 17. Implement admin panel and doctor management




  - Create `src/app/api/admin/stats/route.ts` — `GET` protected by `requireRole(['ADMIN'])`, returns total patient/doctor/chat-session counts
  - Create `src/app/api/admin/doctors/route.ts` — `GET` list all doctors; `PUT /api/admin/doctors/[id]` toggle `isActive`
  - Update `requireRole` in `src/lib/rbac.ts` to also return 403 when `profile.isActive = false`
  - Create `src/app/admin/page.tsx` with stat cards (total patients, doctors, AI conversations)
  - Create `src/app/admin/doctors/page.tsx` listing doctors with enable/disable toggles
  - _Requirements: 10.1, 10.2, 10.3, 10.4_

- [x] 18. Implement sponsored ads management in admin panel





  - Create `src/app/api/admin/sponsorship/[id]/route.ts` — `PUT` handler accepting `{ isSponsored, sponsorPriority, sponsorExpiresAt }` and updating the doctor's `Profile`
  - Create `src/app/admin/sponsorship/page.tsx` — lists all doctors with inline controls to set sponsorship fields
  - Ensure triage and doctor-list queries sort sponsored (non-expired) doctors first by `sponsorPriority` descending
  - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5_

- [ ]* 18.1 Write unit tests for triage matching and screening scoring
  - Test `matchSpecialty` returns correct specialty for known symptom tag sets
  - Test `calculateRiskScore` returns expected score ranges for given answer sets
  - _Requirements: 8.1, 8.3, 9.2_
