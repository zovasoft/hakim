import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { isRole } from '@/lib/roles'

const privacySchema = z.object({
  shareCheckIns: z.boolean().optional(),
  sharePhotos: z.boolean().optional(),
  shareLabs: z.boolean().optional(),
  shareChats: z.boolean().optional(),
  inviteToken: z.string().trim().min(1).optional(),
  inviteCode: z.string().trim().min(1).optional(),
})

async function ensurePatientRecord(userId: string) {
  const existing = await prisma.patient.findUnique({ where: { userId } })
  if (existing) return existing

  const profile = await prisma.profile.findUnique({ where: { userId } })
  const fullName =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(' ').trim() || 'بیمار'

  return prisma.patient.create({
    data: {
      userId,
      fullName,
      nationalId: '',
      gender: profile?.gender || 'male',
      phoneNumber: profile?.phone || null,
      addressCity: profile?.location || null,
    },
  })
}

// PATCH /api/patient/privacy — toggles sharing preferences and/or connects via doctor invite token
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

  const parsed = privacySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 })
  }

  const { shareCheckIns, sharePhotos, shareLabs, shareChats } = parsed.data
  const token = parsed.data.inviteToken ?? parsed.data.inviteCode

  let patient = await ensurePatientRecord(session!.userId)
  let connectedDoctor: {
    userId: string
    firstName: string | null
    lastName: string | null
    specialization: string | null
    doctorLiveStatus: string
  } | null = null

  if (token) {
    const doctorProfile = await prisma.profile.findUnique({
      where: { inviteToken: token },
      select: {
        userId: true,
        firstName: true,
        lastName: true,
        specialization: true,
        doctorLiveStatus: true,
        role: true,
        isActive: true,
      },
    })

    if (!doctorProfile || !isRole(doctorProfile.role, 'DOCTOR') || !doctorProfile.isActive) {
      return NextResponse.json({ error: 'کد دعوت پزشک معتبر نیست' }, { status: 404 })
    }

    await prisma.patientDoctor.upsert({
      where: {
        patientId_doctorId: {
          patientId: patient.id,
          doctorId: doctorProfile.userId,
        },
      },
      create: {
        patientId: patient.id,
        doctorId: doctorProfile.userId,
      },
      update: {},
    })

    if (!patient.doctorId) {
      patient = await prisma.patient.update({
        where: { id: patient.id },
        data: { doctorId: doctorProfile.userId },
      })
    }

    connectedDoctor = {
      userId: doctorProfile.userId,
      firstName: doctorProfile.firstName,
      lastName: doctorProfile.lastName,
      specialization: doctorProfile.specialization,
      doctorLiveStatus: doctorProfile.doctorLiveStatus,
    }
  }

  const updateData: {
    shareCheckIns?: boolean
    sharePhotos?: boolean
    shareLabs?: boolean
    shareChats?: boolean
  } = {}

  if (typeof shareCheckIns === 'boolean') updateData.shareCheckIns = shareCheckIns
  if (typeof sharePhotos === 'boolean') updateData.sharePhotos = sharePhotos
  if (typeof shareLabs === 'boolean') updateData.shareLabs = shareLabs
  if (typeof shareChats === 'boolean') updateData.shareChats = shareChats

  if (Object.keys(updateData).length > 0) {
    patient = await prisma.patient.update({
      where: { id: patient.id },
      data: updateData,
    })
  }

  return NextResponse.json({
    ok: true,
    patientId: patient.id,
    privacy: {
      shareCheckIns: patient.shareCheckIns,
      sharePhotos: patient.sharePhotos,
      shareLabs: patient.shareLabs,
      shareChats: patient.shareChats,
    },
    ...(connectedDoctor ? { connectedDoctor } : {}),
  })
}
