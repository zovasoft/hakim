import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { isPatientDoctor } from '@/lib/patient-access'
import { AI_MODELS } from '@/lib/ai-models'

const translateSchema = z.object({
  text: z.string().trim().min(1).max(4000),
  sourceLang: z.enum(['fa', 'ar', 'en']),
  targetLang: z.enum(['fa', 'ar', 'en']),
  patientId: z.string().optional(),
  saveToRecord: z.boolean().optional(),
})

const LANG_NAMES = {
  fa: 'Persian (Farsi)',
  ar: 'Arabic',
  en: 'English',
} as const

const LANG_LABELS_FA = {
  fa: 'فارسی',
  ar: 'عربی',
  en: 'انگلیسی',
} as const

function buildFallbackTranslation(
  text: string,
  sourceLang: 'fa' | 'ar' | 'en',
  targetLang: 'fa' | 'ar' | 'en',
): string {
  return [
    `[پیش‌نمایش ترجمه بالینی (${LANG_LABELS_FA[sourceLang]} ← ${LANG_LABELS_FA[targetLang]})]`,
    text,
    '—',
    'توجه: برای ترجمه ماشینی کامل توسط مدل پزشکی، تنظیم OPENROUTER_API_KEY در سرور لازم است.',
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

    const parsed = translateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'اطلاعات درخواست ترجمه نامعتبر است' }, { status: 400 })
    }

    const { text, sourceLang, targetLang, patientId, saveToRecord } = parsed.data
    let translatedText = text
    let usedFallback = false
    let notice: string | undefined

    if (sourceLang !== targetLang) {
      const apiKey = process.env.OPENROUTER_API_KEY?.trim() || ''
      if (!apiKey) {
        usedFallback = true
        translatedText = buildFallbackTranslation(text, sourceLang, targetLang)
        notice =
          'کلید OPENROUTER_API_KEY تنظیم نشده است؛ متن ساختاریافته به‌عنوان جایگزین نمایش داده شد.'
      } else {
        const modelsToTry = [AI_MODELS.SECONDARY_FAST, AI_MODELS.PRIMARY_MEDICAL]
        let translated = ''
        for (const model of modelsToTry) {
          try {
            const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': 'https://smartdoctor.vercel.app',
                'X-Title': 'Hakim Clinical Translator',
              },
              body: JSON.stringify({
                model,
                max_tokens: 1024,
                messages: [
                  {
                    role: 'user',
                    content: `You are an expert medical interpreter. Translate accurately from ${LANG_NAMES[sourceLang]} to ${LANG_NAMES[targetLang]}. Preserve medical terminology precisely. Output only the translated text.\n\nText:\n${text}`,
                  },
                ],
              }),
            })
            if (!response.ok) {
              const errText = await response.text().catch(() => '')
              console.error(
                `[POST /api/doctor/assistant/translate] ${model} failed (${response.status}):`,
                errText,
              )
              continue
            }
            const data = await response.json()
            const candidate = data.choices?.[0]?.message?.content?.trim()
            if (candidate) {
              translated = candidate
              break
            }
          } catch (err) {
            console.error(`[POST /api/doctor/assistant/translate] ${model} error:`, err)
          }
        }
        if (translated) {
          translatedText = translated
        } else {
          usedFallback = true
          translatedText = buildFallbackTranslation(text, sourceLang, targetLang)
          notice =
            'ارتباط با سرویس ترجمه هوشمند برقرار نشد؛ خروجی ساختاری جایگزین نمایش داده شد.'
        }
      }
    }

    let savedNoteId: string | null = null
    if (saveToRecord && patientId) {
      const allowed = await isPatientDoctor(patientId, session!.userId)
      if (!allowed) {
        return NextResponse.json({ error: 'دسترسی به این بیمار مجاز نیست' }, { status: 403 })
      }
      const note = await prisma.doctorNote.create({
        data: {
          patientId,
          doctorId: session!.userId,
          content: `ترجمه بالینی (${sourceLang} -> ${targetLang}):\n${text}\n\nترجمه:\n${translatedText}`,
        },
      })
      savedNoteId = note.id
    }

    return NextResponse.json({
      translatedText,
      savedNoteId,
      fallback: usedFallback,
      ...(notice ? { notice } : {}),
    })
  } catch (err) {
    console.error('[POST /api/doctor/assistant/translate]', err)
    const reason = err instanceof Error ? err.message : 'خطای داخلی سرور'
    return NextResponse.json({ error: `خطا در ترجمه بالینی: ${reason}` }, { status: 500 })
  }
}
