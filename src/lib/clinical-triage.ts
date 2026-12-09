import prisma from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'

export type PriorityLevel = 'RED' | 'YELLOW' | 'GREEN'

export interface PriorityEvaluationResult {
  patientId: string
  previousLevel: PriorityLevel
  priorityLevel: PriorityLevel
  priorityReason: string | null
  transitionedToRed: boolean
}

interface ProtocolAlertRules {
  maxTemp?: number
  maxPain?: number
  redFlagSymptoms?: string[]
}

const DEFAULT_RED_FLAG_KEYWORDS = [
  'bleeding',
  'hemorrhage',
  'discharge',
  'pus',
  'infection',
  'shortness of breath',
  'chest pain',
  'fainting',
  'dehiscence',
  'خونریزی',
  'ترشح',
  'چرک',
  'عفونت',
  'تنگی نفس',
  'درد قفسه سینه',
  'غش',
  'باز شدن بخیه',
  'تورم شدید',
  'لرز شدید',
]

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean)
    }
  } catch {
    // Fallback for comma-separated plain strings
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return []
}

function parseProtocolRules(raw: string | null | undefined): ProtocolAlertRules {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') {
      return {
        maxTemp: typeof parsed.maxTemp === 'number' ? parsed.maxTemp : undefined,
        maxPain: typeof parsed.maxPain === 'number' ? parsed.maxPain : undefined,
        redFlagSymptoms: Array.isArray(parsed.redFlagSymptoms)
          ? parsed.redFlagSymptoms.map((s: unknown) => String(s).trim()).filter(Boolean)
          : undefined,
      }
    }
  } catch {
    // Ignore malformed protocol JSON
  }
  return {}
}

/**
 * Evaluates a patient's latest DailyCheckIn, LabTest status, and active CareProtocol
 * alert thresholds. Updates Patient.priorityLevel & Patient.priorityReason and
 * notifies linked doctors when the patient transitions into RED priority.
 */
export async function evaluatePatientPriority(
  patientId: string,
): Promise<PriorityEvaluationResult | null> {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: {
      id: true,
      fullName: true,
      doctorId: true,
      priorityLevel: true,
      hasUpcomingOrRecentCare: true,
      doctors: { select: { doctorId: true } },
      dailyCheckIns: {
        orderBy: { createdAt: 'desc' },
        take: 2,
      },
      labTests: {
        where: { status: 'PENDING_REVIEW' },
        select: { id: true },
        take: 1,
      },
      patientProtocols: {
        where: { status: 'ACTIVE' },
        include: {
          protocol: {
            select: {
              title: true,
              alertRulesJson: true,
            },
          },
        },
      },
    },
  })

  if (!patient) return null

  const previousLevel = (
    patient.priorityLevel === 'RED' ||
    patient.priorityLevel === 'YELLOW' ||
    patient.priorityLevel === 'GREEN'
      ? patient.priorityLevel
      : 'GREEN'
  ) as PriorityLevel

  let maxTempThreshold = 38.0
  let maxPainThreshold = 8
  const redFlagKeywords = new Set<string>(DEFAULT_RED_FLAG_KEYWORDS.map((k) => k.toLowerCase()))

  for (const assignment of patient.patientProtocols) {
    const rules = parseProtocolRules(assignment.protocol.alertRulesJson)
    if (typeof rules.maxTemp === 'number' && rules.maxTemp < maxTempThreshold) {
      maxTempThreshold = rules.maxTemp
    }
    if (typeof rules.maxPain === 'number' && rules.maxPain < maxPainThreshold) {
      maxPainThreshold = rules.maxPain
    }
    if (rules.redFlagSymptoms) {
      for (const symptom of rules.redFlagSymptoms) {
        redFlagKeywords.add(symptom.toLowerCase())
      }
    }
  }

  const latestCheckIn = patient.dailyCheckIns[0] ?? null
  const previousCheckIn = patient.dailyCheckIns[1] ?? null

  const redReasons: string[] = []
  const yellowReasons: string[] = []

  if (latestCheckIn) {
    if (typeof latestCheckIn.temperature === 'number' && latestCheckIn.temperature >= maxTempThreshold) {
      redReasons.push(`تب بالا (${latestCheckIn.temperature} درجه)`)
    }

    if (typeof latestCheckIn.painScore === 'number') {
      if (latestCheckIn.painScore >= maxPainThreshold) {
        redReasons.push(`درد شدید (${latestCheckIn.painScore} از ۱۰)`)
      } else if (latestCheckIn.painScore >= 5) {
        yellowReasons.push(`درد متوسط (${latestCheckIn.painScore} از ۱۰)`)
      }

      if (
        previousCheckIn &&
        typeof previousCheckIn.painScore === 'number' &&
        latestCheckIn.painScore - previousCheckIn.painScore >= 3
      ) {
        const diff = latestCheckIn.painScore - previousCheckIn.painScore
        redReasons.push(`افزایش ناگهانی درد (+${diff} نمره)`)
      }
    }

    const symptoms = parseJsonArray(latestCheckIn.symptoms)
    const matchedRedFlags = symptoms.filter((sym) => {
      const normalized = sym.toLowerCase()
      for (const keyword of redFlagKeywords) {
        if (normalized.includes(keyword)) return true
      }
      return false
    })

    if (matchedRedFlags.length > 0) {
      redReasons.push(`علائم هشدار: ${matchedRedFlags.join('، ')}`)
    } else if (latestCheckIn.isUrgent) {
      redReasons.push('ثبت وضعیت اورژانسی توسط بیمار')
    }

    if (!latestCheckIn.medicationsTaken) {
      yellowReasons.push('عدم مصرف داروهای تجویز‌شده')
    }

    if (latestCheckIn.painScore == null && latestCheckIn.temperature == null) {
      yellowReasons.push('چک‌این روزانه ناقص')
    }
  } else if (patient.hasUpcomingOrRecentCare || patient.patientProtocols.length > 0) {
    yellowReasons.push('چک‌این روزانه هنوز ثبت نشده است')
  }

  if (patient.labTests.length > 0) {
    yellowReasons.push('آزمایش در انتظار بررسی پزشک')
  }

  let newLevel: PriorityLevel = 'GREEN'
  let priorityReason: string | null = null

  if (redReasons.length > 0) {
    newLevel = 'RED'
    priorityReason = redReasons.join(' • ')
  } else if (yellowReasons.length > 0) {
    newLevel = 'YELLOW'
    priorityReason = yellowReasons.join(' • ')
  }

  await prisma.patient.update({
    where: { id: patientId },
    data: {
      priorityLevel: newLevel,
      priorityReason,
    },
  })

  const transitionedToRed = previousLevel !== 'RED' && newLevel === 'RED'

  if (transitionedToRed) {
    const doctorIds = new Set<string>()
    if (patient.doctorId) doctorIds.add(patient.doctorId)
    for (const link of patient.doctors) {
      doctorIds.add(link.doctorId)
    }

    await Promise.all(
      Array.from(doctorIds).map((doctorUserId) =>
        createNotification({
          userId: doctorUserId,
          title: 'هشدار وضعیت قرمز بیمار',
          message: `وضعیت بیمار ${patient.fullName} به سطح قرمز تغییر یافت: ${priorityReason ?? 'نیاز به بررسی فوری'}`,
          type: 'GENERAL',
        }),
      ),
    )
  }

  return {
    patientId,
    previousLevel,
    priorityLevel: newLevel,
    priorityReason,
    transitionedToRed,
  }
}
