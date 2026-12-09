import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { isRole } from '@/lib/roles'
import { getPatientForUser, isPatientDoctor } from '@/lib/patient-access'
import { evaluatePatientPriority, type PriorityLevel } from '@/lib/clinical-triage'

const MAX_PHOTO_SIZE = 10 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

const checkInJsonSchema = z.object({
  painScore: z.number().int().min(0).max(10).nullable().optional(),
  temperature: z.number().min(33).max(44).nullable().optional(),
  generalMood: z.string().trim().max(100).nullable().optional(),
  symptoms: z.union([z.array(z.string()), z.string()]).nullable().optional(),
  medicationsTaken: z.boolean().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  photoUrl: z.string().nullable().optional(),
  photoCategory: z.string().trim().max(50).nullable().optional(),
  isUrgent: z.boolean().optional(),
})

function buildAdaptiveFeedback(level: PriorityLevel, reason: string | null) {
  if (level === 'RED') {
    return {
      level,
      title: 'نیاز به بررسی فوری پزشک',
      message:
        'علائم ثبت‌شده نیاز به توجه فوری دارند. به پزشک معالج اطلاع داده شد؛ در صورت تشدید علائم با اورژانس (۱۱۵) تماس بگیرید یا به نزدیک‌ترین مرکز درمانی مراجعه کنید.',
      reason,
    }
  }
  if (level === 'YELLOW') {
    return {
      level,
      title: 'نیاز به پیگیری و مراقبت بیشتر',
      message:
        'برخی موارد نیازمند توجه هستند. لطفاً دستورات دارویی و مراقبتی خود را با دقت دنبال کنید.',
      reason,
    }
  }
  return {
    level,
    title: 'وضعیت پایدار و مطلوب',
    message: 'چک‌این امروز شما با موفقیت ثبت شد و وضعیت شما پایدار ارزیابی می‌شود.',
    reason: null,
  }
}

async function ensurePatientForUser(userId: string) {
  const existing = await getPatientForUser(userId)
  if (existing) return existing

  const profile = await prisma.profile.findUnique({ where: { userId } })
  const fullName =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(' ').trim() || 'بیمار'

  return prisma.patient.create({
    data: {
      userId,
      fullName,
      nationalId: '',
      gender: profile?.gender || 'male',
      phoneNumber: profile?.phone || null,
      addressCity: profile?.location || null,
    },
  })
}

// GET /api/patient/check-ins — returns daily check-ins for the current patient (or a doctor's patient)
export async function GET(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT', 'DOCTOR'])
  if (authError) return authError

  const { searchParams } = new URL(request.url)
  let patientId: string | null = null

  if (isRole(session!.role, 'DOCTOR')) {
    const requestedPatientId = searchParams.get('patientId')
    if (!requestedPatientId) {
      return NextResponse.json({ error: 'patientId is required' }, { status: 400 })
    }
    const allowed = await isPatientDoctor(requestedPatientId, session!.userId)
    if (!allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    patientId = requestedPatientId
  } else {
    const ownPatient = await getPatientForUser(session!.userId)
    if (!ownPatient) {
      return NextResponse.json({
        checkIns: [],
        priority: { level: 'GREEN', reason: null },
      })
    }
    patientId = ownPatient.id
  }

  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: {
      priorityLevel: true,
      priorityReason: true,
      dailyCheckIns: {
        orderBy: { createdAt: 'desc' },
        take: 30,
      },
    },
  })

  if (!patient) {
    return NextResponse.json({ error: 'Patient not found' }, { status: 404 })
  }

  return NextResponse.json({
    checkIns: patient.dailyCheckIns,
    priority: {
      level: patient.priorityLevel,
      reason: patient.priorityReason,
    },
  })
}

// POST /api/patient/check-ins — records daily micro check-in + optional wound photo and runs triage evaluation
export async function POST(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT'])
  if (authError) return authError

  const contentType = request.headers.get('content-type') || ''

  let painScore: number | null = null
  let temperature: number | null = null
  let generalMood: string | null = null
  let symptomsJson: string | null = null
  let medicationsTaken = true
  let notes: string | null = null
  let photoUrl: string | null = null
  let photoCategory: string | null = null
  let isUrgent = false

  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData()
    const rawPain = formData.get('painScore')
    const rawTemp = formData.get('temperature')
    const rawMood = formData.get('generalMood')
    const rawSymptoms = formData.get('symptoms')
    const rawMeds = formData.get('medicationsTaken')
    const rawNotes = formData.get('notes')
    const rawCategory = formData.get('photoCategory')
    const rawUrgent = formData.get('isUrgent')
    const photoFile = (formData.get('photo') || formData.get('file')) as File | null

    if (rawPain !== null && String(rawPain).trim() !== '') {
      const parsedPain = Number(rawPain)
      if (!Number.isInteger(parsedPain) || parsedPain < 0 || parsedPain > 10) {
        return NextResponse.json({ error: 'painScore must be between 0 and 10' }, { status: 400 })
      }
      painScore = parsedPain
    }

    if (rawTemp !== null && String(rawTemp).trim() !== '') {
      const parsedTemp = Number(rawTemp)
      if (!Number.isFinite(parsedTemp) || parsedTemp < 33 || parsedTemp > 44) {
        return NextResponse.json({ error: 'temperature must be between 33 and 44' }, { status: 400 })
      }
      temperature = parsedTemp
    }

    generalMood = rawMood ? String(rawMood).trim() : null
    notes = rawNotes ? String(rawNotes).trim() : null
    photoCategory = rawCategory ? String(rawCategory).trim() : null
    medicationsTaken = rawMeds === null ? true : String(rawMeds) !== 'false'
    isUrgent = String(rawUrgent) === 'true'

    if (rawSymptoms) {
      const s = String(rawSymptoms).trim()
      symptomsJson = s.startsWith('[')
        ? s
        : JSON.stringify(
            s
              .split(',')
              .map((v) => v.trim())
              .filter(Boolean),
          )
    }

    if (photoFile && photoFile.size > 0) {
      if (photoFile.size > MAX_PHOTO_SIZE) {
        return NextResponse.json({ error: 'File too large' }, { status: 413 })
      }
      if (!ALLOWED_IMAGE_TYPES.includes(photoFile.type)) {
        return NextResponse.json({ error: 'Unsupported image type' }, { status: 400 })
      }
      const buffer = Buffer.from(await photoFile.arrayBuffer())
      photoUrl = `data:${photoFile.type};base64,${buffer.toString('base64')}`
      if (!photoCategory) photoCategory = 'WOUND'
    }
  } else {
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = checkInJsonSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid check-in payload' }, { status: 400 })
    }

    const data = parsed.data
    painScore = data.painScore ?? null
    temperature = data.temperature ?? null
    generalMood = data.generalMood ?? null
    medicationsTaken = data.medicationsTaken ?? true
    notes = data.notes ?? null
    photoUrl = data.photoUrl ?? null
    photoCategory = data.photoCategory ?? (photoUrl ? 'WOUND' : null)
    isUrgent = data.isUrgent ?? false

    if (Array.isArray(data.symptoms)) {
      symptomsJson = JSON.stringify(data.symptoms)
    } else if (typeof data.symptoms === 'string') {
      const trimmed = data.symptoms.trim()
      symptomsJson = trimmed.startsWith('[')
        ? trimmed
        : JSON.stringify(
            trimmed
              .split(',')
              .map((v) => v.trim())
              .filter(Boolean),
          )
    }
  }

  const patient = await ensurePatientForUser(session!.userId)

  const checkIn = await prisma.dailyCheckIn.create({
    data: {
      patientId: patient.id,
      painScore,
      temperature,
      generalMood,
      symptoms: symptomsJson,
      medicationsTaken,
      notes,
      photoUrl,
      photoCategory,
      isUrgent,
    },
  })

  const evaluation = await evaluatePatientPriority(patient.id)
  const level: PriorityLevel = evaluation?.priorityLevel ?? 'GREEN'
  const feedback = buildAdaptiveFeedback(level, evaluation?.priorityReason ?? null)

  return NextResponse.json(
    {
      checkIn,
      evaluation,
      feedback,
    },
    { status: 201 },
  )
}
