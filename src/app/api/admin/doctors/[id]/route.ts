import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { isRole } from '@/lib/roles'

// PUT /api/admin/doctors/[id] — toggle isActive for a doctor profile
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  const authError = await requireRole(session, ['ADMIN'])
  if (authError) return authError

  const { id } = await params

  try {
    const body = await request.json()

    if (typeof body.isActive !== 'boolean') {
      return NextResponse.json({ error: 'isActive (boolean) is required' }, { status: 400 })
    }

    const profile = await prisma.profile.findUnique({ where: { id } })
    if (!profile || !isRole(profile.role, 'DOCTOR')) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const updated = await prisma.profile.update({
      where: { id },
      data: { isActive: body.isActive },
      select: { id: true, isActive: true, firstName: true, lastName: true },
    })

    return NextResponse.json(updated)
  } catch (err) {
    console.error('[admin/doctors/[id]] PUT error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
