import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { isPatientDoctor } from '@/lib/patient-access'
import { evaluatePatientPriority } from '@/lib/clinical-triage'
import { createNotification } from '@/lib/notifications'

const patchClinicalSchema = z.object({
  clinicalStatus: z.enum(['ACTIVE', 'NEEDS_VISIT', 'COMPLETED']).optional(),
  note: z
    .object({
      content: z.string().trim().min(1).max(4000),
      orderInstruction: z.string().trim().max(1000).optional(),
      isAlertOrder: z.boolean().optional(),
      careTask: z
        .object({
          title: z.string().trim().min(1).max(300),
          category: z.enum(['MEDICATION', 'DRESSING', 'CHECKLIST', 'VISIT']),
          dueLabel: z.string().trim().max(100).optional(),
        })
        .optional(),
    })
    .optional(),
})

function parseSymptoms(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed.map((s) => String(s)).filter(Boolean)
  } catch {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return []
}

// GET /api/patients/[id]/clinical — full clinical record, timeline, trends, gallery, and AI/rule summary
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const { id } = await params
  const allowed = await isPatientDoctor(id, session!.userId)
  if (!allowed) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Mark unread check-ins as seen by the doctor in real time
  await prisma.dailyCheckIn.updateMany({
    where: { patientId: id, seenByDoctorAt: null },
    data: { seenByDoctorAt: new Date() },
  })

  const patient = await prisma.patient.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          profile: {
            select: {
              language: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      },
      dailyCheckIns: {
        orderBy: { createdAt: 'desc' },
        take: 60,
      },
      labTests: {
        orderBy: { createdAt: 'desc' },
        take: 30,
      },
      surgeryGuides: {
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
      dietPlans: {
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
      doctorNotes: {
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          doctor: {
            select: {
              profile: {
                select: { firstName: true, lastName: true },
              },
            },
          },
        },
      },
      careTasks: {
        orderBy: [{ completed: 'asc' }, { createdAt: 'desc' }],
        take: 50,
      },
      patientProtocols: {
        where: { status: 'ACTIVE' },
        include: {
          protocol: {
            select: { id: true, title: true, surgeryType: true },
          },
        },
      },
    },
  })

  if (!patient) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const latestCheckIn = patient.dailyCheckIns[0] ?? null
  const previousCheckIn = patient.dailyCheckIns[1] ?? null

  // Build 3-5 line automated clinical summary
  const summaryLines: string[] = []
  const statusLabel =
    patient.priorityLevel === 'RED'
      ? 'وضعیت قرمز (نیاز به بررسی فوری)'
      : patient.priorityLevel === 'YELLOW'
        ? 'وضعیت زرد (نیازمند توجه امروز)'
        : 'وضعیت سبز (پایدار)'

  summaryLines.push(
    `وضعیت فعلی: ${statusLabel}${patient.priorityReason ? ` — ${patient.priorityReason}` : ''}.`,
  )

  if (latestCheckIn && previousCheckIn) {
    const diffs: string[] = []
    if (latestCheckIn.painScore != null && previousCheckIn.painScore != null) {
      const d = latestCheckIn.painScore - previousCheckIn.painScore
      diffs.push(
        d > 0
          ? `افزایش درد (+${d} نمره)`
          : d < 0
            ? `کاهش درد (${d} نمره)`
            : 'شدت درد بدون تغییر',
      )
    }
    if (latestCheckIn.temperature != null && previousCheckIn.temperature != null) {
      const dt = Number((latestCheckIn.temperature - previousCheckIn.temperature).toFixed(1))
      diffs.push(
        dt > 0
          ? `افزایش دما (+${dt}°C)`
          : dt < 0
            ? `کاهش دما (${dt}°C)`
            : 'دمای بدن پایدار',
      )
    }
    summaryLines.push(
      `تغییر نسبت به ثبت قبلی: ${diffs.length > 0 ? diffs.join('، ') : 'تغییر محسوسی گزارش نشده است'}.`,
    )
  } else if (latestCheckIn) {
    summaryLines.push('تغییر نسبت به روز قبل: نخستین چک‌این بیمار ثبت شده است.')
  } else {
    summaryLines.push('تغییر نسبت به روز قبل: هنوز چک‌این روزانه‌ای توسط بیمار ثبت نشده است.')
  }

  const medsText = patient.currentMedications?.trim() || 'ثبت نشده'
  const allergyText =
    [patient.drugAllergies, patient.foodAllergies].filter(Boolean).join(' / ') || 'موردی ثبت نشده'
  summaryLines.push(`داروهای فعلی: ${medsText} | حساسیت‌ها: ${allergyText}.`)

  const pendingLabs = patient.labTests.filter((l) => l.status === 'PENDING_REVIEW').length
  const incompleteTasks = patient.careTasks.filter((t) => !t.completed).length
  const attentionParts: string[] = []
  if (pendingLabs > 0) attentionParts.push(`${pendingLabs} آزمایش در انتظار بررسی`)
  if (incompleteTasks > 0) attentionParts.push(`${incompleteTasks} وظیفه مراقبتی باز`)
  if (latestCheckIn && !latestCheckIn.medicationsTaken) {
    attentionParts.push('عدم مصرف داروی روزانه')
  }
  summaryLines.push(
    `موارد نیازمند توجه: ${attentionParts.length > 0 ? attentionParts.join('، ') : 'مورد فوری خارج از روال وجود ندارد'}.`,
  )

  // Build chronological trend data (oldest -> newest)
  const trendData = [...patient.dailyCheckIns]
    .reverse()
    .map((c) => {
      const d = new Date(c.createdAt)
      const symptomsList = parseSymptoms(c.symptoms)
      return {
        id: c.id,
        dateLabel: d.toLocaleDateString('fa-IR', { month: 'short', day: 'numeric' }),
        fullDate: d.toLocaleString('fa-IR'),
        painScore: c.painScore ?? 0,
        temperature: c.temperature ?? null,
        symptomCount: symptomsList.length,
      }
    })

  // Build side-by-side comparison gallery items (wound photos + lab sheets)
  const galleryItems = [
    ...patient.dailyCheckIns
      .filter((c) => Boolean(c.photoUrl))
      .map((c) => ({
        id: `checkin-${c.id}`,
        kind: 'WOUND_PHOTO' as const,
        title: c.photoCategory === 'WOUND' ? 'تصویر زخم / پانسمان' : 'تصویر ثبت‌شده بیمار',
        url: c.photoUrl!,
        fileType: 'image/jpeg',
        createdAt: c.createdAt,
        meta: c.notes || (c.painScore != null ? `درد: ${c.painScore} از ۱۰` : undefined),
      })),
    ...patient.labTests.map((l) => ({
      id: `lab-${l.id}`,
      kind: 'LAB_TEST' as const,
      title: `آزمایش (${l.status === 'APPROVED' ? 'تاییدشده' : l.status === 'REJECTED' ? 'ردشده' : 'در انتظار بررسی'})`,
      url: l.fileUrl,
      fileType: l.fileType,
      createdAt: l.createdAt,
      meta: l.editedAnalysis || l.aiAnalysis || undefined,
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  // Build unified Care Pathway Timeline
  const timeline = [
    ...patient.dailyCheckIns.map((c) => ({
      id: `tl-checkin-${c.id}`,
      type: 'CHECK_IN' as const,
      title: 'چک‌این روزانه بیمار',
      description: [
        c.painScore != null ? `درد: ${c.painScore}/10` : null,
        c.temperature != null ? `دما: ${c.temperature}°C` : null,
        c.medicationsTaken ? 'داروها مصرف شده' : 'عدم مصرف دارو',
        parseSymptoms(c.symptoms).length > 0
          ? `علائم: ${parseSymptoms(c.symptoms).join('، ')}`
          : null,
        c.notes || null,
      ]
        .filter(Boolean)
        .join(' • '),
      isUrgent: c.isUrgent,
      createdAt: c.createdAt,
    })),
    ...patient.labTests.map((l) => ({
      id: `tl-lab-${l.id}`,
      type: 'LAB_TEST' as const,
      title: 'آپلود برگه آزمایش',
      description: `وضعیت بررسی: ${l.status === 'APPROVED' ? 'تایید پزشک' : l.status === 'REJECTED' ? 'رد شده' : 'در انتظار بررسی'}`,
      isUrgent: l.status === 'PENDING_REVIEW',
      createdAt: l.createdAt,
    })),
    ...patient.doctorNotes.map((n) => ({
      id: `tl-note-${n.id}`,
      type: 'DOCTOR_NOTE' as const,
      title: n.isAlertOrder ? 'دستور فوری پزشک' : 'یادداشت پزشک',
      description: n.orderInstruction ? `${n.content} — دستور: ${n.orderInstruction}` : n.content,
      isUrgent: n.isAlertOrder,
      createdAt: n.createdAt,
    })),
    ...patient.careTasks.map((t) => ({
      id: `tl-task-${t.id}`,
      type: 'CARE_TASK' as const,
      title: `وظیفه مراقبتی: ${t.title}`,
      description: `${t.completed ? 'انجام شده' : 'در انتظار انجام'}${t.dueLabel ? ` • ${t.dueLabel}` : ''}`,
      isUrgent: false,
      createdAt: t.createdAt,
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  return NextResponse.json({
    patient: {
      id: patient.id,
      fullName: patient.fullName,
      nationalId: patient.nationalId,
      birthDate: patient.birthDate,
      gender: patient.gender,
      phoneNumber: patient.phoneNumber,
      addressCity: patient.addressCity,
      treatmentType: patient.treatmentType,
      surgeryDate: patient.surgeryDate,
      surgeryDateLabel: patient.surgeryDateLabel,
      priorityLevel: patient.priorityLevel,
      priorityReason: patient.priorityReason,
      clinicalStatus: patient.clinicalStatus,
      isConnected: Boolean(patient.userId),
      patientLanguage: patient.user?.profile?.language ?? 'fa',
      currentMedications: patient.currentMedications,
      drugAllergies: patient.drugAllergies,
      foodAllergies: patient.foodAllergies,
      activeProtocols: patient.patientProtocols.map((pp) => ({
        id: pp.protocol.id,
        title: pp.protocol.title,
        surgeryType: pp.protocol.surgeryType,
      })),
    },
    clinicalSummary: {
      safetyBadge: 'خلاصه کمکی سیستم — تایید نهایی با پزشک',
      lines: summaryLines,
    },
    timeline,
    trendData,
    galleryItems,
    doctorNotes: patient.doctorNotes.map((n) => ({
      id: n.id,
      content: n.content,
      orderInstruction: n.orderInstruction,
      isAlertOrder: n.isAlertOrder,
      seenByPatientAt: n.seenByPatientAt,
      createdAt: n.createdAt,
      doctorName: [n.doctor.profile?.firstName, n.doctor.profile?.lastName]
        .filter(Boolean)
        .join(' ')
        .trim(),
    })),
    careTasks: patient.careTasks,
  })
}

// PATCH /api/patients/[id]/clinical — update clinicalStatus or add DoctorNote + optional CareTask
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const { id } = await params
  const allowed = await isPatientDoctor(id, session!.userId)
  if (!allowed) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = patchClinicalSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 })
  }

  const patient = await prisma.patient.findUnique({
    where: { id },
    select: { id: true, userId: true, fullName: true, clinicalStatus: true },
  })
  if (!patient) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  let updatedStatus = patient.clinicalStatus
  if (parsed.data.clinicalStatus) {
    const updated = await prisma.patient.update({
      where: { id },
      data: { clinicalStatus: parsed.data.clinicalStatus },
      select: { clinicalStatus: true },
    })
    updatedStatus = updated.clinicalStatus
  }

  let createdNote = null
  let createdTask = null

  if (parsed.data.note) {
    const { content, orderInstruction, isAlertOrder, careTask } = parsed.data.note
    createdNote = await prisma.doctorNote.create({
      data: {
        patientId: id,
        doctorId: session!.userId,
        content,
        orderInstruction: orderInstruction || null,
        isAlertOrder: Boolean(isAlertOrder),
      },
    })

    if (careTask) {
      createdTask = await prisma.careTask.create({
        data: {
          patientId: id,
          title: careTask.title,
          category: careTask.category,
          dueLabel: careTask.dueLabel || null,
        },
      })
    }

    if (patient.userId) {
      await createNotification({
        userId: patient.userId,
        title: isAlertOrder ? 'دستور فوری پزشک' : 'یادداشت جدید پزشک',
        message: orderInstruction || content,
        type: 'GENERAL',
      })
    }
  }

  await evaluatePatientPriority(id).catch(() => {})

  return NextResponse.json({
    ok: true,
    clinicalStatus: updatedStatus,
    note: createdNote,
    careTask: createdTask,
  })
}
