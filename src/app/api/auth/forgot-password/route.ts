import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { findUserByIdentifier } from '@/lib/auth-lookup'
import { createAndSendOtp } from '@/lib/otp-service'

const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(1, 'نام کاربری، ایمیل یا شماره موبایل الزامی است'),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = forgotPasswordSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'شناسه کاربری نامعتبر است' },
        { status: 400 }
      )
    }

    const found = await findUserByIdentifier(parsed.data.identifier)
    if (!found) {
      return NextResponse.json(
        { error: 'حساب کاربری با این مشخصات یافت نشد' },
        { status: 404 }
      )
    }

    const result = await createAndSendOtp(found.user.username)
    return NextResponse.json(result)
  } catch (error) {
    console.error('Forgot password error:', error)
    return NextResponse.json(
      { error: 'خطایی در ارسال کد تایید رخ داد' },
      { status: 500 }
    )
  }
}
