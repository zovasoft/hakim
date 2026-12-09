import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { isPatientDoctor } from '@/lib/patient-access'
import { AI_MODELS } from '@/lib/ai-models'

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || ''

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

  const parsed = translateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid translation payload' }, { status: 400 })
  }

  const { text, sourceLang, targetLang, patientId, saveToRecord } = parsed.data
  let translatedText = text

  if (sourceLang !== targetLang) {
    if (!OPENROUTER_API_KEY) {
      translatedText = `[ترجمه به ${LANG_NAMES[targetLang]}]: ${text}`
    } else {
      try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://smartdoctor.vercel.app',
            'X-Title': 'Hakim Clinical Translator',
          },
          body: JSON.stringify({
            model: AI_MODELS.SECONDARY_FAST,
            max_tokens: 1024,
            messages: [
              {
                role: 'system',
                content: `You are an expert medical interpreter. Translate accurately from ${LANG_NAMES[sourceLang]} to ${LANG_NAMES[targetLang]}. Preserve medical terminology precisely. Output only the translated text.`,
              },
              { role: 'user', content: text },
            ],
          }),
        })
        if (!response.ok) throw new Error('Translation failed')
        const data = await response.json()
        translatedText = data.choices?.[0]?.message?.content?.trim() || text
      } catch {
        return NextResponse.json(
          { error: 'سرویس ترجمه موقتاً در دسترس نیست' },
          { status: 502 },
        )
      }
    }
  }

  let savedNoteId: string | null = null
  if (saveToRecord && patientId) {
    const allowed = await isPatientDoctor(patientId, session!.userId)
    if (!allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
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
  })
}
