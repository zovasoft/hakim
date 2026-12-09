import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { cookies } from 'next/headers'
import prisma from '@/lib/prisma'
import { encrypt, getSessionCookieOptions, getSessionDurationSeconds } from '@/lib/auth'
import { isRole } from '@/lib/roles'

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/

const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .regex(
        USERNAME_REGEX,
        'نام کاربری باید بین ۳ تا ۳۰ کاراکتر و فقط شامل حروف انگلیسی، اعداد، نقطه، خط تیره یا زیرخط باشد'
      ),
    password: z.string().min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد'),
    confirmPassword: z.string().min(1, 'تکرار رمز عبور الزامی است'),
    inviteToken: z.string().trim().optional(),
    referringDoctorId: z.string().trim().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'رمز عبور و تکرار آن یکسان نیستند',
    path: ['confirmPassword'],
  })

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = registerSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'اطلاعات ثبت‌نام نامعتبر است' },
        { status: 400 }
      )
    }

    const { username, password, inviteToken, referringDoctorId } = parsed.data

    // Check case-insensitive uniqueness
    const existingRows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM User WHERE LOWER(username) = LOWER(${username}) LIMIT 1
    `
    if (existingRows.length > 0) {
      return NextResponse.json(
        { error: 'این نام کاربری قبلاً انتخاب شده است' },
        { status: 400 }
      )
    }

    // Resolve referring doctor via inviteToken (or legacy referringDoctorId)
    let resolvedDoctorId: string | null = null
    if (inviteToken) {
      const doctorProfile = await prisma.profile.findUnique({
        where: { inviteToken },
      })
      if (doctorProfile && isRole(doctorProfile.role, 'DOCTOR')) {
        resolvedDoctorId = doctorProfile.userId
      }
    } else if (referringDoctorId) {
      const doctorProfile = await prisma.profile.findUnique({
        where: { userId: referringDoctorId },
      })
      if (doctorProfile && isRole(doctorProfile.role, 'DOCTOR')) {
        resolvedDoctorId = doctorProfile.userId
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const role = 'PATIENT'
    const maxAge = getSessionDurationSeconds(false)
    const expires = new Date(Date.now() + maxAge * 1000)

    const { user, session } = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username,
          password: hashedPassword,
        },
      })

      await tx.profile.create({
        data: {
          userId: user.id,
          role,
          language: 'fa',
          communicationTone: 'FRIENDLY',
          isActive: true,
          onboardingCompleted: false,
          ...(resolvedDoctorId ? { referralSource: 'DOCTOR_INVITE' } : {}),
        },
      })

      if (resolvedDoctorId) {
        await tx.patient.create({
          data: {
            userId: user.id,
            doctorId: resolvedDoctorId,
            doctors: {
              create: { doctorId: resolvedDoctorId },
            },
            fullName: username,
            nationalId: '',
          },
        })
      }

      const session = await encrypt(
        { userId: user.id, username: user.username, role, expires },
        false
      )

      return { user, session }
    })

    const cookieStore = await cookies()
    cookieStore.set('session', session, {
      ...getSessionCookieOptions(false),
      expires,
    })

    return NextResponse.json({
      message: 'ثبت‌نام با موفقیت انجام شد',
      user: {
        id: user.id,
        username: user.username,
        role,
        firstName: null,
        lastName: null,
        onboardingCompleted: false,
      },
    })
  } catch (err) {
    console.error('[register]', err)
    const message = err instanceof Error ? err.message : 'خطایی در ثبت‌نام رخ داد'
    return NextResponse.json(
      { error: 'خطایی در ثبت‌نام رخ داد', details: message },
      { status: 500 }
    )
  }
}
