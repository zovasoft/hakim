import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { getPatientForUser, isPatientDoctor } from '@/lib/patient-access'

// GET /api/surgery-guides/[id] — single guide (own patient / managed patient)
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR', 'PATIENT'])
  if (authError) return authError

  const { id } = await params
  const guide = await prisma.surgeryGuide.findUnique({ where: { id } })
  if (!guide) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  if (session!.role === 'PATIENT') {
    const ownPatient = await getPatientForUser(session!.userId)
    if (!ownPatient || guide.patientId !== ownPatient.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
  } else {
    if (!(await isPatientDoctor(guide.patientId, session!.userId))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }
  }

  return NextResponse.json(guide)
}
