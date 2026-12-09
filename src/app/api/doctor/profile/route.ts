import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

const updateProfileSchema = z.object({
  firstName: z.string().trim().max(100).optional(),
  lastName: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  specialization: z.string().trim().max(150).optional(),
  department: z.string().trim().max(150).optional(),
  medicalCouncilId: z.string().trim().max(60).optional(),
  bio: z.string().trim().max(1500).optional(),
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
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
  }

  return NextResponse.json({
    profile: {
      ...profile,
      workingLanguages: parseLanguages(profile.workingLanguages),
      alertPreferences: parseAlertPrefs(profile.alertPreferences),
    },
    locations,
  })
}

async function handleUpdate(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = updateProfileSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid profile payload' }, { status: 400 })
  }

  const d = parsed.data
  const updated = await prisma.profile.update({
    where: { userId: session!.userId },
    data: {
      ...(d.firstName !== undefined ? { firstName: d.firstName } : {}),
      ...(d.lastName !== undefined ? { lastName: d.lastName } : {}),
      ...(d.phone !== undefined ? { phone: d.phone } : {}),
      ...(d.specialization !== undefined ? { specialization: d.specialization } : {}),
      ...(d.department !== undefined ? { department: d.department } : {}),
      ...(d.medicalCouncilId !== undefined ? { medicalCouncilId: d.medicalCouncilId } : {}),
      ...(d.bio !== undefined ? { bio: d.bio } : {}),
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
}

export async function PUT(request: NextRequest) {
  return handleUpdate(request)
}

export async function PATCH(request: NextRequest) {
  return handleUpdate(request)
}
