import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { isRole, normalizeRole } from '@/lib/roles'

export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const profile = await prisma.profile.findUnique({
    where: { userId: session.userId },
  })
  return NextResponse.json(profile || {})
}

export async function PUT(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()

  // Normalize role to canonical UPPERCASE (PATIENT | DOCTOR | ADMIN)
  const role = normalizeRole(body.role) ?? 'PATIENT'

  // Generate invite token for doctors if not already set
  let inviteTokenUpdate: { inviteToken?: string } = {}
  if (role === 'DOCTOR') {
    const existing = await prisma.profile.findUnique({ where: { userId: session.userId } })
    if (!existing?.inviteToken) {
      inviteTokenUpdate = { inviteToken: crypto.randomUUID() }
    }
  }

  const profile = await prisma.profile.upsert({
    where: { userId: session.userId },
    update: {
      firstName: body.firstName,
      lastName: body.lastName,
      email: body.email,
      phone: body.phone,
      age: body.age ? parseInt(body.age) : undefined,
      location: body.location,
      language: body.language,
      role,
      communicationTone: body.communicationTone,
      referralSource: body.referralSource,
      clinicalFocus: body.clinicalFocus,
      primaryGoal: body.primaryGoal,
      reportingPreference: body.reportingPreference,
      onboardingCompleted:
        typeof body.onboardingCompleted === 'boolean' ? body.onboardingCompleted : undefined,
      specialization: body.specialization,
      level: body.level,
      department: body.department,
      ...inviteTokenUpdate,
      gender: body.gender,
      weight: body.weight,
      height: body.height,
      bloodType: body.bloodType,
      underlyingDiseases: body.underlyingDiseases,
      drugAllergies: body.drugAllergies,
      foodAllergies: body.foodAllergies,
      currentMedications: body.currentMedications,
      previousSurgeries: body.previousSurgeries,
      smokingAlcohol: body.smokingAlcohol,
      activityLevel: body.activityLevel,
    },
    create: {
      userId: session.userId,
      firstName: body.firstName,
      lastName: body.lastName,
      email: body.email,
      phone: body.phone,
      age: body.age ? parseInt(body.age) : undefined,
      location: body.location,
      language: body.language || 'fa',
      role,
      communicationTone: body.communicationTone || 'FRIENDLY',
      referralSource: body.referralSource,
      clinicalFocus: body.clinicalFocus,
      primaryGoal: body.primaryGoal,
      reportingPreference: body.reportingPreference,
      onboardingCompleted:
        typeof body.onboardingCompleted === 'boolean' ? body.onboardingCompleted : false,
      specialization: body.specialization,
      level: body.level,
      department: body.department,
      ...inviteTokenUpdate,
      gender: body.gender,
      weight: body.weight,
      height: body.height,
      bloodType: body.bloodType,
      underlyingDiseases: body.underlyingDiseases,
      drugAllergies: body.drugAllergies,
      foodAllergies: body.foodAllergies,
      currentMedications: body.currentMedications,
      previousSurgeries: body.previousSurgeries,
      smokingAlcohol: body.smokingAlcohol,
      activityLevel: body.activityLevel,
    },
  })
  return NextResponse.json(profile)
}
