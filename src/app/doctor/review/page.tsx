'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useUser } from '@/context/user-context'
import { useRouter } from 'next/navigation'
import {
  Activity,
  LogOut,
  Languages,
  MessageSquare,
  Users,
  ClipboardCheck,
  X,
  Check,
  XCircle,
  Sun,
  Moon,
  QrCode,
  ChevronRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useTheme } from 'next-themes'
import { LabTrends } from '@/components/lab-trends'

interface LabTest {
  id: string
  patientId: string
  fileType: string
  aiAnalysis: string | null
  editedAnalysis: string | null
  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'
  createdAt: string
  patient: { fullName: string }
}

export default function ReviewPage() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const { user, profile, logout, authLoading } = useUser()
  const router = useRouter()

  const [labTests, setLabTests] = useState<LabTest[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedTest, setSelectedTest] = useState<LabTest | null>(null)
  const [patientTests, setPatientTests] = useState<LabTest[]>([])
  const [trendsLoading, setTrendsLoading] = useState(false)
  const [editedText, setEditedText] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (!authLoading && (!user || profile?.role !== 'DOCTOR')) {
      router.push('/')
    }
  }, [user, profile, authLoading, router])

  const loadPendingTests = useCallback(async () => {
    try {
      const res = await fetch('/api/lab-tests')
      if (res.ok) {
        const data: LabTest[] = await res.json()
        setLabTests(data.filter(t => t.status === 'PENDING_REVIEW'))
      }
    } catch (err) {
      console.error('[review] Failed to load lab tests:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user && profile?.role === 'DOCTOR') loadPendingTests()
  }, [user, profile, loadPendingTests])

  const openModal = (test: LabTest) => {
    setSelectedTest(test)
    setEditedText(test.aiAnalysis ?? '')
    setPatientTests([])
    setTrendsLoading(true)
    // Load all of this patient's tests so the trend panel can group them
    fetch(`/api/lab-tests?patientId=${test.patientId}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data: LabTest[]) => setPatientTests(data))
      .catch(() => {})
      .finally(() => setTrendsLoading(false))
  }

  const closeModal = () => {
    setSelectedTest(null)
    setEditedText('')
  }

  const submitReview = async (action: 'approve' | 'reject') => {
    if (!selectedTest) return
    setSubmitting(true)
    try {
      const res = await fetch(`/api/lab-tests/${selectedTest.id}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          editedText: action === 'approve' ? editedText : undefined,
        }),
      })
      if (res.ok) {
        closeModal()
        await loadPendingTests()
      }
    } catch (err) {
      console.error('[review] Submit error:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })

  if (authLoading || !user || profile?.role !== 'DOCTOR') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-green-500" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white dark:bg-[#0a0a0a] flex" dir="rtl">
      {/* Sidebar */}
      <aside className="w-20 md:w-72 bg-slate-50/50 dark:bg-[#0c0c0c]/50 backdrop-blur-2xl border-l border-slate-200/60 dark:border-white/5 flex flex-col sticky top-0 h-screen z-50">
        <div className="p-4 md:p-6 flex flex-col h-full">
          <div className="flex flex-col items-center md:items-start mb-10 px-2">
            <div className="relative">
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center text-white shadow-lg shadow-green-500/20 dark:shadow-none">
                <Activity className="h-7 w-7 stroke-[2]" />
              </div>
              <span className="hidden md:block absolute top-3 -left-16 font-nastaliq text-3xl text-slate-900 dark:text-white drop-shadow-sm">حکیم</span>
            </div>
          </div>

          <nav className="flex-1 space-y-2">
            <div className="px-3 mb-4 hidden md:block">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">منوی اصلی</p>
            </div>

            <Button variant="ghost" className="w-full justify-start gap-4 h-14 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:shadow-sm hover:text-green-600 dark:hover:text-green-400 transition-all duration-300 group px-4 relative overflow-hidden" onClick={() => router.push('/doctor/patients')}>
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-green-500 rounded-l-full opacity-0 group-hover:opacity-100 transition-opacity" />
              <Users className="h-5 w-5 stroke-[1.5] text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform duration-300" />
              <span className="hidden md:inline font-bold text-sm">بیماران من</span>
            </Button>

            <Button variant="ghost" className="w-full justify-start gap-4 h-14 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:shadow-sm hover:text-green-600 dark:hover:text-green-400 transition-all duration-300 group px-4 relative overflow-hidden" onClick={() => router.push('/doctor/translator')}>
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-green-500 rounded-l-full opacity-0 group-hover:opacity-100 transition-opacity" />
              <Languages className="h-5 w-5 stroke-[1.5] text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform duration-300" />
              <span className="hidden md:inline font-bold text-sm">مترجم همراه</span>
            </Button>

            <Button variant="ghost" className="w-full justify-start gap-4 h-14 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:shadow-sm hover:text-green-600 dark:hover:text-green-400 transition-all duration-300 group px-4 relative overflow-hidden" onClick={() => router.push('/doctor/chat')}>
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-green-500 rounded-l-full opacity-0 group-hover:opacity-100 transition-opacity" />
              <MessageSquare className="h-5 w-5 stroke-[1.5] text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform duration-300" />
              <span className="hidden md:inline font-bold text-sm">مشاوره هوشمند</span>
            </Button>

            <Button variant="ghost" className="w-full justify-start gap-4 h-14 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 transition-all duration-300 group px-4 relative overflow-hidden" onClick={() => router.push('/doctor/review')}>
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-green-500 rounded-l-full opacity-100" />
              <ClipboardCheck className="h-5 w-5 stroke-[1.5] text-green-600 dark:text-green-400" />
              <span className="hidden md:inline font-bold text-sm">بررسی پیشنهادات</span>
            </Button>

            <Button variant="ghost" className="w-full justify-start gap-4 h-14 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:shadow-sm transition-all duration-300 group px-4 relative overflow-hidden" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-green-500 rounded-l-full opacity-0 group-hover:opacity-100 transition-opacity" />
              {!mounted ? <div className="h-5 w-5" /> : theme === 'dark' ? (
                <Sun className="h-5 w-5 stroke-[1.5] text-amber-500 group-hover:rotate-90 transition-transform duration-500" />
              ) : (
                <Moon className="h-5 w-5 stroke-[1.5] text-blue-600 group-hover:-rotate-12 transition-transform duration-500" />
              )}
              <span className="hidden md:inline font-bold text-sm">
                {theme === 'dark' ? 'حالت روز' : 'حالت شب'}
              </span>
            </Button>
          </nav>

          <div className="mt-auto pt-6 border-t border-slate-200/60 dark:border-white/5 space-y-4">
            <div className="hidden md:flex items-center gap-3 px-2 py-3 bg-slate-100/50 dark:bg-white/5 rounded-2xl">
              <div className="h-10 w-10 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center text-green-600 font-bold text-lg">
                {profile?.lastName?.[0] || 'د'}
              </div>
              <div className="flex flex-col items-start min-w-0">
                <p className="text-sm font-black text-slate-900 dark:text-white truncate w-full">دکتر {profile?.lastName}</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate w-full">{profile?.specialization}</p>
              </div>
            </div>

            <Button variant="ghost" className="w-full justify-start gap-4 h-14 rounded-2xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all duration-300 group px-4" onClick={logout}>
              <LogOut className="h-5 w-5 stroke-[1.5] group-hover:translate-x-1 transition-transform" />
              <span className="hidden md:inline font-bold text-sm">خروج از حساب</span>
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-6 md:p-12 overflow-auto">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 flex items-center justify-center">
              <ClipboardCheck className="h-7 w-7 stroke-[1.5]" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-slate-900 dark:text-white">بررسی پیشنهادات هوش مصنوعی</h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">نتایج تحلیل آزمایشگاهی در انتظار تأیید شما</p>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-24">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-green-500" />
            </div>
          ) : labTests.length === 0 ? (
            <div className="rounded-[2rem] border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 p-16 text-center">
              <ClipboardCheck className="h-12 w-12 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
              <p className="text-slate-500 dark:text-slate-400 font-medium">هیچ پیشنهاد در انتظار بررسی وجود ندارد</p>
            </div>
          ) : (
            <div className="space-y-3">
              {labTests.map(test => (
                <button
                  key={test.id}
                  onClick={() => openModal(test)}
                  className="w-full text-right rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-green-200 dark:hover:border-green-900/50 hover:shadow-md transition-all duration-300 p-5 flex items-center gap-5"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="font-bold text-slate-900 dark:text-white text-base">{test.patient.fullName}</span>
                      <Badge className="bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-none text-xs rounded-full px-2">
                        در انتظار بررسی
                      </Badge>
                    </div>
                    <p className="text-slate-400 dark:text-slate-500 text-xs mb-2">{formatDate(test.createdAt)}</p>
                    <p className="text-slate-600 dark:text-slate-300 text-sm line-clamp-2 leading-relaxed">
                      {test.aiAnalysis ?? '—'}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Review Modal */}
      {selectedTest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0c0c0c] rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[90vh]" dir="rtl">
            <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-xl font-black text-slate-900 dark:text-white">{selectedTest.patient.fullName}</h2>
                <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">{formatDate(selectedTest.createdAt)}</p>
              </div>
              <button onClick={closeModal} className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-6 space-y-6">
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                تحلیل هوش مصنوعی (قابل ویرایش)
              </label>
              <textarea
                value={editedText}
                onChange={e => setEditedText(e.target.value)}
                rows={12}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm p-4 leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-green-500/50"
              />

              {/* Lab test trends for this patient */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">روند تغییرات این بیمار</h3>
                  {trendsLoading && <div className="h-4 w-4 animate-spin rounded-full border-t-2 border-b-2 border-green-500" />}
                </div>
                {!trendsLoading && <LabTrends tests={patientTests} />}
              </div>
            </div>

            <div className="flex gap-3 p-6 border-t border-slate-100 dark:border-slate-800">
              <Button
                onClick={() => submitReview('approve')}
                disabled={submitting}
                className="flex-1 h-12 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold gap-2 shadow-none"
              >
                <Check className="h-5 w-5" />
                تأیید و انتشار
              </Button>
              <Button
                onClick={() => submitReview('reject')}
                disabled={submitting}
                variant="outline"
                className="flex-1 h-12 rounded-xl border-red-200 dark:border-red-900/50 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 font-bold gap-2"
              >
                <XCircle className="h-5 w-5" />
                رد کردن
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
