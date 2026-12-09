import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

const ALLOWED_STATUSES = ['AVAILABLE', 'IN_CLINIC', 'IN_SURGERY'] as const

const statusSchema = z.object({
  doctorLiveStatus: z.enum(ALLOWED_STATUSES),
})

// GET /api/doctor/status — returns the authenticated doctor's live status
export async function GET() {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const profile = await prisma.profile.findUnique({
    where: { userId: session!.userId },
    select: { doctorLiveStatus: true },
  })

  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
  }

  return NextResponse.json({ doctorLiveStatus: profile.doctorLiveStatus })
}

// PATCH /api/doctor/status — updates the authenticated doctor's live status
export async function PATCH(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = statusSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'doctorLiveStatus must be AVAILABLE, IN_CLINIC, or IN_SURGERY' },
      { status: 400 },
    )
  }

  const updated = await prisma.profile.update({
    where: { userId: session!.userId },
    data: { doctorLiveStatus: parsed.data.doctorLiveStatus },
    select: { doctorLiveStatus: true },
  })

  return NextResponse.json({
    ok: true,
    doctorLiveStatus: updated.doctorLiveStatus,
  })
}
