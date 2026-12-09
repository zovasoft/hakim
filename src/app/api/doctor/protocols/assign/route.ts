import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { patientManagedBy } from '@/lib/patient-access'
import { evaluatePatientPriority } from '@/lib/clinical-triage'

const assignSchema = z.object({
  protocolId: z.string().min(1),
  patientIds: z.array(z.string()).optional(),
  matchSurgeryGroup: z.boolean().optional(),
})

interface ScheduleItem {
  dayOffset: number
  title: string
  category: 'MEDICATION' | 'DRESSING' | 'CHECKLIST' | 'VISIT'
  dueLabel?: string
}

function parseSchedule(raw: string): ScheduleItem[] {
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item) => item && typeof item.title === 'string' && item.title.trim())
      .map((item) => ({
        dayOffset: typeof item.dayOffset === 'number' ? item.dayOffset : 1,
        title: String(item.title).trim(),
        category:
          item.category === 'MEDICATION' ||
          item.category === 'DRESSING' ||
          item.category === 'CHECKLIST' ||
          item.category === 'VISIT'
            ? item.category
            : 'CHECKLIST',
        dueLabel: typeof item.dueLabel === 'string' ? item.dueLabel : undefined,
      }))
  } catch {
    return []
  }
}

// POST /api/doctor/protocols/assign — assigns a CareProtocol to patients & auto-generates CareTasks
export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    const authError = await requireRole(session, ['DOCTOR'])
    if (authError) return authError

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'بدنه JSON نامعتبر است' }, { status: 400 })
    }

    const parsed = assignSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'اطلاعات تخصیص پروتکل نامعتبر است' }, { status: 400 })
    }

    const protocol = await prisma.careProtocol.findUnique({
      where: { id: parsed.data.protocolId },
    })
    if (!protocol || protocol.doctorId !== session!.userId) {
      return NextResponse.json({ error: 'پروتکل یافت نشد' }, { status: 404 })
    }

    let targetPatients: Array<{ id: string; surgeryDate: Date | null }> = []

    if (parsed.data.matchSurgeryGroup) {
      const allDoctorPatients = await prisma.patient.findMany({
        where: patientManagedBy(session!.userId),
        select: { id: true, treatmentType: true, surgeryDate: true },
      })
      const needle = protocol.surgeryType.trim().toLowerCase()
      targetPatients = allDoctorPatients.filter((p) =>
        (p.treatmentType || '').toLowerCase().includes(needle),
      )
    } else if (parsed.data.patientIds && parsed.data.patientIds.length > 0) {
      targetPatients = await prisma.patient.findMany({
        where: {
          id: { in: parsed.data.patientIds },
          ...patientManagedBy(session!.userId),
        },
        select: { id: true, surgeryDate: true },
      })
    }

    if (targetPatients.length === 0) {
      return NextResponse.json({ error: 'بیمار مطابقی انتخاب نشده است' }, { status: 400 })
    }

    const scheduleItems = parseSchedule(protocol.scheduleJson)
    let tasksCreated = 0

    for (const patient of targetPatients) {
      const existingAssignment = await prisma.patientProtocol.findFirst({
        where: {
          patientId: patient.id,
          protocolId: protocol.id,
          status: 'ACTIVE',
        },
      })

      if (!existingAssignment) {
        await prisma.patientProtocol.create({
          data: {
            patientId: patient.id,
            protocolId: protocol.id,
            status: 'ACTIVE',
          },
        })
      }

      if (scheduleItems.length > 0) {
        const baseDate = patient.surgeryDate ? new Date(patient.surgeryDate) : new Date()
        const tasksData = scheduleItems.map((item) => {
          const due = new Date(baseDate.getTime() + item.dayOffset * 24 * 60 * 60 * 1000)
          return {
            patientId: patient.id,
            title: item.title,
            category: item.category,
            dueLabel: item.dueLabel || `روز ${item.dayOffset.toLocaleString('fa-IR')}`,
            dueDate: due,
          }
        })

        await prisma.careTask.createMany({ data: tasksData })
        tasksCreated += tasksData.length
      }

      await evaluatePatientPriority(patient.id).catch(() => {})
    }

    return NextResponse.json({
      ok: true,
      assignedCount: targetPatients.length,
      tasksCreated,
    })
  } catch (err) {
    console.error('[POST /api/doctor/protocols/assign]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در تخصیص پروتکل: ${reason}` }, { status: 500 })
  }
}
