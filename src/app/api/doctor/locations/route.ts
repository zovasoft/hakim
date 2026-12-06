import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

// GET /api/doctor/locations — list the current doctor's work locations
export async function GET() {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const locations = await prisma.doctorLocation.findMany({
    where: { doctorId: session!.userId },
    orderBy: { createdAt: 'asc' },
  })
  return NextResponse.json(locations)
}

// POST /api/doctor/locations — add a work location
// Body: { clinicName, address, workingHours? }
export async function POST(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const body = await request.json()

  if (!body || typeof body.clinicName !== 'string' || !body.clinicName.trim()) {
    return NextResponse.json({ error: 'clinicName is required' }, { status: 400 })
  }
  if (typeof body.address !== 'string' || !body.address.trim()) {
    return NextResponse.json({ error: 'address is required' }, { status: 400 })
  }

  const location = await prisma.doctorLocation.create({
    data: {
      doctorId: session!.userId,
      clinicName: body.clinicName.trim(),
      address: body.address.trim(),
      workingHours: typeof body.workingHours === 'string' ? body.workingHours.trim() : undefined,
    },
  })
  return NextResponse.json(location, { status: 201 })
}
