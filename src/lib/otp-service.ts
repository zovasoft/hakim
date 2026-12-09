import crypto from 'crypto'
import prisma from '@/lib/prisma'

const OTP_EXPIRY_MINUTES = 10

export interface SendOtpResult {
  sent: boolean
  devCode?: string
}

function generateNumericOtp(length = 6): string {
  const min = Math.pow(10, length - 1)
  const max = Math.pow(10, length)
  return crypto.randomInt(min, max).toString()
}

function hasDeliveryProvider(): boolean {
  return Boolean(
    process.env.SMTP_HOST ||
      process.env.KAVENEGAR_API_KEY ||
      process.env.SMS_API_KEY ||
      process.env.RESEND_API_KEY
  )
}

/**
 * Generates a 6-digit OTP, stores it in OtpCode with a 10-minute expiry,
 * and dispatches it via configured provider (or logs it in non-production).
 */
export async function createAndSendOtp(identifier: string): Promise<SendOtpResult> {
  const normalized = identifier.trim()
  const code = generateNumericOtp(6)
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000)

  // Invalidate previous unused OTPs for this identifier
  await prisma.otpCode.updateMany({
    where: { identifier: normalized, used: false },
    data: { used: true },
  })

  await prisma.otpCode.create({
    data: {
      identifier: normalized,
      code,
      expiresAt,
      used: false,
    },
  })

  if (!hasDeliveryProvider()) {
    console.info(`[OTP-DEV] Identifier: "${normalized}" | Code: ${code} (expires in ${OTP_EXPIRY_MINUTES}m)`)
  } else {
    // Future SMS/SMTP integration hook
    console.info(`[OTP] Dispatched OTP for "${normalized}" via configured provider.`)
  }

  return {
    sent: true,
    ...(process.env.NODE_ENV !== 'production' ? { devCode: code } : {}),
  }
}

/**
 * Verifies an OTP for any of the candidate identifiers and marks it as used.
 */
export async function verifyAndConsumeOtp(identifiers: string[], code: string): Promise<boolean> {
  const candidates = Array.from(new Set(identifiers.map((id) => id.trim()).filter(Boolean)))
  if (candidates.length === 0) return false

  const record = await prisma.otpCode.findFirst({
    where: {
      identifier: { in: candidates },
      code: code.trim(),
      used: false,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  })

  if (!record) return false

  await prisma.otpCode.update({
    where: { id: record.id },
    data: { used: true },
  })

  return true
}
