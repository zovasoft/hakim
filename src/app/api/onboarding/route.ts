import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import {
  encrypt,
  getSession,
  getSessionCookieOptions,
  getSessionDurationSeconds,
} from '@/lib/auth'
import { isRole } from '@/lib/roles'

const onboardingSchema = z.object({
  role: z.enum(['PATIENT', 'DOCTOR']),
  firstName: z.string().trim().min(1, 'نام الزامی است'),
  lastName: z.string().trim().min(1, 'نام خانوادگی الزامی است'),
  language: z.enum(['fa', 'ar', 'en']).default('fa'),
  communicationTone: z.enum(['FORMAL', 'FRIENDLY']).optional().default('FRIENDLY'),
  referralSource: z.string().trim().optional().nullable(),

  // Patient fields
  hasUpcomingOrRecentCare: z.boolean().optional().default(false),
  treatmentType: z.string().trim().optional().nullable(),
  surgeryDateLabel: z.string().trim().optional().nullable(),
  doctorId: z.string().trim().optional().nullable(),
  inviteToken: z.string().trim().optional().nullable(),
  unlinkedDoctorName: z.string().trim().optional().nullable(),
  initialSymptoms: z.string().trim().optional().nullable(),

  // Doctor fields
  specialization: z.string().trim().optional().nullable(),
  clinicalFocus: z.string().trim().optional().nullable(),
  workplaceType: z.string().trim().optional().nullable(),
  workplaceName: z.string().trim().optional().nullable(),
  primaryGoal: z.string().trim().optional().nullable(),
  reportingPreference: z.string().trim().optional().nullable(),
})

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session?.userId) {
      return NextResponse.json({ error: 'لطفاً ابتدا وارد حساب خود شوید' }, { status: 401 })
    }

    const body = await request.json()
    const parsed = onboardingSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'اطلاعات ارسال‌شده نامعتبر است' },
        { status: 400 }
      )
    }

    const data = parsed.data
    const userId = session.userId as string

    if (data.role === 'DOCTOR') {
      const existingProfile = await prisma.profile.findUnique({ where: { userId } })
      const inviteToken = existingProfile?.inviteToken || crypto.randomUUID()

      await prisma.profile.upsert({
        where: { userId },
        update: {
          role: 'DOCTOR',
          firstName: data.firstName,
          lastName: data.lastName,
          language: data.language,
          specialization: data.specialization || undefined,
          clinicalFocus: data.clinicalFocus || undefined,
          primaryGoal: data.primaryGoal || undefined,
          reportingPreference: data.reportingPreference || undefined,
          inviteToken,
          isActive: true,
          onboardingCompleted: true,
        },
        create: {
          userId,
          role: 'DOCTOR',
          firstName: data.firstName,
          lastName: data.lastName,
          language: data.language,
          specialization: data.specialization || undefined,
          clinicalFocus: data.clinicalFocus || undefined,
          primaryGoal: data.primaryGoal || undefined,
          reportingPreference: data.reportingPreference || undefined,
          inviteToken,
          isActive: true,
          onboardingCompleted: true,
        },
      })

      if (data.workplaceType || data.workplaceName) {
        const clinicName = data.workplaceName?.trim() || data.workplaceType?.trim() || 'مطب'
        const address = data.workplaceType?.trim() || 'ثبت‌شده در آشنایی اولیه'

        const existingLoc = await prisma.doctorLocation.findFirst({
          where: { doctorId: userId, clinicName },
        })

        if (!existingLoc) {
          await prisma.doctorLocation.create({
            data: {
              doctorId: userId,
              clinicName,
              address,
              isActive: true,
            },
          })
        }
      }

      const rememberMe = Boolean(session.rememberMe)
      const maxAge = getSessionDurationSeconds(rememberMe)
      const expires = new Date(Date.now() + maxAge * 1000)
      const refreshedToken = await encrypt(
        {
          userId,
          username: session.username,
          role: 'DOCTOR',
          expires,
        },
        rememberMe,
      )
      const cookieStore = await cookies()
      cookieStore.set('session', refreshedToken, {
        ...getSessionCookieOptions(rememberMe),
        expires,
      })

      return NextResponse.json({
        ok: true,
        role: 'DOCTOR',
        inviteToken,
      })
    }

    // PATIENT branch
    let resolvedDoctorId: string | null = null
    if (data.inviteToken) {
      const docProfile = await prisma.profile.findUnique({
        where: { inviteToken: data.inviteToken },
      })
      if (docProfile && isRole(docProfile.role, 'DOCTOR')) {
        resolvedDoctorId = docProfile.userId
      }
    }
    if (!resolvedDoctorId && data.doctorId) {
      const docProfile = await prisma.profile.findUnique({
        where: { userId: data.doctorId },
      })
      if (docProfile && isRole(docProfile.role, 'DOCTOR')) {
        resolvedDoctorId = docProfile.userId
      }
    }

    await prisma.profile.upsert({
      where: { userId },
      update: {
        role: 'PATIENT',
        firstName: data.firstName,
        lastName: data.lastName,
        language: data.language,
        communicationTone: data.communicationTone,
        referralSource: data.referralSource || undefined,
        onboardingCompleted: true,
      },
      create: {
        userId,
        role: 'PATIENT',
        firstName: data.firstName,
        lastName: data.lastName,
        language: data.language,
        communicationTone: data.communicationTone,
        referralSource: data.referralSource || undefined,
        onboardingCompleted: true,
      },
    })

    const fullName = `${data.firstName} ${data.lastName}`.trim()
    const patient = await prisma.patient.upsert({
      where: { userId },
      update: {
        fullName,
        hasUpcomingOrRecentCare: data.hasUpcomingOrRecentCare,
        treatmentType: data.hasUpcomingOrRecentCare ? data.treatmentType || null : null,
        surgeryDateLabel: data.hasUpcomingOrRecentCare ? data.surgeryDateLabel || null : null,
        initialSymptoms: data.hasUpcomingOrRecentCare ? data.initialSymptoms || null : null,
        unlinkedDoctorName: !resolvedDoctorId ? data.unlinkedDoctorName || null : null,
        ...(resolvedDoctorId ? { doctorId: resolvedDoctorId } : {}),
      },
      create: {
        userId,
        doctorId: resolvedDoctorId,
        fullName,
        nationalId: '',
        hasUpcomingOrRecentCare: data.hasUpcomingOrRecentCare,
        treatmentType: data.hasUpcomingOrRecentCare ? data.treatmentType || null : null,
        surgeryDateLabel: data.hasUpcomingOrRecentCare ? data.surgeryDateLabel || null : null,
        initialSymptoms: data.hasUpcomingOrRecentCare ? data.initialSymptoms || null : null,
        unlinkedDoctorName: !resolvedDoctorId ? data.unlinkedDoctorName || null : null,
      },
    })

    if (resolvedDoctorId) {
      await prisma.patientDoctor.upsert({
        where: {
          patientId_doctorId: {
            patientId: patient.id,
            doctorId: resolvedDoctorId,
          },
        },
        create: {
          patientId: patient.id,
          doctorId: resolvedDoctorId,
        },
        update: {},
      })
    }

    return NextResponse.json({
      ok: true,
      role: 'PATIENT',
      patientId: patient.id,
      linkedDoctorId: resolvedDoctorId,
    })
  } catch (error) {
    console.error('Onboarding save error:', error)
    return NextResponse.json({ error: 'خطا در ذخیره‌سازی اطلاعات آشنایی' }, { status: 500 })
  }
}
