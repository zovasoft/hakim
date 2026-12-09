import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

const doctorProfileSelect = {
  userId: true,
  firstName: true,
  lastName: true,
  specialization: true,
  doctorLiveStatus: true,
  medicalCouncilId: true,
  inviteToken: true,
  user: {
    select: {
      locations: {
        where: { isActive: true },
        select: {
          id: true,
          clinicName: true,
          address: true,
          workingHours: true,
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  },
} as const

// GET /api/patient/care-sync — returns connected doctor(s) live status,
// privacy settings, shared items with seenByDoctorAt timestamps, doctor notes, and care tasks.
export async function GET() {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT'])
  if (authError) return authError

  const patient = await prisma.patient.findUnique({
    where: { userId: session!.userId },
    include: {
      doctor: {
        select: { profile: { select: doctorProfileSelect } },
      },
      doctors: {
        include: {
          doctor: {
            select: { profile: { select: doctorProfileSelect } },
          },
        },
      },
      dailyCheckIns: {
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          painScore: true,
          temperature: true,
          generalMood: true,
          symptoms: true,
          medicationsTaken: true,
          notes: true,
          photoUrl: true,
          photoCategory: true,
          isUrgent: true,
          seenByDoctorAt: true,
          createdAt: true,
        },
      },
      labTests: {
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          fileType: true,
          status: true,
          reviewedByDoctorId: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      doctorNotes: {
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          doctorId: true,
          content: true,
          orderInstruction: true,
          isAlertOrder: true,
          seenByPatientAt: true,
          createdAt: true,
        },
      },
      careTasks: {
        orderBy: [{ completed: 'asc' }, { createdAt: 'desc' }],
        take: 30,
      },
      patientProtocols: {
        where: { status: 'ACTIVE' },
        include: {
          protocol: {
            select: {
              id: true,
              title: true,
              surgeryType: true,
              description: true,
            },
          },
        },
      },
    },
  })

  if (!patient) {
    return NextResponse.json({
      connected: false,
      patientId: null,
      doctors: [],
      primaryDoctor: null,
      privacy: {
        shareCheckIns: true,
        sharePhotos: true,
        shareLabs: true,
        shareChats: true,
      },
      priority: {
        level: 'GREEN',
        reason: null,
        clinicalStatus: 'ACTIVE',
      },
      sharedItems: {
        checkIns: [],
        photos: [],
        labTests: [],
      },
      doctorNotes: [],
      careTasks: [],
      activeProtocols: [],
    })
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

  const photos = patient.dailyCheckIns
    .filter((c) => Boolean(c.photoUrl))
    .map((c) => ({
      id: c.id,
      photoUrl: c.photoUrl,
      photoCategory: c.photoCategory,
      seenByDoctorAt: c.seenByDoctorAt,
      createdAt: c.createdAt,
    }))

  return NextResponse.json({
    connected: doctors.length > 0,
    patientId: patient.id,
    pathway: {
      treatmentType: patient.treatmentType,
      surgeryDate: patient.surgeryDate,
      surgeryDateLabel: patient.surgeryDateLabel,
      hasUpcomingOrRecentCare: patient.hasUpcomingOrRecentCare,
    },
    doctors: doctors.map((d) => ({
      userId: d.userId,
      firstName: d.firstName,
      lastName: d.lastName,
      specialization: d.specialization,
      doctorLiveStatus: d.doctorLiveStatus,
      medicalCouncilId: d.medicalCouncilId,
      inviteToken: d.inviteToken,
      locations: d.user?.locations ?? [],
    })),
    primaryDoctor: doctors[0]
      ? {
          userId: doctors[0].userId,
          firstName: doctors[0].firstName,
          lastName: doctors[0].lastName,
          specialization: doctors[0].specialization,
          doctorLiveStatus: doctors[0].doctorLiveStatus,
          medicalCouncilId: doctors[0].medicalCouncilId,
          inviteToken: doctors[0].inviteToken,
          locations: doctors[0].user?.locations ?? [],
        }
      : null,
    privacy: {
      shareCheckIns: patient.shareCheckIns,
      sharePhotos: patient.sharePhotos,
      shareLabs: patient.shareLabs,
      shareChats: patient.shareChats,
    },
    priority: {
      level: patient.priorityLevel,
      reason: patient.priorityReason,
      clinicalStatus: patient.clinicalStatus,
    },
    sharedItems: {
      checkIns: patient.dailyCheckIns,
      photos,
      labTests: patient.labTests,
    },
    doctorNotes: patient.doctorNotes,
    careTasks: patient.careTasks,
    activeProtocols: patient.patientProtocols.map((pp) => ({
      assignmentId: pp.id,
      assignedAt: pp.assignedAt,
      status: pp.status,
      ...pp.protocol,
    })),
  })
}
