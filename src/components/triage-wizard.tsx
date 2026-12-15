'use client'

import { useState } from 'react'
import { Stethoscope, Search, ChevronLeft, Star, MapPin, Building2, Loader2, UserPlus, CheckCircle2, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { useUser } from '@/context/user-context'
import { useToast } from '@/hooks/use-toast'
import { apiFetch } from '@/lib/api'

// Common symptom shortcuts for quick selection (Requirement 8.3)
const COMMON_SYMPTOMS = [
  { label: 'درد قفسه سینه', value: 'chest pain' },
  { label: 'سردرد', value: 'headache' },
  { label: 'تنگی نفس', value: 'shortness of breath' },
  { label: 'تهوع', value: 'nausea' },
  { label: 'درد شکم', value: 'abdominal pain' },
  { label: 'سرگیجه', value: 'dizziness' },
  { label: 'درد مفاصل', value: 'joint pain' },
  { label: 'تب', value: 'fever' },
  { label: 'سرفه', value: 'cough' },
  { label: 'خارش پوست', value: 'itching' },
  { label: 'اضطراب', value: 'anxiety' },
  { label: 'خستگی', value: 'fatigue' },
]

const SPECIALTY_LABELS: Record<string, string> = {
  cardiology: 'قلب و عروق',
  neurology: 'مغز و اعصاب',
  orthopedics: 'ارتوپدی',
  gastroenterology: 'گوارش',
  dermatology: 'پوست',
  pulmonology: 'ریه',
  endocrinology: 'غدد و متابولیسم',
  urology: 'اورولوژی',
  ophthalmology: 'چشم',
  ent: 'گوش، حلق و بینی',
  psychiatry: 'روانپزشکی',
  general: 'پزشک عمومی',
}

interface DoctorLocation {
  id: string
  clinicName: string
  address: string
  workingHours: string | null
}

interface Doctor {
  id: string
  userId: string
  firstName: string | null
  lastName: string | null
  specialization: string | null
  department: string | null
  location: string | null
  sponsored: boolean
  locations?: DoctorLocation[]
}

interface TriageResult {
  specialty: string
  symptomTags: string[]
  doctors: Doctor[]
}

type Step = 'input' | 'loading' | 'results'

export function TriageWizard() {
  const { user, profile } = useUser()
  const { toast } = useToast()
  const [step, setStep] = useState<Step>('input')
  const [freeText, setFreeText] = useState('')
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([])
  const [result, setResult] = useState<TriageResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [connecting, setConnecting] = useState<string | null>(null)
  const [connectedDoctors, setConnectedDoctors] = useState<Set<string>>(new Set())

  const isPatient = profile?.role === 'PATIENT'

  const toggleSymptom = (value: string) => {
    setSelectedSymptoms(prev =>
      prev.includes(value) ? prev.filter(s => s !== value) : [...prev, value]
    )
  }

  // Build combined symptom string from free-text + selected chips
  const buildSymptomsPayload = (): string => {
    const parts: string[] = []
    if (freeText.trim()) parts.push(freeText.trim())
    if (selectedSymptoms.length > 0) parts.push(selectedSymptoms.join(', '))
    return parts.join('. ')
  }

  const handleSubmit = async () => {
    const symptoms = buildSymptomsPayload()
    if (!symptoms) return

    setError(null)
    setStep('loading')

    try {
      const res = await apiFetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symptoms }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'خطا در پردازش')
      }

      const data: TriageResult = await res.json()
      setResult(data)
      setStep('results')
    } catch (err) {
      console.error('[triage-wizard]', err)
      setError(err instanceof Error ? err.message : 'خطایی رخ داد. لطفاً دوباره تلاش کنید.')
      setStep('input')
    }
  }

  const handleReset = () => {
    setStep('input')
    setFreeText('')
    setSelectedSymptoms([])
    setResult(null)
    setError(null)
  }

  // POST to /api/patients/connect to add a row in the PatientDoctor junction
  const handleConnect = async (doctorUserId: string) => {
    setConnecting(doctorUserId)
    try {
      const res = await apiFetch('/api/patients/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doctorUserId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast({
          variant: 'destructive',
          title: 'خطا در اتصال',
          description: data.error || 'اتصال به پزشک ممکن نشد.',
        })
        return
      }
      setConnectedDoctors((prev) => new Set(prev).add(doctorUserId))
      toast({ title: 'اتصال برقرار شد', description: 'این پزشک به پرونده شما اضافه شد.' })
    } catch {
      toast({ variant: 'destructive', title: 'خطا', description: 'ارتباط با سرور برقرار نشد.' })
    } finally {
      setConnecting(null)
    }
  }

  if (step === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-6 text-center">
        <div className="h-20 w-20 rounded-3xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center text-green-600">
          <Loader2 className="h-10 w-10 animate-spin" />
        </div>
        <div className="space-y-2">
          <p className="text-xl font-black text-slate-900 dark:text-white">در حال تحلیل علائم...</p>
          <p className="text-slate-500 dark:text-slate-400 text-sm">هوش مصنوعی علائم شما را بررسی می‌کند</p>
        </div>
      </div>
    )
  }

  if (step === 'results' && result) {
    const specialtyLabel = SPECIALTY_LABELS[result.specialty] ?? result.specialty

    return (
      <div className="space-y-8 animate-in fade-in duration-500">
        {/* Specialty result */}
        <div className="rounded-[2rem] bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border border-green-100 dark:border-green-900/30 p-8 text-center space-y-4">
          <div className="h-16 w-16 rounded-2xl bg-green-100 dark:bg-green-900/40 text-green-600 flex items-center justify-center mx-auto">
            <Stethoscope className="h-8 w-8 stroke-[1.5]" />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-bold text-green-600 dark:text-green-400 uppercase tracking-widest">تخصص پیشنهادی</p>
            <h2 className="text-3xl font-black text-slate-900 dark:text-white">{specialtyLabel}</h2>
          </div>

          {result.symptomTags.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {result.symptomTags.map(tag => (
                <Badge
                  key={tag}
                  className="bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-medium px-3 py-1"
                >
                  {tag}
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Doctor list (Requirements 8.4, 8.5) */}
        <div className="space-y-4">
          <h3 className="text-xl font-black text-slate-900 dark:text-white">
            پزشکان متخصص
          </h3>

          {result.doctors.length === 0 ? (
            <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 p-10 text-center">
              <Stethoscope className="h-10 w-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">
                هیچ پزشک فعالی در این تخصص یافت نشد
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {result.doctors.map(doctor => {
                const isConnected = connectedDoctors.has(doctor.userId)
                return (
                  <Card
                    key={doctor.id}
                    className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none overflow-hidden hover:border-green-200 dark:hover:border-green-900/50 transition-all duration-300"
                  >
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div className="h-12 w-12 rounded-xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center text-green-600 font-bold text-lg shrink-0">
                            {doctor.lastName?.[0] ?? 'د'}
                          </div>
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-black text-slate-900 dark:text-white text-base">
                                دکتر {doctor.firstName} {doctor.lastName}
                              </p>
                              {/* Sponsored badge — Requirement 8.5 */}
                              {doctor.sponsored && (
                                <Badge className="bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-none rounded-full text-xs gap-1 px-2">
                                  <Star className="h-3 w-3 fill-current" />
                                  ویژه
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-3 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                              {doctor.specialization && (
                                <span className="font-medium text-green-600 dark:text-green-400">
                                  {SPECIALTY_LABELS[doctor.specialization] ?? doctor.specialization}
                                </span>
                              )}
                              {doctor.department && (
                                <span className="flex items-center gap-1">
                                  <Building2 className="h-3 w-3" />
                                  {doctor.department}
                                </span>
                              )}
                              {doctor.location && (
                                <span className="flex items-center gap-1">
                                  <MapPin className="h-3 w-3" />
                                  {doctor.location}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {isPatient && (
                          <Button
                            onClick={() => handleConnect(doctor.userId)}
                            disabled={connecting === doctor.userId || isConnected}
                            className={`shrink-0 rounded-xl px-4 h-11 text-sm font-bold gap-2 transition-all ${
                              isConnected
                                ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 cursor-default'
                                : 'bg-green-600 hover:bg-green-700 text-white shadow-lg shadow-green-500/20'
                            }`}
                          >
                            {isConnected ? (
                              <>
                                <CheckCircle2 className="h-4 w-4" />
                                متصل شد
                              </>
                            ) : connecting === doctor.userId ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <>
                                <UserPlus className="h-4 w-4" />
                                اتصال به پزشک
                              </>
                            )}
                          </Button>
                        )}
                      </div>

                      {/* Locations */}
                      {doctor.locations && doctor.locations.length > 0 && (
                        <div className="mt-4 space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                          {doctor.locations.map(loc => (
                            <div key={loc.id} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
                              <Building2 className="h-4 w-4 mt-0.5 shrink-0 text-green-500" />
                              <div className="space-y-0.5">
                                <p className="font-bold">{loc.clinicName}</p>
                                <div className="flex items-start gap-1 text-xs text-slate-500 dark:text-slate-400">
                                  <MapPin className="h-3 w-3 mt-0.5 shrink-0" />
                                  <span>{loc.address}</span>
                                </div>
                                {loc.workingHours && (
                                  <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                                    <Clock className="h-3 w-3 shrink-0" />
                                    <span>{loc.workingHours}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>

        <Button
          onClick={handleReset}
          variant="outline"
          className="w-full h-12 rounded-xl border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold gap-2"
        >
          <ChevronLeft className="h-4 w-4" />
          جستجوی مجدد
        </Button>
      </div>
    )
  }

  // Step: input
  const hasInput = freeText.trim().length > 0 || selectedSymptoms.length > 0

  return (
    <div className="space-y-8">
      {error && (
        <div className="rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 p-4 text-red-600 dark:text-red-400 text-sm font-medium">
          {error}
        </div>
      )}

      {/* Free-text input */}
      <div className="space-y-3">
        <label className="text-lg font-black text-slate-900 dark:text-white">
          علائم خود را شرح دهید
        </label>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          به زبان خودتان بنویسید. هوش مصنوعی علائم شما را تحلیل می‌کند.
        </p>
        <textarea
          value={freeText}
          onChange={e => setFreeText(e.target.value)}
          placeholder="مثال: چند روزه درد شدیدی در قفسه سینه دارم و نفس کشیدن سخت شده..."
          rows={4}
          className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xl p-5 leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-green-500/50 placeholder:text-slate-300 dark:placeholder:text-slate-600"
          aria-label="توضیح علائم"
        />
      </div>

      {/* Common symptom chips — Requirement 8.3 */}
      <div className="space-y-3">
        <p className="text-base font-bold text-slate-700 dark:text-slate-300">
          یا علائم رایج را انتخاب کنید
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="علائم رایج">
          {COMMON_SYMPTOMS.map(symptom => {
            const selected = selectedSymptoms.includes(symptom.value)
            return (
              <button
                key={symptom.value}
                type="button"
                onClick={() => toggleSymptom(symptom.value)}
                aria-pressed={selected}
                className={`px-4 py-2.5 rounded-xl text-base font-bold transition-all duration-200 border ${
                  selected
                    ? 'bg-green-600 text-white border-green-600 shadow-md shadow-green-500/20'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-green-300 dark:hover:border-green-700 hover:text-green-600 dark:hover:text-green-400'
                }`}
              >
                {symptom.label}
              </button>
            )
          })}
        </div>
      </div>

      <Button
        onClick={handleSubmit}
        disabled={!hasInput}
        className="w-full h-14 rounded-2xl bg-green-600 hover:bg-green-700 disabled:opacity-40 text-white font-black text-lg gap-3 shadow-lg shadow-green-500/20 dark:shadow-none transition-all"
      >
        <Search className="h-5 w-5 stroke-[2]" />
        یافتن متخصص
      </Button>
    </div>
  )
}
