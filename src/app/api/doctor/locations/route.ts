import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

// GET /api/doctor/locations — list the current doctor's work locations
export async function GET() {
  try {
    const session = await getSession()
    const authError = await requireRole(session, ['DOCTOR'])
    if (authError) return authError

    const locations = await prisma.doctorLocation.findMany({
      where: { doctorId: session!.userId },
      orderBy: { createdAt: 'asc' },
    })
    return NextResponse.json(locations)
  } catch (err) {
    console.error('[GET /api/doctor/locations]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در دریافت محل‌های کار: ${reason}` }, { status: 500 })
  }
}

// POST /api/doctor/locations — add a work location
// Body: { clinicName, address, workingHours? }
export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    const authError = await requireRole(session, ['DOCTOR'])
    if (authError) return authError

    let body: Record<string, unknown>
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'بدنه JSON نامعتبر است' }, { status: 400 })
    }

    if (!body || typeof body.clinicName !== 'string' || !body.clinicName.trim()) {
      return NextResponse.json({ error: 'نام مطب یا کلینیک الزامی است' }, { status: 400 })
    }
    if (typeof body.address !== 'string' || !body.address.trim()) {
      return NextResponse.json({ error: 'آدرس محل کار الزامی است' }, { status: 400 })
    }

    const workingHours =
      typeof body.workingHours === 'string' && body.workingHours.trim()
        ? body.workingHours.trim()
        : null

    const location = await prisma.doctorLocation.create({
      data: {
        doctorId: session!.userId,
        clinicName: body.clinicName.trim(),
        address: body.address.trim(),
        workingHours,
      },
    })
    return NextResponse.json(location, { status: 201 })
  } catch (err) {
    console.error('[POST /api/doctor/locations]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در ثبت محل کار: ${reason}` }, { status: 500 })
  }
}
