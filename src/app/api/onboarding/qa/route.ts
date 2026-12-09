import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { AI_MODELS } from '@/lib/ai-models'

const qaSchema = z.object({
  question: z.string().trim().min(1),
  role: z.enum(['PATIENT', 'DOCTOR']).default('PATIENT'),
  firstName: z.string().trim().optional(),
  lastName: z.string().trim().optional(),
  language: z.enum(['fa', 'ar', 'en']).default('fa'),
})

function getFallbackAnswer(role: 'PATIENT' | 'DOCTOR', language: 'fa' | 'ar' | 'en'): string {
  if (language === 'en') {
    return role === 'DOCTOR'
      ? 'Hakim helps you monitor post-op patients, review alerts and lab results, and connect patients via your invite link/QR code. You can enter your doctor dashboard now to explore all tools.'
      : 'Hakim keeps your health data confidential, reminds you of care steps, and connects you with your doctor. For clinical diagnoses, please consult your physician directly or enter the main chat.'
  }
  if (language === 'ar') {
    return role === 'DOCTOR'
      ? 'يساعدك حكيم على متابعة المرضى بعد العمليات ومراجعة التنبيهات والفحوصات وربط المرضى عبر رابط الدعوة. يمكنك الدخول إلى لوحة الطبيب الآن.'
      : 'يحافظ حكيم على سرية بياناتك ويساعدك في التذكيرات ومتابعة الأعراض والتواصل مع طبيبك. للتشخيص المباشر يُرجى استشارة الطبيب.'
  }
  return role === 'DOCTOR'
    ? 'حکیم برای پیگیری وضعیت بیماران، مدیریت هشدارها، بررسی آزمایش‌ها و اتصال مستقیم بیماران از طریق لینک و QR کد طراحی شده است. می‌توانید همین حالا وارد پنل پزشک شوید.'
    : 'اطلاعات شما در حکیم محرمانه می‌ماند و هدف آن یادآوری مراقبت‌ها، پیگیری علائم و هماهنگی بهتر با پزشک است (نه جایگزین تشخیص مستقیم پزشک). می‌توانید همین الان وارد محیط حکیم شوید.'
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session?.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const parsed = qaSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'سوال نامعتبر است' }, { status: 400 })
    }

    const { question, role, firstName, lastName, language } = parsed.data
    const apiKey = process.env.OPENROUTER_API_KEY

    if (!apiKey) {
      return NextResponse.json({ answer: getFallbackAnswer(role, language) })
    }

    const systemPrompt = `You are Hakim's onboarding assistant.
Your scope is STRICTLY limited to explaining:
1. How Hakim works (${role === 'DOCTOR' ? 'doctor panel, patient monitoring, alert review, invite links & QR codes' : 'care reminders, symptom tracking, doctor connection, lab uploads'}).
2. Data privacy and confidentiality in Hakim.
3. Next steps inside the platform.

Rules:
- Address the user naturally (${role === 'DOCTOR' ? `دکتر ${lastName || ''}` : firstName || 'دوست عزیز'}).
- Respond in ${language === 'fa' ? 'Persian (Farsi)' : language === 'ar' ? 'Arabic' : 'English'} with a calm, concise tone (2-4 sentences max).
- If the user asks for a medical diagnosis, medication dosage, or unrelated off-topic question, politely decline and explain that this onboarding step only covers how Hakim works, and they can ask their physician or continue into the main Hakim workspace.`

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://hakim.health',
        'X-Title': 'Hakim Onboarding Q&A',
      },
      body: JSON.stringify({
        model: AI_MODELS.SECONDARY_FAST,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: question },
        ],
        max_tokens: 300,
        temperature: 0.4,
      }),
    })

    if (!response.ok) {
      return NextResponse.json({ answer: getFallbackAnswer(role, language) })
    }

    const result = await response.json()
    const answer = result?.choices?.[0]?.message?.content?.trim() || getFallbackAnswer(role, language)
    return NextResponse.json({ answer })
  } catch (error) {
    console.error('Onboarding QA error:', error)
    return NextResponse.json({ answer: getFallbackAnswer('PATIENT', 'fa') })
  }
}
