'use client'

import { useState, useEffect } from 'react'
import { useUser } from '@/context/user-context'
import { useRouter } from 'next/navigation'
import {
  Stethoscope,
  LogOut,
  FlaskConical,
  Sun,
  Moon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTheme } from 'next-themes'
import { TriageWizard } from '@/components/triage-wizard'

export default function PatientTriagePage() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const { user, profile, logout, authLoading } = useUser()
  const router = useRouter()

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (!authLoading && (!user || profile?.role !== 'PATIENT')) {
      router.push('/')
    }
  }, [user, profile, authLoading, router])

  if (authLoading || !user || profile?.role !== 'PATIENT') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-green-500" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white dark:bg-[#0a0a0a] flex" dir="rtl">
      {/* Sidebar */}
      <aside className="w-20 md:w-64 bg-slate-50/50 dark:bg-[#0c0c0c]/50 backdrop-blur-2xl border-l border-slate-200/60 dark:border-white/5 flex flex-col sticky top-0 h-screen z-50">
        <div className="p-4 md:p-6 flex flex-col h-full">
          {/* Logo */}
          <div className="flex flex-col items-center md:items-start mb-10 px-2">
            <div className="relative">
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center text-white shadow-lg shadow-green-500/20 dark:shadow-none">
                <Stethoscope className="h-7 w-7 stroke-[2]" />
              </div>
              <span className="hidden md:block absolute top-3 -left-16 font-nastaliq text-3xl text-slate-900 dark:text-white drop-shadow-sm">حکیم</span>
            </div>
          </div>

          <nav className="flex-1 space-y-2">
            {/* Active: Triage */}
            <Button
              variant="ghost"
              className="w-full justify-start gap-4 h-14 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 transition-all duration-300 px-4 relative overflow-hidden"
              onClick={() => router.push('/patient/triage')}
            >
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-green-500 rounded-l-full" />
              <Stethoscope className="h-5 w-5 stroke-[1.5]" />
              <span className="hidden md:inline font-bold text-sm">تریاژ علائم</span>
            </Button>

            {/* Lab tests */}
            <Button
              variant="ghost"
              className="w-full justify-start gap-4 h-14 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-green-600 dark:hover:text-green-400 transition-all duration-300 group px-4 relative overflow-hidden"
              onClick={() => router.push('/patient/lab-tests')}
            >
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-green-500 rounded-l-full opacity-0 group-hover:opacity-100 transition-opacity" />
              <FlaskConical className="h-5 w-5 stroke-[1.5] text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform duration-300" />
              <span className="hidden md:inline font-bold text-sm">آزمایش‌های من</span>
            </Button>

            {/* Theme toggle */}
            <Button
              variant="ghost"
              className="w-full justify-start gap-4 h-14 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-green-600 dark:hover:text-green-400 transition-all duration-300 group px-4"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {!mounted ? (
                <div className="h-5 w-5" />
              ) : theme === 'dark' ? (
                <Sun className="h-5 w-5 stroke-[1.5] text-amber-500" />
              ) : (
                <Moon className="h-5 w-5 stroke-[1.5] text-blue-600" />
              )}
              <span className="hidden md:inline font-bold text-sm">
                {theme === 'dark' ? 'حالت روز' : 'حالت شب'}
              </span>
            </Button>
          </nav>

          {/* User info + logout */}
          <div className="mt-auto pt-6 border-t border-slate-200/60 dark:border-white/5">
            <div className="hidden md:flex items-center gap-3 px-2 py-3 bg-slate-100/50 dark:bg-white/5 rounded-2xl mb-3">
              <div className="h-10 w-10 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center text-green-600 font-bold text-lg">
                {profile?.firstName?.[0] ?? 'ب'}
              </div>
              <div className="flex flex-col items-start min-w-0">
                <p className="text-sm font-black text-slate-900 dark:text-white truncate w-full">
                  {profile?.firstName} {profile?.lastName}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">بیمار</p>
              </div>
            </div>

            <Button
              variant="ghost"
              className="w-full justify-start gap-4 h-14 rounded-2xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all duration-300 group px-4"
              onClick={logout}
            >
              <LogOut className="h-5 w-5 stroke-[1.5]" />
              <span className="hidden md:inline font-bold text-sm">خروج</span>
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-6 md:p-10 overflow-auto">
        <div className="max-w-2xl mx-auto space-y-10">
          {/* Header */}
          <div className="space-y-2">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 flex items-center justify-center">
                <Stethoscope className="h-7 w-7 stroke-[1.5]" />
              </div>
              <div>
                <h1 className="text-3xl md:text-4xl font-black text-slate-900 dark:text-white">تریاژ هوشمند</h1>
                <p className="text-slate-500 dark:text-slate-400 text-lg mt-1">
                  علائم خود را وارد کنید تا متخصص مناسب پیدا کنیم
                </p>
              </div>
            </div>
          </div>

          {/* Triage wizard */}
          <TriageWizard />
        </div>
      </main>
    </div>
  )
}
