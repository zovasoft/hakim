import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { getPatientForUser, isPatientDoctor, patientManagedBy } from '@/lib/patient-access'
import { createNotification } from '@/lib/notifications'
import { logAudit } from '@/lib/audit'

export async function GET(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR', 'PATIENT'])
  if (authError) return authError

  const { searchParams } = new URL(request.url)
  const patientId = searchParams.get('patientId')

  // PATIENT: self-service — always scoped to their own patient record
  if (session!.role === 'PATIENT') {
    const ownPatient = await getPatientForUser(session!.userId)
    if (!ownPatient) {
      return NextResponse.json(
        { error: 'No patient record linked to this account. Ask your doctor for an invite link.' },
        { status: 404 },
      )
    }
    if (patientId && patientId !== ownPatient.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    const guides = await prisma.surgeryGuide.findMany({
      where: { patientId: ownPatient.id },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json(guides)
  }

  if (!patientId) return NextResponse.json({ error: 'patientId required' }, { status: 400 })

  const patient = await prisma.patient.findFirst({
    where: { id: patientId, ...patientManagedBy(session!.userId) },
  })
  if (!patient) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const guides = await prisma.surgeryGuide.findMany({
    where: { patientId },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json(guides)
}

export async function POST(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const body = await request.json()

  if (!body.patientId || !(await isPatientDoctor(body.patientId, session!.userId))) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const guide = await prisma.surgeryGuide.create({
    data: {
      patientId: body.patientId,
      surgeryType: body.surgeryType,
      preOp: JSON.stringify(body.preOp || []),
      postOp: JSON.stringify(body.postOp || []),
    },
  })

  // Notify the patient + audit the creation
  const patient = await prisma.patient.findUnique({
    where: { id: body.patientId },
    select: { userId: true, fullName: true },
  })
  if (patient?.userId) {
    await createNotification({
      userId: patient.userId,
      title: 'راهنمای جدید عمل جراحی',
      message: `پزشک شما راهنمای عمل${body.surgeryType ? ` «${body.surgeryType}»` : ''} را برای شما آماده کرده است.`,
      type: 'SURGERY_GUIDE',
    })
  }
  await logAudit({
    action: 'SURGERY_GUIDE_CREATED',
    performedBy: session!.userId,
    patientId: body.patientId,
    details: { guideId: guide.id, surgeryType: body.surgeryType },
  })

  return NextResponse.json(guide)
}

export async function PUT(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const body = await request.json()

  const guide = await prisma.surgeryGuide.findUnique({ where: { id: body.id } })
  if (!guide || !(await isPatientDoctor(guide.patientId, session!.userId))) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const updated = await prisma.surgeryGuide.update({
    where: { id: body.id },
    data: {
      surgeryType: body.surgeryType,
      preOp: body.preOp ? JSON.stringify(body.preOp) : undefined,
      postOp: body.postOp ? JSON.stringify(body.postOp) : undefined,
    },
  })

  // Audit the update; notify the patient when the plan changed
  await logAudit({
    action: 'SURGERY_GUIDE_UPDATED',
    performedBy: session!.userId,
    patientId: guide.patientId,
    details: { guideId: updated.id, surgeryType: updated.surgeryType },
  })
  const patient = await prisma.patient.findUnique({
    where: { id: guide.patientId },
    select: { userId: true },
  })
  if (patient?.userId) {
    await createNotification({
      userId: patient.userId,
      title: 'راهنمای عمل به‌روزرسانی شد',
      message: `پزشک شما راهنمای عمل${updated.surgeryType ? ` «${updated.surgeryType}»` : ''} را به‌روزرسانی کرد.`,
      type: 'SURGERY_GUIDE',
    })
  }

  return NextResponse.json(updated)
}
