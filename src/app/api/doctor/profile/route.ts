import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

const updateProfileSchema = z.object({
  firstName: z.string().trim().max(100).nullable().optional(),
  lastName: z.string().trim().max(100).nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  specialization: z.string().trim().max(150).nullable().optional(),
  department: z.string().trim().max(150).nullable().optional(),
  medicalCouncilId: z.string().trim().max(60).nullable().optional(),
  bio: z.string().trim().max(1500).nullable().optional(),
  workingLanguages: z.array(z.enum(['fa', 'ar', 'en'])).optional(),
  alertPreferences: z
    .object({
      urgentRedInApp: z.boolean().optional(),
      urgentRedSms: z.boolean().optional(),
      dailySummaryEnabled: z.boolean().optional(),
      dailySummaryTime: z.string().trim().max(20).optional(),
    })
    .optional(),
})

function parseLanguages(raw: string | null | undefined): string[] {
  if (!raw) return ['fa']
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed.map((s) => String(s))
  } catch {
    // fallback
  }
  return ['fa']
}

function parseAlertPrefs(raw: string | null | undefined) {
  const defaults = {
    urgentRedInApp: true,
    urgentRedSms: true,
    dailySummaryEnabled: true,
    dailySummaryTime: '20:00',
  }
  if (!raw) return defaults
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') {
      return {
        urgentRedInApp:
          typeof parsed.urgentRedInApp === 'boolean' ? parsed.urgentRedInApp : true,
        urgentRedSms:
          typeof parsed.urgentRedSms === 'boolean' ? parsed.urgentRedSms : true,
        dailySummaryEnabled:
          typeof parsed.dailySummaryEnabled === 'boolean' ? parsed.dailySummaryEnabled : true,
        dailySummaryTime:
          typeof parsed.dailySummaryTime === 'string' ? parsed.dailySummaryTime : '20:00',
      }
    }
  } catch {
    // fallback
  }
  return defaults
}

export async function GET() {
  try {
    const session = await getSession()
    const authError = await requireRole(session, ['DOCTOR'])
    if (authError) return authError

    const [profile, locations] = await Promise.all([
      prisma.profile.findUnique({
        where: { userId: session!.userId },
        select: {
          firstName: true,
          lastName: true,
          phone: true,
          specialization: true,
          department: true,
          medicalCouncilId: true,
          bio: true,
          workingLanguages: true,
          alertPreferences: true,
          doctorLiveStatus: true,
          inviteToken: true,
        },
      }),
      prisma.doctorLocation.findMany({
        where: { doctorId: session!.userId },
        orderBy: { createdAt: 'asc' },
      }),
    ])

    if (!profile) {
      console.error('[GET /api/doctor/profile] Profile not found for user:', session!.userId)
      return NextResponse.json({ error: 'پروفایل پزشک یافت نشد' }, { status: 404 })
    }

    return NextResponse.json({
      profile: {
        ...profile,
        workingLanguages: parseLanguages(profile.workingLanguages),
        alertPreferences: parseAlertPrefs(profile.alertPreferences),
      },
      locations,
    })
  } catch (err) {
    console.error('[GET /api/doctor/profile]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در بارگذاری پروفایل: ${reason}` }, { status: 500 })
  }
}

async function handleUpdate(request: NextRequest, method: 'PUT' | 'PATCH') {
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

    const parsed = updateProfileSchema.safeParse(body)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'اطلاعات پروفایل نامعتبر است'
      console.error(`[${method} /api/doctor/profile] Validation error:`, parsed.error.issues)
      return NextResponse.json({ error: msg }, { status: 400 })
    }

    const d = parsed.data
    const normalizeOpt = (v: string | null | undefined) =>
      v === undefined ? undefined : v && v.trim() ? v.trim() : null

    const updated = await prisma.profile.update({
      where: { userId: session!.userId },
      data: {
        ...(d.firstName !== undefined ? { firstName: normalizeOpt(d.firstName) } : {}),
        ...(d.lastName !== undefined ? { lastName: normalizeOpt(d.lastName) } : {}),
        ...(d.phone !== undefined ? { phone: normalizeOpt(d.phone) } : {}),
        ...(d.specialization !== undefined
          ? { specialization: normalizeOpt(d.specialization) }
          : {}),
        ...(d.department !== undefined ? { department: normalizeOpt(d.department) } : {}),
        ...(d.medicalCouncilId !== undefined
          ? { medicalCouncilId: normalizeOpt(d.medicalCouncilId) }
          : {}),
        ...(d.bio !== undefined ? { bio: normalizeOpt(d.bio) } : {}),
        ...(d.workingLanguages !== undefined
          ? { workingLanguages: JSON.stringify(d.workingLanguages) }
          : {}),
        ...(d.alertPreferences !== undefined
          ? { alertPreferences: JSON.stringify(d.alertPreferences) }
          : {}),
      },
      select: {
        firstName: true,
        lastName: true,
        phone: true,
        specialization: true,
        department: true,
        medicalCouncilId: true,
        bio: true,
        workingLanguages: true,
        alertPreferences: true,
      },
    })

    return NextResponse.json({
      ok: true,
      profile: {
        ...updated,
        workingLanguages: parseLanguages(updated.workingLanguages),
        alertPreferences: parseAlertPrefs(updated.alertPreferences),
      },
    })
  } catch (err) {
    console.error(`[${method} /api/doctor/profile]`, err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در ذخیره پروفایل: ${reason}` }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  return handleUpdate(request, 'PUT')
}

export async function PATCH(request: NextRequest) {
  return handleUpdate(request, 'PATCH')
}
