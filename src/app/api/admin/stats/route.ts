import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

// GET /api/admin/stats — returns total counts for patients, doctors, and chat sessions
export async function GET() {
  const session = await getSession()
  const authError = await requireRole(session, ['ADMIN'])
  if (authError) return authError

  try {
    const [patientCount, doctorCount, chatSessionCount] = await Promise.all([
      prisma.patient.count(),
      prisma.profile.count({ where: { role: 'DOCTOR' } }),
      prisma.chatSession.count(),
    ])

    return NextResponse.json({ patientCount, doctorCount, chatSessionCount })
  } catch (err) {
    console.error('[admin/stats] error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
