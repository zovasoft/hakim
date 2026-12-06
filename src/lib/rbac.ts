import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { normalizeRole, type Role } from '@/lib/roles'

export type { Role } from '@/lib/roles'

export type Session = {
  userId: string
  username: string
  role?: string
  expires: string
} | null

/**
 * Verifies the session has one of the allowed roles and that the account is active.
 * Returns a NextResponse error if validation fails, or null if the caller may proceed.
 *
 * - Returns 401 when session is null (not authenticated)
 * - Returns 403 when the session role is not in allowedRoles
 * - Returns 403 when profile.isActive = false
 */
export async function requireRole(session: Session, allowedRoles: Role[]): Promise<NextResponse | null> {
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const role = normalizeRole(session.role)
  if (!role || !allowedRoles.includes(role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  // Check that the account is active
  const profile = await prisma.profile.findUnique({
    where: { userId: session.userId },
    select: { isActive: true },
  })
  if (!profile || !profile.isActive) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  return null
}
