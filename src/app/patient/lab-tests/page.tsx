'use client'

import React, { useState, useEffect } from 'react'
import { useUser } from '@/context/user-context'
import { useRouter, useSearchParams } from 'next/navigation'
import { FlaskConical, LogOut, ChevronDown, ChevronUp, CalendarDays, CheckCircle2, Sun, Moon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useTheme } from 'next-themes'
import { LabTestUpload, type LabTestResult } from '@/components/lab-test-upload'
import { LabTrends } from '@/components/lab-trends'

export default function PatientLabTestsPage() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const { user, profile, logout, authLoading } = useUser()
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryPatientId = searchParams.get('patientId') ?? ''

  const [patientId, setPatientId] = useState(queryPatientId)
  const [results, setResults] = useState<LabTestResult[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (!authLoading && (!user || profile?.role !== 'PATIENT')) {
      router.push('/')
    }
  }, [user, profile, authLoading, router])

  // Resolve the patient's own record from the session when no patientId is given
  useEffect(() => {
    if (authLoading || !user || profile?.role !== 'PATIENT') return
    if (patientId) return
    ;(async () => {
      try {
        const res = await fetch('/api/patient/me')
        if (res.ok) {
          const data = await res.json()
          if (data.patient?.id) setPatientId(data.patient.id)
        }
      } catch (err) {
        console.error('Failed to resolve patient:', err)
      }
    })()
  }, [user, profile, authLoading, patientId])

  useEffect(() => {
    if (!patientId) return
    fetchResults()
  }, [patientId])

  const fetchResults = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/lab-tests?patientId=${patientId}`)
      if (res.ok) {
        const data = await res.json()
        setResults(data)
      }
    } catch (err) {
      console.error('Failed to load lab tests:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleUploadComplete = (newItem: { id: string; status: string; createdAt: string }) => {
    // Refresh list after upload — new item won't appear until approved
    fetchResults()
  }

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
          <div className="flex flex-col items-center md:items-start mb-10 px-2">
            <div className="relative">
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center text-white shadow-lg shadow-green-500/20 dark:shadow-none">
                <FlaskConical className="h-7 w-7 stroke-[2]" />
              </div>
              <span className="hidden md:block absolute top-3 -left-16 font-nastaliq text-3xl text-slate-900 dark:text-white drop-shadow-sm">حکیم</span>
            </div>
          </div>

          <nav className="flex-1 space-y-2">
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
          <div className="space-y-1">
            <h1 className="text-3xl md:text-4xl font-black text-slate-900 dark:text-white">آزمایش‌های من</h1>
            <p className="text-slate-500 dark:text-slate-400 text-lg">نتایج تأیید‌شده توسط پزشک در اینجا نمایش داده می‌شوند.</p>
          </div>

          {/* Upload section */}
          {patientId ? (
            <Card className="rounded-[2rem] border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none">
              <CardContent className="p-8 space-y-4">
                <h2 className="text-xl font-black text-slate-900 dark:text-white">بارگذاری آزمایش جدید</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  تصویر یا PDF آزمایش خود را آپلود کنید. پس از بررسی توسط پزشک، نتایج برای شما نمایش داده می‌شود.
                </p>
                <LabTestUpload patientId={patientId} onUploadComplete={handleUploadComplete} />
              </CardContent>
            </Card>
          ) : (
            <div className="p-6 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-sm font-medium">
              برای آپلود آزمایش، لطفاً از طریق لینک دعوت پزشک خود وارد شوید.
            </div>
          )}

          {/* Results list */}
          <div className="space-y-4">
            <h2 className="text-xl font-black text-slate-900 dark:text-white">نتایج تأییدشده</h2>

            {loading ? (
              <div className="flex justify-center py-10">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-green-500" />
              </div>
            ) : results.length === 0 ? (
              <div className="text-center py-12 text-slate-400 dark:text-slate-600">
                <FlaskConical className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-medium">هیچ نتیجه‌ای هنوز تأیید نشده است.</p>
              </div>
            ) : (
              results.map((item) => (
                <Card
                  key={item.id}
                  className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none overflow-hidden"
                >
                  <CardContent className="p-6 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center text-green-600">
                          <FlaskConical className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white text-sm">
                            {item.fileType === 'application/pdf' ? 'PDF آزمایش' : 'تصویر آزمایش'}
                          </p>
                          <div className="flex items-center gap-1 text-xs text-slate-400 mt-0.5">
                            <CalendarDays className="h-3 w-3" />
                            {new Date(item.createdAt).toLocaleDateString('fa-IR')}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-none rounded-full text-xs gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          تأییدشده
                        </Badge>
                        <button
                          onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                          className="text-slate-400 hover:text-green-600 transition-colors"
                          aria-label={expandedId === item.id ? 'بستن' : 'مشاهده تحلیل'}
                        >
                          {expandedId === item.id
                            ? <ChevronUp className="h-5 w-5" />
                            : <ChevronDown className="h-5 w-5" />}
                        </button>
                      </div>
                    </div>

                    {expandedId === item.id && item.analysis && (
                      <div className="mt-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                          {item.analysis}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          {/* Lab test trends */}
          {results.length > 0 && <LabTrends tests={results} />}
        </div>
      </main>
    </div>
  )
}
