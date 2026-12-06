import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

// PATCH /api/doctor/locations/[id] — update a location
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const { id } = await params
  const body = await request.json()

  const existing = await prisma.doctorLocation.findUnique({ where: { id } })
  if (!existing || existing.doctorId !== session!.userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const location = await prisma.doctorLocation.update({
    where: { id },
    data: {
      clinicName: typeof body.clinicName === 'string' && body.clinicName.trim() ? body.clinicName.trim() : existing.clinicName,
      address: typeof body.address === 'string' && body.address.trim() ? body.address.trim() : existing.address,
      workingHours: typeof body.workingHours === 'string' ? body.workingHours.trim() : existing.workingHours,
    },
  })
  return NextResponse.json(location)
}

// DELETE /api/doctor/locations/[id] — remove a location
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const { id } = await params
  const existing = await prisma.doctorLocation.findUnique({ where: { id } })
  if (!existing || existing.doctorId !== session!.userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  await prisma.doctorLocation.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
