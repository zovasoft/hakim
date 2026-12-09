import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export async function GET() {
  try {
    const doctors = await prisma.profile.findMany({
      where: {
        role: 'DOCTOR',
        isActive: true,
      },
      select: {
        userId: true,
        firstName: true,
        lastName: true,
        specialization: true,
        clinicalFocus: true,
        inviteToken: true,
      },
      orderBy: [{ isSponsored: 'desc' }, { sponsorPriority: 'desc' }, { createdAt: 'desc' }],
    })

    return NextResponse.json(
      doctors.map((doc) => ({
        id: doc.userId,
        firstName: doc.firstName || '',
        lastName: doc.lastName || '',
        fullName: [doc.firstName, doc.lastName].filter(Boolean).join(' ') || 'پزشک حکیم',
        specialization: doc.specialization || '',
        clinicalFocus: doc.clinicalFocus || '',
        inviteToken: doc.inviteToken || null,
      }))
    )
  } catch (error) {
    console.error('Public doctors fetch error:', error)
    return NextResponse.json({ error: 'خطا در دریافت لیست پزشکان' }, { status: 500 })
  }
}
