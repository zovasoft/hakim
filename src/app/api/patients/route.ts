import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { patientManagedBy } from '@/lib/patient-access'

export async function GET() {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const patients = await prisma.patient.findMany({
    where: patientManagedBy(session!.userId),
    orderBy: { updatedAt: 'desc' },
    include: {
      dailyCheckIns: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          id: true,
          painScore: true,
          temperature: true,
          medicationsTaken: true,
          createdAt: true,
        },
      },
      user: {
        select: {
          profile: {
            select: {
              language: true,
            },
          },
        },
      },
    },
  })

  return NextResponse.json(
    patients.map((p) => ({
      ...p,
      patientLanguage: p.user?.profile?.language ?? 'fa',
      latestCheckIn: p.dailyCheckIns[0] ?? null,
    })),
  )
}

export async function POST(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  const body = await request.json()
  const fullName = typeof body?.fullName === 'string' ? body.fullName.trim() : ''
  if (!fullName) {
    return NextResponse.json({ error: 'fullName is required' }, { status: 400 })
  }

  let parsedSurgeryDate: Date | null = null
  if (body.surgeryDate) {
    const candidate = new Date(body.surgeryDate)
    if (!Number.isNaN(candidate.getTime())) {
      parsedSurgeryDate = candidate
    }
  }

  const treatmentType =
    typeof body.treatmentType === 'string' && body.treatmentType.trim()
      ? body.treatmentType.trim()
      : null

  const patient = await prisma.patient.create({
    data: {
      doctorId: session!.userId,
      doctors: {
        create: { doctorId: session!.userId },
      },
      fullName,
      nationalId: typeof body.nationalId === 'string' ? body.nationalId.trim() : '',
      birthDate:
        typeof body.birthDate === 'string' && body.birthDate.trim()
          ? body.birthDate.trim()
          : typeof body.age === 'string' && body.age.trim()
            ? body.age.trim()
            : null,
      gender: body.gender === 'female' ? 'female' : 'male',
      phoneNumber: body.phoneNumber || null,
      addressCity: body.addressCity || null,
      treatmentType,
      surgeryDate: parsedSurgeryDate,
      surgeryDateLabel: body.surgeryDateLabel || null,
      hasUpcomingOrRecentCare: Boolean(treatmentType || parsedSurgeryDate),
      medicalHistoryUnderlyingDiseases: body.medicalHistory?.underlyingDiseases
        ? JSON.stringify(body.medicalHistory.underlyingDiseases)
        : undefined,
      medicalHistoryPreviousSurgeries: body.medicalHistory?.previousSurgeries,
      medicalHistoryHospitalization: body.medicalHistory?.hospitalizationHistory,
      medicalHistoryInfectiousDisease: body.medicalHistory?.infectiousDiseaseHistory,
      drugAllergies: body.allergies?.drugAllergies,
      foodAllergies: body.allergies?.foodAllergies,
      currentMedications: body.medications?.currentMedications,
      supplements: body.medications?.supplements,
      bloodPressure: body.vitalSigns?.bloodPressure,
      weight: body.vitalSigns?.weight,
      height: body.vitalSigns?.height,
      bmi: body.vitalSigns?.bmi,
      smokingAlcohol: body.lifestyle?.smokingAlcohol,
      activityLevel: body.lifestyle?.activityLevel,
      files: body.files ? JSON.stringify(body.files) : undefined,
    },
  })

  let doctorProfile = await prisma.profile.findUnique({
    where: { userId: session!.userId },
    select: { inviteToken: true },
  })

  if (doctorProfile && !doctorProfile.inviteToken) {
    const token = crypto.randomUUID().replace(/-/g, '').slice(0, 12)
    doctorProfile = await prisma.profile.update({
      where: { userId: session!.userId },
      data: { inviteToken: token },
      select: { inviteToken: true },
    })
  }

  return NextResponse.json(
    {
      ...patient,
      inviteToken: doctorProfile?.inviteToken ?? null,
    },
    { status: 201 },
  )
}
