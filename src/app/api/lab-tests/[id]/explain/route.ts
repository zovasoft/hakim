import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { isPatientDoctor } from '@/lib/patient-access'
import { AI_MODELS } from '@/lib/ai-models'

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || ''

function extractOutOfRangeLines(text: string): string[] {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  return lines
    .filter(
      (l) =>
        /high|low|abnormal|out of range|elevated|decreased|بالا|پایین|خارج از محدوده|غیرطبیعی/i.test(
          l,
        ),
    )
    .slice(0, 6)
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT', 'DOCTOR'])
  if (authError) return authError

  const { id } = await params
  const labTest = await prisma.labTest.findUnique({
    where: { id },
    include: {
      patient: {
        select: { id: true, userId: true, treatmentType: true },
      },
    },
  })

  if (!labTest) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const isOwner = labTest.patient.userId === session!.userId
  const isDoctor = await isPatientDoctor(labTest.patientId, session!.userId)
  if (!isOwner && !isDoctor) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const sourceAnalysis = labTest.editedAnalysis || labTest.aiAnalysis || ''
  const defaultOutOfRange = extractOutOfRangeLines(sourceAnalysis)

  const defaultQuestions = [
    'آیا مقادیر خارج از محدوده در این آزمایش نیاز به تغییر دارو یا مکمل دارند؟',
    'کدام شاخص‌های این برگه برای وضعیت فعلی یا جراحی من اهمیت بیشتری دارند؟',
    'آیا نیاز به تکرار این آزمایش در هفته‌های آینده هست و چه زمانی باید انجام شود؟',
    'آیا رژیم غذایی یا مراقبت خاصی برای بهبود این نتایج توصیه می‌کنید؟',
  ]

  if (!OPENROUTER_API_KEY || !sourceAnalysis.trim()) {
    return NextResponse.json({
      id: labTest.id,
      status: labTest.status,
      plainExplanation:
        sourceAnalysis.trim() ||
        'این برگه آزمایش ثبت شده و در انتظار بررسی یا تحلیل تکمیلی پزشک معالج است.',
      outOfRangeMarkers: defaultOutOfRange,
      doctorQuestions: defaultQuestions,
    })
  }

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://smartdoctor.vercel.app',
        'X-Title': 'Hakim Lab Explainer',
      },
      body: JSON.stringify({
        model: AI_MODELS.SECONDARY_FAST,
        max_tokens: 1024,
        messages: [
          {
            role: 'system',
            content: `You are a patient-friendly medical educator. Given a lab test analysis, return ONLY valid JSON with keys:
- "plainExplanation": string (clear, reassuring Persian explanation of the terms and values in simple language)
- "outOfRangeMarkers": string[] (up to 5 key abnormal or noteworthy markers in Persian)
- "doctorQuestions": string[] (3 to 5 practical questions in Persian for the patient to ask their doctor at the next visit)`,
          },
          { role: 'user', content: sourceAnalysis },
        ],
      }),
    })

    if (!response.ok) throw new Error('AI explain failed')
    const data = await response.json()
    const raw = data.choices?.[0]?.message?.content || ''
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim()
    const parsed = JSON.parse(cleaned)

    return NextResponse.json({
      id: labTest.id,
      status: labTest.status,
      plainExplanation:
        typeof parsed.plainExplanation === 'string'
          ? parsed.plainExplanation
          : sourceAnalysis,
      outOfRangeMarkers: Array.isArray(parsed.outOfRangeMarkers)
        ? parsed.outOfRangeMarkers
        : defaultOutOfRange,
      doctorQuestions: Array.isArray(parsed.doctorQuestions)
        ? parsed.doctorQuestions.slice(0, 5)
        : defaultQuestions,
    })
  } catch {
    return NextResponse.json({
      id: labTest.id,
      status: labTest.status,
      plainExplanation: sourceAnalysis,
      outOfRangeMarkers: defaultOutOfRange,
      doctorQuestions: defaultQuestions,
    })
  }
}
