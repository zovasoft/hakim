import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

// PATCH /api/doctor/locations/[id] — update a location
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession()
    const authError = await requireRole(session, ['DOCTOR'])
    if (authError) return authError

    const { id } = await params
    let body: Record<string, unknown>
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'بدنه JSON نامعتبر است' }, { status: 400 })
    }

    const existing = await prisma.doctorLocation.findUnique({ where: { id } })
    if (!existing || existing.doctorId !== session!.userId) {
      return NextResponse.json({ error: 'محل کار یافت نشد' }, { status: 404 })
    }

    const workingHours =
      typeof body.workingHours === 'string'
        ? body.workingHours.trim() || null
        : existing.workingHours

    const location = await prisma.doctorLocation.update({
      where: { id },
      data: {
        clinicName:
          typeof body.clinicName === 'string' && body.clinicName.trim()
            ? body.clinicName.trim()
            : existing.clinicName,
        address:
          typeof body.address === 'string' && body.address.trim()
            ? body.address.trim()
            : existing.address,
        workingHours,
      },
    })
    return NextResponse.json(location)
  } catch (err) {
    console.error('[PATCH /api/doctor/locations/[id]]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در به‌روزرسانی محل کار: ${reason}` }, { status: 500 })
  }
}

// DELETE /api/doctor/locations/[id] — remove a location
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession()
    const authError = await requireRole(session, ['DOCTOR'])
    if (authError) return authError

    const { id } = await params
    const existing = await prisma.doctorLocation.findUnique({ where: { id } })
    if (!existing || existing.doctorId !== session!.userId) {
      return NextResponse.json({ error: 'محل کار یافت نشد' }, { status: 404 })
    }

    await prisma.doctorLocation.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[DELETE /api/doctor/locations/[id]]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در حذف محل کار: ${reason}` }, { status: 500 })
  }
}
