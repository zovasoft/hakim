import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { isRole } from '@/lib/roles'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params

    const profile = await prisma.profile.findUnique({
      where: { inviteToken: token },
      include: { user: { select: { id: true } } },
    })

    if (!profile || !isRole(profile.role, 'DOCTOR')) {
      return NextResponse.json({ error: 'Invalid invite token' }, { status: 404 })
    }

    const doctorName = [profile.firstName, profile.lastName].filter(Boolean).join(' ') || profile.user.id

    return NextResponse.json({
      doctorId: profile.userId,
      doctorName,
    })
  } catch (error) {
    console.error('Invite token lookup error:', error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
