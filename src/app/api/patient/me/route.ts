import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

// GET /api/patient/me — resolves the patient's own record from the session,
// including their primary + linked doctors. Used by the patient dashboard,
// screening wizard, and lab-tests page.
export async function GET() {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT'])
  if (authError) return authError

  const patient = await prisma.patient.findUnique({
    where: { userId: session!.userId },
    include: {
      doctor: {
        select: {
          profile: {
            select: {
              userId: true,
              firstName: true,
              lastName: true,
              specialization: true,
            },
          },
        },
      },
      doctors: {
        include: {
          doctor: {
            select: {
              profile: {
                select: {
                  userId: true,
                  firstName: true,
                  lastName: true,
                  specialization: true,
                },
              },
            },
          },
        },
      },
    },
  })

  if (!patient) {
    return NextResponse.json({ patient: null }, { status: 200 })
  }

  const doctors = patient.doctors
    .map((d) => d.doctor.profile)
    .filter((p): p is NonNullable<typeof p> => Boolean(p))

  if (patient.doctor?.profile) {
    const primary = patient.doctor.profile
    if (!doctors.some((d) => d.userId === primary.userId)) {
      doctors.unshift(primary)
    }
  }

  return NextResponse.json({
    patient: {
      id: patient.id,
      fullName: patient.fullName,
      gender: patient.gender,
      phoneNumber: patient.phoneNumber,
      addressCity: patient.addressCity,
      createdAt: patient.createdAt,
    },
    doctors,
  })
}
