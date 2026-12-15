'use client'

import React, { useState, useEffect, useRef } from 'react'
import { useUser } from '@/context/user-context'
import { t, type Language } from '@/lib/i18n'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { BrandLogo } from '@/components/brand-logo'
import {
  ChevronRight,
  ChevronLeft,
  User,
  Stethoscope,
  Loader2,
  Heart,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'

interface OnboardingData {
  firstName: string
  lastName: string
  phone: string
  age: string
  location: string
  language: Language
  role: 'DOCTOR' | 'PATIENT'
  specialization: string
  level: 'specialist' | 'subspecialist' | 'general'
  department: string
}

interface ConversationalOnboardingProps {
  onComplete: () => void
  /** Pre-set referringDoctorId when coming from an invite link */
  referringDoctorId?: string
}

/** Steps that use AI to extract a structured value from free text */
const AI_EXTRACT_STEPS = new Set(['specialization', 'department'])

/** Steps that use button choices (no keyboard input needed) */
const CHOICE_STEPS = new Set(['language', 'role', 'level'])

interface StepConfig {
  key: string
  /** i18n key for the question bubble */
  questionKey: string
  type: 'choice' | 'text' | 'number' | 'ai-text'
}

const BASE_STEPS: StepConfig[] = [
  { key: 'language', questionKey: 'onboarding.welcome', type: 'choice' },
  { key: 'role', questionKey: 'onboarding.step0Title', type: 'choice' },
  { key: 'name', questionKey: 'onboarding.step1Title', type: 'text' },
  { key: 'phone', questionKey: 'onboarding.step2Title', type: 'text' },
]

const DOCTOR_STEPS: StepConfig[] = [
  { key: 'specialization', questionKey: 'onboarding.doctorSpecializationTitle', type: 'ai-text' },
  { key: 'level', questionKey: 'onboarding.doctorLevelTitle', type: 'choice' },
  { key: 'department', questionKey: 'onboarding.doctorDepartmentTitle', type: 'ai-text' },
]

const FINAL_STEPS: StepConfig[] = [
  { key: 'age', questionKey: 'onboarding.step3Title', type: 'number' },
  { key: 'location', questionKey: 'onboarding.step4Title', type: 'text' },
]

function toEnglishDigits(str: string): string {
  const persianMap: Record<string, string> = {
    '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
    '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  }
  const arabicMap: Record<string, string> = {
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
    '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  }
  return str.split('').map(c => persianMap[c] || arabicMap[c] || c).join('')
}

export function ConversationalOnboarding({
  onComplete,
  referringDoctorId,
}: ConversationalOnboardingProps) {
  const { setProfile, setLanguage: setCtxLanguage } = useUser()

  const [language, setLanguage] = useState<Language>('en')
  const [currentStep, setCurrentStep] = useState(0)
  const [data, setData] = useState<OnboardingData>({
    firstName: '',
    lastName: '',
    phone: '',
    age: '',
    location: '',
    language: 'en',
    role: 'PATIENT',
    specialization: '',
    level: 'specialist',
    department: '',
  })

  // Input state for the current step
  const [inputValue, setInputValue] = useState('')
  const [error, setError] = useState('')
  const [aiLoading, setAiLoading] = useState(false)

  // Chat history — array of { question, answer } pairs already confirmed
  const [chatHistory, setChatHistory] = useState<{ question: string; answer: string }[]>([])

  const inputRef = useRef<HTMLInputElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const steps: StepConfig[] =
    data.role === 'DOCTOR'
      ? [...BASE_STEPS, ...DOCTOR_STEPS, ...FINAL_STEPS]
      : [...BASE_STEPS, ...FINAL_STEPS]

  const step = steps[currentStep]
  const isRTL = language === 'fa' || language === 'ar'
  const isPatient = data.role === 'PATIENT'

  // Focus input when step changes
  useEffect(() => {
    if (!CHOICE_STEPS.has(step.key)) {
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [currentStep, step.key])

  // Scroll to bottom whenever history grows
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatHistory, currentStep])

  // ── Validation ────────────────────────────────────────────────────────────
  function validate(stepKey: string, value: string): string {
    if (stepKey === 'name') {
      if (!data.firstName.trim()) return t(language, 'onboarding.firstName') + ' الزامی است'
      if (!data.lastName.trim()) return t(language, 'onboarding.lastName') + ' الزامی است'
      return ''
    }
    if (stepKey === 'phone') {
      const clean = toEnglishDigits(value).replace(/\D/g, '')
      if (!value.trim()) return 'شماره تماس الزامی است'
      if (clean.length < 10) return 'شماره تماس معتبر نیست'
      return ''
    }
    if (stepKey === 'age') {
      const n = parseInt(toEnglishDigits(value))
      if (!value.trim() || isNaN(n) || n < 1 || n > 150) return 'لطفاً یک سن معتبر وارد کنید'
      return ''
    }
    if (!value.trim()) return 'این فیلد الزامی است'
    return ''
  }

  // ── AI field extraction ───────────────────────────────────────────────────
  async function extractWithAI(field: string, freeText: string): Promise<string> {
    const systemPrompt =
      field === 'specialization'
        ? 'Extract the medical specialization from the user text. Return ONLY a short, clean specialization name in the same language as input (e.g. "Cardiology", "قلب و عروق"). No extra text.'
        : 'Extract the hospital/clinic/department name from the user text. Return ONLY the name, no extra text.'

    const res = await apiFetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: freeText }],
        systemOverride: systemPrompt,
      }),
    })

    if (!res.ok) return freeText // fallback to raw input

    const reader = res.body?.getReader()
    const decoder = new TextDecoder()
    let extracted = ''

    if (reader) {
      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          if (!line.trim()) continue
          try {
            const chunk = JSON.parse(line)
            if (chunk.type === 'content') extracted += chunk.content
          } catch { /* skip */ }
        }
      }
    }

    return extracted.trim() || freeText
  }

  // ── Advance step ──────────────────────────────────────────────────────────
  async function advance(displayAnswer: string, dataUpdate: Partial<OnboardingData>) {
    const questionText = t(language, step.questionKey)
    setChatHistory(prev => [...prev, { question: questionText, answer: displayAnswer }])
    const newData = { ...data, ...dataUpdate }
    setData(newData)
    setInputValue('')
    setError('')

    if (currentStep < steps.length - 1) {
      setCurrentStep(prev => prev + 1)
    } else {
      await finish(newData)
    }
  }

  // ── Complete onboarding ───────────────────────────────────────────────────
  async function finish(finalData: OnboardingData) {
    const profilePayload = {
      firstName: finalData.firstName,
      lastName: finalData.lastName,
      phone: finalData.phone,
      age: parseInt(toEnglishDigits(finalData.age)),
      location: finalData.location,
      language: finalData.language,
      role: finalData.role,
      onboardingCompleted: true,
      specialization: finalData.specialization,
      level: finalData.level,
      department: finalData.department,
      ...(referringDoctorId ? { referringDoctorId } : {}),
    }

    try {
      await apiFetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profilePayload),
      })
    } catch (err) {
      console.error('Failed to save profile:', err)
    }

    setProfile({
      firstName: finalData.firstName,
      lastName: finalData.lastName,
      phone: finalData.phone,
      age: parseInt(toEnglishDigits(finalData.age)),
      location: finalData.location,
      language: finalData.language,
      role: finalData.role,
      onboardingCompleted: true,
      specialization: finalData.specialization,
      level: finalData.level,
      department: finalData.department,
      createdAt: new Date(),
    })
    setCtxLanguage(finalData.language)
    onComplete()
  }

  // ── Go back ───────────────────────────────────────────────────────────────
  function handleBack() {
    if (currentStep === 0) return
    setChatHistory(prev => prev.slice(0, -1))
    setCurrentStep(prev => prev - 1)
    setInputValue('')
    setError('')
  }

  // ── Handle choice selection ───────────────────────────────────────────────
  function handleChoiceSelect(value: string, label: string) {
    if (step.key === 'language') {
      const lang = value as Language
      setLanguage(lang)
      setCtxLanguage(lang)
      advance(label, { language: lang })
    } else if (step.key === 'role') {
      advance(label, { role: value as 'DOCTOR' | 'PATIENT' })
    } else if (step.key === 'level') {
      advance(label, { level: value as OnboardingData['level'] })
    }
  }

  // ── Handle text/number submit ─────────────────────────────────────────────
  async function handleTextSubmit() {
    if (step.key === 'name') {
      const err = validate('name', '')
      if (err) { setError(err); return }
      const display = `${data.firstName} ${data.lastName}`
      await advance(display, {})
      return
    }

    const err = validate(step.key, inputValue)
    if (err) { setError(err); return }

    if (AI_EXTRACT_STEPS.has(step.key)) {
      setAiLoading(true)
      try {
        const extracted = await extractWithAI(step.key, inputValue)
        const update: Partial<OnboardingData> = step.key === 'specialization'
          ? { specialization: extracted }
          : { department: extracted }
        await advance(extracted, update)
      } finally {
        setAiLoading(false)
      }
    } else {
      const update: Partial<OnboardingData> = {}
      ;(update as any)[step.key] = step.key === 'phone' ? toEnglishDigits(inputValue) : inputValue
      await advance(inputValue, update)
    }
  }

  // ── Render helpers ────────────────────────────────────────────────────────
  const minFontClass = isPatient ? 'text-xl' : 'text-lg'
  const inputFontClass = isPatient ? 'text-xl' : 'text-base'

  function renderChoices() {
    if (step.key === 'language') {
      return (
        <div className="flex flex-col gap-3 w-full">
          {(['en', 'fa', 'ar'] as Language[]).map(lang => (
            <button
              key={lang}
              onClick={() => handleChoiceSelect(lang, lang === 'en' ? 'English' : lang === 'fa' ? 'فارسی' : 'العربية')}
              className={`p-4 rounded-2xl border-2 transition-all duration-200 font-bold ${minFontClass} text-right ${
                language === lang
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'border-black/5 dark:border-white/10 bg-black/5 dark:bg-white/5 text-slate-600 dark:text-gray-300 hover:border-emerald-400/40'
              }`}
            >
              {lang === 'en' && 'English'}
              {lang === 'fa' && 'فارسی'}
              {lang === 'ar' && 'العربية'}
            </button>
          ))}
        </div>
      )
    }

    if (step.key === 'role') {
      return (
        <div className="flex flex-col gap-3 w-full">
          {[
            { id: 'PATIENT', icon: User, labelKey: 'onboarding.patient' },
            { id: 'DOCTOR', icon: Stethoscope, labelKey: 'onboarding.doctor' },
          ].map(item => (
            <button
              key={item.id}
              onClick={() => handleChoiceSelect(item.id, t(language, item.labelKey))}
              className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-all duration-200 ${minFontClass} ${
                data.role === item.id
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 scale-[1.01]'
                  : 'border-black/5 dark:border-white/10 bg-black/5 dark:bg-white/5 text-slate-600 dark:text-gray-300 hover:border-emerald-400/40'
              }`}
            >
              <div className={`p-3 rounded-xl ${data.role === item.id ? 'bg-emerald-500 text-white' : 'bg-white dark:bg-[#030712] text-slate-400 border border-black/5 dark:border-white/5'}`}>
                <item.icon className="w-5 h-5" />
              </div>
              <span className="font-bold">{t(language, item.labelKey)}</span>
            </button>
          ))}
        </div>
      )
    }

    if (step.key === 'level') {
      const levels = [
        { id: 'general', label: language === 'fa' ? 'پزشک عمومی' : language === 'ar' ? 'طبيب عام' : 'General Practitioner' },
        { id: 'specialist', label: language === 'fa' ? 'متخصص' : language === 'ar' ? 'متخصص' : 'Specialist' },
        { id: 'subspecialist', label: language === 'fa' ? 'فوق تخصص' : language === 'ar' ? 'فوق تخصص' : 'Subspecialist' },
      ]
      return (
        <div className="flex flex-col gap-3 w-full">
          {levels.map(lvl => (
            <button
              key={lvl.id}
              onClick={() => handleChoiceSelect(lvl.id, lvl.label)}
              className={`p-4 rounded-2xl border-2 font-bold text-right transition-all duration-200 ${minFontClass} ${
                data.level === lvl.id
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'border-black/5 dark:border-white/10 bg-black/5 dark:bg-white/5 text-slate-600 dark:text-gray-300 hover:border-emerald-400/40'
              }`}
            >
              {lvl.label}
            </button>
          ))}
        </div>
      )
    }

    return null
  }

  function renderInput() {
    if (step.key === 'name') {
      return (
        <div className="flex flex-col gap-3 w-full">
          <Input
            ref={inputRef}
            type="text"
            placeholder={t(language, 'onboarding.firstName')}
            value={data.firstName}
            onChange={e => { setData(prev => ({ ...prev, firstName: e.target.value })); setError('') }}
            onKeyDown={e => e.key === 'Enter' && handleTextSubmit()}
            className={`h-14 px-5 rounded-2xl bg-black/5 dark:bg-[#030712]/50 border-black/5 dark:border-white/10 ${inputFontClass} text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500/50`}
          />
          <Input
            type="text"
            placeholder={t(language, 'onboarding.lastName')}
            value={data.lastName}
            onChange={e => { setData(prev => ({ ...prev, lastName: e.target.value })); setError('') }}
            onKeyDown={e => e.key === 'Enter' && handleTextSubmit()}
            className={`h-14 px-5 rounded-2xl bg-black/5 dark:bg-[#030712]/50 border-black/5 dark:border-white/10 ${inputFontClass} text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500/50`}
          />
        </div>
      )
    }

    return (
      <Input
        ref={inputRef}
        type={step.type === 'number' ? 'text' : 'text'}
        inputMode={step.type === 'number' ? 'numeric' : 'text'}
        placeholder={t(language, `onboarding.${step.key}`)}
        value={inputValue}
        onChange={e => { setInputValue(e.target.value); setError('') }}
        onKeyDown={e => e.key === 'Enter' && !aiLoading && handleTextSubmit()}
        className={`w-full h-14 px-5 rounded-2xl bg-black/5 dark:bg-[#030712]/50 border-black/5 dark:border-white/10 ${inputFontClass} text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500/50`}
        disabled={aiLoading}
      />
    )
  }

  // ── Chat bubble ───────────────────────────────────────────────────────────
  const progress = steps.length > 1 ? currentStep / (steps.length - 1) : 0

  return (
    <div
      className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-white dark:bg-[#030712] transition-colors duration-500"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Ambient blobs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-emerald-500/10 dark:bg-emerald-500/5 blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-500/10 dark:bg-blue-500/5 blur-[120px] animate-pulse [animation-delay:2s]" />
      </div>

      <div className="relative z-10 w-full max-w-[500px] px-4 py-10 flex flex-col gap-6">
        {/* Brand */}
        <div className="flex items-center justify-center gap-2">
          <BrandLogo size="xs" />
          <span className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-gray-500">Hakim Health</span>
        </div>

        {/* Progress bar */}
        {currentStep > 0 && (
          <div className="flex gap-1.5">
            {steps.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${
                  i <= currentStep
                    ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]'
                    : 'bg-slate-200 dark:bg-gray-800'
                }`}
              />
            ))}
          </div>
        )}

        {/* Chat history */}
        <div className="flex flex-col gap-4">
          {chatHistory.map((item, i) => (
            <div key={i} className="flex flex-col gap-2">
              {/* System question bubble */}
              <div className="flex items-end gap-2">
                <div className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                  <Heart className="w-3.5 h-3.5 text-emerald-500" />
                </div>
                <div className="bg-slate-100 dark:bg-[#0f172a] border border-black/5 dark:border-white/5 rounded-2xl rounded-bl-sm px-4 py-3 max-w-[85%]">
                  <p className="text-sm text-slate-500 dark:text-gray-400">{item.question}</p>
                </div>
              </div>
              {/* User answer bubble */}
              <div className="flex justify-end">
                <div className="bg-emerald-500 text-white rounded-2xl rounded-br-sm px-4 py-3 max-w-[85%]">
                  <p className={`font-semibold ${isPatient ? 'text-base' : 'text-sm'}`}>{item.answer}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Current question bubble */}
        <div className="flex items-end gap-2 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
            <Heart className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="bg-slate-100 dark:bg-[#0f172a] border border-black/5 dark:border-white/5 rounded-2xl rounded-bl-sm px-4 py-3 max-w-[85%]">
            <p className={`font-semibold text-slate-800 dark:text-white ${minFontClass}`}>
              {step.key === 'language'
                ? 'Welcome to Hakim / به حکیم خوش آمدید / أهلاً بك في حکیم'
                : t(language, step.questionKey)}
            </p>
            {step.key === 'specialization' && (
              <p className="text-sm text-slate-500 dark:text-gray-400 mt-1">{t(language, 'onboarding.doctorSpecializationSubtitle')}</p>
            )}
            {step.key === 'department' && (
              <p className="text-sm text-slate-500 dark:text-gray-400 mt-1">{t(language, 'onboarding.doctorDepartmentSubtitle')}</p>
            )}
          </div>
        </div>

        {/* Input area */}
        <div className="bg-white/70 dark:bg-[#0f172a]/80 backdrop-blur-xl rounded-3xl border border-black/5 dark:border-white/5 shadow-xl p-6 flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
          {CHOICE_STEPS.has(step.key) ? renderChoices() : renderInput()}

          {error && (
            <p className="text-red-500 text-sm font-semibold px-1">{error}</p>
          )}

          {/* Submit button — only for text/number steps */}
          {!CHOICE_STEPS.has(step.key) && (
            <Button
              onClick={handleTextSubmit}
              disabled={aiLoading}
              className="h-13 w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-2xl shadow-[0_8px_24px_-8px_rgba(16,185,129,0.4)] transition-all duration-300 flex items-center justify-center gap-2"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>{language === 'fa' ? 'در حال پردازش...' : language === 'ar' ? 'جارٍ المعالجة...' : 'Processing...'}</span>
                </>
              ) : (
                <>
                  <span className={`${minFontClass} font-bold`}>
                    {currentStep === steps.length - 1
                      ? t(language, 'onboarding.finish')
                      : t(language, 'onboarding.next')}
                  </span>
                  {isRTL
                    ? <ChevronLeft className="w-5 h-5" />
                    : <ChevronRight className="w-5 h-5" />}
                </>
              )}
            </Button>
          )}

          {/* Back button */}
          {currentStep > 0 && (
            <button
              onClick={handleBack}
              disabled={aiLoading}
              className="text-sm font-semibold text-slate-400 hover:text-emerald-500 transition-colors flex items-center justify-center gap-1"
            >
              {isRTL
                ? <ChevronRight className="w-4 h-4" />
                : <ChevronLeft className="w-4 h-4" />}
              {t(language, 'onboarding.previous')}
            </button>
          )}
        </div>

        <div ref={bottomRef} />
      </div>
    </div>
  )
}
