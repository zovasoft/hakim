import { NextResponse } from 'next/server'
import crypto from 'crypto'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { patientManagedBy } from '@/lib/patient-access'

export async function GET() {
  try {
    const session = await getSession()
    const authError = await requireRole(session, ['DOCTOR'])
    if (authError) return authError

    let profile = await prisma.profile.findUnique({
      where: { userId: session!.userId },
      select: {
        firstName: true,
        lastName: true,
        specialization: true,
        doctorLiveStatus: true,
        inviteToken: true,
      },
    })

    if (!profile) {
      console.error('[GET /api/doctor/dashboard] Profile not found for user:', session!.userId)
      return NextResponse.json({ error: 'پروفایل پزشک یافت نشد' }, { status: 404 })
    }

    if (!profile.inviteToken) {
      const newToken = crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      profile = await prisma.profile.update({
        where: { userId: session!.userId },
        data: { inviteToken: newToken },
        select: {
          firstName: true,
          lastName: true,
          specialization: true,
          doctorLiveStatus: true,
          inviteToken: true,
        },
      })
    }

    const patients = await prisma.patient.findMany({
      where: patientManagedBy(session!.userId),
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        fullName: true,
        nationalId: true,
        gender: true,
        treatmentType: true,
        surgeryDate: true,
        surgeryDateLabel: true,
        hasUpcomingOrRecentCare: true,
        priorityLevel: true,
        priorityReason: true,
        clinicalStatus: true,
        createdAt: true,
        updatedAt: true,
        dailyCheckIns: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            painScore: true,
            temperature: true,
            medicationsTaken: true,
            symptoms: true,
            isUrgent: true,
            createdAt: true,
          },
        },
        labTests: {
          where: { status: 'PENDING_REVIEW' },
          select: { id: true, createdAt: true },
        },
      },
    })

    const now = new Date()
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()

    let redCount = 0
    let yellowCount = 0
    let activeCount = 0
    let postOpSensitiveCount = 0

    const redQueue: Array<Record<string, unknown>> = []
    const yellowQueue: Array<Record<string, unknown>> = []
    const greenQueue: Array<Record<string, unknown>> = []

    for (const p of patients) {
      if (p.clinicalStatus !== 'COMPLETED') {
        activeCount += 1
      }

      if (p.surgeryDate) {
        const sDate = new Date(p.surgeryDate)
        const startOfSurgery = new Date(
          sDate.getFullYear(),
          sDate.getMonth(),
          sDate.getDate(),
        ).getTime()
        const diffDays = Math.round((startOfToday - startOfSurgery) / (1000 * 60 * 60 * 24))
        if (diffDays >= 0 && diffDays <= 14) {
          postOpSensitiveCount += 1
        }
      }

      const latestCheckIn = p.dailyCheckIns[0] ?? null
      const latestTimestamp = latestCheckIn?.createdAt ?? p.updatedAt

      const item = {
        id: p.id,
        fullName: p.fullName,
        treatmentType: p.treatmentType,
        surgeryDate: p.surgeryDate,
        surgeryDateLabel: p.surgeryDateLabel,
        priorityLevel: p.priorityLevel,
        priorityReason: p.priorityReason,
        clinicalStatus: p.clinicalStatus,
        latestCheckInAt: latestCheckIn?.createdAt ?? null,
        latestPainScore: latestCheckIn?.painScore ?? null,
        latestTemperature: latestCheckIn?.temperature ?? null,
        pendingLabsCount: p.labTests.length,
        timestamp: latestTimestamp,
      }

      if (p.priorityLevel === 'RED') {
        redCount += 1
        redQueue.push(item)
      } else if (p.priorityLevel === 'YELLOW') {
        yellowCount += 1
        yellowQueue.push(item)
      } else {
        greenQueue.push(item)
      }
    }

    return NextResponse.json({
      doctor: {
        firstName: profile.firstName,
        lastName: profile.lastName,
        specialization: profile.specialization,
        doctorLiveStatus: profile.doctorLiveStatus,
        inviteToken: profile.inviteToken,
      },
      metrics: {
        redCount,
        yellowCount,
        activeCount,
        postOpSensitiveCount,
      },
      queues: {
        red: redQueue,
        yellow: yellowQueue,
        green: greenQueue,
      },
    })
  } catch (err) {
    console.error('[GET /api/doctor/dashboard]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در بارگذاری داشبورد پزشک: ${reason}` }, { status: 500 })
  }
}
