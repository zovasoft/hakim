import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { patientManagedBy } from '@/lib/patient-access'

function sanitizeOptionalString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function parseOptionalDate(value: unknown): Date | null {
  if (!value) return null
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const candidate = new Date(trimmed)
  return Number.isNaN(candidate.getTime()) ? null : candidate
}

export async function GET() {
  try {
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
  } catch (err) {
    console.error('[GET /api/patients]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در دریافت لیست بیماران: ${reason}` }, { status: 500 })
  }
}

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

    const fullName = sanitizeOptionalString(body?.fullName)
    if (!fullName) {
      return NextResponse.json({ error: 'نام و نام خانوادگی بیمار الزامی است' }, { status: 400 })
    }

    const parsedSurgeryDate = parseOptionalDate(body.surgeryDate)
    const treatmentType = sanitizeOptionalString(body.treatmentType)

    const medicalHistory =
      body.medicalHistory && typeof body.medicalHistory === 'object'
        ? (body.medicalHistory as Record<string, unknown>)
        : undefined
    const allergies =
      body.allergies && typeof body.allergies === 'object'
        ? (body.allergies as Record<string, unknown>)
        : undefined
    const medications =
      body.medications && typeof body.medications === 'object'
        ? (body.medications as Record<string, unknown>)
        : undefined
    const vitalSigns =
      body.vitalSigns && typeof body.vitalSigns === 'object'
        ? (body.vitalSigns as Record<string, unknown>)
        : undefined
    const lifestyle =
      body.lifestyle && typeof body.lifestyle === 'object'
        ? (body.lifestyle as Record<string, unknown>)
        : undefined

    const patient = await prisma.patient.create({
      data: {
        doctorId: session!.userId,
        doctors: {
          create: { doctorId: session!.userId },
        },
        fullName,
        nationalId: sanitizeOptionalString(body.nationalId) ?? '',
        birthDate:
          sanitizeOptionalString(body.birthDate) ?? sanitizeOptionalString(body.age),
        gender: body.gender === 'female' ? 'female' : 'male',
        phoneNumber: sanitizeOptionalString(body.phoneNumber),
        addressCity: sanitizeOptionalString(body.addressCity),
        treatmentType,
        surgeryDate: parsedSurgeryDate,
        surgeryDateLabel: sanitizeOptionalString(body.surgeryDateLabel),
        hasUpcomingOrRecentCare: Boolean(treatmentType || parsedSurgeryDate),
        medicalHistoryUnderlyingDiseases: medicalHistory?.underlyingDiseases
          ? JSON.stringify(medicalHistory.underlyingDiseases)
          : null,
        medicalHistoryPreviousSurgeries: sanitizeOptionalString(
          medicalHistory?.previousSurgeries,
        ),
        medicalHistoryHospitalization: sanitizeOptionalString(
          medicalHistory?.hospitalizationHistory,
        ),
        medicalHistoryInfectiousDisease: sanitizeOptionalString(
          medicalHistory?.infectiousDiseaseHistory,
        ),
        drugAllergies: sanitizeOptionalString(allergies?.drugAllergies),
        foodAllergies: sanitizeOptionalString(allergies?.foodAllergies),
        currentMedications: sanitizeOptionalString(medications?.currentMedications),
        supplements: sanitizeOptionalString(medications?.supplements),
        bloodPressure: sanitizeOptionalString(vitalSigns?.bloodPressure),
        weight: sanitizeOptionalString(vitalSigns?.weight),
        height: sanitizeOptionalString(vitalSigns?.height),
        bmi: sanitizeOptionalString(vitalSigns?.bmi),
        smokingAlcohol: sanitizeOptionalString(lifestyle?.smokingAlcohol),
        activityLevel: sanitizeOptionalString(lifestyle?.activityLevel),
        files: body.files ? JSON.stringify(body.files) : null,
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
  } catch (err) {
    console.error('[POST /api/patients]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در ثبت پرونده بیمار: ${reason}` }, { status: 500 })
  }
}
