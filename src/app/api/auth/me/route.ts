import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { normalizeRole } from '@/lib/roles'

export async function GET() {
  try {
    const session = await getSession()

    if (!session) {
      return NextResponse.json({ user: null }, { status: 200 })
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId as string },
      select: {
        id: true,
        username: true,
        profile: {
          select: {
            role: true,
            firstName: true,
            lastName: true,
            onboardingCompleted: true,
          },
        },
      },
    })

    if (!user) {
      return NextResponse.json({ user: null }, { status: 200 })
    }

    return NextResponse.json(
      {
        user: {
          id: user.id,
          username: user.username,
          role: normalizeRole(user.profile?.role) ?? 'PATIENT',
          firstName: user.profile?.firstName ?? null,
          lastName: user.profile?.lastName ?? null,
          onboardingCompleted: user.profile?.onboardingCompleted ?? false,
        },
      },
      { status: 200 }
    )
  } catch {
    return NextResponse.json({ user: null }, { status: 200 })
  }
}
