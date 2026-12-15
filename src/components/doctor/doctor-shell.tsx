'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import {
  Activity,
  BotMessageSquare,
  Building2,
  ClipboardList,
  LogOut,
  Menu,
  Moon,
  Sun,
  Users,
  X,
} from 'lucide-react'
import { useUser } from '@/context/user-context'
import { BrandLogo } from '@/components/brand-logo'
import { LanguageSwitcher } from '@/components/language-switcher'
import { NotificationBell } from '@/components/notification-bell'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { getPostAuthRedirectPath } from '@/lib/routes'
import { normalizeRole } from '@/lib/roles'
import { doctorTranslations, type DoctorLiveStatus } from '@/lib/doctor-i18n'
import { apiFetch } from '@/lib/api'

const STATUS_META: Record<
  DoctorLiveStatus,
  { dotClass: string; badgeClass: string }
> = {
  AVAILABLE: {
    dotClass: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50',
  },
  IN_CLINIC: {
    dotClass: 'bg-amber-500',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50',
  },
  IN_SURGERY: {
    dotClass: 'bg-red-500',
    badgeClass:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50',
  },
}

export function DoctorShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const { user, profile, onboardingCompleted, language, authLoading, logout } = useUser()
  const { toast } = useToast()

  const [mounted, setMounted] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [liveStatus, setLiveStatus] = useState<DoctorLiveStatus>('AVAILABLE')
  const [updatingStatus, setUpdatingStatus] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Route guard for DOCTOR role + onboarding completion
  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.replace('/login')
      return
    }
    if (!onboardingCompleted) {
      router.replace('/onboarding')
      return
    }
    const role = normalizeRole(profile?.role ?? user.role)
    if (role !== 'DOCTOR') {
      router.replace(
        getPostAuthRedirectPath({
          role,
          onboardingCompleted,
        }),
      )
    }
  }, [authLoading, user, profile, onboardingCompleted, router])

  // Fetch initial live status and listen for cross-component updates
  useEffect(() => {
    if (!user) return
    let active = true
    apiFetch('/api/doctor/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.doctorLiveStatus) {
          setLiveStatus(data.doctorLiveStatus as DoctorLiveStatus)
        }
      })
      .catch(() => {})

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
  }, [user])

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  const copy = doctorTranslations[language] ?? doctorTranslations.fa
  const isRtl = language === 'fa' || language === 'ar'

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
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData?.error || `خطای سرور (${res.status})`)
      }
      window.dispatchEvent(
        new CustomEvent<DoctorLiveStatus>('doctor-status-updated', { detail: nextStatus }),
      )
      toast({ description: copy.status.updated })
    } catch (err) {
      setLiveStatus(prev)
      toast({
        variant: 'destructive',
        description: err instanceof Error ? err.message : copy.status.updateError,
      })
    } finally {
      setUpdatingStatus(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    router.replace('/login')
  }

  if (authLoading || !user || !onboardingCompleted || normalizeRole(profile?.role ?? user.role) !== 'DOCTOR') {
    return (
      <div className="min-h-screen bg-white dark:bg-[#0a0a0a] flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-10 w-40 rounded-2xl mx-auto" />
          <Skeleton className="h-32 w-full rounded-3xl" />
          <Skeleton className="h-24 w-full rounded-3xl" />
        </div>
      </div>
    )
  }

  const navItems = [
    {
      href: '/doctor',
      label: copy.nav.command,
      icon: Activity,
      active: pathname === '/doctor',
    },
    {
      href: '/doctor/patients',
      label: copy.nav.patients,
      icon: Users,
      active: pathname.startsWith('/doctor/patients'),
    },
    {
      href: '/doctor/protocols',
      label: copy.nav.protocols,
      icon: ClipboardList,
      active: pathname.startsWith('/doctor/protocols'),
    },
    {
      href: '/doctor/assistant',
      label: copy.nav.assistant,
      icon: BotMessageSquare,
      active:
        pathname.startsWith('/doctor/assistant') ||
        pathname.startsWith('/doctor/chat') ||
        pathname.startsWith('/doctor/translator'),
    },
    {
      href: '/doctor/profile',
      label: copy.nav.profile,
      icon: Building2,
      active: pathname.startsWith('/doctor/profile'),
    },
  ]

  const doctorName =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(' ').trim() || user.username
  const specialty = profile?.specialization || (language === 'en' ? 'Attending Physician' : language === 'ar' ? 'طبيب معالج' : 'پزشک معالج')
  const statusMeta = STATUS_META[liveStatus]

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-4 gap-6">
      <div className="space-y-5">
        {/* Top brand + controls */}
        <div className="flex items-center justify-between gap-2 px-1">
          <Link href="/doctor" className="inline-flex items-center gap-2 min-h-11">
            <BrandLogo size="sm" />
            <span className="text-lg font-black text-slate-900 dark:text-white noto-nastaliq-urdu-custom">
              {language === 'en' ? 'Hakim' : 'حکیم'}
            </span>
          </Link>
          <div className="flex items-center gap-1.5">
            <NotificationBell dir={isRtl ? 'rtl' : 'ltr'} />
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={copy.nav.toggleTheme}
              className="min-h-11 min-w-11 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] hover:bg-slate-50 dark:hover:bg-white/5 text-slate-600 dark:text-slate-300 inline-flex items-center justify-center transition-colors"
            >
              {mounted && theme === 'dark' ? (
                <Sun className="w-4 h-4 stroke-[1.5]" />
              ) : (
                <Moon className="w-4 h-4 stroke-[1.5]" />
              )}
            </button>
          </div>
        </div>

        <div className="px-1">
          <LanguageSwitcher className="w-full justify-between" />
        </div>

        {/* Exact 5 navigation items */}
        <nav aria-label="Doctor Navigation" className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'min-h-11 px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm transition-colors',
                  item.active
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200/70 dark:border-emerald-900/50'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white font-medium border border-transparent',
                )}
              >
                <Icon
                  className={cn(
                    'w-4 h-4 shrink-0',
                    item.active
                      ? 'stroke-[2] text-emerald-600 dark:text-emerald-400'
                      : 'stroke-[1.5]',
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </div>

      {/* Bottom Profile Card + Live Status Switcher */}
      <div className="space-y-3">
        <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {doctorName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {specialty}
              </p>
            </div>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border shrink-0',
                statusMeta.badgeClass,
              )}
            >
              <span className={cn('w-2 h-2 rounded-full', statusMeta.dotClass)} />
              <span>{copy.status[liveStatus]}</span>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-100 dark:border-white/5">
            {(['AVAILABLE', 'IN_CLINIC', 'IN_SURGERY'] as DoctorLiveStatus[]).map((statusKey) => {
              const selected = liveStatus === statusKey
              return (
                <button
                  key={statusKey}
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => handleStatusChange(statusKey)}
                  className={cn(
                    'min-h-11 px-1.5 rounded-xl text-[11px] font-semibold transition-colors text-center leading-tight',
                    selected
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10',
                  )}
                >
                  {copy.status[statusKey]}
                </button>
              )
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full min-h-11 px-3.5 rounded-2xl border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900/50 hover:bg-red-50/50 dark:hover:bg-red-950/20 flex items-center justify-center gap-2 text-sm font-medium transition-colors"
        >
          <LogOut className="w-4 h-4 stroke-[1.5]" />
          <span>{copy.nav.logout}</span>
        </button>
      </div>
    </div>
  )

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen bg-slate-50/50 dark:bg-[#0a0a0a] text-slate-900 dark:text-white flex flex-col lg:flex-row"
    >
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/90 dark:bg-[#0a0a0a]/90 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/10 px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label={copy.nav.openMenu}
            className="min-h-11 min-w-11 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] inline-flex items-center justify-center text-slate-700 dark:text-slate-200"
          >
            <Menu className="w-5 h-5 stroke-[1.5]" />
          </button>
          <Link href="/doctor" className="inline-flex items-center gap-2">
            <BrandLogo size="sm" />
            <span className="text-base font-black text-slate-900 dark:text-white noto-nastaliq-urdu-custom">
              {language === 'en' ? 'Hakim' : 'حکیم'}
            </span>
          </Link>
        </div>
        <div className="flex items-center gap-1.5">
          <NotificationBell dir={isRtl ? 'rtl' : 'ltr'} />
          <LanguageSwitcher />
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={copy.nav.toggleTheme}
            className="min-h-11 min-w-11 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] inline-flex items-center justify-center text-slate-600 dark:text-slate-300"
          >
            {mounted && theme === 'dark' ? (
              <Sun className="w-4 h-4 stroke-[1.5]" />
            ) : (
              <Moon className="w-4 h-4 stroke-[1.5]" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw] h-full bg-slate-50 dark:bg-[#050505] border-e border-slate-200/80 dark:border-white/10 overflow-y-auto">
            <div className="flex items-center justify-end px-4 pt-3">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={copy.nav.closeMenu}
                className="min-h-11 min-w-11 rounded-2xl text-slate-500 hover:text-slate-900 dark:hover:text-white inline-flex items-center justify-center"
              >
                <X className="w-5 h-5 stroke-[1.5]" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 border-e border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-[#050505] sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-10">
        <div className="max-w-6xl mx-auto">{children}</div>
      </main>
    </div>
  )
}
