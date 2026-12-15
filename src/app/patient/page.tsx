'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  Camera,
  CheckCircle2,
  HeartHandshake,
  HeartPulse,
  ShieldAlert,
  ClipboardCheck,
  Stethoscope,
} from 'lucide-react'
import { useUser } from '@/context/user-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { patientTranslations } from '@/lib/patient-i18n'
import { formatRelativePostOpDay, formatRelativeTimestamp } from '@/lib/doctor-i18n'
import { apiFetch } from '@/lib/api'

interface CareSyncData {
  connected: boolean
  pathway?: {
    treatmentType?: string | null
    surgeryDate?: string | null
    surgeryDateLabel?: string | null
    hasUpcomingOrRecentCare?: boolean
  }
  primaryDoctor?: {
    userId: string
    firstName?: string | null
    lastName?: string | null
    specialization?: string | null
    doctorLiveStatus: 'AVAILABLE' | 'IN_CLINIC' | 'IN_SURGERY'
  } | null
  priority: {
    level: 'RED' | 'YELLOW' | 'GREEN'
    reason?: string | null
  }
  sharedItems: {
    checkIns: Array<{
      id: string
      painScore?: number | null
      temperature?: number | null
      generalMood?: string | null
      medicationsTaken: boolean
      seenByDoctorAt?: string | null
      createdAt: string
    }>
  }
  careTasks: Array<{
    id: string
    title: string
    dueLabel?: string | null
    completed: boolean
  }>
}

const SYMPTOM_OPTIONS = [
  'تب و لرز',
  'خونریزی',
  'ترشح غیرعادی',
  'تورم شدید',
  'تهوع',
  'سرگیجه',
]

export default function PatientTodayHubPage() {
  const { language } = useUser()
  const { toast } = useToast()

  const copy = patientTranslations[language] ?? patientTranslations.fa
  const careCopy = copy.care
  const numLocale = language === 'en' ? 'en-US' : language === 'ar' ? 'ar-SA' : 'fa-IR'

  const [syncData, setSyncData] = useState<CareSyncData | null>(null)
  const [loading, setLoading] = useState(true)

  // Check-in form state
  const [generalMood, setGeneralMood] = useState<string>('GOOD')
  const [painScore, setPainScore] = useState<number>(2)
  const [temperature, setTemperature] = useState<string>('')
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([])
  const [medicationsTaken, setMedicationsTaken] = useState<boolean>(true)
  const [notes, setNotes] = useState<string>('')
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [feedbackBanner, setFeedbackBanner] = useState<{
    level: 'RED' | 'YELLOW' | 'GREEN'
    title: string
    message: string
  } | null>(null)

  const loadSync = useCallback(async () => {
    try {
      const res = await apiFetch('/api/patient/care-sync')
      if (res.ok) {
        const json: CareSyncData = await res.json()
        setSyncData(json)
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSync()
  }, [loadSync])

  const previousCheckIn = syncData?.sharedItems?.checkIns?.[0] ?? null
  const previousPain = previousCheckIn?.painScore ?? null

  const painImproved = previousPain !== null && painScore <= previousPain - 2
  const tempNum = Number(temperature)
  const hasHighTemp = temperature.trim() !== '' && Number.isFinite(tempNum) && tempNum >= 38.0
  const hasPainSpike =
    painScore >= 7 || (previousPain !== null && painScore - previousPain >= 3)
  const needsExpandedFollowUp =
    !painImproved && (selectedSymptoms.length > 0 || hasHighTemp || hasPainSpike || !medicationsTaken)

  const toggleSymptom = (sym: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym],
    )
  }

  const handleSubmitCheckIn = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)

    try {
      let res: Response
      if (photoFile) {
        const formData = new FormData()
        formData.append('painScore', String(painScore))
        if (temperature.trim()) formData.append('temperature', temperature.trim())
        formData.append('generalMood', generalMood)
        formData.append('symptoms', JSON.stringify(selectedSymptoms))
        formData.append('medicationsTaken', String(medicationsTaken))
        if (notes.trim()) formData.append('notes', notes.trim())
        formData.append('photo', photoFile)
        res = await apiFetch('/api/patient/check-ins', { method: 'POST', body: formData })
      } else {
        res = await apiFetch('/api/patient/check-ins', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            painScore,
            temperature: temperature.trim() ? Number(temperature) : null,
            generalMood,
            symptoms: selectedSymptoms,
            medicationsTaken,
            notes: notes.trim() || null,
          }),
        })
      }

      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'Failed')

      if (json.feedback) {
        setFeedbackBanner({
          level: json.feedback.level,
          title: json.feedback.title,
          message: json.feedback.message,
        })
      }

      setNotes('')
      setPhotoFile(null)
      setSelectedSymptoms([])
      setTemperature('')
      toast({ description: json.feedback?.title || 'چک‌این امروز ثبت شد' })
      await loadSync()
    } catch {
      toast({ variant: 'destructive', description: 'خطا در ثبت وضعیت روزانه' })
    } finally {
      setSubmitting(false)
    }
  }

  const pathwayDay = formatRelativePostOpDay(syncData?.pathway?.surgeryDate, language)
  const isPathwayUser = Boolean(
    syncData?.pathway?.surgeryDate ||
      syncData?.pathway?.treatmentType ||
      syncData?.pathway?.hasUpcomingOrRecentCare,
  )
  const doctorName = syncData?.primaryDoctor
    ? [syncData.primaryDoctor.firstName, syncData.primaryDoctor.lastName]
        .filter(Boolean)
        .join(' ')
        .trim()
    : null

  const activeTask = syncData?.careTasks?.find((t) => !t.completed) ?? null
  const showUrgentBanner =
    feedbackBanner?.level === 'RED' || syncData?.priority?.level === 'RED'

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-36 rounded-3xl" />
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
          {copy.hub.title}
        </h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
          {copy.hub.subtitle}
        </p>
      </div>

      {/* Urgent Calm Action Banner */}
      {showUrgentBanner && (
        <section className="rounded-3xl border border-red-200/90 dark:border-red-900/50 bg-red-50/60 dark:bg-red-950/20 p-5 sm:p-6 space-y-2.5">
          <div className="flex items-center gap-2 text-red-700 dark:text-red-300 font-extrabold text-base">
            <ShieldAlert className="w-5 h-5 stroke-[2] shrink-0" />
            <span>{copy.hub.urgentTitle}</span>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {copy.hub.urgentInstruction}
          </p>
        </section>
      )}

      {/* Stage-Based Status Card */}
      <section className="rounded-3xl border border-emerald-200/80 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/15 p-5 sm:p-6 space-y-4">
        {isPathwayUser ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <HeartPulse className="w-5 h-5 stroke-[1.75] text-emerald-600 shrink-0" />
                <span>
                  {pathwayDay
                    ? `${pathwayDay} — تمرکز امروز: کنترل درد و مراقبت منظم`
                    : syncData?.pathway?.treatmentType || copy.hub.independentTitle}
                </span>
              </h2>
              {syncData?.connected && doctorName && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white dark:bg-[#0f0f0f] border border-emerald-200/80 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-300">
                  <Stethoscope className="w-3.5 h-3.5 stroke-[1.75]" />
                  <span>
                    {copy.hub.connectedDoctorPrefix} {doctorName}
                  </span>
                </span>
              )}
            </div>
            {syncData?.pathway?.treatmentType && (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                مسیر مراقبت: {syncData.pathway.treatmentType}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 stroke-[1.75] text-emerald-600 shrink-0" />
              <span>{copy.hub.independentTitle}</span>
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.hub.independentSubtitle}
            </p>
          </div>
        )}

        {activeTask && (
          <div className="rounded-2xl bg-white/90 dark:bg-[#0f0f0f] border border-emerald-200/70 dark:border-white/10 px-4 py-3 flex items-center justify-between gap-3 text-sm">
            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
              یادآور فعال: {activeTask.title}
            </span>
            {activeTask.dueLabel && (
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300 shrink-0">
                {activeTask.dueLabel}
              </span>
            )}
          </div>
        )}
      </section>

      {/* Smart 60-Second Adaptive Micro Check-in */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-6">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 stroke-[1.75] text-emerald-600" />
            <span>{copy.hub.checkInTitle}</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {copy.hub.checkInSubtitle}
          </p>
        </div>

        <form onSubmit={handleSubmitCheckIn} className="space-y-6">
          {/* Step 1: General Mood */}
          <div className="space-y-2.5">
            <Label className="text-sm font-bold">{copy.hub.moodLabel}</Label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {copy.hub.moods.map((m) => {
                const selected = generalMood === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setGeneralMood(m.id)}
                    className={cn(
                      'min-h-12 px-3 py-2.5 rounded-2xl border text-sm font-semibold transition-colors text-center',
                      selected
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:border-emerald-400',
                    )}
                  >
                    {m.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Step 2: Pain Intensity (0-10) */}
          <div className="space-y-2.5">
            <Label className="text-sm font-bold">{copy.hub.painLabel}</Label>
            <div className="grid grid-cols-6 sm:grid-cols-11 gap-2">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                const selected = painScore === num
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPainScore(num)}
                    className={cn(
                      'min-h-11 rounded-xl border text-sm font-bold tabular-nums transition-colors',
                      selected
                        ? num >= 8
                          ? 'bg-red-600 text-white border-red-600'
                          : num >= 5
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10',
                    )}
                  >
                    {num.toLocaleString(numLocale)}
                  </button>
                )
              })}
            </div>

            {painImproved && (
              <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/20 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 stroke-[2] shrink-0" />
                <span>{copy.hub.painImprovedBanner}</span>
              </div>
            )}
          </div>

          {/* Step 3: Fever & Symptoms */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
            <div className="space-y-2">
              <Label htmlFor="checkin-temp" className="text-sm font-bold">
                {copy.hub.tempLabel}
              </Label>
              <Input
                id="checkin-temp"
                type="number"
                step="0.1"
                min="34"
                max="43"
                dir="ltr"
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
                placeholder={copy.hub.tempPlaceholder}
                className="min-h-11 rounded-xl"
              />
            </div>

            <div className="sm:col-span-2 space-y-2">
              <Label className="text-sm font-bold">{copy.hub.symptomsLabel}</Label>
              <div className="flex flex-wrap gap-2">
                {SYMPTOM_OPTIONS.map((sym) => {
                  const active = selectedSymptoms.includes(sym)
                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => toggleSymptom(sym)}
                      className={cn(
                        'min-h-11 px-3.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors',
                        active
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-slate-50/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10',
                      )}
                    >
                      {sym}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Step 4: Medication Adherence */}
          <div className="space-y-2.5">
            <Label className="text-sm font-bold">{copy.hub.medsLabel}</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMedicationsTaken(true)}
                className={cn(
                  'min-h-12 px-4 rounded-2xl border text-sm font-semibold transition-colors',
                  medicationsTaken
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10',
                )}
              >
                {copy.hub.medsYes}
              </button>
              <button
                type="button"
                onClick={() => setMedicationsTaken(false)}
                className={cn(
                  'min-h-12 px-4 rounded-2xl border text-sm font-semibold transition-colors',
                  !medicationsTaken
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-slate-50/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10',
                )}
              >
                {copy.hub.medsNo}
              </button>
            </div>
          </div>

          {/* Adaptive Expanded Follow-Up Section */}
          {needsExpandedFollowUp && (
            <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/40 bg-amber-50/40 dark:bg-amber-950/15 p-4 space-y-4">
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                {copy.hub.painSpikePrompt}
              </p>

              <div className="space-y-1.5">
                <Label htmlFor="checkin-notes">{copy.hub.notesLabel}</Label>
                <Textarea
                  id="checkin-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={copy.hub.notesPlaceholder}
                  className="rounded-xl bg-white dark:bg-[#0f0f0f]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="checkin-photo" className="inline-flex items-center gap-1.5">
                  <Camera className="w-4 h-4 stroke-[1.5]" />
                  <span>{copy.hub.photoLabel}</span>
                </Label>
                <Input
                  id="checkin-photo"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                  className="min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f]"
                />
              </div>
            </div>
          )}

          <Button
            type="submit"
            disabled={submitting}
            className="w-full min-h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base"
          >
            {submitting ? copy.hub.submitting : copy.hub.submitCheckIn}
          </Button>
        </form>
      </section>

      {/* Latest Logged Check-In Summary */}
      {previousCheckIn && (
        <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5 stroke-[1.5]" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {copy.hub.recentCheckInTitle}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                درد: {(previousCheckIn.painScore ?? 0).toLocaleString(numLocale)} از ۱۰
                {previousCheckIn.temperature != null ? ` • دما: ${previousCheckIn.temperature}°C` : ''}
                {' • '}
                {formatRelativeTimestamp(previousCheckIn.createdAt, language)}
              </p>
            </div>
          </div>

          <span
            className={cn(
              'px-3 py-1 rounded-full text-xs font-bold border',
              previousCheckIn.seenByDoctorAt
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50'
                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/5 dark:text-slate-300 dark:border-white/10',
            )}
          >
            {previousCheckIn.seenByDoctorAt ? careCopy.seenBadge : careCopy.sentBadge}
          </span>
        </section>
      )}
    </div>
  )
}
