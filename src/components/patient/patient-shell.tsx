'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import {
  Activity,
  FileText,
  HeartPulse,
  LogOut,
  MessageSquare,
  Moon,
  Stethoscope,
  Sun,
} from 'lucide-react'
import { useUser } from '@/context/user-context'
import { BrandLogo } from '@/components/brand-logo'
import { LanguageSwitcher } from '@/components/language-switcher'
import { NotificationBell } from '@/components/notification-bell'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { getPostAuthRedirectPath } from '@/lib/routes'
import { normalizeRole } from '@/lib/roles'
import { patientTranslations } from '@/lib/patient-i18n'

export function PatientShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const { user, profile, onboardingCompleted, language, authLoading, logout } = useUser()

  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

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
    if (role !== 'PATIENT') {
      router.replace(
        getPostAuthRedirectPath({
          role,
          onboardingCompleted,
        }),
      )
    }
  }, [authLoading, user, profile, onboardingCompleted, router])

  const copy = patientTranslations[language] ?? patientTranslations.fa
  const isRtl = language === 'fa' || language === 'ar'

  const handleLogout = async () => {
    await logout()
    router.replace('/login')
  }

  if (
    authLoading ||
    !user ||
    !onboardingCompleted ||
    normalizeRole(profile?.role ?? user.role) !== 'PATIENT'
  ) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#0a0a0a] flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-10 w-36 rounded-2xl mx-auto" />
          <Skeleton className="h-32 w-full rounded-3xl" />
          <Skeleton className="h-24 w-full rounded-3xl" />
        </div>
      </div>
    )
  }

  const navItems = [
    {
      href: '/patient',
      label: copy.nav.today,
      icon: HeartPulse,
      active: pathname === '/patient' || pathname === '/patient/dashboard',
    },
    {
      href: '/patient/chat',
      label: copy.nav.chat,
      icon: MessageSquare,
      active: pathname.startsWith('/patient/chat'),
    },
    {
      href: '/patient/health',
      label: copy.nav.health,
      icon: Activity,
      active:
        pathname.startsWith('/patient/health') ||
        pathname.startsWith('/patient/triage') ||
        pathname.startsWith('/patient/screening'),
    },
    {
      href: '/patient/records',
      label: copy.nav.records,
      icon: FileText,
      active:
        pathname.startsWith('/patient/records') ||
        pathname.startsWith('/patient/lab-tests') ||
        pathname.startsWith('/patient/surgery-guides'),
    },
    {
      href: '/patient/care',
      label: copy.nav.care,
      icon: Stethoscope,
      active: pathname.startsWith('/patient/care'),
    },
  ]

  const patientName =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(' ').trim() || user.username

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen bg-slate-50/50 dark:bg-[#0a0a0a] text-slate-900 dark:text-white flex flex-col lg:flex-row"
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-72 shrink-0 flex-col justify-between border-e border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#050505] sticky top-0 h-screen p-4 overflow-y-auto">
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-2 px-1">
            <Link href="/patient" className="inline-flex items-center gap-2 min-h-11">
              <BrandLogo size="sm" />
              <span className="text-lg font-black text-slate-900 dark:text-white noto-nastaliq-urdu-custom">
                {language === 'en' ? 'Hakim' : 'حکیم'}
              </span>
            </Link>
            <div className="flex items-center gap-1.5">
              <NotificationBell />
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

          <nav aria-label="Patient Navigation" className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'min-h-12 px-3.5 py-3 rounded-2xl flex items-center gap-3 text-sm transition-colors',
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

        <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-white/10">
          <div className="px-2">
            <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {patientName}
            </p>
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
      </aside>

      {/* Main Wrapper */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-white/90 dark:bg-[#0a0a0a]/90 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/10 px-4 py-2.5 flex items-center justify-between gap-2">
          <Link href="/patient" className="inline-flex items-center gap-2 min-h-11">
            <BrandLogo size="sm" />
            <span className="text-base font-black text-slate-900 dark:text-white noto-nastaliq-urdu-custom">
              {language === 'en' ? 'Hakim' : 'حکیم'}
            </span>
          </Link>

          <div className="flex items-center gap-1.5">
            <NotificationBell />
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
            <button
              type="button"
              onClick={handleLogout}
              aria-label={copy.nav.logout}
              className="min-h-11 min-w-11 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-red-600"
            >
              <LogOut className="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-10 pb-28 lg:pb-10">
          <div className="max-w-4xl mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Fixed Bottom Bar */}
      <nav
        aria-label="Mobile Patient Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/10 px-1.5 py-1.5 grid grid-cols-5 gap-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'min-h-12 px-1 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 text-[10px] sm:text-xs text-center transition-colors',
                item.active
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold'
                  : 'text-slate-500 dark:text-slate-400 font-medium',
              )}
            >
              <Icon
                className={cn(
                  'w-4 h-4 shrink-0',
                  item.active ? 'stroke-[2] text-emerald-600 dark:text-emerald-400' : 'stroke-[1.5]',
                )}
              />
              <span className="truncate max-w-full leading-tight">{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
