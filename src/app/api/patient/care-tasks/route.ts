import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { getPatientForUser } from '@/lib/patient-access'

const patchTaskSchema = z.object({
  taskId: z.string().min(1),
  action: z.enum(['complete', 'uncomplete', 'snooze']),
  snoozeHours: z.number().int().min(1).max(72).optional(),
})

export async function PATCH(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT'])
  if (authError) return authError

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = patchTaskSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 })
  }

  const patient = await getPatientForUser(session!.userId)
  if (!patient) {
    return NextResponse.json({ error: 'Patient not found' }, { status: 404 })
  }

  const task = await prisma.careTask.findUnique({
    where: { id: parsed.data.taskId },
  })
  if (!task || task.patientId !== patient.id) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 })
  }

  const updateData =
    parsed.data.action === 'complete'
      ? { completed: true, snoozedUntil: null }
      : parsed.data.action === 'uncomplete'
        ? { completed: false }
        : {
            snoozedUntil: new Date(
              Date.now() + (parsed.data.snoozeHours ?? 4) * 60 * 60 * 1000,
            ),
          }

  const updated = await prisma.careTask.update({
    where: { id: task.id },
    data: updateData,
  })

  return NextResponse.json({ ok: true, task: updated })
}
