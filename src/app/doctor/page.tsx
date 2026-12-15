'use client'

import React, { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Link2,
  ShieldAlert,
  Stethoscope,
  Users,
} from 'lucide-react'
import { useUser } from '@/context/user-context'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { WelcomeBanner } from '@/components/welcome-banner'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import {
  doctorTranslations,
  formatRelativePostOpDay,
  formatRelativeTimestamp,
  type DoctorLiveStatus,
} from '@/lib/doctor-i18n'
import { apiFetch } from '@/lib/api'

const QrInvite = dynamic(() => import('@/components/qr-invite'), { ssr: false })

interface QueuePatient {
  id: string
  fullName: string
  treatmentType?: string | null
  surgeryDate?: string | null
  surgeryDateLabel?: string | null
  priorityLevel: 'RED' | 'YELLOW' | 'GREEN'
  priorityReason?: string | null
  clinicalStatus: string
  latestCheckInAt?: string | null
  pendingLabsCount: number
  timestamp: string
}

interface DashboardData {
  doctor: {
    firstName?: string | null
    lastName?: string | null
    specialization?: string | null
    doctorLiveStatus: DoctorLiveStatus
    inviteToken?: string | null
  }
  metrics: {
    redCount: number
    yellowCount: number
    activeCount: number
    postOpSensitiveCount: number
  }
  queues: {
    red: QueuePatient[]
    yellow: QueuePatient[]
    green: QueuePatient[]
  }
}

export default function DoctorCommandPage() {
  const router = useRouter()
  const { language } = useUser()
  const { toast } = useToast()

  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [liveStatus, setLiveStatus] = useState<DoctorLiveStatus>('AVAILABLE')
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [showWelcomeBanner, setShowWelcomeBanner] = useState(false)
  const [greenExpanded, setGreenExpanded] = useState(false)
  const [copiedUrl, setCopiedUrl] = useState(false)

  const copy = doctorTranslations[language] ?? doctorTranslations.fa
  const isRtl = language === 'fa' || language === 'ar'
  const ForwardArrow = isRtl ? ArrowLeft : ArrowRight
  const numLocale = language === 'en' ? 'en-US' : language === 'ar' ? 'ar-SA' : 'fa-IR'

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      if (params.get('welcome') === '1') {
        setShowWelcomeBanner(true)
        params.delete('welcome')
        const nextUrl =
          window.location.pathname + (params.toString() ? `?${params.toString()}` : '')
        window.history.replaceState({}, '', nextUrl)
      }
    }
  }, [])

  useEffect(() => {
    let active = true
    apiFetch('/api/doctor/dashboard')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: DashboardData | null) => {
        if (!active || !json) return
        setData(json)
        if (json.doctor?.doctorLiveStatus) {
          setLiveStatus(json.doctor.doctorLiveStatus)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false)
      })

    const handleSync = (event: Event) => {
      const custom = event as CustomEvent<DoctorLiveStatus>
      if (custom.detail) {
        setLiveStatus(custom.detail)
      }
    }
    window.addEventListener('doctor-status-updated', handleSync)
    return () => {
      active = false
      window.removeEventListener('doctor-status-updated', handleSync)
    }
  }, [])

  const handleStatusChange = async (nextStatus: DoctorLiveStatus) => {
    if (updatingStatus || nextStatus === liveStatus) return
    const prev = liveStatus
    setLiveStatus(nextStatus)
    setUpdatingStatus(true)
    try {
      const res = await apiFetch('/api/doctor/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doctorLiveStatus: nextStatus }),
      })
      if (!res.ok) throw new Error('Failed')
      window.dispatchEvent(
        new CustomEvent<DoctorLiveStatus>('doctor-status-updated', { detail: nextStatus }),
      )
      toast({ description: copy.status.updated })
    } catch {
      setLiveStatus(prev)
      toast({ variant: 'destructive', description: copy.status.updateError })
    } finally {
      setUpdatingStatus(false)
    }
  }

  const inviteToken = data?.doctor?.inviteToken || ''
  const inviteUrl =
    typeof window !== 'undefined' && inviteToken
      ? `${window.location.origin}/join/${inviteToken}`
      : inviteToken
        ? `/join/${inviteToken}`
        : ''

  const handleCopyInviteUrl = async () => {
    if (!inviteUrl) return
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopiedUrl(true)
      setTimeout(() => setCopiedUrl(false), 2000)
    } catch {
      // Clipboard API unavailable
    }
  }

  const metrics = data?.metrics ?? {
    redCount: 0,
    yellowCount: 0,
    activeCount: 0,
    postOpSensitiveCount: 0,
  }

  const metricCards = [
    {
      label: copy.dashboard.metrics.urgent,
      value: metrics.redCount,
      icon: ShieldAlert,
      accentClass:
        'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400 border-red-200/70 dark:border-red-900/40',
    },
    {
      label: copy.dashboard.metrics.attention,
      value: metrics.yellowCount,
      icon: AlertTriangle,
      accentClass:
        'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200/70 dark:border-amber-900/40',
    },
    {
      label: copy.dashboard.metrics.active,
      value: metrics.activeCount,
      icon: Users,
      accentClass:
        'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-900/40',
    },
    {
      label: copy.dashboard.metrics.postOpSensitive,
      value: metrics.postOpSensitiveCount,
      icon: Activity,
      accentClass:
        'bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-400 border-sky-200/70 dark:border-sky-900/40',
    },
  ]

  const renderPatientCard = (
    patient: QueuePatient,
    variant: 'RED' | 'YELLOW' | 'GREEN',
  ) => {
    const relativeDay =
      formatRelativePostOpDay(patient.surgeryDate, language) ||
      patient.surgeryDateLabel ||
      null
    const relativeTime = formatRelativeTimestamp(patient.timestamp, language)

    const cardStyles =
      variant === 'RED'
        ? 'border-red-200/90 dark:border-red-900/50 bg-red-50/40 dark:bg-red-950/15'
        : variant === 'YELLOW'
          ? 'border-amber-200/90 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/15'
          : 'border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f]'

    const ctaStyles =
      variant === 'RED'
        ? 'bg-red-600 hover:bg-red-700 text-white'
        : variant === 'YELLOW'
          ? 'bg-amber-600 hover:bg-amber-700 text-white'
          : 'bg-emerald-600 hover:bg-emerald-700 text-white'

    return (
      <div
        key={patient.id}
        className={cn(
          'rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors',
          cardStyles,
        )}
      >
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
              {patient.fullName}
            </h3>
            {patient.treatmentType && (
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 px-2.5 py-0.5 rounded-full">
                {patient.treatmentType}
              </span>
            )}
            {relativeDay && (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full">
                {relativeDay}
              </span>
            )}
          </div>

          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {patient.priorityReason || copy.dashboard.queues.noCheckInYet}
          </p>

          {relativeTime && (
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Clock className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>{relativeTime}</span>
            </div>
          )}
        </div>

        <Button
          onClick={() => router.push(`/doctor/patients/${patient.id}`)}
          className={cn(
            'min-h-11 px-4 rounded-xl font-semibold text-sm shrink-0 gap-2',
            ctaStyles,
          )}
        >
          <span>
            {variant === 'RED'
              ? copy.dashboard.queues.reviewUrgent
              : copy.dashboard.queues.reviewCase}
          </span>
          <ForwardArrow className="w-4 h-4 stroke-[2]" />
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {showWelcomeBanner && (
        <WelcomeBanner
          message={copy.dashboard.welcomeMessage}
          actions={[
            {
              label: copy.dashboard.welcomeActionPatients,
              icon: 'patients',
              onClick: () => router.push('/doctor/patients'),
            },
            {
              label: copy.dashboard.welcomeActionReview,
              icon: 'review',
              onClick: () => router.push('/doctor/protocols'),
            },
          ]}
          onDismiss={() => setShowWelcomeBanner(false)}
        />
      )}

      {/* Header + Prominent Quick Doctor Live Status Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight">
            {copy.dashboard.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 leading-relaxed">
            {copy.dashboard.subtitle}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-2 flex flex-wrap items-center gap-1.5 shrink-0">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-2.5 inline-flex items-center gap-1.5">
            <Stethoscope className="w-3.5 h-3.5 stroke-[1.5] text-emerald-600" />
            <span>{copy.status.label}:</span>
          </span>
          {(['AVAILABLE', 'IN_CLINIC', 'IN_SURGERY'] as DoctorLiveStatus[]).map((statusKey) => {
            const active = liveStatus === statusKey
            return (
              <button
                key={statusKey}
                type="button"
                disabled={updatingStatus}
                onClick={() => handleStatusChange(statusKey)}
                className={cn(
                  'min-h-11 px-3.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors',
                  active
                    ? statusKey === 'IN_SURGERY'
                      ? 'bg-red-600 text-white'
                      : statusKey === 'IN_CLINIC'
                        ? 'bg-amber-600 text-white'
                        : 'bg-emerald-600 text-white'
                    : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10',
                )}
              >
                {copy.status[statusKey]}
              </button>
            )
          })}
        </div>
      </div>

      {/* Section 1: 4 Crisp Metric Cards */}
      <section aria-label="Daily Summary Metrics">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <Skeleton key={idx} className="h-28 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {metricCards.map((card) => {
              const Icon = card.icon
              return (
                <div
                  key={card.label}
                  className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 truncate">
                      {card.label}
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums">
                      {card.value.toLocaleString(numLocale)}
                    </p>
                  </div>
                  <div
                    className={cn(
                      'w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0',
                      card.accentClass,
                    )}
                  >
                    <Icon className="w-5 h-5 stroke-[1.75]" />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Section 2 & Section 3 Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Section 2: Prioritized Patient Queue */}
        <div className="lg:col-span-2 space-y-6">
          {/* RED Queue */}
          <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
                <span>{copy.dashboard.queues.redTitle}</span>
              </h2>
              <span className="text-xs font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 px-2.5 py-1 rounded-full tabular-nums">
                {(data?.queues.red.length ?? 0).toLocaleString(numLocale)}
              </span>
            </div>

            {loading ? (
              <Skeleton className="h-24 rounded-2xl" />
            ) : data?.queues.red.length ? (
              <div className="space-y-3">
                {data.queues.red.map((patient) => renderPatientCard(patient, 'RED'))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                {copy.dashboard.queues.redEmpty}
              </p>
            )}
          </section>

          {/* YELLOW Queue */}
          <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                <span>{copy.dashboard.queues.yellowTitle}</span>
              </h2>
              <span className="text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-full tabular-nums">
                {(data?.queues.yellow.length ?? 0).toLocaleString(numLocale)}
              </span>
            </div>

            {loading ? (
              <Skeleton className="h-24 rounded-2xl" />
            ) : data?.queues.yellow.length ? (
              <div className="space-y-3">
                {data.queues.yellow.map((patient) => renderPatientCard(patient, 'YELLOW'))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                {copy.dashboard.queues.yellowEmpty}
              </p>
            )}
          </section>

          {/* GREEN Queue (Collapsible) */}
          <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                <span>{copy.dashboard.queues.greenTitle}</span>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full tabular-nums">
                  {(data?.queues.green.length ?? 0).toLocaleString(numLocale)}
                </span>
              </h2>

              <Button
                variant="outline"
                onClick={() => setGreenExpanded((prev) => !prev)}
                className="min-h-11 rounded-xl gap-1.5 text-xs sm:text-sm"
              >
                <span>
                  {greenExpanded
                    ? copy.dashboard.queues.hideGreen
                    : copy.dashboard.queues.showGreen}
                </span>
                {greenExpanded ? (
                  <ChevronUp className="w-4 h-4 stroke-[1.5]" />
                ) : (
                  <ChevronDown className="w-4 h-4 stroke-[1.5]" />
                )}
              </Button>
            </div>

            {greenExpanded &&
              (loading ? (
                <Skeleton className="h-24 rounded-2xl" />
              ) : data?.queues.green.length ? (
                <div className="space-y-3">
                  {data.queues.green.map((patient) => renderPatientCard(patient, 'GREEN'))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                  {copy.dashboard.queues.greenEmpty}
                </p>
              ))}
          </section>
        </div>

        {/* Section 3: Quick Patient Connection Box */}
        <aside className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-5">
          <div className="space-y-1.5">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {copy.dashboard.invite.title}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              {copy.dashboard.invite.subtitle}
            </p>
          </div>

          {loading ? (
            <Skeleton className="h-56 w-full rounded-2xl" />
          ) : inviteToken ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 p-3 flex items-center justify-between gap-2">
                <span
                  dir="ltr"
                  className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate"
                >
                  {inviteUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopyInviteUrl}
                  aria-label={copy.dashboard.invite.copyLink}
                  className="min-h-11 min-w-11 rounded-xl bg-white dark:bg-[#0f0f0f] border border-slate-200/80 dark:border-white/10 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-emerald-600 shrink-0"
                >
                  {copiedUrl ? (
                    <Check className="w-4 h-4 stroke-[2] text-emerald-600" />
                  ) : (
                    <Link2 className="w-4 h-4 stroke-[1.5]" />
                  )}
                </button>
              </div>
              <QrInvite inviteToken={inviteToken} />
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {copy.dashboard.invite.noToken}
            </p>
          )}
        </aside>
      </div>
    </div>
  )
}
