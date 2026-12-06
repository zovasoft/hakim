import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { getPatientForUser } from '@/lib/patient-access'

// POST /api/patients/connect
// Body: { doctorUserId: string }
//
// Links the requesting patient's record to a doctor via the PatientDoctor
// junction table (Phase 1 multi-doctor support). If the patient has no record
// yet, the doctor must first send them an invite link.
export async function POST(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT'])
  if (authError) return authError

  const body = await request.json()
  const doctorUserId = body?.doctorUserId

  if (!doctorUserId || typeof doctorUserId !== 'string') {
    return NextResponse.json({ error: 'doctorUserId is required' }, { status: 400 })
  }

  // Doctor must exist and be active
  const doctorProfile = await prisma.profile.findUnique({
    where: { userId: doctorUserId },
    select: { role: true, isActive: true },
  })
  if (!doctorProfile || doctorProfile.role !== 'DOCTOR' || !doctorProfile.isActive) {
    return NextResponse.json({ error: 'Doctor not found' }, { status: 404 })
  }

  // Patient must have an account-linked record (created via the doctor's invite)
  const patient = await getPatientForUser(session!.userId)
  if (!patient) {
    return NextResponse.json(
      { error: 'No patient record linked to this account. Ask your doctor for an invite link.' },
      { status: 409 },
    )
  }

  // Create the junction row (idempotent) and set primary doctor if empty
  await prisma.patientDoctor.upsert({
    where: { patientId_doctorId: { patientId: patient.id, doctorId: doctorUserId } },
    create: { patientId: patient.id, doctorId: doctorUserId },
    update: {},
  })

  if (!patient.doctorId) {
    await prisma.patient.update({
      where: { id: patient.id },
      data: { doctorId: doctorUserId },
    })
  }

  return NextResponse.json({ ok: true, connected: true, patientId: patient.id })
}
