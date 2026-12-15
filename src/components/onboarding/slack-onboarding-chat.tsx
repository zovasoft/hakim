'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import {
  ArrowLeft,
  Check,
  CornerDownLeft,
  Edit2,
  Loader2,
  LogOut,
  Search,
  Send,
  SkipForward,
  Stethoscope,
} from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'
import { useUser } from '@/context/user-context'
import type { Language } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { apiFetch, setAuthToken } from '@/lib/api'

const QrInvite = dynamic(() => import('@/components/qr-invite'), { ssr: false })

type OnboardingStepId =
  | 'NAME'
  | 'ROLE'
  | 'A1_REFERRAL'
  | 'A2_CARE_GATE'
  | 'A3_TREATMENT'
  | 'A4_DOCTOR'
  | 'A5_SYMPTOMS'
  | 'A6_LANG_TONE'
  | 'A7_QA'
  | 'B1_SPECIALIZATION'
  | 'B2_LOCATION'
  | 'B3_GOAL'
  | 'B4_LANG_REPORTING'
  | 'B5_INVITE_QR'
  | 'B6_QA'

interface ChatBubble {
  id: string
  sender: 'bot' | 'user'
  text: string
  stepId: OnboardingStepId
  editable?: boolean
  kind?: 'text' | 'qr-card'
  inviteToken?: string
}

interface PublicDoctor {
  id: string
  firstName: string
  lastName: string
  fullName: string
  specialization: string
  inviteToken: string | null
}

interface OnboardingState {
  firstName: string
  lastName: string
  role: 'PATIENT' | 'DOCTOR' | null
  referralSource: string
  hasUpcomingOrRecentCare: boolean
  treatmentType: string
  surgeryDateLabel: string
  doctorId: string
  unlinkedDoctorName: string
  initialSymptoms: string[]
  language: Language
  communicationTone: 'FRIENDLY' | 'FORMAL'
  specialization: string
  clinicalFocus: string
  workplaceType: string
  workplaceName: string
  primaryGoals: string[]
  reportingPreference: string
  inviteToken: string
}

const OPTIONAL_STEPS = new Set<OnboardingStepId>([
  'A1_REFERRAL',
  'A4_DOCTOR',
  'A5_SYMPTOMS',
  'B2_LOCATION',
  'B3_GOAL',
])

const REFERRAL_CHIPS = [
  'لینک اختصاصی پزشک',
  'معرفی پزشک یا کلینیک',
  'جستجو و هوش مصنوعی',
  'معرفی دوستان',
  'شبکه‌های اجتماعی',
]

const PROCEDURE_CHIPS = [
  'جراحی زیبایی / بینی',
  'جراحی ارتوپدی',
  'جراحی عمومی',
  'جراحی دندان و فک',
  'پیگیری بیماری داخلی / قلبی',
  'سایر موارد درمانی',
]

const TIMING_CHIPS = ['امروز', 'چند روز پیش', 'هفته آینده', 'این ماه']

const SYMPTOM_CHIPS = [
  'حالم خوبه و علامت خاصی ندارم',
  'درد',
  'تورم یا کبودی',
  'تب',
  'تهوع یا سرگیجه',
  'سوال دارویی',
]

const DOCTOR_SPECIALIZATIONS = [
  'جراحی عمومی',
  'جراحی پلاستیک و زیبایی',
  'ارتوپدی',
  'قلب و عروق',
  'مغز و اعصاب',
  'زنان و زایمان',
  'گوش، حلق و بینی',
  'داخلی',
  'چشم‌پزشکی',
  'اورولوژی',
  'پوست و مو',
  'دندانپزشکی و فک و صورت',
]

const WORKPLACE_CHIPS = ['مطب شخصی', 'کلینیک تخصصی', 'بیمارستان', 'ترکیبی']

const DOCTOR_GOAL_CHIPS = [
  'پیگیری وضعیت بعد از عمل بیماران',
  'کنترل علائم هشدار',
  'نظم دادن به یادآوری‌ها و گزارش‌ها',
  'بررسی هوشمند آزمایش‌ها',
]

const REPORTING_CHIPS = [
  'خلاصه روزانه + هشدار فوری موارد پرخطر',
  'فقط موارد هشدار و نیاز به بررسی',
  'گزارش کامل در داشبورد',
]

function toPersianDigits(num: number): string {
  const digits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
  return String(num).replace(/\d/g, (d) => digits[Number(d)])
}

export function SlackOnboardingChat({ initialInviteToken }: { initialInviteToken?: string }) {
  const { refreshUser, setLanguage: setCtxLanguage, logout } = useUser()
  const router = useRouter()

  const [step, setStep] = useState<OnboardingStepId>('NAME')
  const [isTyping, setIsTyping] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [qaLoading, setQaLoading] = useState(false)

  const [state, setState] = useState<OnboardingState>({
    firstName: '',
    lastName: '',
    role: null,
    referralSource: initialInviteToken ? 'لینک اختصاصی پزشک' : '',
    hasUpcomingOrRecentCare: false,
    treatmentType: '',
    surgeryDateLabel: '',
    doctorId: '',
    unlinkedDoctorName: '',
    initialSymptoms: [],
    language: 'fa',
    communicationTone: 'FRIENDLY',
    specialization: '',
    clinicalFocus: '',
    workplaceType: '',
    workplaceName: '',
    primaryGoals: [],
    reportingPreference: '',
    inviteToken: initialInviteToken || '',
  })

  // Step-specific interactive inputs
  const [firstNameInput, setFirstNameInput] = useState('')
  const [lastNameInput, setLastNameInput] = useState('')
  const [composerText, setComposerText] = useState('')
  const [treatmentSearch, setTreatmentSearch] = useState('')
  const [selectedProcedure, setSelectedProcedure] = useState('')
  const [selectedTiming, setSelectedTiming] = useState('')
  const [doctorSearch, setDoctorSearch] = useState('')
  const [publicDoctors, setPublicDoctors] = useState<PublicDoctor[]>([])
  const [invitedDoctorName, setInvitedDoctorName] = useState<string | null>(null)
  const [specSearch, setSpecSearch] = useState('')
  const [facilityInput, setFacilityInput] = useState('')
  const [selectedLang, setSelectedLang] = useState<Language>('fa')
  const [selectedTone, setSelectedTone] = useState<'FRIENDLY' | 'FORMAL'>('FRIENDLY')
  const [selectedReporting, setSelectedReporting] = useState(REPORTING_CHIPS[0])

  const [messages, setMessages] = useState<ChatBubble[]>([
    {
      id: 'init-1',
      sender: 'bot',
      stepId: 'NAME',
      text: 'سلام! خوش اومدی به حکیم. من اینجام تا تو مسیر مراقبت و همراهی درمانی کنارت باشم.',
    },
    {
      id: 'init-2',
      sender: 'bot',
      stepId: 'NAME',
      text: 'اول از همه، دوست دارم بدونم چطور صدات کنم؟ اسمت چیه و فامیلت چیه؟',
    },
  ])

  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping, step])

  // Fetch active doctors + resolve inviteToken if provided
  useEffect(() => {
    apiFetch('/api/doctors/public')
      .then((res) => (res.ok ? res.json() : []))
      .then((list: PublicDoctor[]) => {
        if (Array.isArray(list)) setPublicDoctors(list)
      })
      .catch(() => {})

    if (initialInviteToken) {
      apiFetch(`/api/invite/${encodeURIComponent(initialInviteToken)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.doctorName) {
            setInvitedDoctorName(data.doctorName)
          }
          if (data?.doctorId) {
            setState((prev) => ({
              ...prev,
              doctorId: data.doctorId,
              referralSource: 'لینک اختصاصی پزشک',
            }))
          }
        })
        .catch(() => {})
    }
  }, [initialInviteToken])

  const activeQuestion = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender === 'bot' && messages[i].kind !== 'qr-card') {
        return messages[i].text
      }
    }
    return ''
  }, [messages])

  const progress = useMemo(() => {
    const patientOrder: OnboardingStepId[] = [
      'NAME',
      'ROLE',
      'A1_REFERRAL',
      'A2_CARE_GATE',
      'A3_TREATMENT',
      'A4_DOCTOR',
      'A5_SYMPTOMS',
      'A6_LANG_TONE',
      'A7_QA',
    ]
    const doctorOrder: OnboardingStepId[] = [
      'NAME',
      'ROLE',
      'B1_SPECIALIZATION',
      'B2_LOCATION',
      'B3_GOAL',
      'B4_LANG_REPORTING',
      'B5_INVITE_QR',
      'B6_QA',
    ]
    const list = state.role === 'DOCTOR' ? doctorOrder : patientOrder
    const idx = Math.max(0, list.indexOf(step))
    return {
      current: idx + 1,
      total: list.length,
      percent: Math.round(((idx + 1) / list.length) * 100),
    }
  }, [step, state.role])

  const pushBotMessages = (nextStep: OnboardingStepId, botTexts: string[], extra?: Partial<ChatBubble>) => {
    setIsTyping(true)
    setTimeout(() => {
      setIsTyping(false)
      setMessages((prev) => [
        ...prev,
        ...botTexts.map((text, idx) => ({
          id: `bot-${nextStep}-${Date.now()}-${idx}`,
          sender: 'bot' as const,
          stepId: nextStep,
          text,
          ...(idx === botTexts.length - 1 ? extra : {}),
        })),
      ])
      setStep(nextStep)
    }, 320)
  }

  const appendUserBubble = (stepId: OnboardingStepId, text: string) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `user-${stepId}-${Date.now()}`,
        sender: 'user',
        stepId,
        text,
        editable: true,
      },
    ])
  }

  const handleEditStep = (targetStep: OnboardingStepId) => {
    const idx = messages.findIndex((m) => m.sender === 'user' && m.stepId === targetStep)
    if (idx === -1) return
    setMessages((prev) => prev.slice(0, idx))
    setSaveError('')
    setStep(targetStep)
  }

  // Persist onboarding to backend
  const persistOnboarding = async (nextState: OnboardingState): Promise<string | null> => {
    setIsSaving(true)
    setSaveError('')
    try {
      const res = await apiFetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: nextState.role || 'PATIENT',
          firstName: nextState.firstName,
          lastName: nextState.lastName,
          language: nextState.language,
          communicationTone: nextState.communicationTone,
          referralSource: nextState.referralSource || undefined,
          hasUpcomingOrRecentCare: nextState.hasUpcomingOrRecentCare,
          treatmentType: nextState.treatmentType || undefined,
          surgeryDateLabel: nextState.surgeryDateLabel || undefined,
          doctorId: nextState.doctorId || undefined,
          inviteToken: nextState.inviteToken || undefined,
          unlinkedDoctorName: nextState.unlinkedDoctorName || undefined,
          initialSymptoms:
            nextState.initialSymptoms.length > 0 ? nextState.initialSymptoms.join('، ') : undefined,
          specialization: nextState.specialization || undefined,
          clinicalFocus: nextState.clinicalFocus || undefined,
          workplaceType: nextState.workplaceType || undefined,
          workplaceName: nextState.workplaceName || undefined,
          primaryGoal:
            nextState.primaryGoals.length > 0 ? nextState.primaryGoals.join('، ') : undefined,
          reportingPreference: nextState.reportingPreference || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setSaveError(data.error || 'خطا در ذخیره‌سازی اطلاعات')
        return null
      }
      if (data.token) {
        setAuthToken(data.token)
      }
      setCtxLanguage(nextState.language)
      await refreshUser()
      return data.inviteToken || nextState.inviteToken || ''
    } catch {
      setSaveError('خطا در ارتباط با سرور')
      return null
    } finally {
      setIsSaving(false)
    }
  }

  // Step Handlers
  const submitName = (first: string, last: string) => {
    const f = first.trim()
    const l = last.trim()
    if (!f || !l) return
    const next = { ...state, firstName: f, lastName: l }
    setState(next)
    setFirstNameInput(f)
    setLastNameInput(l)
    setComposerText('')
    appendUserBubble('NAME', `${f} ${l}`)
    pushBotMessages('ROLE', [
      `خیلی عالی ${f}. بگو ببینم به عنوان پزشک یا جراح اینجایی یا به عنوان بیمار که تحت درمان یا جراحی هستی؟`,
    ])
  }

  const submitRole = (role: 'PATIENT' | 'DOCTOR', label: string) => {
    const next = { ...state, role }
    setState(next)
    setComposerText('')
    appendUserBubble('ROLE', label)

    if (role === 'DOCTOR') {
      pushBotMessages('B1_SPECIALIZATION', [
        `خوشحالم که همراه ما هستید دکتر ${state.lastName}. تخصص اصلی شما چیه و بیشتر روی چه جراحی‌ها یا درمان‌هایی متمرکز هستید؟`,
      ])
    } else {
      if (initialInviteToken && invitedDoctorName) {
        pushBotMessages('A1_REFERRAL', [
          `ممنون که گفتی ${state.firstName}. می‌بینم که از طریق لینک اختصاصی دکتر ${invitedDoctorName} اومدی. تاییدش می‌کنی یا از مسیر دیگه‌ای آشنا شدی؟`,
        ])
      } else {
        pushBotMessages('A1_REFERRAL', ['ممنون که گفتی. چطور با حکیم آشنا شدی؟'])
      }
    }
  }

  const submitA1Referral = (source: string) => {
    const value = source.trim() || 'رد شد'
    setState((prev) => ({ ...prev, referralSource: source.trim() }))
    setComposerText('')
    appendUserBubble('A1_REFERRAL', value)
    pushBotMessages('A2_CARE_GATE', [
      `ممنون ${state.firstName}. آیا در حال حاضر نوبت معالجه یا جراحی داری (یا اخیراً انجام دادی)؟`,
    ])
  }

  const submitA2CareGate = (hasCare: boolean, label: string) => {
    setState((prev) => ({ ...prev, hasUpcomingOrRecentCare: hasCare }))
    setComposerText('')
    appendUserBubble('A2_CARE_GATE', label)

    if (!hasCare) {
      pushBotMessages('A6_LANG_TONE', [
        `متوجه شدم ${state.firstName}. دوست داری با چه زبانی با هم صحبت کنیم و ترجیح میدی پیام‌ها و یادآوری‌ها چطور باشن؛ رسمی و دقیق یا صمیمی و خودمونی؟`,
      ])
    } else {
      pushBotMessages('A3_TREATMENT', [
        'نوع جراحی یا درمانت چیه و این اتفاق کی افتاده یا قراره کی انجام بشه؟ (مثلاً امروز، چند روز پیش، یا هفته آینده؟)',
      ])
    }
  }

  const submitA3Treatment = (procedure: string, timing: string) => {
    const proc = procedure.trim() || composerText.trim()
    if (!proc) return
    const time = timing.trim() || 'نامشخص'
    setState((prev) => ({
      ...prev,
      treatmentType: proc,
      surgeryDateLabel: time,
    }))
    setComposerText('')
    appendUserBubble('A3_TREATMENT', `${proc}${timing ? ` — ${timing}` : ''}`)

    if (invitedDoctorName && state.doctorId) {
      pushBotMessages('A4_DOCTOR', [
        `ثبت شد (${proc}). پزشک شما «دکتر ${invitedDoctorName}» به‌صورت خودکار انتخاب شده؛ تاییدش می‌کنی یا پزشک دیگه‌ای مد نظرته؟`,
      ])
    } else {
      pushBotMessages('A4_DOCTOR', [
        `ثبت شد (${proc}). پزشک یا جراحت کیه؟ اگه اسمش رو بدی یا کد/لینک مربوطش رو داشته باشی، می‌تونم هماهنگی‌ها رو دقیق‌تر انجام بدم.`,
      ])
    }
  }

  const submitA4Doctor = (docId: string, docName: string) => {
    const label = docName.trim() || 'فعلاً مشخص نکردم'
    setState((prev) => ({
      ...prev,
      doctorId: docId,
      unlinkedDoctorName: docId ? '' : docName.trim(),
    }))
    setComposerText('')
    appendUserBubble('A4_DOCTOR', label)
    pushBotMessages('A5_SYMPTOMS', [
      'الان از نظر جسمی چطوری؟ درد، تورم، تب یا علامت خاصی هست که الان نظرت رو جلب کرده باشه؟',
    ])
  }

  const submitA5Symptoms = (symptoms: string[]) => {
    const cleaned = symptoms.map((s) => s.trim()).filter(Boolean)
    const label = cleaned.length > 0 ? cleaned.join('، ') : 'فعلاً علامتی ثبت نکردم'
    setState((prev) => ({ ...prev, initialSymptoms: cleaned }))
    setComposerText('')
    appendUserBubble('A5_SYMPTOMS', label)
    pushBotMessages('A6_LANG_TONE', [
      'دوست داری با چه زبانی با هم صحبت کنیم و ترجیح میدی پیام‌ها و یادآوری‌ها چطور باشن؛ رسمی و دقیق یا صمیمی و خودمونی؟',
    ])
  }

  const submitA6LangTone = async (lang: Language, tone: 'FRIENDLY' | 'FORMAL') => {
    const nextState: OnboardingState = {
      ...state,
      language: lang,
      communicationTone: tone,
    }
    setState(nextState)
    const langLabel = lang === 'fa' ? 'فارسی' : lang === 'ar' ? 'العربية' : 'English'
    const toneLabel = tone === 'FRIENDLY' ? 'صمیمی و خودمونی' : 'رسمی و دقیق'
    appendUserBubble('A6_LANG_TONE', `${langLabel} — ${toneLabel}`)

    const saved = await persistOnboarding(nextState)
    if (saved !== null) {
      pushBotMessages('A7_QA', [
        `مرسی بابت این توضیحات ${nextState.firstName}. همه اینا رو ثبت کردم تا بتونم دقیق‌تر حواسم بهت باشه. سوال یا نکته دیگه‌ای هست که همین الان بگی؟`,
      ])
    }
  }

  // Doctor Branch Handlers
  const submitB1Specialization = (spec: string, focus: string) => {
    const s = spec.trim() || composerText.trim()
    if (!s) return
    setState((prev) => ({
      ...prev,
      specialization: s,
      clinicalFocus: focus.trim(),
    }))
    setComposerText('')
    appendUserBubble('B1_SPECIALIZATION', focus.trim() ? `${s} (${focus.trim()})` : s)
    pushBotMessages('B2_LOCATION', [
      `عالیه دکتر ${state.lastName}. بیشتر در مطب، کلینیک یا بیمارستان خاصی فعالیت می‌کنید؟`,
    ])
  }

  const submitB2Location = (type: string, name: string) => {
    const t = type.trim()
    const n = name.trim()
    const label = [t, n].filter(Boolean).join(' — ') || 'فعلاً ثبت نشد'
    setState((prev) => ({ ...prev, workplaceType: t, workplaceName: n }))
    setComposerText('')
    appendUserBubble('B2_LOCATION', label)
    pushBotMessages('B3_GOAL', [
      'بیشتر دوست دارید تمرکز سیستم روی چی باشه؟ مثلاً پیگیری وضعیت بعد از عمل بیماران، کنترل علائم هشدار، یا نظم دادن به یادآوری‌ها و گزارش‌ها؟',
    ])
  }

  const submitB3Goal = (goals: string[]) => {
    const cleaned = goals.map((g) => g.trim()).filter(Boolean)
    const label = cleaned.length > 0 ? cleaned.join('، ') : 'همه موارد'
    setState((prev) => ({ ...prev, primaryGoals: cleaned }))
    setComposerText('')
    appendUserBubble('B3_GOAL', label)
    pushBotMessages('B4_LANG_REPORTING', [
      'زبان کاری ترجیحی شما چیه و دوست دارید گزارش‌ها و هشدارهای بیماران به چه شکلی براتون ارسال بشه؟',
    ])
  }

  const submitB4LangReporting = async (lang: Language, reporting: string) => {
    const nextState: OnboardingState = {
      ...state,
      language: lang,
      reportingPreference: reporting,
    }
    setState(nextState)
    const langLabel = lang === 'fa' ? 'فارسی' : lang === 'ar' ? 'العربية' : 'English'
    appendUserBubble('B4_LANG_REPORTING', `${langLabel} — ${reporting}`)

    const token = await persistOnboarding(nextState)
    if (token !== null) {
      setState((prev) => ({ ...prev, inviteToken: token }))
      pushBotMessages(
        'B5_INVITE_QR',
        [
          'یک لینک و کیو آر کد ساخته شده تا برای اتصال بیماراتون و نمایش اطلاعات و پرونده اونها توی پنلتون می‌تونید ازش استفاده کنید، این لینکو به بیمارا بدید.',
        ],
        { kind: 'qr-card', inviteToken: token }
      )
    }
  }

  const advanceB5ToB6 = () => {
    pushBotMessages('B6_QA', [
      `مرسی بابت این توضیحات دکتر ${state.lastName}. همه اینا رو ثبت کردم تا بتونم دقیق‌تر کمکتون کنم. سوال یا نکته دیگه‌ای هست که همین الان بگید؟`,
    ])
  }

  // Scope-bounded Q&A Handler (A7 & B6)
  const submitQaQuestion = async (questionText: string) => {
    const q = questionText.trim()
    if (!q || qaLoading) return
    setComposerText('')
    setMessages((prev) => [
      ...prev,
      { id: `user-qa-${Date.now()}`, sender: 'user', stepId: step, text: q, editable: false },
    ])
    setQaLoading(true)
    try {
      const res = await apiFetch('/api/onboarding/qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          role: state.role || 'PATIENT',
          firstName: state.firstName,
          lastName: state.lastName,
          language: state.language,
        }),
      })
      const data = await res.json()
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-qa-${Date.now()}`,
          sender: 'bot',
          stepId: step,
          text: data.answer || 'پاسخ ثبت شد.',
        },
      ])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-qa-${Date.now()}`,
          sender: 'bot',
          stepId: step,
          text: 'می‌توانید همین الان وارد محیط اصلی حکیم شوید.',
        },
      ])
    } finally {
      setQaLoading(false)
    }
  }

  // Unified composer submit (for natural text input)
  const handleComposerSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const txt = composerText.trim()

    if (step === 'NAME') {
      if (firstNameInput.trim() && lastNameInput.trim()) {
        submitName(firstNameInput, lastNameInput)
      } else if (txt) {
        const parts = txt.split(/\s+/)
        submitName(parts[0] || txt, parts.slice(1).join(' ') || parts[0])
      }
      return
    }

    if (!txt) return

    if (step === 'ROLE') {
      const isDoc = /پزشک|دکتر|جراح|doctor/i.test(txt)
      submitRole(isDoc ? 'DOCTOR' : 'PATIENT', txt)
    } else if (step === 'A1_REFERRAL') {
      submitA1Referral(txt)
    } else if (step === 'A2_CARE_GATE') {
      const noCare = /نه|خیر|ندارم|no/i.test(txt)
      submitA2CareGate(!noCare, txt)
    } else if (step === 'A3_TREATMENT') {
      submitA3Treatment(selectedProcedure || txt, selectedTiming)
    } else if (step === 'A4_DOCTOR') {
      submitA4Doctor('', txt)
    } else if (step === 'A5_SYMPTOMS') {
      submitA5Symptoms([...state.initialSymptoms, txt])
    } else if (step === 'B1_SPECIALIZATION') {
      submitB1Specialization(specSearch || txt, txt)
    } else if (step === 'B2_LOCATION') {
      submitB2Location(state.workplaceType || 'مرکز درمانی', txt)
    } else if (step === 'B3_GOAL') {
      submitB3Goal([...state.primaryGoals, txt])
    } else if (step === 'A7_QA' || step === 'B6_QA') {
      submitQaQuestion(txt)
    }
  }

  const handleSkip = () => {
    if (step === 'A1_REFERRAL') submitA1Referral('')
    else if (step === 'A4_DOCTOR') submitA4Doctor('', '')
    else if (step === 'A5_SYMPTOMS') submitA5Symptoms([])
    else if (step === 'B2_LOCATION') submitB2Location('', '')
    else if (step === 'B3_GOAL') submitB3Goal([])
  }

  const filteredProcedures = PROCEDURE_CHIPS.filter((p) =>
    p.toLowerCase().includes(treatmentSearch.trim().toLowerCase())
  )
  const filteredDoctors = publicDoctors.filter((d) =>
    `${d.fullName} ${d.specialization}`.toLowerCase().includes(doctorSearch.trim().toLowerCase())
  )
  const filteredSpecs = DOCTOR_SPECIALIZATIONS.filter((s) =>
    s.toLowerCase().includes(specSearch.trim().toLowerCase())
  )

  return (
    <div className="min-h-screen bg-white dark:bg-[#0a0a0a] text-slate-900 dark:text-white flex flex-col" dir="rtl">
      {/* Top Header with Progress */}
      <header className="sticky top-0 z-30 border-b border-slate-100 dark:border-white/10 bg-white/90 dark:bg-[#0a0a0a]/90 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                آشنایی با حکیم
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                گام {toPersianDigits(progress.current)} از {toPersianDigits(progress.total)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              await logout()
              router.replace('/login')
            }}
            className="min-h-11 px-3 rounded-xl text-xs font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-4 h-4 stroke-[1.5]" />
            <span>خروج</span>
          </button>
        </div>
        <div className="h-1 w-full bg-slate-100 dark:bg-white/5">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      </header>

      {/* Message Stream */}
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto space-y-4 pb-8">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                'flex flex-col gap-2',
                msg.sender === 'user' ? 'items-end' : 'items-start'
              )}
            >
              <div
                className={cn(
                  'max-w-[88%] sm:max-w-[78%] rounded-3xl px-5 py-3.5 text-sm sm:text-base leading-relaxed',
                  msg.sender === 'bot'
                    ? 'bg-slate-50 dark:bg-[#0f0f0f] border border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-100 rounded-ts-md'
                    : 'bg-emerald-600 text-white rounded-te-md'
                )}
              >
                <p>{msg.text}</p>
              </div>

              {msg.kind === 'qr-card' && msg.inviteToken && (
                <div className="w-full max-w-sm rounded-3xl border border-emerald-200 dark:border-emerald-900/50 bg-slate-50/70 dark:bg-[#0f0f0f] p-5 space-y-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400 break-all font-mono" dir="ltr">
                    {typeof window !== 'undefined'
                      ? `${window.location.origin}/join/${msg.inviteToken}`
                      : `/join/${msg.inviteToken}`}
                  </div>
                  <QrInvite inviteToken={msg.inviteToken} />
                </div>
              )}

              {msg.sender === 'user' && msg.editable && step !== 'A7_QA' && step !== 'B6_QA' && (
                <button
                  type="button"
                  onClick={() => handleEditStep(msg.stepId)}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 px-2 py-1 rounded-lg transition-colors"
                >
                  <Edit2 className="w-3 h-3 stroke-[1.5]" />
                  <span>ویرایش</span>
                </button>
              )}
            </div>
          ))}

          {(isTyping || isSaving || qaLoading) && (
            <div className="flex items-start">
              <div className="rounded-3xl rounded-ts-md bg-slate-50 dark:bg-[#0f0f0f] border border-slate-200/80 dark:border-white/10 px-4 py-3 text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                <span>{isSaving ? 'در حال ذخیره اطلاعات...' : 'حکیم در حال نوشتن...'}</span>
              </div>
            </div>
          )}

          {saveError && (
            <div className="rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-950/30 p-3 text-sm text-red-700 dark:text-red-300">
              {saveError}
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </main>

      {/* Slack-Style Bottom Composer & Contextual Controls */}
      <footer className="sticky bottom-0 z-30 border-t border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur-xl">
        <div className="max-w-3xl mx-auto px-4 py-3 sm:py-4 space-y-3">
          {/* Reply Context Banner */}
          {activeQuestion && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-50 dark:bg-[#0f0f0f] border border-slate-200/70 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300">
              <CornerDownLeft className="w-3.5 h-3.5 text-emerald-600 shrink-0 stroke-[1.5]" />
              <span className="truncate">در پاسخ به: {activeQuestion}</span>
            </div>
          )}

          {/* Step-specific interactive controls above composer */}
          {step === 'NAME' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Input
                value={firstNameInput}
                onChange={(e) => setFirstNameInput(e.target.value)}
                placeholder="نام (مثلاً: علی)"
                className="h-11 rounded-2xl bg-slate-50 dark:bg-[#0f0f0f] border-slate-200 dark:border-white/10"
              />
              <div className="flex gap-2">
                <Input
                  value={lastNameInput}
                  onChange={(e) => setLastNameInput(e.target.value)}
                  placeholder="نام خانوادگی (مثلاً: رضایی)"
                  className="h-11 rounded-2xl bg-slate-50 dark:bg-[#0f0f0f] border-slate-200 dark:border-white/10"
                />
                <Button
                  type="button"
                  disabled={!firstNameInput.trim() || !lastNameInput.trim()}
                  onClick={() => submitName(firstNameInput, lastNameInput)}
                  className="min-h-11 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
                >
                  تایید
                </Button>
              </div>
            </div>
          )}

          {step === 'ROLE' && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => submitRole('PATIENT', 'بیمار هستم (تحت درمان یا جراحی)')}
                className="min-h-11 rounded-2xl border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300"
              >
                بیمار هستم (تحت درمان یا جراحی)
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => submitRole('DOCTOR', 'پزشک یا جراح هستم')}
                className="min-h-11 rounded-2xl border-teal-200 dark:border-teal-800/50 bg-teal-50/50 dark:bg-teal-950/20 hover:bg-teal-100 text-teal-800 dark:text-teal-300"
              >
                پزشک یا جراح هستم
              </Button>
            </div>
          )}

          {step === 'A1_REFERRAL' && (
            <div className="flex flex-wrap gap-2">
              {REFERRAL_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => submitA1Referral(chip)}
                  className={cn(
                    'min-h-11 px-3.5 rounded-2xl border text-xs sm:text-sm font-medium transition-colors',
                    state.referralSource === chip
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f0f0f] hover:border-emerald-400'
                  )}
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          {step === 'A2_CARE_GATE' && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => submitA2CareGate(true, 'بله، نوبت دارم یا جراحی کردم')}
                className="min-h-11 rounded-2xl border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300"
              >
                بله، نوبت دارم یا جراحی کردم
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => submitA2CareGate(false, 'نه، فعلاً نوبت خاصی ندارم')}
                className="min-h-11 rounded-2xl border-slate-200 dark:border-white/10"
              >
                نه، فعلاً نوبت خاصی ندارم
              </Button>
            </div>
          )}

          {step === 'A3_TREATMENT' && (
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-3.5" />
                <Input
                  value={treatmentSearch}
                  onChange={(e) => setTreatmentSearch(e.target.value)}
                  placeholder="جستجوی نوع جراحی یا درمان..."
                  className="h-11 ps-10 rounded-2xl bg-slate-50 dark:bg-[#0f0f0f] border-slate-200 dark:border-white/10 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {filteredProcedures.map((proc) => (
                  <button
                    key={proc}
                    type="button"
                    onClick={() => setSelectedProcedure(proc)}
                    className={cn(
                      'min-h-10 px-3 rounded-xl border text-xs font-medium transition-colors',
                      selectedProcedure === proc
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f0f0f]'
                    )}
                  >
                    {proc}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {TIMING_CHIPS.map((timing) => (
                  <button
                    key={timing}
                    type="button"
                    onClick={() => setSelectedTiming(timing)}
                    className={cn(
                      'min-h-10 px-3 rounded-xl border text-xs font-medium transition-colors',
                      selectedTiming === timing
                        ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f0f0f]'
                    )}
                  >
                    {timing}
                  </button>
                ))}
                {(selectedProcedure || composerText.trim()) && (
                  <Button
                    type="button"
                    onClick={() => submitA3Treatment(selectedProcedure, selectedTiming)}
                    className="min-h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                  >
                    ثبت و ادامه
                  </Button>
                )}
              </div>
            </div>
          )}

          {step === 'A4_DOCTOR' && (
            <div className="space-y-2.5">
              {invitedDoctorName && state.doctorId && (
                <Button
                  type="button"
                  onClick={() => submitA4Doctor(state.doctorId, `دکتر ${invitedDoctorName}`)}
                  className="min-h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white gap-2 text-sm"
                >
                  <Stethoscope className="w-4 h-4 stroke-[1.5]" />
                  <span>تایید دکتر {invitedDoctorName}</span>
                </Button>
              )}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-3.5" />
                <Input
                  value={doctorSearch}
                  onChange={(e) => setDoctorSearch(e.target.value)}
                  placeholder="جستجوی نام پزشک در حکیم..."
                  className="h-11 ps-10 rounded-2xl bg-slate-50 dark:bg-[#0f0f0f] border-slate-200 dark:border-white/10 text-sm"
                />
              </div>
              {filteredDoctors.length > 0 && (
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {filteredDoctors.slice(0, 6).map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => submitA4Doctor(doc.id, `دکتر ${doc.fullName}`)}
                      className="min-h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f0f0f] hover:border-emerald-400 text-xs font-medium"
                    >
                      دکتر {doc.fullName}
                      {doc.specialization ? ` (${doc.specialization})` : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 'A5_SYMPTOMS' && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {SYMPTOM_CHIPS.map((sym) => {
                  const selected = state.initialSymptoms.includes(sym)
                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => {
                        setState((prev) => ({
                          ...prev,
                          initialSymptoms: selected
                            ? prev.initialSymptoms.filter((x) => x !== sym)
                            : [...prev.initialSymptoms, sym],
                        }))
                      }}
                      className={cn(
                        'min-h-10 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors',
                        selected
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f0f0f]'
                      )}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                      <span>{sym}</span>
                    </button>
                  )
                })}
                <Button
                  type="button"
                  onClick={() => submitA5Symptoms(state.initialSymptoms)}
                  className="min-h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                >
                  ثبت وضعیت
                </Button>
              </div>
            </div>
          )}

          {step === 'A6_LANG_TONE' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { code: 'fa', label: 'فارسی' },
                    { code: 'ar', label: 'العربية' },
                    { code: 'en', label: 'English' },
                  ] as const
                ).map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setSelectedLang(l.code)}
                    className={cn(
                      'min-h-10 px-3.5 rounded-xl border text-xs font-semibold',
                      selectedLang === l.code
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-white/10'
                    )}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTone('FRIENDLY')}
                  className={cn(
                    'min-h-10 px-3.5 rounded-xl border text-xs font-semibold',
                    selectedTone === 'FRIENDLY'
                      ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                      : 'border-slate-200 dark:border-white/10'
                  )}
                >
                  صمیمی و خودمونی
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTone('FORMAL')}
                  className={cn(
                    'min-h-10 px-3.5 rounded-xl border text-xs font-semibold',
                    selectedTone === 'FORMAL'
                      ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                      : 'border-slate-200 dark:border-white/10'
                  )}
                >
                  رسمی و دقیق
                </button>
                <Button
                  type="button"
                  disabled={isSaving}
                  onClick={() => submitA6LangTone(selectedLang, selectedTone)}
                  className="min-h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  ذخیره و ادامه
                </Button>
              </div>
            </div>
          )}

          {step === 'B1_SPECIALIZATION' && (
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-3.5" />
                <Input
                  value={specSearch}
                  onChange={(e) => setSpecSearch(e.target.value)}
                  placeholder="جستجوی تخصص پزشکی..."
                  className="h-11 ps-10 rounded-2xl bg-slate-50 dark:bg-[#0f0f0f] border-slate-200 dark:border-white/10 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {filteredSpecs.map((spec) => (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => submitB1Specialization(spec, composerText)}
                    className="min-h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f0f0f] hover:border-emerald-400 text-xs font-medium"
                  >
                    {spec}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 'B2_LOCATION' && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {WORKPLACE_CHIPS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, workplaceType: loc }))}
                    className={cn(
                      'min-h-10 px-3 rounded-xl border text-xs font-medium',
                      state.workplaceType === loc
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-white/10'
                    )}
                  >
                    {loc}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={facilityInput}
                  onChange={(e) => setFacilityInput(e.target.value)}
                  placeholder="نام مرکز یا مطب (اختیاری)"
                  className="h-11 rounded-2xl bg-slate-50 dark:bg-[#0f0f0f] border-slate-200 dark:border-white/10 text-sm"
                />
                <Button
                  type="button"
                  onClick={() =>
                    submitB2Location(state.workplaceType || 'مطب شخصی', facilityInput)
                  }
                  className="min-h-11 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs shrink-0"
                >
                  ثبت محل
                </Button>
              </div>
            </div>
          )}

          {step === 'B3_GOAL' && (
            <div className="flex flex-wrap gap-1.5">
              {DOCTOR_GOAL_CHIPS.map((goal) => {
                const selected = state.primaryGoals.includes(goal)
                return (
                  <button
                    key={goal}
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        primaryGoals: selected
                          ? prev.primaryGoals.filter((g) => g !== goal)
                          : [...prev.primaryGoals, goal],
                      }))
                    }
                    className={cn(
                      'min-h-10 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5',
                      selected
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-white/10'
                    )}
                  >
                    {selected && <Check className="w-3.5 h-3.5" />}
                    <span>{goal}</span>
                  </button>
                )
              })}
              <Button
                type="button"
                onClick={() => submitB3Goal(state.primaryGoals)}
                className="min-h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
              >
                ثبت اولویت‌ها
              </Button>
            </div>
          )}

          {step === 'B4_LANG_REPORTING' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { code: 'fa', label: 'فارسی' },
                    { code: 'en', label: 'English' },
                    { code: 'ar', label: 'العربية' },
                  ] as const
                ).map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setSelectedLang(l.code)}
                    className={cn(
                      'min-h-10 px-3.5 rounded-xl border text-xs font-semibold',
                      selectedLang === l.code
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-white/10'
                    )}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {REPORTING_CHIPS.map((rep) => (
                  <button
                    key={rep}
                    type="button"
                    onClick={() => setSelectedReporting(rep)}
                    className={cn(
                      'min-h-10 px-3 rounded-xl border text-xs font-medium',
                      selectedReporting === rep
                        ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                        : 'border-slate-200 dark:border-white/10'
                    )}
                  >
                    {rep}
                  </button>
                ))}
                <Button
                  type="button"
                  disabled={isSaving}
                  onClick={() => submitB4LangReporting(selectedLang, selectedReporting)}
                  className="min-h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  ساخت لینک دعوت و ادامه
                </Button>
              </div>
            </div>
          )}

          {step === 'B5_INVITE_QR' && (
            <div className="flex justify-end">
              <Button
                type="button"
                onClick={advanceB5ToB6}
                className="min-h-12 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-2"
              >
                <span>ادامه</span>
                <ArrowLeft className="w-4 h-4 stroke-[2]" />
              </Button>
            </div>
          )}

          {(step === 'A7_QA' || step === 'B6_QA') && (
            <div className="flex justify-end">
              <Button
                type="button"
                onClick={() =>
                  router.push(
                    step === 'B6_QA' ? '/doctor?welcome=1' : '/chat?welcome=1'
                  )
                }
                className="min-h-12 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-2"
              >
                <span>{step === 'B6_QA' ? 'ورود به پنل پزشک' : 'ورود به محیط حکیم'}</span>
                <ArrowLeft className="w-4 h-4 stroke-[2]" />
              </Button>
            </div>
          )}

          {/* Unified Slack-style Input Composer */}
          {step !== 'B5_INVITE_QR' && (
            <form onSubmit={handleComposerSubmit} className="flex items-center gap-2">
              {OPTIONAL_STEPS.has(step) && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSkip}
                  className="min-h-11 px-3 rounded-2xl border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300 gap-1.5 shrink-0"
                >
                  <SkipForward className="w-3.5 h-3.5 stroke-[1.5]" />
                  <span>رد شدن / فعلاً نه</span>
                </Button>
              )}

              <Input
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                placeholder={
                  step === 'A7_QA' || step === 'B6_QA'
                    ? 'سوالی درباره نحوه کار حکیم یا حریم خصوصی دارید بنویسید...'
                    : 'پیام یا پاسخ خود را اینجا بنویسید...'
                }
                className="h-12 rounded-2xl bg-slate-50 dark:bg-[#0f0f0f] border-slate-200 dark:border-white/10 text-sm sm:text-base"
              />

              <Button
                type="submit"
                disabled={isSaving || qaLoading}
                aria-label="ارسال پاسخ"
                className="min-h-12 min-w-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
              >
                <Send className="w-4 h-4 stroke-[2]" />
              </Button>
            </form>
          )}
        </div>
      </footer>
    </div>
  )
}
