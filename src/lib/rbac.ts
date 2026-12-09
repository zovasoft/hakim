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
 * Always checks the authoritative role in Profile (falling back to session.role)
 * so users who switch/complete role during onboarding are never blocked by a stale JWT.
 *
 * - Returns 401 when session is null or missing userId (not authenticated)
 * - Returns 403 when profile is missing, role is not in allowedRoles, or account is inactive
 */
export async function requireRole(session: Session, allowedRoles: Role[]): Promise<NextResponse | null> {
  if (!session?.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const profile = await prisma.profile.findUnique({
    where: { userId: session.userId },
    select: { role: true, isActive: true, onboardingCompleted: true },
  })

  if (!profile) {
    return NextResponse.json({ error: 'Forbidden: profile not found' }, { status: 403 })
  }

  const role = normalizeRole(profile.role) ?? normalizeRole(session.role)
  if (!role || !allowedRoles.includes(role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const isOnboardedDoctor = role === 'DOCTOR' && profile.onboardingCompleted
  if (!profile.isActive && !isOnboardedDoctor) {
    return NextResponse.json({ error: 'Forbidden: account is inactive' }, { status: 403 })
  }

  return null
}
