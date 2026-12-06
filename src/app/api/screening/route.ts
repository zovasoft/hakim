import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { isRole } from '@/lib/roles'
import { getPatientForUser } from '@/lib/patient-access'
import prisma from '@/lib/prisma'
import { calculateRiskScore, type ScreeningAnswers } from '@/lib/screening-rules'

/**
 * POST /api/screening
 *
 * Accepts questionnaire answers, calculates a risk score, persists a
 * ScreeningResult linked to the Patient record, and returns the result.
 *
 * Body: { patientId: string } & ScreeningAnswers
 * Response: { id, riskScore, warnings, createdAt }
 */
export async function POST(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT', 'DOCTOR', 'ADMIN'])
  if (authError) return authError

  let body: { patientId?: string } & ScreeningAnswers
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { patientId, ...answers } = body

  if (!patientId || typeof patientId !== 'string') {
    return NextResponse.json({ error: 'patientId is required' }, { status: 400 })
  }

  // Patients can only run the screening on their own record
  if (isRole(session!.role, 'PATIENT')) {
    const ownPatient = await getPatientForUser(session!.userId)
    if (!ownPatient || patientId !== ownPatient.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
  }

  // Verify patient exists
  const patient = await prisma.patient.findUnique({ where: { id: patientId } })
  if (!patient) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  // Calculate risk score using pure rule-based logic (no AI)
  const { riskScore, warnings } = calculateRiskScore(answers)

  // Persist to DB — warnings stored as JSON string
  const result = await prisma.screeningResult.create({
    data: {
      patientId,
      riskScore,
      warnings: JSON.stringify(warnings),
    },
  })

  return NextResponse.json(
    {
      id: result.id,
      riskScore: result.riskScore,
      warnings,
      createdAt: result.createdAt,
    },
    { status: 201 },
  )
}
