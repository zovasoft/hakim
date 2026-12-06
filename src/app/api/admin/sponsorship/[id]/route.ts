import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { isRole } from '@/lib/roles'

/**
 * PUT /api/admin/sponsorship/[id]
 * Body: { isSponsored, sponsorPriority, sponsorExpiresAt }
 * Updates sponsorship fields on a doctor's Profile.
 * Protected: ADMIN only.
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  const authError = await requireRole(session, ['ADMIN'])
  if (authError) return authError

  const { id } = await params

  let body: {
    isSponsored?: boolean
    sponsorPriority?: number
    sponsorExpiresAt?: string | null
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { isSponsored, sponsorPriority, sponsorExpiresAt } = body

  // Validate types when provided
  if (isSponsored !== undefined && typeof isSponsored !== 'boolean') {
    return NextResponse.json({ error: 'isSponsored must be a boolean' }, { status: 400 })
  }
  if (sponsorPriority !== undefined && typeof sponsorPriority !== 'number') {
    return NextResponse.json({ error: 'sponsorPriority must be a number' }, { status: 400 })
  }

  // Ensure target profile exists and is a DOCTOR
  const existing = await prisma.profile.findUnique({
    where: { id },
    select: { id: true, role: true },
  })
  if (!existing || !isRole(existing.role, 'DOCTOR')) {
    return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 })
  }

  try {
    const updated = await prisma.profile.update({
      where: { id },
      data: {
        ...(isSponsored !== undefined && { isSponsored }),
        ...(sponsorPriority !== undefined && { sponsorPriority }),
        // null explicitly clears the expiry; undefined means no change
        ...(sponsorExpiresAt !== undefined && {
          sponsorExpiresAt: sponsorExpiresAt ? new Date(sponsorExpiresAt) : null,
        }),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        isSponsored: true,
        sponsorPriority: true,
        sponsorExpiresAt: true,
      },
    })

    return NextResponse.json(updated)
  } catch (err) {
    console.error('[admin/sponsorship] PUT error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
