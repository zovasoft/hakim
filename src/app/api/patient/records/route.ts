import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

export async function GET() {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT'])
  if (authError) return authError

  const [profile, patient] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: session!.userId } }),
    prisma.patient.findUnique({
      where: { userId: session!.userId },
      include: {
        labTests: { orderBy: { createdAt: 'desc' } },
        doctorNotes: {
          orderBy: { createdAt: 'desc' },
          include: {
            doctor: {
              select: { profile: { select: { firstName: true, lastName: true } } },
            },
          },
        },
        surgeryGuides: { orderBy: { createdAt: 'desc' } },
        dietPlans: { orderBy: { createdAt: 'desc' } },
        dailyCheckIns: {
          where: { photoUrl: { not: null } },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            photoUrl: true,
            photoCategory: true,
            notes: true,
            createdAt: true,
          },
        },
      },
    }),
  ])

  const fullName =
    patient?.fullName ||
    [profile?.firstName, profile?.lastName].filter(Boolean).join(' ').trim() ||
    'بیمار'

  return NextResponse.json({
    patientId: patient?.id ?? null,
    healthPassport: {
      fullName,
      age: profile?.age ?? null,
      gender: patient?.gender ?? profile?.gender ?? 'female',
      bloodType: profile?.bloodType ?? null,
      currentMedications: patient?.currentMedications ?? profile?.currentMedications ?? null,
      drugAllergies: patient?.drugAllergies ?? profile?.drugAllergies ?? null,
      foodAllergies: patient?.foodAllergies ?? profile?.foodAllergies ?? null,
      underlyingDiseases:
        patient?.medicalHistoryUnderlyingDiseases ?? profile?.underlyingDiseases ?? null,
      treatmentType: patient?.treatmentType ?? null,
      surgeryDateLabel: patient?.surgeryDateLabel ?? null,
      previousSurgeries:
        patient?.medicalHistoryPreviousSurgeries ?? profile?.previousSurgeries ?? null,
    },
    labTests: (patient?.labTests ?? []).map((t) => ({
      id: t.id,
      fileUrl: t.fileUrl,
      fileType: t.fileType,
      status: t.status,
      analysis: t.editedAnalysis ?? t.aiAnalysis,
      createdAt: t.createdAt,
    })),
    doctorNotes: (patient?.doctorNotes ?? []).map((n) => ({
      id: n.id,
      content: n.content,
      orderInstruction: n.orderInstruction,
      isAlertOrder: n.isAlertOrder,
      doctorName: [n.doctor.profile?.firstName, n.doctor.profile?.lastName]
        .filter(Boolean)
        .join(' ')
        .trim(),
      createdAt: n.createdAt,
    })),
    surgeryGuides: patient?.surgeryGuides ?? [],
    dietPlans: patient?.dietPlans ?? [],
    woundPhotos: patient?.dailyCheckIns ?? [],
  })
}
