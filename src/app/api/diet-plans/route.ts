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
    const plans = await prisma.dietPlan.findMany({
      where: { patientId: ownPatient.id },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json(plans)
  }

  const where: any = {}
  if (patientId) {
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, ...patientManagedBy(session!.userId) },
    })
    if (!patient) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    where.patientId = patientId
  }

  const plans = await prisma.dietPlan.findMany({
    where,
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json(plans)
}

export async function POST(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const body = await request.json()

  if (!body.patientId || !(await isPatientDoctor(body.patientId, session!.userId))) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const plan = await prisma.dietPlan.create({
    data: {
      patientId: body.patientId,
      title: body.title,
      data: JSON.stringify(body.data),
      type: body.type || 'postOp',
    },
  })

  // Notify the patient + audit the creation
  const patient = await prisma.patient.findUnique({
    where: { id: body.patientId },
    select: { userId: true },
  })
  if (patient?.userId) {
    await createNotification({
      userId: patient.userId,
      title: 'برنامه رژیم غذایی جدید',
      message: body.title
        ? `پزشک شما برنامه رژیم غذایی «${body.title}» را برای شما تنظیم کرد.`
        : 'پزشک شما برنامه رژیم غذایی جدیدی برای شما تنظیم کرد.',
      type: 'DIET_PLAN',
    })
  }
  await logAudit({
    action: 'DIET_PLAN_CREATED',
    performedBy: session!.userId,
    patientId: body.patientId,
    details: { planId: plan.id, title: body.title ?? null },
  })

  return NextResponse.json(plan)
}
