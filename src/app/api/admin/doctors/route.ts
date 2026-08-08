import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

// GET /api/admin/doctors — list all doctor profiles
export async function GET() {
  const session = await getSession()
  const authError = await requireRole(session, ['ADMIN'])
  if (authError) return authError

  try {
    const doctors = await prisma.profile.findMany({
      where: { role: 'DOCTOR' },
      select: {
        id: true,
        userId: true,
        firstName: true,
        lastName: true,
        specialization: true,
        department: true,
        isActive: true,
        isSponsored: true,
        sponsorPriority: true,
        sponsorExpiresAt: true,
        createdAt: true,
        user: { select: { username: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json(doctors)
  } catch (err) {
    console.error('[admin/doctors] GET error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
