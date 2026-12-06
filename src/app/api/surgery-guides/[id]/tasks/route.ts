import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { getPatientForUser, isPatientDoctor } from '@/lib/patient-access'
import { logAudit } from '@/lib/audit'

type ChecklistItem = { id: string; text: string; completed: boolean }

// PATCH /api/surgery-guides/[id]/tasks — toggles a single checklist item
// (body: { phase: 'preOp' | 'postOp', itemId: string, completed: boolean })
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR', 'PATIENT'])
  if (authError) return authError

  const { id } = await params
  const body = await request.json()

  if (!body || (body.phase !== 'preOp' && body.phase !== 'postOp') || typeof body.itemId !== 'string') {
    return NextResponse.json({ error: 'phase and itemId are required' }, { status: 400 })
  }

  const guide = await prisma.surgeryGuide.findUnique({ where: { id } })
  if (!guide) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Access control: patients only on their own guide, doctors on managed patients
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

  const parse = (raw: string): ChecklistItem[] => {
    try {
      const arr = JSON.parse(raw)
      return Array.isArray(arr) ? arr : []
    } catch {
      return []
    }
  }

  const items = parse(guide[body.phase as 'preOp' | 'postOp'])
  const target = items.find((item) => item.id === body.itemId)
  if (!target) return NextResponse.json({ error: 'Item not found' }, { status: 404 })

  target.completed = body.completed === true

  const updated = await prisma.surgeryGuide.update({
    where: { id },
    data: { [body.phase]: JSON.stringify(items) },
  })

  await logAudit({
    action: 'TASK_TOGGLED',
    performedBy: session!.userId,
    patientId: guide.patientId,
    details: {
      guideId: id,
      phase: body.phase,
      itemId: body.itemId,
      completed: target.completed,
    },
  })

  return NextResponse.json({
    id: updated.id,
    phase: body.phase,
    itemId: body.itemId,
    completed: target.completed,
  })
}
