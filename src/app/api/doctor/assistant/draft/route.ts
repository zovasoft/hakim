import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { isPatientDoctor } from '@/lib/patient-access'
import { AI_MODELS } from '@/lib/ai-models'

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || ''

const draftSchema = z.object({
  patientId: z.string().optional(),
  query: z.string().trim().min(1).max(3000),
  targetLanguage: z.enum(['fa', 'ar', 'en']).optional(),
  tone: z.enum(['FORMAL', 'FRIENDLY']).optional(),
})

export async function POST(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['DOCTOR'])
  if (authError) return authError

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = draftSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 })
  }

  const { patientId, query, tone = 'FRIENDLY' } = parsed.data
  let targetLanguage = parsed.data.targetLanguage ?? 'fa'
  let contextBlock = 'حالت عمومی: بیماری انتخاب نشده است.'

  if (patientId) {
    const allowed = await isPatientDoctor(patientId, session!.userId)
    if (!allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const patient = await prisma.patient.findUnique({
      where: { id: patientId },
      include: {
        user: { select: { profile: { select: { language: true } } } },
        dailyCheckIns: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    })

    if (patient) {
      if (!parsed.data.targetLanguage && patient.user?.profile?.language) {
        const lang = patient.user.profile.language
        if (lang === 'fa' || lang === 'ar' || lang === 'en') {
          targetLanguage = lang
        }
      }

      const latest = patient.dailyCheckIns[0]
      contextBlock = [
        `نام بیمار: ${patient.fullName}`,
        `نوع جراحی/درمان: ${patient.treatmentType || 'ثبت نشده'}`,
        `داروهای فعلی: ${patient.currentMedications || 'ثبت نشده'}`,
        `حساسیت‌ها: ${[patient.drugAllergies, patient.foodAllergies].filter(Boolean).join(' / ') || 'ثبت نشده'}`,
        latest
          ? `آخرین چک‌این: درد ${latest.painScore ?? '-'}/10، دما ${latest.temperature ?? '-'}°C، یادداشت: ${latest.notes || '-'}`
          : 'آخرین چک‌این: ثبت نشده',
      ].join('\n')
    }
  }

  const langLabel =
    targetLanguage === 'en' ? 'English' : targetLanguage === 'ar' ? 'Arabic' : 'Persian (Farsi)'
  const toneLabel = tone === 'FORMAL' ? 'formal and clinical' : 'warm, supportive, and clear'

  const systemPrompt = `You are Hakim Clinical Draft Assistant helping an attending physician write a clear, safe, patient-ready response or clinical note.
Write the draft strictly in ${langLabel} with a ${toneLabel} tone.
Never invent test results. Always keep medical safety in mind and leave final clinical judgment to the physician.
Patient Context:
${contextBlock}`

  const fallbackDraft =
    targetLanguage === 'en'
      ? `Hello, regarding your recent update (${query}): please continue your prescribed medications as directed and monitor your symptoms closely. If you experience fever above 38°C or worsening pain, contact the clinic immediately.`
      : targetLanguage === 'ar'
        ? `مرحباً، بخصوص استفسارك (${query}): يرجى الاستمرار في تناول الأدوية الموصوفة ومراقبة الأعراض بدقة. في حال ارتفاع الحرارة فوق 38 درجة أو زيادة الألم، يرجى التواصل فوراً.`
        : `سلام و وقت بخیر. در خصوص موضوع مطرح‌شده (${query})، لطفاً داروهای تجویزشده را طبق برنامه ادامه دهید و علائم خود را به‌دقت پیگیری کنید. در صورت بروز تب بالای ۳۸ درجه یا تشدید درد، حتماً فوراً اطلاع دهید.`

  if (!OPENROUTER_API_KEY) {
    return NextResponse.json({
      draft: fallbackDraft,
      targetLanguage,
      fallback: true,
    })
  }

  const modelsToTry = [AI_MODELS.SECONDARY_FAST, AI_MODELS.PRIMARY_MEDICAL]
  for (const model of modelsToTry) {
    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://smartdoctor.vercel.app',
          'X-Title': 'Hakim Clinical Assistant',
        },
        body: JSON.stringify({
          model,
          max_tokens: 1024,
          messages: [
            { role: 'user', content: `${systemPrompt}\n\nDoctor request:\n${query}` },
          ],
        }),
      })

      if (!response.ok) {
        const errText = await response.text().catch(() => '')
        console.error(`[doctor/assistant/draft] ${model} failed (${response.status}):`, errText)
        continue
      }

      const data = await response.json()
      const draft = data.choices?.[0]?.message?.content?.trim() || ''
      if (draft) {
        return NextResponse.json({ draft, targetLanguage })
      }
    } catch (err) {
      console.error(`[doctor/assistant/draft] ${model} error:`, err)
    }
  }

  return NextResponse.json({
    draft: fallbackDraft,
    targetLanguage,
    fallback: true,
  })
}
