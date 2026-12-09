import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { cookies } from 'next/headers'
import { encrypt, getSessionCookieOptions, getSessionDurationSeconds } from '@/lib/auth'
import { findUserByIdentifier } from '@/lib/auth-lookup'
import { normalizeRole } from '@/lib/roles'

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'شناسه کاربری الزامی است').optional(),
  username: z.string().trim().min(1).optional(),
  password: z.string().min(1, 'رمز عبور الزامی است'),
  rememberMe: z.boolean().optional().default(false),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = loginSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'اطلاعات ورود نامعتبر است' },
        { status: 400 }
      )
    }

    const identifier = parsed.data.identifier || parsed.data.username
    if (!identifier) {
      return NextResponse.json(
        { error: 'نام کاربری، ایمیل یا شماره موبایل الزامی است' },
        { status: 400 }
      )
    }

    const found = await findUserByIdentifier(identifier)
    if (!found) {
      return NextResponse.json(
        { error: 'نام کاربری یا رمز عبور اشتباه است' },
        { status: 401 }
      )
    }

    const passwordMatch = await bcrypt.compare(parsed.data.password, found.user.password)
    if (!passwordMatch) {
      return NextResponse.json(
        { error: 'نام کاربری یا رمز عبور اشتباه است' },
        { status: 401 }
      )
    }

    const { user, profile } = found
    const role = normalizeRole(profile?.role) ?? 'PATIENT'
    const rememberMe = Boolean(parsed.data.rememberMe)
    const maxAge = getSessionDurationSeconds(rememberMe)
    const expires = new Date(Date.now() + maxAge * 1000)

    const session = await encrypt(
      { userId: user.id, username: user.username, role, expires },
      rememberMe
    )

    const cookieStore = await cookies()
    cookieStore.set('session', session, {
      ...getSessionCookieOptions(rememberMe),
      expires,
    })

    return NextResponse.json({
      message: 'ورود با موفقیت انجام شد',
      user: {
        id: user.id,
        username: user.username,
        role,
        firstName: profile?.firstName ?? null,
        lastName: profile?.lastName ?? null,
        onboardingCompleted: profile?.onboardingCompleted ?? false,
      },
    })
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'خطایی در ورود رخ داد' },
      { status: 500 }
    )
  }
}
