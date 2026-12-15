'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  Check,
  Clock,
  Eye,
  Link2,
  MapPin,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react'
import { useUser } from '@/context/user-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { patientTranslations } from '@/lib/patient-i18n'
import { formatRelativeTimestamp } from '@/lib/doctor-i18n'
import { apiFetch } from '@/lib/api'

interface CareSyncPayload {
  connected: boolean
  primaryDoctor: {
    userId: string
    firstName?: string | null
    lastName?: string | null
    specialization?: string | null
    doctorLiveStatus: 'AVAILABLE' | 'IN_CLINIC' | 'IN_SURGERY'
    locations: Array<{
      id: string
      clinicName: string
      address: string
      workingHours?: string | null
    }>
  } | null
  privacy: {
    shareCheckIns: boolean
    sharePhotos: boolean
    shareLabs: boolean
    shareChats: boolean
  }
  sharedItems: {
    checkIns: Array<{
      id: string
      painScore?: number | null
      temperature?: number | null
      seenByDoctorAt?: string | null
      createdAt: string
    }>
    photos: Array<{
      id: string
      photoCategory?: string | null
      seenByDoctorAt?: string | null
      createdAt: string
    }>
  }
  careTasks: Array<{
    id: string
    title: string
    category: string
    dueLabel?: string | null
    completed: boolean
    snoozedUntil?: string | null
  }>
}

function extractInviteToken(raw: string): string {
  const trimmed = raw.trim()
  const match = trimmed.match(/\/join\/([^/?#]+)/i)
  return match ? match[1] : trimmed
}

export default function PatientCarePage() {
  const { language } = useUser()
  const { toast } = useToast()

  const copy = patientTranslations[language] ?? patientTranslations.fa
  const careCopy = copy.care

  const [data, setData] = useState<CareSyncPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [inviteInput, setInviteInput] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null)

  const loadCareSync = useCallback(async () => {
    try {
      const res = await apiFetch('/api/patient/care-sync')
      if (res.ok) {
        const json: CareSyncPayload = await res.json()
        setData(json)
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadCareSync()
  }, [loadCareSync])

  const handleConnectDoctor = async (e: React.FormEvent) => {
    e.preventDefault()
    const token = extractInviteToken(inviteInput)
    if (!token || connecting) return

    setConnecting(true)
    try {
      const res = await apiFetch('/api/patient/privacy', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteToken: token }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'Failed')

      setInviteInput('')
      toast({ description: 'اتصال به پزشک معالج با موفقیت انجام شد' })
      await loadCareSync()
    } catch (err) {
      toast({
        variant: 'destructive',
        description: err instanceof Error ? err.message : 'کد دعوت معتبر نیست',
      })
    } finally {
      setConnecting(false)
    }
  }

  const handleTaskAction = async (
    taskId: string,
    action: 'complete' | 'uncomplete' | 'snooze',
  ) => {
    setBusyTaskId(taskId)
    try {
      const res = await apiFetch('/api/patient/care-tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId, action, snoozeHours: 4 }),
      })
      if (!res.ok) throw new Error('Failed')
      await loadCareSync()
    } catch {
      toast({ variant: 'destructive', description: 'خطا در به‌روزرسانی وظیفه مراقبتی' })
    } finally {
      setBusyTaskId(null)
    }
  }

  const handlePrivacyToggle = async (
    key: 'shareCheckIns' | 'sharePhotos' | 'shareLabs' | 'shareChats',
    value: boolean,
  ) => {
    if (!data) return
    const prevPrivacy = data.privacy
    setData({
      ...data,
      privacy: { ...data.privacy, [key]: value },
    })

    try {
      const res = await apiFetch('/api/patient/privacy', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value }),
      })
      if (!res.ok) throw new Error('Failed')
      toast({ description: 'تنظیمات اشتراک‌گذاری به‌روزرسانی شد' })
    } catch {
      setData({ ...data, privacy: prevPrivacy })
      toast({ variant: 'destructive', description: 'خطا در ذخیره تنظیمات حریم خصوصی' })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-44 rounded-3xl" />
        <Skeleton className="h-56 rounded-3xl" />
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    )
  }

  const doctor = data?.primaryDoctor ?? null
  const doctorName = doctor
    ? [doctor.firstName, doctor.lastName].filter(Boolean).join(' ').trim()
    : ''
  const liveStatus = doctor?.doctorLiveStatus ?? 'AVAILABLE'

  const statusBadgeClass =
    liveStatus === 'IN_SURGERY'
      ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50'
      : liveStatus === 'IN_CLINIC'
        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50'

  const statusDotClass =
    liveStatus === 'IN_SURGERY'
      ? 'bg-red-500'
      : liveStatus === 'IN_CLINIC'
        ? 'bg-amber-500'
        : 'bg-emerald-500'

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
          {careCopy.title}
        </h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
          {careCopy.subtitle}
        </p>
      </div>

      {/* Doctor Connection & Live Status Card */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Stethoscope className="w-5 h-5 stroke-[1.5] text-emerald-600" />
          <span>{careCopy.doctorCardTitle}</span>
        </h2>

        {data?.connected && doctor ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-lg font-black text-slate-900 dark:text-white">
                  {doctorName}
                </p>
                {doctor.specialization && (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {doctor.specialization}
                  </p>
                )}
              </div>

              <span
                className={cn(
                  'inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold border self-start sm:self-center',
                  statusBadgeClass,
                )}
              >
                <span className={cn('w-2.5 h-2.5 rounded-full shrink-0', statusDotClass)} />
                <span>{careCopy.statusLabels[liveStatus]}</span>
              </span>
            </div>

            {doctor.locations.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-white/10">
                {doctor.locations.map((loc) => (
                  <div
                    key={loc.id}
                    className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/5 p-3.5 space-y-1"
                  >
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {loc.clinicName}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span>{loc.address}</span>
                    </p>
                    {loc.workingHours && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                        <span>{loc.workingHours}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 p-4 space-y-1.5">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {careCopy.notConnectedTitle}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {careCopy.notConnectedDesc}
              </p>
            </div>

            <form onSubmit={handleConnectDoctor} className="flex flex-col sm:flex-row gap-2.5">
              <Input
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value)}
                placeholder={careCopy.inviteInputPlaceholder}
                className="min-h-11 rounded-xl flex-1"
              />
              <Button
                type="submit"
                disabled={connecting || !inviteInput.trim()}
                className="min-h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 shrink-0"
              >
                <Link2 className="w-4 h-4 stroke-[1.75]" />
                <span>{connecting ? careCopy.connecting : careCopy.connectButton}</span>
              </Button>
            </form>
          </div>
        )}
      </section>

      {/* Care Plan & Reminders */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          {careCopy.tasksTitle}
        </h2>

        {!data?.careTasks.length ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
            {careCopy.tasksEmpty}
          </p>
        ) : (
          <div className="space-y-3">
            {data.careTasks.map((task) => {
              const busy = busyTaskId === task.id
              return (
                <div
                  key={task.id}
                  className={cn(
                    'rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                    task.completed
                      ? 'border-emerald-200/70 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/10'
                      : 'border-slate-200/80 dark:border-white/10 bg-slate-50/40 dark:bg-white/5',
                  )}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={cn(
                          'text-sm font-bold',
                          task.completed
                            ? 'line-through text-slate-500 dark:text-slate-400'
                            : 'text-slate-900 dark:text-white',
                        )}
                      >
                        {task.title}
                      </p>
                      {task.completed && (
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full">
                          {careCopy.completedBadge}
                        </span>
                      )}
                      {!task.completed && task.snoozedUntil && (
                        <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 rounded-full">
                          {careCopy.snoozedBadge}
                        </span>
                      )}
                    </div>
                    {task.dueLabel && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">{task.dueLabel}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!task.completed && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => handleTaskAction(task.id, 'snooze')}
                        className="min-h-11 rounded-xl gap-1.5 text-xs"
                      >
                        <Clock className="w-3.5 h-3.5 stroke-[1.5]" />
                        <span>{careCopy.snooze}</span>
                      </Button>
                    )}
                    <Button
                      type="button"
                      disabled={busy}
                      variant={task.completed ? 'outline' : 'default'}
                      onClick={() =>
                        handleTaskAction(task.id, task.completed ? 'uncomplete' : 'complete')
                      }
                      className={cn(
                        'min-h-11 rounded-xl gap-1.5 text-xs font-bold',
                        !task.completed && 'bg-emerald-600 hover:bg-emerald-700 text-white',
                      )}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2]" />
                      <span>{careCopy.done}</span>
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Privacy & Sync Transparency Panel */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 stroke-[1.5] text-emerald-600" />
            <span>{careCopy.privacyTitle}</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {careCopy.privacySubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              { key: 'shareCheckIns', label: careCopy.shareCheckIns },
              { key: 'sharePhotos', label: careCopy.sharePhotos },
              { key: 'shareLabs', label: careCopy.shareLabs },
              { key: 'shareChats', label: careCopy.shareChats },
            ] as const
          ).map((item) => (
            <div
              key={item.key}
              className="rounded-2xl border border-slate-200/80 dark:border-white/10 p-4 flex items-center justify-between gap-3"
            >
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {item.label}
              </span>
              <Switch
                checked={data?.privacy[item.key] ?? true}
                onCheckedChange={(val) => handlePrivacyToggle(item.key, val)}
              />
            </div>
          ))}
        </div>

        {/* Read Receipts */}
        {data && data.sharedItems.checkIns.length > 0 && (
          <div className="pt-4 border-t border-slate-100 dark:border-white/10 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Eye className="w-4 h-4 stroke-[1.5] text-emerald-600" />
              <span>{careCopy.syncStatusTitle}</span>
            </h3>
            <div className="space-y-2">
              {data.sharedItems.checkIns.slice(0, 5).map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-white/10 px-4 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <span className="text-slate-600 dark:text-slate-300">
                    چک‌این روزانه • {formatRelativeTimestamp(entry.createdAt, language)}
                  </span>
                  <span
                    className={cn(
                      'px-2.5 py-1 rounded-full font-bold border',
                      entry.seenByDoctorAt
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50'
                        : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/5 dark:text-slate-300 dark:border-white/10',
                    )}
                  >
                    {entry.seenByDoctorAt ? careCopy.seenBadge : careCopy.sentBadge}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
