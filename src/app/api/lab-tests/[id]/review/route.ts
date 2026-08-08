import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

interface ReviewBody {
  action: 'approve' | 'reject'
  editedText?: string
}

// PUT /api/lab-tests/[id]/review — doctor approves or rejects an AI suggestion
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const { id } = await params
  const body = (await request.json()) as ReviewBody

  if (!body.action || !['approve', 'reject'].includes(body.action)) {
    return NextResponse.json({ error: 'action must be "approve" or "reject"' }, { status: 400 })
  }

  // Verify the lab test exists and belongs to one of this doctor's patients
  const labTest = await prisma.labTest.findFirst({
    where: {
      id,
      patient: { doctorId: session!.userId },
    },
  })

  if (!labTest) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const updated = await prisma.labTest.update({
    where: { id },
    data: {
      status: body.action === 'approve' ? 'APPROVED' : 'REJECTED',
      editedAnalysis: body.action === 'approve' && body.editedText ? body.editedText : undefined,
      reviewedByDoctorId: session!.userId,
    },
  })

  return NextResponse.json({
    id: updated.id,
    status: updated.status,
    reviewedByDoctorId: updated.reviewedByDoctorId,
  })
}
