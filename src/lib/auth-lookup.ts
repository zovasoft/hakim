import prisma from '@/lib/prisma'
import type { Profile, User } from '@prisma/client'

export function normalizeDigits(input: string): string {
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹'
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩'
  return input
    .split('')
    .map((ch) => {
      const pIdx = persianDigits.indexOf(ch)
      if (pIdx !== -1) return String(pIdx)
      const aIdx = arabicDigits.indexOf(ch)
      if (aIdx !== -1) return String(aIdx)
      return ch
    })
    .join('')
}

export interface FoundUserWithProfile {
  user: User
  profile: Profile | null
}

/**
 * Finds a user by username (case-insensitive), Profile.phone, or Profile.email (case-insensitive).
 */
export async function findUserByIdentifier(identifier: string): Promise<FoundUserWithProfile | null> {
  const trimmed = identifier.trim()
  if (!trimmed) return null

  const normalizedPhone = normalizeDigits(trimmed)

  // 1. Username (case-insensitive in SQLite)
  const userRows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM User WHERE LOWER(username) = LOWER(${trimmed}) LIMIT 1
  `
  if (userRows.length > 0) {
    const user = await prisma.user.findUnique({
      where: { id: userRows[0].id },
      include: { profile: true },
    })
    if (user) {
      return { user, profile: user.profile }
    }
  }

  // 2. Profile.phone
  const phoneProfile = await prisma.profile.findFirst({
    where: {
      OR: [{ phone: trimmed }, { phone: normalizedPhone }],
    },
    include: { user: true },
  })
  if (phoneProfile?.user) {
    return { user: phoneProfile.user, profile: phoneProfile }
  }

  // 3. Profile.email (case-insensitive in SQLite)
  const emailRows = await prisma.$queryRaw<{ userId: string }[]>`
    SELECT userId FROM Profile WHERE email IS NOT NULL AND LOWER(email) = LOWER(${trimmed}) LIMIT 1
  `
  if (emailRows.length > 0) {
    const user = await prisma.user.findUnique({
      where: { id: emailRows[0].userId },
      include: { profile: true },
    })
    if (user) {
      return { user, profile: user.profile }
    }
  }

  return null
}
