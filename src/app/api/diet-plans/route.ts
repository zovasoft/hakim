import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

export async function GET(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const { searchParams } = new URL(request.url)
  const patientId = searchParams.get('patientId')

  const where: any = {}
  if (patientId) {
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, doctorId: session!.userId },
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
  const plan = await prisma.dietPlan.create({
    data: {
      patientId: body.patientId,
      title: body.title,
      data: JSON.stringify(body.data),
      type: body.type || 'postOp',
    },
  })
  return NextResponse.json(plan)
}
