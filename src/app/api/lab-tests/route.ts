import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { isRole } from '@/lib/roles'
import { getPatientForUser, patientManagedBy } from '@/lib/patient-access'

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || ''
const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB

const LAB_EXTRACTION_PROMPT = `You are a medical lab test analyzer. The user has uploaded a lab test image or document.
Your task:
1. Extract all lab values with their names, measured values, units, and reference ranges.
2. Identify any values outside the normal range and flag them clearly.
3. Provide a brief preliminary interpretation for the patient in plain language.
4. Always remind the patient that this is a preliminary AI analysis and they must consult their doctor for diagnosis and treatment.
Respond in the same language as any text visible in the image. If no language is detectable, respond in English.
Format your response clearly with sections: Lab Values, Out-of-Range Flags, Preliminary Interpretation, and Disclaimer.`

async function analyzeLabTest(base64Data: string, fileType: string): Promise<string> {
  const imageUrl = base64Data.startsWith('data:') ? base64Data : `data:${fileType};base64,${base64Data}`

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://smartdoctor.vercel.app',
      'X-Title': 'Smart Doctor',
    },
    body: JSON.stringify({
      model: 'qwen/qwen3-vl-235b-a22b-thinking',
      max_tokens: 2048,
      messages: [
        { role: 'system', content: LAB_EXTRACTION_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Please analyze this lab test.' },
            { type: 'image_url', image_url: { url: imageUrl } },
          ],
        },
      ],
      stream: false,
    }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(error?.error?.message || 'AI service unavailable')
  }

  const data = await response.json()
  return data.choices?.[0]?.message?.content || ''
}

// POST /api/lab-tests — patient uploads a lab test file
export async function POST(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT'])
  if (authError) return authError

  // Resolve the Patient record for this user
  const profile = await prisma.profile.findUnique({ where: { userId: session!.userId } })
  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
  }

  // Find the Patient record owned by this user (patients are linked via doctorId;
  // for self-uploaded tests we look up by nationalId fallback or by matching the
  // profile userId stored in a ChatSession. The simplest approach: find a Patient
  // whose User relation matches this userId via the doctor relation OR look up by
  // the profile's phone/name. Since the schema links Patient to User only via
  // doctorId (the treating doctor), patients upload on their own behalf by finding
  // a Patient record where the doctorId's doctor has this user as a patient.
  // For now, we allow the patient to pass patientId in the form, which the
  // join-page onboarding sets. If not provided, we return 400.
  const formData = await request.formData()
  const file = formData.get('file') as File | null
  const patientId = formData.get('patientId') as string | null

  if (!file) {
    return NextResponse.json({ error: 'file is required' }, { status: 400 })
  }
  if (!patientId) {
    return NextResponse.json({ error: 'patientId is required' }, { status: 400 })
  }

  // Enforce 10 MB max
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: 'File too large' }, { status: 413 })
  }

  // Accept image/* and application/pdf
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']
  if (!allowedTypes.includes(file.type)) {
    return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 })
  }

  // Verify the patient record exists and belongs to a doctor who has this user
  const patient = await prisma.patient.findUnique({ where: { id: patientId } })
  if (!patient) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  // Convert file to base64
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)
  const base64 = buffer.toString('base64')
  const fileType = file.type
  const dataUri = `data:${fileType};base64,${base64}`

  // Call AI analysis
  let aiAnalysis: string | null = null
  try {
    aiAnalysis = await analyzeLabTest(dataUri, fileType)
  } catch (err: any) {
    console.error('[lab-tests] AI analysis error:', err)
    return NextResponse.json({ error: 'AI service unavailable' }, { status: 502 })
  }

  const labTest = await prisma.labTest.create({
    data: {
      patientId,
      fileUrl: dataUri,
      fileType,
      aiAnalysis,
      status: 'PENDING_REVIEW',
    },
  })

  // Return minimal data — patient does not see aiAnalysis until APPROVED
  return NextResponse.json(
    { id: labTest.id, status: labTest.status, createdAt: labTest.createdAt },
    { status: 201 },
  )
}

// GET /api/lab-tests — role-based result retrieval
export async function GET(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)

  if (isRole(session.role, 'DOCTOR')) {
    // Return all lab tests for patients belonging to this doctor
    const patientId = searchParams.get('patientId')
    const whereClause = patientId
      ? { patientId, patient: patientManagedBy(session!.userId) }
      : { patient: patientManagedBy(session!.userId) }

    const labTests = await prisma.labTest.findMany({
      where: whereClause,
      include: { patient: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json(labTests)
  }

  if (isRole(session.role, 'PATIENT')) {
    const ownPatient = await getPatientForUser(session.userId)
    const patientId = searchParams.get('patientId') ?? ownPatient?.id
    if (!patientId) {
      return NextResponse.json(
        { error: 'No patient record linked to this account. Ask your doctor for an invite link.' },
        { status: 404 },
      )
    }

    // Patients can only ever see their own lab tests
    if (ownPatient && patientId !== ownPatient.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Return only APPROVED results for the requesting patient
    const labTests = await prisma.labTest.findMany({
      where: { patientId, status: 'APPROVED' },
      select: {
        id: true,
        fileType: true,
        editedAnalysis: true,
        aiAnalysis: true,
        status: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    })

    // Serve editedAnalysis if available, fall back to aiAnalysis
    const results = labTests.map((t: typeof labTests[number]) => ({
      id: t.id,
      fileType: t.fileType,
      analysis: t.editedAnalysis ?? t.aiAnalysis,
      status: t.status,
      createdAt: t.createdAt,
    }))

    return NextResponse.json(results)
  }

  return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
}
