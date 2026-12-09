import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { findUserByIdentifier } from '@/lib/auth-lookup'
import { verifyAndConsumeOtp } from '@/lib/otp-service'

const resetPasswordSchema = z
  .object({
    identifier: z.string().trim().min(1, 'شناسه کاربری الزامی است'),
    code: z.string().trim().regex(/^\d{6}$/, 'کد تایید باید ۶ رقم باشد'),
    newPassword: z.string().min(6, 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد'),
    confirmPassword: z.string().min(1, 'تکرار رمز عبور الزامی است'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'رمز عبور جدید و تکرار آن یکسان نیستند',
    path: ['confirmPassword'],
  })

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = resetPasswordSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'اطلاعات بازیابی نامعتبر است' },
        { status: 400 }
      )
    }

    const { identifier, code, newPassword } = parsed.data
    const found = await findUserByIdentifier(identifier)

    if (!found) {
      return NextResponse.json(
        { error: 'کد تایید نامعتبر یا منقضی شده است' },
        { status: 400 }
      )
    }

    const isValidOtp = await verifyAndConsumeOtp([found.user.username, identifier], code)
    if (!isValidOtp) {
      return NextResponse.json(
        { error: 'کد تایید نامعتبر یا منقضی شده است' },
        { status: 400 }
      )
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10)
    await prisma.user.update({
      where: { id: found.user.id },
      data: { password: hashedPassword },
    })

    return NextResponse.json({
      message: 'رمز عبور با موفقیت تغییر یافت',
    })
  } catch (error) {
    console.error('Reset password error:', error)
    return NextResponse.json(
      { error: 'خطایی در تغییر رمز عبور رخ داد' },
      { status: 500 }
    )
  }
}
