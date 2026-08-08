# Requirements Document

## Introduction

Hakim-AI is a full-stack health platform built on Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Prisma ORM, and the OpenRouter API (model: `qwen/qwen3-vl-235b`). The platform connects patients and doctors through AI-assisted workflows.

This document covers four sequential delivery phases:
- **Phase 0:** Critical bug fixes and infrastructure (session ownership correction, server-side RBAC, PostgreSQL migration)
- **Phase 1:** Conversational onboarding and patient invite via QR/link
- **Phase 2:** Intelligent lab test analysis with doctor review workflow
- **Phase 3:** Triage system, screening questionnaire, admin panel, and sponsored ads

The current codebase uses a custom JWT session that stores `userId` in the token. Several API routes incorrectly read `session.id` instead of `session.userId`, breaking data ownership. The role system is stored as a plain string on `Profile.role`; it must be elevated to a typed enum enforced at the API layer.

---

## Glossary

- **System (Hakim-AI):** The full-stack Next.js health platform described in this document.
- **User:** An authenticated entity with a username, hashed password, and a linked `Profile`.
- **Session:** A JWT cookie containing `{ userId, username, expires }` issued on login/register.
- **Profile:** A Prisma model storing role and personal/medical details for a `User`.
- **Role:** One of three values — `PATIENT`, `DOCTOR`, or `ADMIN` — stored as a Prisma enum on `Profile`.
- **Patient:** A `User` with `role = PATIENT`. Also the `Patient` Prisma model holding medical records owned by a doctor.
- **Doctor:** A `User` with `role = DOCTOR`.
- **Admin:** A `User` with `role = ADMIN`.
- **RBAC:** Role-Based Access Control — server-side enforcement that a caller holds a required role before processing a request.
- **`requireRole`:** A shared helper function that accepts a session and an array of allowed roles, returning an error response when the session role is not in the list.
- **InviteToken:** A unique, cryptographically random string stored on the `Doctor` model used to generate patient invite URLs.
- **ConversationalOnboarding:** A step-by-step chat-like UI that presents one question at a time and collects structured data.
- **LabTest:** An image or PDF file uploaded by a `Patient` representing a medical test result.
- **AIAnalysis:** The response from `qwen/qwen3-vl-235b` after processing a `LabTest`.
- **ReviewStatus:** An enum with values `PENDING_REVIEW`, `APPROVED`, and `REJECTED` applied to AI-generated suggestions.
- **Triage:** A rule-based process that maps patient symptom tags to a recommended medical specialty.
- **Screening:** A structured questionnaire that calculates a health risk score and produces risk warnings.
- **SponsoredDoctor:** A doctor with `isSponsored = true` who appears at the top of search/triage results during an active sponsorship period.
- **OpenRouter:** The third-party AI gateway used for all AI calls; accessed via `OPENROUTER_API_KEY`.
- **PostgreSQL:** The production-grade relational database replacing SQLite.

---

## Requirements

### Requirement 1 — Correct Session Ownership References

**User Story:** As a developer maintaining Hakim-AI, I want all API routes to use `session.userId` when filtering records by owner, so that each user can only access their own data.

#### Acceptance Criteria

1. WHEN the Patients GET route receives a request, THE System SHALL filter patients using `session.userId` as the `doctorId` filter value.
2. WHEN the Patients POST route creates a patient record, THE System SHALL assign `session.userId` as the `doctorId` value.
3. WHEN the Profile GET or PUT route reads or writes a profile, THE System SHALL use `session.userId` as the `userId` lookup key.
4. WHEN the ChatSessions GET or POST route reads or creates a session record, THE System SHALL use `session.userId` as the `userId` value.
5. WHEN any route queries a record that includes an owner filter, THE System SHALL reject the request with HTTP 404 if the record owner does not match `session.userId`.

---

### Requirement 2 — Server-Side RBAC with `requireRole`

**User Story:** As a platform operator, I want every protected API route to verify the caller's role before processing the request, so that patients cannot access doctor routes and vice versa.

#### Acceptance Criteria

1. THE System SHALL provide a `requireRole(session, allowedRoles)` helper that returns an HTTP 403 response object when the session role is not in `allowedRoles`.
2. WHEN a route designated for `DOCTOR` role receives a request from a `PATIENT` session, THE System SHALL return HTTP 403 before executing any business logic.
3. WHEN a route designated for `ADMIN` role receives a request from a non-`ADMIN` session, THE System SHALL return HTTP 403 before executing any business logic.
4. THE System SHALL add `ADMIN` to the `Role` enum in the Prisma schema even if no admin routes exist yet.
5. WHEN `requireRole` is called and the session is null, THE System SHALL return HTTP 401.

---

### Requirement 3 — PostgreSQL Migration

**User Story:** As a DevOps engineer deploying Hakim-AI to Vercel, I want the database provider to be PostgreSQL, so that the application can run in a production environment where SQLite is not supported.

#### Acceptance Criteria

1. THE System SHALL configure the Prisma `datasource` block with `provider = "postgresql"`.
2. THE System SHALL update `DATABASE_URL` in `.env.example` to a valid PostgreSQL connection string format (no real credentials).
3. WHEN `prisma migrate dev` is executed against a PostgreSQL database, THE System SHALL apply all migrations without errors.
4. THE System SHALL include setup instructions for local PostgreSQL or a managed service (Neon/Supabase) in the README.

---

### Requirement 4 — Doctor Invite via QR Code and Link

**User Story:** As a doctor, I want to generate a unique invite link and QR code to share with my patients, so that patients who sign up through it are automatically associated with me.

#### Acceptance Criteria

1. THE System SHALL store a unique `inviteToken` string field on the `Doctor` (or `Profile`) model, generated when the doctor profile is first created.
2. WHEN a request is made to `GET /join/[inviteToken]`, THE System SHALL identify the associated doctor and render a patient sign-up page pre-populated with the `referringDoctorId`.
3. WHEN a patient completes sign-up via an invite page, THE System SHALL persist `referringDoctorId` linking the patient to the inviting doctor.
4. WHERE a doctor's dashboard is rendered, THE System SHALL display a QR code encoding the URL `/join/[inviteToken]`.
5. WHERE a doctor's dashboard is rendered, THE System SHALL provide controls to copy the invite link and download the QR code image.

---

### Requirement 5 — Conversational Onboarding UI

**User Story:** As a new user (patient or doctor), I want to complete registration through a conversational, one-question-at-a-time interface, so that the sign-up process feels approachable and collects complete structured data.

#### Acceptance Criteria

1. THE System SHALL replace multi-field registration forms with a conversational UI that displays one question or prompt at a time.
2. WHEN a user submits a free-text answer during onboarding, THE System SHALL use the AI model to extract structured field values from the response and store them in the corresponding profile fields.
3. WHEN the onboarding UI is rendered for a patient, THE System SHALL use font sizes of at least 18px and provide button-based multiple-choice options wherever free-text input is not required.
4. THE System SHALL provide a "Go back" control at each onboarding step that returns the user to the previous question without losing earlier answers.
5. WHEN a doctor completes onboarding, THE System SHALL capture specialty, workplace (clinic or hospital name), and any other profile fields required to activate the doctor's account.
6. WHEN onboarding is complete, THE System SHALL persist all collected data to the user's `Profile` record in the database.

---

### Requirement 6 — Lab Test Upload and AI Analysis

**User Story:** As a patient, I want to upload my lab test images or PDFs and receive an AI-generated preliminary analysis, so that I can understand my results while waiting for doctor review.

#### Acceptance Criteria

1. THE System SHALL provide a file upload endpoint that accepts image files (JPEG, PNG) and PDF files up to 10 MB.
2. WHEN a lab test file is uploaded, THE System SHALL send the file to the AI model via the existing OpenRouter integration and extract lab values and generate a preliminary suggestion.
3. WHEN the AI analysis is complete, THE System SHALL save the result with `status = PENDING_REVIEW` and associate it with the uploading patient.
4. WHILE a suggestion has `status = PENDING_REVIEW` or `status = REJECTED`, THE System SHALL not expose the suggestion content to the patient.
5. WHEN a patient requests their lab results, THE System SHALL return only suggestions with `status = APPROVED`.

---

### Requirement 7 — Doctor Review of AI Suggestions

**User Story:** As a doctor, I want to review, edit, and approve or reject AI-generated lab analysis suggestions for my patients, so that patients only receive clinically verified information.

#### Acceptance Criteria

1. THE System SHALL provide a doctor dashboard page listing all `PENDING_REVIEW` suggestions for the doctor's patients.
2. WHEN a doctor opens a pending suggestion, THE System SHALL display the AI-generated text in an editable field.
3. WHEN a doctor submits an approval, THE System SHALL set `status = APPROVED`, record `reviewedByDoctorId`, and make the suggestion visible to the patient.
4. WHEN a doctor submits a rejection, THE System SHALL set `status = REJECTED` and the suggestion SHALL remain hidden from the patient.
5. THE System SHALL add `status` (enum: `PENDING_REVIEW`, `APPROVED`, `REJECTED`) and `reviewedByDoctorId` fields to the `DietPlan` and `SurgeryGuide` models.

---

### Requirement 8 — Triage System

**User Story:** As a patient, I want to describe my symptoms and receive a recommended medical specialty along with a list of relevant doctors, so that I can find the right specialist quickly.

#### Acceptance Criteria

1. THE System SHALL provide a static configuration file (`lib/triage-rules.ts`) that maps symptom tags to medical specialties.
2. WHEN a patient submits free-text symptom input, THE System SHALL use the AI model to normalize the input into standardized symptom tags.
3. WHEN symptom tags are determined, THE System SHALL compare them against the triage rules and return the recommended specialty.
4. WHEN a specialty is determined, THE System SHALL return a list of active doctors in that specialty, sorted by `sponsorPriority` descending with non-expired sponsorships first.
5. WHERE a doctor in the results has `isSponsored = true` and `sponsorExpiresAt` is in the future, THE System SHALL include a `"Sponsored"` badge indicator in the doctor's result data.

---

### Requirement 9 — Screening / Risk Assessment

**User Story:** As a patient, I want to complete a health screening questionnaire so that I receive a risk score and targeted health warnings that I and my doctor can act on.

#### Acceptance Criteria

1. THE System SHALL provide a structured screening questionnaire covering risk factors including age, family history, lifestyle, and chronic conditions.
2. WHEN a patient completes the questionnaire, THE System SHALL calculate a numeric risk score and produce a list of health warnings.
3. WHEN screening is complete, THE System SHALL persist the risk score and warnings to the patient's record in the database.
4. WHEN a doctor views a patient's profile, THE System SHALL display the patient's most recent screening result including risk score and warnings.

---

### Requirement 10 — Admin Panel

**User Story:** As an admin, I want a protected management panel to oversee doctor accounts and platform statistics, so that I can manage the platform without direct database access.

#### Acceptance Criteria

1. WHEN a non-`ADMIN` user attempts to access any admin route, THE System SHALL return HTTP 403.
2. THE System SHALL provide an admin page listing all doctors with controls to enable or disable each account.
3. WHEN an admin disables a doctor account, THE System SHALL prevent that doctor from accessing any protected doctor routes until re-enabled.
4. THE System SHALL provide an admin statistics page showing total patient count, total doctor count, and total AI conversation volume.
5. THE System SHALL provide an admin page to manage sponsored ad settings (`isSponsored`, `sponsorPriority`, `sponsorExpiresAt`) for any doctor.

---

### Requirement 11 — Sponsored Ads System

**User Story:** As an admin, I want to mark certain doctors as sponsored so that they appear at the top of triage and search results with a visible badge during their sponsorship period.

#### Acceptance Criteria

1. THE System SHALL add `isSponsored` (Boolean, default `false`), `sponsorPriority` (Int, default `0`), and `sponsorExpiresAt` (DateTime, nullable) fields to the `Doctor`/`Profile` model.
2. WHEN the triage or doctor-list query is executed, THE System SHALL sort results by `sponsorPriority` descending for doctors where `isSponsored = true` AND `sponsorExpiresAt` is either null or in the future.
3. WHEN `sponsorExpiresAt` is in the past, THE System SHALL treat the doctor as non-sponsored in all query sorting and badge logic without requiring a background job.
4. WHERE a sponsored doctor appears in any list view, THE System SHALL include a `"Sponsored"` or `"Featured"` badge.
5. THE System SHALL not require a payment gateway; admin manually sets sponsorship fields via the admin panel.
