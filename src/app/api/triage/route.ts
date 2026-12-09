import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import prisma from '@/lib/prisma'
import { matchSpecialty } from '@/lib/triage-rules'
import { AI_MODELS } from '@/lib/ai-models'

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || ''

/**
 * Calls OpenRouter to normalize free-text symptoms into standardized tag array.
 */
async function extractSymptomTags(symptoms: string): Promise<string[]> {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://smartdoctor.vercel.app',
      'X-Title': 'Smart Doctor',
    },
    body: JSON.stringify({
      model: AI_MODELS.PRIMARY_MEDICAL,
      max_tokens: 512,
      messages: [
        {
          role: 'system',
          content: `You are a medical symptom normalization assistant.
Given a patient's free-text symptom description, extract and return a JSON array of standardized, lowercase symptom tags in English.
Use common medical terminology (e.g. "chest pain", "shortness of breath", "nausea").
Return ONLY a valid JSON array of strings, no explanation.
Example output: ["chest pain", "shortness of breath", "palpitation"]`,
        },
        {
          role: 'user',
          content: symptoms,
        },
      ],
      stream: false,
    }),
  })

  if (!response.ok) {
    throw new Error(`OpenRouter error: ${response.status}`)
  }

  const data = await response.json()
  const content: string = data.choices?.[0]?.message?.content ?? '[]'

  // Extract JSON array from the response (model may wrap in markdown code blocks)
  const jsonMatch = content.match(/\[[\s\S]*\]/)
  if (!jsonMatch) return []

  try {
    const tags = JSON.parse(jsonMatch[0])
    return Array.isArray(tags) ? tags.map((t: unknown) => String(t).toLowerCase().trim()) : []
  } catch {
    return []
  }
}

/**
 * POST /api/triage
 * Body: { symptoms: string }
 *
 * Normalizes free-text symptoms via AI, maps to a specialty, and returns
 * matching active doctors sorted by sponsorship priority.
 */
export async function POST(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT', 'DOCTOR', 'ADMIN'])
  if (authError) return authError

  let body: { symptoms?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { symptoms } = body
  if (!symptoms || typeof symptoms !== 'string' || symptoms.trim().length === 0) {
    return NextResponse.json({ error: 'symptoms is required' }, { status: 400 })
  }

  // Step 1: Use AI to extract normalized symptom tags
  let symptomTags: string[]
  try {
    symptomTags = await extractSymptomTags(symptoms.trim())
  } catch (err) {
    console.error('[triage] AI extraction error:', err)
    return NextResponse.json({ error: 'AI service unavailable' }, { status: 502 })
  }

  // Step 2: Match symptom tags to a specialty
  const specialty = matchSpecialty(symptomTags)

  // Step 3: Query active doctors in that specialty
  const now = new Date()
  const doctors = await prisma.profile.findMany({
    where: {
      role: 'DOCTOR',
      isActive: true,
      specialization: specialty === 'general' ? undefined : specialty,
    },
    select: {
      id: true,
      userId: true,
      firstName: true,
      lastName: true,
      specialization: true,
      department: true,
      location: true,
      isSponsored: true,
      sponsorPriority: true,
      sponsorExpiresAt: true,
      user: {
        select: {
          locations: {
            select: { id: true, clinicName: true, address: true, workingHours: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      },
    },
  })

  type DoctorProfile = (typeof doctors)[number]

  // Step 4: Sort — active sponsored doctors first by priority, then non-sponsored
  doctors.sort((a: DoctorProfile, b: DoctorProfile) => {
    const aSponsored = a.isSponsored && (!a.sponsorExpiresAt || a.sponsorExpiresAt > now)
    const bSponsored = b.isSponsored && (!b.sponsorExpiresAt || b.sponsorExpiresAt > now)
    if (aSponsored && !bSponsored) return -1
    if (!aSponsored && bSponsored) return 1
    return b.sponsorPriority - a.sponsorPriority
  })

  // Step 5: Enrich response with sponsored badge flag
  const doctorsWithBadge = doctors.map((doc: DoctorProfile) => {
    const isActiveSponsorship =
      doc.isSponsored && (!doc.sponsorExpiresAt || doc.sponsorExpiresAt > now)
    return {
      id: doc.id,
      userId: doc.userId,
      firstName: doc.firstName,
      lastName: doc.lastName,
      specialization: doc.specialization,
      department: doc.department,
      location: doc.location,
      sponsored: isActiveSponsorship,
      locations: doc.user.locations.map((l) => ({
        id: l.id,
        clinicName: l.clinicName,
        address: l.address,
        workingHours: l.workingHours,
      })),
    }
  })

  return NextResponse.json({ specialty, symptomTags, doctors: doctorsWithBadge })
}
