import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { patientManagedBy } from '@/lib/patient-access'
import { createNotification } from '@/lib/notifications'

const reviewActionSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['LAB_TEST', 'DIET_PLAN', 'SURGERY_GUIDE', 'ALERT_DRAFT']),
  action: z.enum(['approve', 'reject']),
  editedText: z.string().optional(),
})

// GET /api/doctor/assistant/review-queue — unified pending review queue for the doctor
export async function GET() {
  try {
    const session = await getSession()
    const authError = await requireRole(session, ['DOCTOR'])
    if (authError) return authError

    const doctorFilter = patientManagedBy(session!.userId)

    const [labTests, dietPlans, surgeryGuides, urgentPatients] = await Promise.all([
      prisma.labTest.findMany({
        where: { status: 'PENDING_REVIEW', patient: doctorFilter },
        include: { patient: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.dietPlan.findMany({
        where: { status: 'PENDING_REVIEW', patient: doctorFilter },
        include: { patient: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.surgeryGuide.findMany({
        where: { status: 'PENDING_REVIEW', patient: doctorFilter },
        include: { patient: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.patient.findMany({
        where: {
          ...doctorFilter,
          priorityLevel: 'RED',
        },
        select: {
          id: true,
          fullName: true,
          priorityReason: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: 'desc' },
      }),
    ])

    const items = [
      ...labTests.map((t) => ({
        id: t.id,
        kind: 'LAB_TEST' as const,
        patientId: t.patient.id,
        patientName: t.patient.fullName,
        title: 'تحلیل هوشمند برگه آزمایش',
        content: t.editedAnalysis ?? t.aiAnalysis ?? 'بدون متن تحلیل',
        createdAt: t.createdAt,
      })),
      ...dietPlans.map((d) => ({
        id: d.id,
        kind: 'DIET_PLAN' as const,
        patientId: d.patient.id,
        patientName: d.patient.fullName,
        title: d.title || 'پیشنهاد برنامه تغذیه',
        content: d.data,
        createdAt: d.createdAt,
      })),
      ...surgeryGuides.map((g) => ({
        id: g.id,
        kind: 'SURGERY_GUIDE' as const,
        patientId: g.patient.id,
        patientName: g.patient.fullName,
        title: `راهنمای مراقبت جراحی (${g.surgeryType || 'عمومی'})`,
        content: `قبل از عمل: ${g.preOp}\nبعد از عمل: ${g.postOp}`,
        createdAt: g.createdAt,
      })),
      ...urgentPatients.map((p) => ({
        id: p.id,
        kind: 'ALERT_DRAFT' as const,
        patientId: p.id,
        patientName: p.fullName,
        title: 'پیشنهاد هشدار فوری تریاژ قرمز',
        content: p.priorityReason || 'وضعیت بیمار نیازمند بررسی فوری و ارسال دستور پیگیری است.',
        createdAt: p.updatedAt,
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    return NextResponse.json({ items })
  } catch (err) {
    console.error('[GET /api/doctor/assistant/review-queue]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در دریافت صف بررسی: ${reason}` }, { status: 500 })
  }
}

// PATCH /api/doctor/assistant/review-queue — approve, edit, or reject an item
export async function PATCH(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = reviewActionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid review action payload' }, { status: 400 })
  }

  const { id, kind, action, editedText } = parsed.data
  const doctorFilter = patientManagedBy(session!.userId)
  const nextStatus = action === 'approve' ? 'APPROVED' : 'REJECTED'

  if (kind === 'LAB_TEST') {
    const item = await prisma.labTest.findFirst({
      where: { id, patient: doctorFilter },
      include: { patient: { select: { userId: true } } },
    })
    if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    await prisma.labTest.update({
      where: { id },
      data: {
        status: nextStatus,
        editedAnalysis: action === 'approve' && editedText ? editedText : undefined,
        reviewedByDoctorId: session!.userId,
      },
    })

    if (item.patient.userId) {
      await createNotification({
        userId: item.patient.userId,
        title: action === 'approve' ? 'نتیجه آزمایش تأیید شد' : 'نتیجه آزمایش رد شد',
        message:
          action === 'approve'
            ? 'پزشک نتیجه آزمایش شما را بررسی و تأیید کرد.'
            : 'پزشک نتیجه آزمایش شما را بررسی کرد و نیاز به ارسال مجدد یا اصلاح دارد.',
        type: 'LAB_REVIEW',
      })
    }
  } else if (kind === 'DIET_PLAN') {
    const item = await prisma.dietPlan.findFirst({
      where: { id, patient: doctorFilter },
      include: { patient: { select: { userId: true } } },
    })
    if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    await prisma.dietPlan.update({
      where: { id },
      data: {
        status: nextStatus,
        data: action === 'approve' && editedText ? editedText : undefined,
        reviewedByDoctorId: session!.userId,
      },
    })

    if (item.patient.userId && action === 'approve') {
      await createNotification({
        userId: item.patient.userId,
        title: 'برنامه تغذیه تأیید شد',
        message: 'پزشک برنامه تغذیه پیشنهادی شما را تأیید و فعال کرد.',
        type: 'DIET_PLAN',
      })
    }
  } else if (kind === 'SURGERY_GUIDE') {
    const item = await prisma.surgeryGuide.findFirst({
      where: { id, patient: doctorFilter },
      include: { patient: { select: { userId: true } } },
    })
    if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    await prisma.surgeryGuide.update({
      where: { id },
      data: {
        status: nextStatus,
        reviewedByDoctorId: session!.userId,
      },
    })

    if (item.patient.userId && action === 'approve') {
      await createNotification({
        userId: item.patient.userId,
        title: 'راهنمای مراقبت جراحی تأیید شد',
        message: 'پزشک راهنمای مراقبت قبل و بعد از عمل شما را تأیید کرد.',
        type: 'SURGERY_GUIDE',
      })
    }
  } else if (kind === 'ALERT_DRAFT') {
    const patient = await prisma.patient.findFirst({
      where: { id, ...doctorFilter },
      select: { id: true, userId: true, priorityReason: true },
    })
    if (!patient) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    if (action === 'approve') {
      const msg =
        editedText?.trim() ||
        `پیگیری وضعیت فوری: ${patient.priorityReason || 'لطفاً در اسرع وقت با مطب تماس بگیرید.'}`

      await prisma.doctorNote.create({
        data: {
          patientId: patient.id,
          doctorId: session!.userId,
          content: msg,
          orderInstruction: msg,
          isAlertOrder: true,
        },
      })

      if (patient.userId) {
        await createNotification({
          userId: patient.userId,
          title: 'دستور فوری پزشک',
          message: msg,
          type: 'GENERAL',
        })
      }
    } else {
      await prisma.patient.update({
        where: { id: patient.id },
        data: { priorityLevel: 'GREEN', priorityReason: null },
      })
    }
  }

  return NextResponse.json({ ok: true })
}
