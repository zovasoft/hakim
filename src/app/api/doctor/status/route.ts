import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

const ALLOWED_STATUSES = ['AVAILABLE', 'IN_CLINIC', 'IN_SURGERY'] as const

const statusSchema = z.object({
  doctorLiveStatus: z.enum(ALLOWED_STATUSES),
})

// GET /api/doctor/status — returns the authenticated doctor's live status
export async function GET() {
  try {
    const session = await getSession()
    const authError = await requireRole(session, ['DOCTOR'])
    if (authError) return authError

    const profile = await prisma.profile.findUnique({
      where: { userId: session!.userId },
      select: { doctorLiveStatus: true },
    })

    if (!profile) {
      console.error('[GET /api/doctor/status] Profile not found for user:', session!.userId)
      return NextResponse.json({ error: 'پروفایل پزشک یافت نشد' }, { status: 404 })
    }

    return NextResponse.json({ doctorLiveStatus: profile.doctorLiveStatus })
  } catch (err) {
    console.error('[GET /api/doctor/status]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در دریافت وضعیت حضور: ${reason}` }, { status: 500 })
  }
}

// PATCH /api/doctor/status — updates the authenticated doctor's live status
export async function PATCH(request: NextRequest) {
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

    const parsed = statusSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'وضعیت باید یکی از مقادیر AVAILABLE، IN_CLINIC یا IN_SURGERY باشد' },
        { status: 400 },
      )
    }

    const updated = await prisma.profile.update({
      where: { userId: session!.userId },
      data: { doctorLiveStatus: parsed.data.doctorLiveStatus },
      select: { doctorLiveStatus: true },
    })

    return NextResponse.json({
      ok: true,
      doctorLiveStatus: updated.doctorLiveStatus,
    })
  } catch (err) {
    console.error('[PATCH /api/doctor/status]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در تغییر وضعیت حضور: ${reason}` }, { status: 500 })
  }
}
