import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { patientManagedBy } from '@/lib/patient-access'

const protocolSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, 'عنوان پروتکل الزامی است').max(200),
  surgeryType: z.string().trim().min(1, 'نوع جراحی یا درمان الزامی است').max(150),
  description: z.string().trim().max(1000).nullable().optional(),
  scheduleJson: z.string().min(2),
  alertRulesJson: z.string().min(2),
})

// GET /api/doctor/protocols — returns doctor's protocols + doctor's patients for quick assignment
export async function GET() {
  try {
    const session = await getSession()
    const authError = await requireRole(session, ['DOCTOR'])
    if (authError) return authError

    const [protocols, patients] = await Promise.all([
      prisma.careProtocol.findMany({
        where: { doctorId: session!.userId },
        orderBy: { updatedAt: 'desc' },
        include: {
          _count: {
            select: { assignments: true },
          },
        },
      }),
      prisma.patient.findMany({
        where: patientManagedBy(session!.userId),
        orderBy: { fullName: 'asc' },
        select: {
          id: true,
          fullName: true,
          treatmentType: true,
          surgeryDate: true,
          priorityLevel: true,
        },
      }),
    ])

    return NextResponse.json({ protocols, patients })
  } catch (err) {
    console.error('[GET /api/doctor/protocols]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در دریافت پروتکل‌ها: ${reason}` }, { status: 500 })
  }
}

// POST /api/doctor/protocols — creates a new CareProtocol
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

    const parsed = protocolSchema.safeParse(body)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'اطلاعات پروتکل نامعتبر است'
      console.error('[POST /api/doctor/protocols] Validation error:', parsed.error.issues)
      return NextResponse.json({ error: msg }, { status: 400 })
    }

    const created = await prisma.careProtocol.create({
      data: {
        doctorId: session!.userId,
        title: parsed.data.title,
        surgeryType: parsed.data.surgeryType,
        description: parsed.data.description?.trim() || null,
        scheduleJson: parsed.data.scheduleJson,
        alertRulesJson: parsed.data.alertRulesJson,
      },
    })

    return NextResponse.json(created, { status: 201 })
  } catch (err) {
    console.error('[POST /api/doctor/protocols]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در ذخیره پروتکل: ${reason}` }, { status: 500 })
  }
}

// PUT /api/doctor/protocols — updates an existing CareProtocol owned by the doctor
export async function PUT(request: NextRequest) {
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

    const parsed = protocolSchema.safeParse(body)
    if (!parsed.success || !parsed.data.id) {
      return NextResponse.json(
        { error: 'شناسه و اطلاعات معتبر پروتکل الزامی است' },
        { status: 400 },
      )
    }

    const existing = await prisma.careProtocol.findUnique({
      where: { id: parsed.data.id },
      select: { doctorId: true },
    })
    if (!existing || existing.doctorId !== session!.userId) {
      return NextResponse.json({ error: 'پروتکل یافت نشد' }, { status: 404 })
    }

    const updated = await prisma.careProtocol.update({
      where: { id: parsed.data.id },
      data: {
        title: parsed.data.title,
        surgeryType: parsed.data.surgeryType,
        description: parsed.data.description?.trim() || null,
        scheduleJson: parsed.data.scheduleJson,
        alertRulesJson: parsed.data.alertRulesJson,
      },
    })

    return NextResponse.json(updated)
  } catch (err) {
    console.error('[PUT /api/doctor/protocols]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در به‌روزرسانی پروتکل: ${reason}` }, { status: 500 })
  }
}

// DELETE /api/doctor/protocols?id=... — deletes a CareProtocol owned by the doctor
export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession()
    const authError = await requireRole(session, ['DOCTOR'])
    if (authError) return authError

    const id = new URL(request.url).searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'شناسه پروتکل الزامی است' }, { status: 400 })
    }

    await prisma.careProtocol.deleteMany({
      where: { id, doctorId: session!.userId },
    })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[DELETE /api/doctor/protocols]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در حذف پروتکل: ${reason}` }, { status: 500 })
  }
}
