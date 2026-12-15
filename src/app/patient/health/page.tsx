'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  FlaskConical,
  HeartPulse,
  Save,
  ShieldCheck,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { apiFetch } from '@/lib/api'

interface HealthInsightsResponse {
  healthProfile: {
    age: number | null
    gender: string
    underlyingDiseases: string
    currentMedications: string
    drugAllergies: string
    previousSurgeries: string
    lifestyleData: {
      sleepHours: string
      activityLevel: string
      smokingStatus: string
      familyHistory: string
    }
  }
  suggestions: Array<{
    id: string
    title: string
    why: string
    preparation: string
    disclaimer: string
  }>
  patterns: string[]
  trendSeries: Array<{
    dateLabel: string
    painScore: number
    temperature: number | null
  }>
}

export default function PatientHealthPage() {
  const { toast } = useToast()

  const [data, setData] = useState<HealthInsightsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [saving, setSaving] = useState(false)

  // Progressive profile form
  const [age, setAge] = useState('')
  const [gender, setGender] = useState<'male' | 'female'>('female')
  const [underlyingDiseases, setUnderlyingDiseases] = useState('')
  const [currentMedications, setCurrentMedications] = useState('')
  const [drugAllergies, setDrugAllergies] = useState('')
  const [previousSurgeries, setPreviousSurgeries] = useState('')
  const [sleepHours, setSleepHours] = useState('7')
  const [activityLevel, setActivityLevel] = useState('moderate')
  const [smokingStatus, setSmokingStatus] = useState('none')
  const [familyHistory, setFamilyHistory] = useState('')

  const loadInsights = useCallback(async () => {
    try {
      const res = await apiFetch('/api/patient/health-insights')
      if (!res.ok) throw new Error('Failed')
      const json: HealthInsightsResponse = await res.json()
      setData(json)
      const hp = json.healthProfile
      setAge(hp.age ? String(hp.age) : '')
      setGender(hp.gender === 'male' ? 'male' : 'female')
      setUnderlyingDiseases(hp.underlyingDiseases || '')
      setCurrentMedications(hp.currentMedications || '')
      setDrugAllergies(hp.drugAllergies || '')
      setPreviousSurgeries(hp.previousSurgeries || '')
      setSleepHours(hp.lifestyleData.sleepHours || '7')
      setActivityLevel(hp.lifestyleData.activityLevel || 'moderate')
      setSmokingStatus(hp.lifestyleData.smokingStatus || 'none')
      setFamilyHistory(hp.lifestyleData.familyHistory || '')
    } catch {
      toast({ variant: 'destructive', description: 'خطا در بارگذاری پایش سلامت' })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadInsights()
  }, [loadInsights])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      const res = await apiFetch('/api/patient/health-insights', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          age: age.trim() ? Number(age) : null,
          gender,
          underlyingDiseases,
          currentMedications,
          drugAllergies,
          previousSurgeries,
          lifestyleData: {
            sleepHours,
            activityLevel,
            smokingStatus,
            familyHistory,
          },
        }),
      })
      if (!res.ok) throw new Error('Failed')
      toast({ description: 'پروفایل سلامت به‌روزرسانی و پیشنهادها بازمحاسبه شدند' })
      await loadInsights()
    } catch {
      toast({ variant: 'destructive', description: 'خطا در ذخیره پروفایل سلامت' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-56 rounded-3xl" />
        <Skeleton className="h-56 rounded-3xl" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
          پایش سلامت و پیشگیری هوشمند
        </h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
          تکمیل تدریجی پروفایل سلامت، پیشنهاد چکاپ‌های پیشگیرانه و ردیابی الگوهای پنهان
        </p>
      </div>

      {/* Progressive Health Profile */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <HeartPulse className="w-5 h-5 stroke-[1.5] text-emerald-600" />
            <span>پروفایل سلامت تدریجی</span>
          </h2>

          <div className="flex items-center gap-1.5">
            {[
              { id: 1 as const, label: '۱. پایه' },
              { id: 2 as const, label: '۲. سوابق و داروها' },
              { id: 3 as const, label: '۳. سبک زندگی' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={cn(
                  'min-h-11 px-3 rounded-xl text-xs font-bold border transition-colors',
                  step === s.id
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/10',
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="hp-age">سن (سال)</Label>
                <Input
                  id="hp-age"
                  type="number"
                  min={1}
                  max={120}
                  dir="ltr"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="min-h-11 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label>جنسیت</Label>
                <Select
                  value={gender}
                  onValueChange={(v) => setGender(v === 'male' ? 'male' : 'female')}
                >
                  <SelectTrigger className="min-h-11 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="female">زن</SelectItem>
                    <SelectItem value="male">مرد</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="hp-diseases">بیماری‌های زمینه‌ای (اختیاری)</Label>
                <Input
                  id="hp-diseases"
                  value={underlyingDiseases}
                  onChange={(e) => setUnderlyingDiseases(e.target.value)}
                  placeholder="مثلاً: دیابت، فشار خون"
                  className="min-h-11 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-meds">داروهای مصرفی فعلی</Label>
                <Input
                  id="hp-meds"
                  value={currentMedications}
                  onChange={(e) => setCurrentMedications(e.target.value)}
                  placeholder="مثلاً: متفورمین، لووتیروکسین"
                  className="min-h-11 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-allergy">حساسیت دارویی</Label>
                <Input
                  id="hp-allergy"
                  value={drugAllergies}
                  onChange={(e) => setDrugAllergies(e.target.value)}
                  placeholder="مثلاً: پنی‌سیلین"
                  className="min-h-11 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-surg">سابقه جراحی قبلی</Label>
                <Input
                  id="hp-surg"
                  value={previousSurgeries}
                  onChange={(e) => setPreviousSurgeries(e.target.value)}
                  className="min-h-11 rounded-xl"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="hp-sleep">میانگین خواب شبانه (ساعت)</Label>
                <Input
                  id="hp-sleep"
                  type="number"
                  min={2}
                  max={16}
                  dir="ltr"
                  value={sleepHours}
                  onChange={(e) => setSleepHours(e.target.value)}
                  className="min-h-11 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label>سطح فعالیت بدنی</Label>
                <Select value={activityLevel} onValueChange={setActivityLevel}>
                  <SelectTrigger className="min-h-11 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">کم‌تحرک</SelectItem>
                    <SelectItem value="moderate">متوسط (پیاده‌روی منظم)</SelectItem>
                    <SelectItem value="high">فعال و ورزشی</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>مصرف دخانیات</Label>
                <Select value={smokingStatus} onValueChange={setSmokingStatus}>
                  <SelectTrigger className="min-h-11 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">بدون مصرف</SelectItem>
                    <SelectItem value="occasional">گاهی</SelectItem>
                    <SelectItem value="smoker">مصرف منظم</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-family">سابقه خانوادگی مهم</Label>
                <Input
                  id="hp-family"
                  value={familyHistory}
                  onChange={(e) => setFamilyHistory(e.target.value)}
                  placeholder="مثلاً: سابقه دیابت یا قلبی در خانواده"
                  className="min-h-11 rounded-xl"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={saving}
              className="min-h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
            >
              <Save className="w-4 h-4 stroke-[1.75]" />
              <span>{saving ? 'در حال ذخیره...' : 'ذخیره و به‌روزرسانی تحلیل'}</span>
            </Button>
          </div>
        </form>
      </section>

      {/* AI Lab & Checkup Suggestion Engine */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <FlaskConical className="w-5 h-5 stroke-[1.5] text-emerald-600" />
          <span>پیشنهاد چکاپ و آزمایش‌های پیشگیرانه</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data?.suggestions.map((sug) => (
            <div
              key={sug.id}
              className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/50 dark:bg-white/5 p-4 space-y-2.5"
            >
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 stroke-[1.75] text-emerald-600 shrink-0" />
                <span>{sug.title}</span>
              </h3>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <strong className="font-bold">دلیل پیشنهاد:</strong> {sug.why}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                <strong className="font-bold">آمادگی پیش از آزمایش:</strong> {sug.preparation}
              </p>
              <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-1.5 rounded-xl flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{sug.disclaimer}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Trend & Pattern Watch */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <TrendingUp className="w-5 h-5 stroke-[1.5] text-emerald-600" />
          <span>ردیاب روندهای پنهان</span>
        </h2>

        <div className="space-y-2">
          {data?.patterns.map((p, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/50 dark:bg-white/5 px-4 py-3 text-sm text-slate-700 dark:text-slate-200 flex items-start gap-2"
            >
              <Activity className="w-4 h-4 stroke-[1.75] text-emerald-600 mt-0.5 shrink-0" />
              <span>{p}</span>
            </div>
          ))}
        </div>

        {data && data.trendSeries.length > 0 && (
          <div className="h-60 w-full pt-2" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trendSeries} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="dateLabel" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 10]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="painScore"
                  name="درد (۰-۱۰)"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  )
}
