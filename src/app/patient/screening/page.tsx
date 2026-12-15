'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useUser } from '@/context/user-context'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/use-toast'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  HeartPulse,
  Info,
  RotateCcw,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from 'lucide-react'
import type { ScreeningAnswers } from '@/lib/screening-rules'
import { apiFetch } from '@/lib/api'

const FAMILY_CONDITIONS = [
  { key: 'diabetes', label: 'دیابت' },
  { key: 'hypertension', label: 'فشار خون بالا' },
  { key: 'heart', label: 'بیماری‌های قلبی' },
  { key: 'cancer', label: 'سرطان' },
  { key: 'other', label: 'سایر بیماری‌های مزمن' },
]

const ACTIVITY_LEVELS = [
  { value: 'sedentary', label: 'کم‌تحرک' },
  { value: 'light', label: 'سبک' },
  { value: 'moderate', label: 'متوسط' },
  { value: 'active', label: 'فعال' },
]

const CHRONIC_CONDITIONS = [
  { key: 'diabetes', label: 'دیابت' },
  { key: 'hypertension', label: 'فشار خون بالا' },
  { key: 'heartDisease', label: 'بیماری قلبی' },
  { key: 'highCholesterol', label: 'کلسترول بالا' },
]

const LIFESTYLE_TOGGLES = [
  { key: 'smoking', label: 'سیگار می‌کشم' },
  { key: 'alcohol', label: 'الکل مصرف می‌کنم' },
  { key: 'overweight', label: 'اضافه وزن دارم' },
  { key: 'stress', label: 'استرس مزمن دارم' },
  { key: 'poorSleep', label: 'کیفیت خواب من ضعیف است' },
]

type ToggleKey =
  | 'smoking'
  | 'alcohol'
  | 'overweight'
  | 'stress'
  | 'poorSleep'
  | 'diabetes'
  | 'hypertension'
  | 'heartDisease'
  | 'highCholesterol'

interface ScreeningResult {
  id: string
  riskScore: number
  warnings: string[]
  createdAt: string
}

export default function ScreeningPage() {
  const { user, profile, authLoading } = useUser()
  const router = useRouter()
  const { toast } = useToast()

  const [patientId, setPatientId] = useState<string | null>(null)
  const [checkingAccount, setCheckingAccount] = useState(true)
  const [step, setStep] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<ScreeningResult | null>(null)

  const [family, setFamily] = useState<Record<string, boolean>>({})
  const [age, setAge] = useState('')
  const [activityLevel, setActivityLevel] = useState('')
  const [chronic, setChronic] = useState<Record<string, boolean>>({})
  const [lifestyle, setLifestyle] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (authLoading || !user || profile?.role !== 'PATIENT') return
    ;(async () => {
      try {
        const res = await apiFetch('/api/patient/me')
        if (res.ok) {
          const data = await res.json()
          setPatientId(data.patient?.id ?? null)
        }
      } catch {
        // keep null
      } finally {
        setCheckingAccount(false)
      }
    })()
  }, [user, profile, authLoading])

  if (authLoading || !user || profile?.role !== 'PATIENT') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0a0a0a]">
        <Activity className="w-6 h-6 text-emerald-500 animate-pulse" />
      </div>
    )
  }

  if (checkingAccount) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0a0a0a]">
        <Activity className="w-6 h-6 text-emerald-500 animate-pulse" />
      </div>
    )
  }

  if (!patientId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0a0a0a] px-4" dir="rtl">
        <Card className="max-w-md w-full rounded-3xl border-none shadow-lg bg-white dark:bg-[#151515] p-8 text-center space-y-4">
          <div className="h-16 w-16 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center text-amber-500">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">پرونده پزشکی شما یافت نشد</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            برای انجام ارزیابی سلامت، ابتدا از طریق لینک دعوت پزشک خود ثبت‌نام کنید تا پرونده شما ایجاد شود.
          </p>
          <Button onClick={() => router.push('/chat')} className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-2xl">
            بازگشت به صفحه اصلی
          </Button>
        </Card>
      </div>
    )
  }

  const anyFamily = Object.values(family).some(Boolean)

  const handleToggle = (
    setter: React.Dispatch<React.SetStateAction<Record<string, boolean>>>,
    key: string,
  ) => setter((prev) => ({ ...prev, [key]: !prev[key] }))

  const buildAnswers = (): ScreeningAnswers => {
    const answers: ScreeningAnswers = { familyHistory: anyFamily }
    if (age.trim()) answers.age = parseInt(age, 10)
    if (activityLevel) answers.activityLevel = activityLevel
    for (const key of [...CHRONIC_CONDITIONS.map((c) => c.key), ...LIFESTYLE_TOGGLES.map((t) => t.key)]) {
      const map = [...CHRONIC_CONDITIONS, ...LIFESTYLE_TOGGLES].some((c) => c.key === key)
      const source = map ? chronic : lifestyle
      if (source[key]) (answers as Record<string, unknown>)[key] = true
    }
    return answers
  }

  const handleCalculate = async () => {
    setSubmitting(true)
    try {
      const res = await apiFetch('/api/screening', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientId, ...buildAnswers() }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ variant: 'destructive', title: 'خطا', description: data.error || 'محاسبه انجام نشد.' })
        return
      }
      setResult(data)
    } catch {
      toast({ variant: 'destructive', title: 'خطا', description: 'ارتباط با سرور برقرار نشد.' })
    } finally {
      setSubmitting(false)
    }
  }

  const reset = () => {
    setStep(0)
    setResult(null)
    setFamily({})
    setChronic({})
    setLifestyle({})
    setAge('')
    setActivityLevel('')
  }

  const resultLevel =
    result && result.riskScore >= 70
      ? { label: 'خطر بالا', color: 'text-red-600', bar: 'bg-red-500', bg: 'bg-red-50 dark:bg-red-900/20' }
      : result && result.riskScore >= 35
        ? { label: 'خطر متوسط', color: 'text-amber-600', bar: 'bg-amber-500', bg: 'bg-amber-50 dark:bg-amber-900/20' }
        : { label: 'خطر پایین', color: 'text-green-600', bar: 'bg-green-500', bg: 'bg-green-50 dark:bg-green-900/20' }

  const steps = ['سابقه خانوادگی', 'سبک زندگی', 'بررسی نهایی']

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/40 to-white dark:from-[#0a0a0a] dark:to-[#0a0a0a] px-4 py-10" dir="rtl">
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="h-14 w-14 mx-auto rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center text-white shadow-lg shadow-green-500/20">
            <HeartPulse className="h-7 w-7" />
          </div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white">ارزیابی ریسک سلامت</h1>
          <p className="text-slate-500 dark:text-slate-400">به چند سؤال کوتاه پاسخ دهید تا وضعیت سلامت خود را بسنجید.</p>
        </div>

        {/* Stepper */}
        <div className="flex items-center justify-center gap-2">
          {steps.map((label, i) => (
            <div key={label} className="flex items-center gap-2">
              <div
                className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold ${
                  i <= step ? 'bg-emerald-500 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                }`}
              >
                {i + 1}
              </div>
              <span className={`text-xs font-bold ${i <= step ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                {label}
              </span>
              {i < steps.length - 1 && <div className="w-6 h-px bg-slate-200 dark:bg-slate-800" />}
            </div>
          ))}
        </div>

        <Card className="rounded-3xl border-none shadow-xl shadow-emerald-500/5 bg-white dark:bg-[#151515]">
          <CardContent className="p-8 space-y-6">
            {step === 0 && (
              <div className="space-y-6">
                <div className="space-y-1">
                  <h2 className="text-xl font-black text-slate-900 dark:text-white">سابقه خانوادگی</h2>
                  <p className="text-sm text-slate-500">کدام یک از این بیماری‌ها در خانواده شما (والدین، خواهر/برادر) وجود دارد؟</p>
                </div>
                <div className="space-y-3">
                  {FAMILY_CONDITIONS.map((c) => (
                    <label
                      key={c.key}
                      className={`flex items-center gap-3 rounded-2xl border p-4 cursor-pointer transition-colors ${
                        family[c.key]
                          ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-600/40 dark:bg-emerald-900/20'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50'
                      }`}
                    >
                      <Checkbox
                        checked={family[c.key]}
                        onCheckedChange={() => handleToggle(setFamily, c.key)}
                        className="h-5 w-5 rounded-md border-slate-300 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
                      />
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{c.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-8">
                <div className="space-y-4">
                  <h2 className="text-xl font-black text-slate-900 dark:text-white">سبک زندگی و اطلاعات</h2>

                  <div>
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block mb-2">سن</label>
                    <Input
                      type="number"
                      min={0}
                      max={120}
                      placeholder="مثلاً ۴۵"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="h-12 rounded-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block mb-2">سطح فعالیت بدنی</label>
                    <div className="grid grid-cols-2 gap-2">
                      {ACTIVITY_LEVELS.map((a) => (
                        <button
                          key={a.value}
                          onClick={() => setActivityLevel(a.value)}
                          className={`rounded-2xl border p-3 text-sm font-bold transition-colors ${
                            activityLevel === a.value
                              ? 'border-emerald-400 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400'
                              : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="font-black text-slate-900 dark:text-white">عادات شخصی</h3>
                  {LIFESTYLE_TOGGLES.map((t) => (
                    <label
                      key={t.key}
                      className={`flex items-center gap-3 rounded-2xl border p-4 cursor-pointer transition-colors ${
                        lifestyle[t.key]
                          ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-600/40 dark:bg-emerald-900/20'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50'
                      }`}
                    >
                      <Checkbox
                        checked={lifestyle[t.key]}
                        onCheckedChange={() => handleToggle(setLifestyle, t.key)}
                        className="h-5 w-5 rounded-md border-slate-300 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
                      />
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{t.label}</span>
                    </label>
                  ))}
                </div>

                <div className="space-y-3">
                  <h3 className="font-black text-slate-900 dark:text-white">بیماری‌های مزمن (تشخیص داده‌شده)</h3>
                  {CHRONIC_CONDITIONS.map((c) => (
                    <label
                      key={c.key}
                      className={`flex items-center gap-3 rounded-2xl border p-4 cursor-pointer transition-colors ${
                        chronic[c.key]
                          ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-600/40 dark:bg-emerald-900/20'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50'
                      }`}
                    >
                      <Checkbox
                        checked={chronic[c.key]}
                        onCheckedChange={() => handleToggle(setChronic, c.key)}
                        className="h-5 w-5 rounded-md border-slate-300 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
                      />
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{c.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center text-emerald-600">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <h2 className="text-xl font-black text-slate-900 dark:text-white">بررسی نهایی و محاسبه</h2>
                </div>
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  <div className="flex items-center justify-between p-4">
                    <span className="text-sm font-bold text-slate-500">سابقه خانوادگی</span>
                    <span className="text-sm font-black text-slate-900 dark:text-white">{anyFamily ? 'دارد' : 'ندارد'}</span>
                  </div>
                  <div className="flex items-center justify-between p-4">
                    <span className="text-sm font-bold text-slate-500">سن</span>
                    <span className="text-sm font-black text-slate-900 dark:text-white">{age ? `${age} سال` : '—'}</span>
                  </div>
                  <div className="flex items-center justify-between p-4">
                    <span className="text-sm font-bold text-slate-500">سطح فعالیت</span>
                    <span className="text-sm font-black text-slate-900 dark:text-white">
                      {ACTIVITY_LEVELS.find((a) => a.value === activityLevel)?.label ?? '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-4">
                    <span className="text-sm font-bold text-slate-500">عادات شخصی</span>
                    <span className="text-sm font-black text-slate-900 dark:text-white">
                      {LIFESTYLE_TOGGLES.filter((t) => lifestyle[t.key]).map((t) => t.label).join('، ') || 'ندارد'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-4">
                    <span className="text-sm font-bold text-slate-500">بیماری‌های مزمن</span>
                    <span className="text-sm font-black text-slate-900 dark:text-white">
                      {CHRONIC_CONDITIONS.filter((c) => chronic[c.key]).map((c) => c.label).join('، ') || 'ندارد'}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-2xl bg-blue-50 dark:bg-blue-900/20 p-4 text-blue-700 dark:text-blue-400 text-sm">
                  <Info className="h-5 w-5 shrink-0" />
                  <p>
                    این ارزیابی صرفاً بر اساس قواعد پزشکی انجام می‌شود و جایگزین نظر پزشک نیست. در صورت بالا بودن ریسک، به پزشک خود مراجعه کنید.
                  </p>
                </div>
              </div>
            )}

            {result && (
              <div className="space-y-6">
                <div className={`rounded-3xl ${resultLevel.bg} p-8 text-center space-y-4`}>
                  <div className="text-6xl font-black text-slate-900 dark:text-white">{result.riskScore}</div>
                  <div className={`text-2xl font-black ${resultLevel.color}`}>
                    {resultLevel.label}
                  </div>
                  <div className="h-3 rounded-full bg-white dark:bg-slate-800 overflow-hidden max-w-xs mx-auto">
                    <div
                      className={`h-full rounded-full ${resultLevel.bar} transition-all duration-1000`}
                      style={{ width: `${result.riskScore}%` }}
                    />
                  </div>
                </div>

                {result.warnings.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-amber-500" />
                      توصیه‌های مهم
                    </h3>
                    {result.warnings.map((w, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-3 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-900/10 p-4 text-sm text-amber-800 dark:text-amber-300"
                      >
                        <Stethoscope className="h-4 w-4 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">{w}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <Button
                    onClick={reset}
                    variant="outline"
                    className="flex-1 rounded-2xl border-slate-200 text-slate-600 dark:text-slate-300"
                  >
                    <RotateCcw className="h-4 w-4 ml-2" />
                    ارزیابی مجدد
                  </Button>
                  <Button
                    onClick={() => router.push('/patient/dashboard')}
                    className="flex-1 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold"
                  >
                    بازگشت به داشبورد
                  </Button>
                </div>
              </div>
            )}

            {!result && (
              <div className="flex gap-3 pt-2">
                {step > 0 && (
                  <Button
                    onClick={() => setStep((s) => s - 1)}
                    variant="outline"
                    className="rounded-2xl border-slate-200 text-slate-600 dark:text-slate-300"
                  >
                    <ArrowRight className="h-4 w-4 ml-2" />
                    قبلی
                  </Button>
                )}
                {step < 2 ? (
                  <Button
                    onClick={() => setStep((s) => s + 1)}
                    className="flex-1 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold"
                  >
                    ادامه
                    <ArrowLeft className="h-4 w-4 mr-2" />
                  </Button>
                ) : (
                  <Button
                    onClick={handleCalculate}
                    disabled={submitting}
                    className="flex-1 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold"
                  >
                    {submitting ? (
                      <>
                        <Activity className="h-5 w-5 ml-2 animate-spin" />
                        در حال محاسبه...
                      </>
                    ) : (
                      <>
                        <HeartPulse className="h-5 w-5 ml-2" />
                        محاسبه ریسک
                      </>
                    )}
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
          <UserRound className="h-4 w-4" />
          {profile?.firstName} {profile?.lastName}
        </div>
      </div>
    </div>
  )
}
