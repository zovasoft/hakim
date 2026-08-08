# Design Document — Hakim-AI Platform

## Overview

Hakim-AI is a Next.js 16 App Router health platform that connects patients and doctors through AI-assisted workflows. This document covers the architecture and component design for all four delivery phases:

- **Phase 0:** Critical bug fixes (session ownership, RBAC) and PostgreSQL migration
- **Phase 1:** Doctor invite QR/link and conversational onboarding
- **Phase 2:** Lab test upload → AI analysis → doctor review
- **Phase 3:** Triage system, screening questionnaire, admin panel, sponsored ads

The design is grounded in the existing codebase conventions: custom JWT cookies managed via `jose`, Prisma ORM, OpenRouter AI calls, and the existing role string stored on `Profile`. All AI calls reuse the existing `/api/chat` pattern with the `qwen/qwen3-vl-235b` model via OpenRouter.

---

## Architecture

```
src/
├── app/
│   ├── api/                         # All Route Handlers
│   │   ├── auth/                    # login, register, logout, me (existing)
│   │   ├── patients/                # CRUD for Patient records (existing, fix session.id → session.userId)
│   │   ├── profile/                 # Profile upsert (existing, fix session.id → session.userId)
│   │   ├── chat/                    # AI streaming endpoint (existing)
│   │   ├── chat-sessions/           # Chat session CRUD (existing, fix session.id)
│   │   ├── diet-plans/              # Diet plans (existing, add RBAC)
│   │   ├── surgery-guides/          # Surgery guides (existing, add RBAC)
│   │   ├── lab-tests/               # NEW — upload + AI analysis
│   │   ├── invite/[token]/          # NEW — resolve invite token → doctor
│   │   ├── triage/                  # NEW — symptom → specialty mapping
│   │   ├── screening/               # NEW — risk questionnaire + score
│   │   └── admin/                   # NEW — admin-only management endpoints
│   ├── join/[inviteToken]/          # NEW — patient invite landing page
│   ├── onboarding/                  # NEW — conversational onboarding routes
│   ├── doctor/
│   │   ├── page.tsx                 # existing dashboard (add QR section)
│   │   ├── patients/                # existing
│   │   ├── chat/                    # existing
│   │   ├── translator/              # existing
│   │   └── review/                  # NEW — pending AI suggestion review
│   ├── patient/                     # NEW — patient dashboard
│   │   ├── lab-tests/               # upload + results view
│   │   ├── triage/                  # symptom checker
│   │   └── screening/               # risk questionnaire
│   └── admin/                       # NEW — admin panel
│       ├── page.tsx                 # stats dashboard
│       ├── doctors/                 # doctor list + enable/disable
│       └── sponsorship/             # sponsored ads management
├── components/
│   ├── onboarding.tsx               # existing (keep, extend with AI extraction)
│   ├── conversational-onboarding.tsx # NEW — chat-bubble onboarding wrapper
│   ├── qr-invite.tsx                # NEW — QR code display + download
│   ├── lab-test-upload.tsx          # NEW — file upload component
│   └── triage-wizard.tsx            # NEW — triage step-by-step UI
└── lib/
    ├── auth.ts                      # existing (extend with requireRole)
    ├── rbac.ts                      # NEW — requireRole helper
    ├── triage-rules.ts              # NEW — static symptom→specialty map
    ├── invite-token.ts              # NEW — token generation helper
    └── screening-rules.ts           # NEW — risk scoring logic
```

---

## Components and Interfaces

### Phase 0 — Bug Fixes and RBAC

#### Session Shape
The existing JWT token stores `{ userId, username, expires }`. All routes must use `session.userId` (not `session.id`, which is always `undefined`).

```ts
// lib/rbac.ts
import { NextResponse } from 'next/server'

export type Role = 'PATIENT' | 'DOCTOR' | 'ADMIN'

export function requireRole(
  session: { userId: string; role?: string } | null,
  allowedRoles: Role[]
): NextResponse | null {
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!session.role || !allowedRoles.includes(session.role as Role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  return null // caller proceeds
}
```

The session currently does not embed `role`. The login and register routes must be updated to fetch the user's `Profile.role` and embed it in the JWT so `requireRole` can read it without an extra DB query per request.

Updated login flow:
1. Verify credentials.
2. Fetch `profile.role` for the user.
3. Embed `{ userId, username, role, expires }` in the JWT.
4. All subsequent route handlers call `requireRole(session, ['DOCTOR'])` before any business logic.

#### Affected Routes
| Route | Current Issue | Fix |
|---|---|---|
| `GET/POST /api/patients` | `session.id` used | → `session.userId` |
| `GET/PUT/DELETE /api/patients/[id]` | `session.id` used | → `session.userId` |
| `GET/PUT /api/profile` | `session.id` used | → `session.userId` |
| `GET/POST /api/chat-sessions` | `session.id` used | → `session.userId` |
| `GET/PUT/DELETE /api/chat-sessions/[id]` | `session.id` used | → `session.userId` |
| `GET/POST /api/diet-plans` | Missing role check | add `requireRole(session, ['DOCTOR'])` |
| `GET/POST/PUT /api/surgery-guides` | Missing role check | add `requireRole(session, ['DOCTOR'])` |

---

### Phase 1 — Invite and Conversational Onboarding

#### Invite Token Flow

```mermaid
sequenceDiagram
  Doctor->>Dashboard: Visit dashboard
  Dashboard->>API /api/profile: GET profile (includes inviteToken)
  Dashboard->>QrInvite component: Render QR with /join/{token}
  Patient->>Browser: Navigate to /join/{token}
  Browser->>API /api/invite/[token]: GET — resolve doctor
  Browser->>Onboarding UI: Render with referringDoctorId pre-set
  Patient->>API /api/auth/register: POST with referringDoctorId
  API->>DB: Create User + Profile with referringDoctorId on Patient record
```

`inviteToken` is stored on `Profile` (since `Doctor` is not a separate model; doctor users have a `Profile` with `role = 'DOCTOR'`). Token is generated using `crypto.randomUUID()` when the profile is first upserted with `role = 'DOCTOR'`.

New API route `GET /api/invite/[token]`:
- Looks up `Profile` where `inviteToken = token` and `role = 'DOCTOR'`.
- Returns `{ doctorId, doctorName }` (no auth required — this is a public route).
- Returns 404 if token is invalid.

The `/join/[inviteToken]` page fetches the doctor info and renders the conversational onboarding with `referringDoctorId` embedded.

#### QR Code Component
Use the `qrcode` npm package (pinned, e.g. `qrcode@1.5.4`) since it is not in the current deps. The `QrInvite` component:
- Renders the QR on a `<canvas>` element.
- Provides a "Download" button that converts canvas to PNG via `canvas.toDataURL()`.
- Provides a "Copy Link" button using `navigator.clipboard.writeText`.

#### Conversational Onboarding

The existing `Onboarding` component already implements a step-by-step wizard. The key change is to make free-text answers go through AI extraction for structured fields.

New `ConversationalOnboarding` wraps the existing flow:
- For steps where the user types free-text (name, specialization, workplace), the input is sent to `/api/chat` with a JSON-extraction system prompt.
- The response is parsed and mapped to the `OnboardingData` fields.
- The component uses the same visual design as the existing `Onboarding` (glassmorphism card, emerald palette).
- Font sizes for patient flow use `text-xl` (≥18px) minimum.
- Each step has a visible back button (already implemented in existing component).

Doctor onboarding additions:
- Add a "workplace name" step (clinic/hospital name) mapped to `Profile.department`.
- Ensure `inviteToken` is generated on profile save when `role = 'DOCTOR'`.

---

### Phase 2 — Lab Test Upload and Review

#### Data Flow

```mermaid
sequenceDiagram
  Patient->>LabTestUpload: Select image/PDF
  LabTestUpload->>API /api/lab-tests: POST (multipart or base64)
  API->>OpenRouter: Send image + extraction prompt
  OpenRouter-->>API: AI analysis text
  API->>DB: Save LabTest { status: PENDING_REVIEW, aiAnalysis }
  Doctor->>API /api/lab-tests?status=PENDING_REVIEW: GET
  Doctor->>ReviewPage: Edit + approve/reject
  ReviewPage->>API /api/lab-tests/[id]/review: PUT { action, editedText }
  API->>DB: Update status = APPROVED | REJECTED, reviewedByDoctorId
  Patient->>API /api/lab-tests?patientId=me: GET (only APPROVED)
```

#### New Model: `LabTest`

```prisma
model LabTest {
  id                String   @id @default(cuid())
  patientId         String
  patient           Patient  @relation(fields: [patientId], references: [id], onDelete: Cascade)
  fileUrl           String   // stored as base64 data URI or file path
  fileType          String   // "image" | "pdf"
  aiAnalysis        String?
  editedAnalysis    String?
  status            ReviewStatus @default(PENDING_REVIEW)
  reviewedByDoctorId String?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
}

enum ReviewStatus {
  PENDING_REVIEW
  APPROVED
  REJECTED
}
```

The `DietPlan` and `SurgeryGuide` models also gain `status ReviewStatus @default(APPROVED)` and `reviewedByDoctorId String?` fields (existing records default to `APPROVED` to preserve backward compatibility).

#### File Handling
- Files are uploaded as `multipart/form-data`.
- Images are stored as base64 data URIs in the `fileUrl` field (no separate file server needed for this phase).
- PDFs are converted to base64 and sent to the AI as an image (the vision model handles PDF pages).
- Max file size enforced at the API route level: 10 MB.

#### Doctor Review UI (`/doctor/review`)
- Lists all `LabTest` records with `status = PENDING_REVIEW` for the doctor's patients.
- Each item shows patient name, upload date, and a preview of the AI analysis.
- Clicking opens an edit modal with a `<textarea>` pre-filled with `aiAnalysis`.
- "Approve" sets `editedAnalysis` (if changed) and `status = APPROVED`.
- "Reject" sets `status = REJECTED`.

---

### Phase 3 — Triage, Screening, Admin, Sponsored Ads

#### Triage System

```ts
// lib/triage-rules.ts
export const TRIAGE_RULES: Record<string, string[]> = {
  cardiology: ['chest pain', 'palpitation', 'shortness of breath', 'hypertension'],
  neurology: ['headache', 'dizziness', 'numbness', 'seizure'],
  orthopedics: ['joint pain', 'back pain', 'fracture', 'swelling'],
  gastroenterology: ['abdominal pain', 'nausea', 'vomiting', 'diarrhea'],
  dermatology: ['rash', 'itching', 'skin lesion', 'acne'],
  // … more specialties
}

export function matchSpecialty(symptomTags: string[]): string {
  const scores: Record<string, number> = {}
  for (const tag of symptomTags) {
    for (const [specialty, tags] of Object.entries(TRIAGE_RULES)) {
      if (tags.includes(tag)) scores[specialty] = (scores[specialty] || 0) + 1
    }
  }
  return Object.entries(scores).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'general'
}
```

Triage API route `POST /api/triage`:
1. Accept `{ symptoms: string }` (free text).
2. Call OpenRouter with a prompt to normalize symptoms into tag array (JSON response).
3. Run `matchSpecialty(tags)`.
4. Query `Profile` where `role = 'DOCTOR'` and `specialization = specialty`, sorted by sponsorship priority.
5. Return `{ specialty, doctors: [...] }`.

#### Screening System

`POST /api/screening`:
- Accept questionnaire answers `{ age, familyHistory, lifestyle, conditions }`.
- Calculate a 0–100 risk score using `lib/screening-rules.ts` (pure logic, no AI needed).
- Save `ScreeningResult` to DB linked to the patient.
- Return `{ riskScore, warnings[] }`.

New model:
```prisma
model ScreeningResult {
  id        String   @id @default(cuid())
  patientId String
  patient   Patient  @relation(fields: [patientId], references: [id])
  riskScore Int
  warnings  String   // JSON array of strings
  createdAt DateTime @default(now())
}
```

#### Admin Panel

All admin routes are prefixed `/api/admin/` and protected by `requireRole(session, ['ADMIN'])`.

| Route | Purpose |
|---|---|
| `GET /api/admin/stats` | Total patients, doctors, chat sessions |
| `GET /api/admin/doctors` | List all doctors |
| `PUT /api/admin/doctors/[id]` | Enable/disable account (`isActive` flag) |
| `PUT /api/admin/sponsorship/[id]` | Set `isSponsored`, `sponsorPriority`, `sponsorExpiresAt` |

`Profile` gains an `isActive Boolean @default(true)` field. When `isActive = false`, `requireRole` returns 403 even with the correct role.

Admin UI (`/admin`) uses the same layout/component patterns as the doctor dashboard — sidebar nav, stat cards.

#### Sponsored Ads

Fields added to `Profile`:
```prisma
isSponsored      Boolean   @default(false)
sponsorPriority  Int       @default(0)
sponsorExpiresAt DateTime?
```

Query pattern used in triage and doctor-list endpoints:

```ts
const now = new Date()
const doctors = await prisma.profile.findMany({
  where: { role: 'DOCTOR', isActive: true, specialization: specialty },
  orderBy: [
    // sponsored and not expired → priority desc, then non-sponsored
  ],
})
// Post-query sort since Prisma doesn't support conditional orderBy:
doctors.sort((a, b) => {
  const aSponsored = a.isSponsored && (!a.sponsorExpiresAt || a.sponsorExpiresAt > now)
  const bSponsored = b.isSponsored && (!b.sponsorExpiresAt || b.sponsorExpiresAt > now)
  if (aSponsored && !bSponsored) return -1
  if (!aSponsored && bSponsored) return 1
  return b.sponsorPriority - a.sponsorPriority
})
```

---

## Data Models

### Updated `schema.prisma` Summary

```prisma
enum Role {
  PATIENT
  DOCTOR
  ADMIN
}

enum ReviewStatus {
  PENDING_REVIEW
  APPROVED
  REJECTED
}

model Profile {
  // ... existing fields ...
  role             Role      @default(PATIENT)   // changed from String
  inviteToken      String?   @unique             // new — doctor invite
  isActive         Boolean   @default(true)      // new — admin disable
  isSponsored      Boolean   @default(false)     // new — Phase 3
  sponsorPriority  Int       @default(0)         // new — Phase 3
  sponsorExpiresAt DateTime?                     // new — Phase 3
}

model DietPlan {
  // ... existing fields ...
  status             ReviewStatus @default(APPROVED)
  reviewedByDoctorId String?
}

model SurgeryGuide {
  // ... existing fields ...
  status             ReviewStatus @default(APPROVED)
  reviewedByDoctorId String?
}

model LabTest {                                  // new — Phase 2
  id                 String       @id @default(cuid())
  patientId          String
  patient            Patient      @relation(...)
  fileUrl            String
  fileType           String
  aiAnalysis         String?
  editedAnalysis     String?
  status             ReviewStatus @default(PENDING_REVIEW)
  reviewedByDoctorId String?
  createdAt          DateTime     @default(now())
  updatedAt          DateTime     @updatedAt
}

model ScreeningResult {                          // new — Phase 3
  id        String   @id @default(cuid())
  patientId String
  patient   Patient  @relation(...)
  riskScore Int
  warnings  String
  createdAt DateTime @default(now())
}
```

**Migration strategy:** One Prisma migration per phase, committed separately:
- `phase-0-postgresql-rbac`
- `phase-1-invite-token`
- `phase-2-lab-tests-review-status`
- `phase-3-triage-screening-admin-sponsorship`

---

## Error Handling

| Scenario | HTTP Status | Response |
|---|---|---|
| No session cookie | 401 | `{ error: 'Unauthorized' }` |
| Wrong role | 403 | `{ error: 'Forbidden' }` |
| Inactive account | 403 | `{ error: 'Forbidden' }` |
| Record not found or not owned | 404 | `{ error: 'Not found' }` |
| File too large (>10 MB) | 413 | `{ error: 'File too large' }` |
| Invalid invite token | 404 | `{ error: 'Invalid invite token' }` |
| AI upstream error | 502 | `{ error: 'AI service unavailable' }` |
| Validation error | 400 | `{ error: '<field> is required' }` |

All API routes follow the existing pattern: `try/catch` with `console.error` on unexpected errors and a 500 response.

---

## Testing Strategy

- **Unit tests** for `requireRole`, `matchSpecialty`, screening risk-score calculation, and invite token generation — using Vitest (to be configured since no test runner is present beyond `tests/sample.test.ts`).
- **Integration tests** for each new API route: verify auth enforcement (401/403), data ownership (404 on cross-user access), and happy-path responses.
- After each phase: run `npm run lint` and TypeScript compiler (`tsc --noEmit`) to confirm zero errors.
- No mocks — tests use a real test database (SQLite in test env, or a test PostgreSQL schema).
