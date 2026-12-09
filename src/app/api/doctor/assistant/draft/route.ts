import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { isPatientDoctor } from '@/lib/patient-access'
import { AI_MODELS } from '@/lib/ai-models'

const draftSchema = z.object({
  patientId: z.string().optional(),
  query: z.string().trim().min(1).max(3000),
  targetLanguage: z.enum(['fa', 'ar', 'en']).optional(),
  tone: z.enum(['FORMAL', 'FRIENDLY']).optional(),
})

function buildStructuredFallbackDraft(params: {
  query: string
  targetLanguage: 'fa' | 'ar' | 'en'
  tone: 'FORMAL' | 'FRIENDLY'
  patientName?: string | null
  treatmentType?: string | null
}) {
  const { query, targetLanguage, tone, patientName, patientTreatment } = {
    query: params.query,
    targetLanguage: params.targetLanguage,
    tone: params.tone,
    patientName: params.patientName,
    patientTreatment: params.treatmentType,
  }

  if (targetLanguage === 'en') {
    const greeting = patientName
      ? tone === 'FORMAL'
        ? `Dear ${patientName},`
        : `Hello ${patientName},`
      : tone === 'FORMAL'
        ? 'Dear Patient,'
        : 'Hello,'
    const careContext = patientTreatment ? ` (${patientTreatment})` : ''
    return [
      greeting,
      '',
      `Regarding your clinical note${careContext}: "${query}"`,
      '- Please continue your prescribed medications on schedule.',
      '- Keep the care/incision area clean and follow your post-visit instructions.',
      '- Monitor your temperature and pain level daily.',
      '',
      'Please contact the clinic immediately if you develop fever above 38°C, worsening pain, bleeding, or unexpected discharge.',
    ].join('\n')
  }

  if (targetLanguage === 'ar') {
    const greeting = patientName ? `مرحباً ${patientName}،` : 'مرحباً،'
    const careContext = patientTreatment ? ` (${patientTreatment})` : ''
    return [
      greeting,
      '',
      `بخصوص موضوع المتابعة${careContext}: «${query}»`,
      '- يرجى الاستمرار في تناول الأدوية الموصوفة حسب الجدول المحدد.',
      '- الالتزام بتعليمات العناية اليومية ومراقبة الأعراض.',
      '- تسجيل درجة الحرارة ومستوى الألم بشكل منتظم.',
      '',
      'في حال ارتفاع الحرارة فوق ۳۸ درجة مئوية أو زيادة الألم أو حدوث إفرازات غير طبيعية، يرجى التواصل مع العيادة فوراً.',
    ].join('\n')
  }

  const greeting = patientName
    ? tone === 'FORMAL'
      ? `${patientName} گرامی، با سلام`
      : `سلام ${patientName} عزیز، وقت بخیر`
    : tone === 'FORMAL'
      ? 'بیمار گرامی، با سلام'
      : 'سلام و وقت بخیر'
  const careContext = patientTreatment ? ` در خصوص روند درمان (${patientTreatment})` : ''

  return [
    greeting,
    '',
    `پیرو مورد مطرح‌شده${careContext}: «${query}»`,
    '• لطفاً داروهای تجویزشده را دقیقاً مطابق برنامه و بدون قطع خودسرانه مصرف کنید.',
    '• توصیه‌های مراقبتی و پانسمان/بهداشت ناحیه درمان را طبق دستور انجام دهید.',
    '• وضعیت علائم، دمای بدن و میزان درد خود را روزانه ثبت و پیگیری کنید.',
    '',
    'در صورت بروز تب بالای ۳۸ درجه، تشدید ناگهانی درد، خونریزی یا ترشح غیرعادی، لطفاً فوراً با مطب تماس بگیرید.',
  ].join('\n')
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    const authError = await requireRole(session, ['DOCTOR'])
    if (authError) return authError

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'بدنه JSON نامعتبر است' }, { status: 400 })
    }

    const parsed = draftSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'متن درخواست برای تولید پیش‌نویس الزامی است' }, { status: 400 })
    }

    const { patientId, query, tone = 'FRIENDLY' } = parsed.data
    let targetLanguage = parsed.data.targetLanguage ?? 'fa'
    let contextBlock = 'حالت عمومی: بیماری انتخاب نشده است.'
    let patientName: string | null = null
    let treatmentType: string | null = null

    if (patientId) {
      const allowed = await isPatientDoctor(patientId, session!.userId)
      if (!allowed) {
        return NextResponse.json({ error: 'دسترسی به این بیمار مجاز نیست' }, { status: 403 })
      }

      const patient = await prisma.patient.findUnique({
        where: { id: patientId },
        include: {
          user: { select: { profile: { select: { language: true } } } },
          dailyCheckIns: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
      })

      if (patient) {
        patientName = patient.fullName
        treatmentType = patient.treatmentType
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

    const fallbackDraft = buildStructuredFallbackDraft({
      query,
      targetLanguage,
      tone,
      patientName,
      treatmentType,
    })

    const apiKey = process.env.OPENROUTER_API_KEY?.trim() || ''
    if (!apiKey) {
      return NextResponse.json({
        draft: fallbackDraft,
        targetLanguage,
        fallback: true,
        notice:
          'کلید OPENROUTER_API_KEY تنظیم نشده است؛ پیش‌نویس ساختاری آماده تولید شد.',
      })
    }

    const modelsToTry = [AI_MODELS.SECONDARY_FAST, AI_MODELS.PRIMARY_MEDICAL]
    for (const model of modelsToTry) {
      try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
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
          console.error(
            `[POST /api/doctor/assistant/draft] ${model} failed (${response.status}):`,
            errText,
          )
          continue
        }

        const data = await response.json()
        const draft = data.choices?.[0]?.message?.content?.trim() || ''
        if (draft) {
          return NextResponse.json({ draft, targetLanguage, fallback: false })
        }
      } catch (err) {
        console.error(`[POST /api/doctor/assistant/draft] ${model} error:`, err)
      }
    }

    return NextResponse.json({
      draft: fallbackDraft,
      targetLanguage,
      fallback: true,
      notice:
        'ارتباط با سرویس هوش مصنوعی برقرار نشد؛ پیش‌نویس ساختاری آماده تولید شد.',
    })
  } catch (err) {
    console.error('[POST /api/doctor/assistant/draft]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در تولید پیش‌نویس پاسخ: ${reason}` }, { status: 500 })
  }
}
