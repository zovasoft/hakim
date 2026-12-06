'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useUser } from '@/context/user-context'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useTheme } from 'next-themes'
import { PatientChecklist, type ChecklistItem, type ChecklistPhase } from '@/components/patient-checklist'
import { DietPlan } from '@/components/diet-plan'
import { NotificationBell } from '@/components/notification-bell'
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Moon,
  Stethoscope,
  Sun,
  UserRound,
  Utensils,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'

interface DoctorInfo {
  userId: string
  firstName?: string | null
  lastName?: string | null
  specialization?: string | null
}

interface PatientInfo {
  id: string
  fullName: string
  gender?: string | null
  phoneNumber?: string | null
  addressCity?: string | null
  createdAt: string
}

interface Guide {
  id: string
  surgeryType?: string | null
  preOp: string
  postOp: string
  status: string
  createdAt: string
}

interface DietRecord {
  id: string
  title?: string | null
  data: string
  type: string
  createdAt: string
}

interface LabRecord {
  id: string
  fileType: string
  analysis?: string | null
  status: string
  createdAt: string
}

const parseItems = (raw: string): ChecklistItem[] => {
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

export default function PatientDashboardPage() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const { user, profile, logout, authLoading } = useUser()
  const router = useRouter()
  const { toast } = useToast()

  const [patient, setPatient] = useState<PatientInfo | null>(null)
  const [doctors, setDoctors] = useState<DoctorInfo[]>([])
  const [guides, setGuides] = useState<Guide[]>([])
  const [plans, setPlans] = useState<DietRecord[]>([])
  const [labTests, setLabTests] = useState<LabRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedGuide, setExpandedGuide] = useState<string | null>(null)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (!authLoading && (!user || profile?.role !== 'PATIENT')) {
      router.push('/')
    }
  }, [user, profile, authLoading, router])

  useEffect(() => {
    if (authLoading || !user || profile?.role !== 'PATIENT') return
    ;(async () => {
      try {
        const [meRes, guideRes, planRes, labRes] = await Promise.all([
          fetch('/api/patient/me'),
          fetch('/api/surgery-guides'),
          fetch('/api/diet-plans'),
          fetch('/api/lab-tests'),
        ])
        if (meRes.ok) {
          const me = await meRes.json()
          setPatient(me.patient)
          setDoctors(me.doctors ?? [])
        }
        if (guideRes.ok) setGuides(await guideRes.json())
        if (planRes.ok) setPlans(await planRes.json())
        if (labRes.ok) setLabTests(await labRes.json())
      } catch (err) {
        console.error('Failed to load dashboard:', err)
      } finally {
        setLoading(false)
      }
    })()
  }, [user, profile, authLoading])

  const handleChecklistChange = (guideId: string) => (_phase: ChecklistPhase, _itemId: string, _completed: boolean) => {
    setGuides((prev) => prev.map((g) => (g.id === guideId ? { ...g } : g)))
    toast({ title: 'ذخیره شد', description: 'تغییرات چک‌لیست ثبت شد.' })
  }

  const recentLab = labTests.slice(0, 3)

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
                <LayoutDashboard className="h-7 w-7 stroke-[2]" />
              </div>
              <span className="hidden md:block absolute top-3 -left-16 font-nastaliq text-3xl text-slate-900 dark:text-white drop-shadow-sm">حکیم</span>
            </div>
          </div>

          <div className="mb-4 flex justify-center md:justify-start px-2">
            <NotificationBell />
          </div>

          <nav className="flex-1 space-y-2">
            <Button
              variant="ghost"
              className="w-full justify-start gap-4 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 font-bold px-4"
              onClick={() => router.push('/patient/dashboard')}
            >
              <LayoutDashboard className="h-5 w-5" />
              <span className="hidden md:inline font-bold text-sm">داشبورد</span>
            </Button>
            <Button
              variant="ghost"
              className="w-full justify-start gap-4 h-14 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-green-600 dark:hover:text-green-400 transition-all duration-300 group px-4"
              onClick={() => router.push('/patient/lab-tests')}
            >
              <FlaskConical className="h-5 w-5" />
              <span className="hidden md:inline font-bold text-sm">آزمایش‌ها</span>
            </Button>
            <Button
              variant="ghost"
              className="w-full justify-start gap-4 h-14 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-green-600 dark:hover:text-green-400 transition-all duration-300 group px-4"
              onClick={() => router.push('/patient/screening')}
            >
              <HeartPulse className="h-5 w-5" />
              <span className="hidden md:inline font-bold text-sm">ارزیابی سلامت</span>
            </Button>
            <Button
              variant="ghost"
              className="w-full justify-start gap-4 h-14 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-green-600 dark:hover:text-green-400 transition-all duration-300 group px-4"
              onClick={() => router.push('/')}
            >
              <MessageSquare className="h-5 w-5" />
              <span className="hidden md:inline font-bold text-sm">گفتگو با هوش مصنوعی</span>
            </Button>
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
        <div className="max-w-4xl mx-auto space-y-10">
          {/* Header */}
          <div className="space-y-1">
            <h1 className="text-3xl md:text-4xl font-black text-slate-900 dark:text-white">
              سلام، {profile?.firstName ?? 'بیمار عزیز'} 👋
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-lg">به پنل سلامت خود خوش آمدید.</p>
          </div>

          {/* Doctors */}
          <Card className="rounded-[2rem] border border-slate-100 dark:border-slate-800 bg-gradient-to-l from-emerald-50/60 to-white dark:from-emerald-900/10 dark:to-slate-900/50 shadow-none">
            <CardContent className="p-8 space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center text-emerald-600">
                  <Stethoscope className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-black text-slate-900 dark:text-white">پزشکان شما</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">پزشک اصلی و پزشکان مرتبط با پرونده شما</p>
                </div>
              </div>
              {loading ? (
                <div className="animate-pulse h-12 rounded-2xl bg-slate-100 dark:bg-slate-800" />
              ) : doctors.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">هنوز پزشکی به پرونده شما متصل نشده است.</p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {doctors.map((d, i) => (
                    <div key={d.userId} className="flex items-center gap-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-4 py-3">
                      <div className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 font-black">
                        {(d.firstName?.[0] ?? 'ط').toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-black text-slate-900 dark:text-white">
                          {d.firstName} {d.lastName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{d.specialization || 'پزشک'}</p>
                      </div>
                      {i === 0 && (
                        <Badge className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-none rounded-full text-[10px]">
                          پزشک اصلی
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick actions */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <button
              onClick={() => router.push('/patient/screening')}
              className="group rounded-3xl bg-gradient-to-br from-emerald-500 to-green-600 p-5 text-right text-white shadow-lg shadow-green-500/20 hover:shadow-xl hover:-translate-y-0.5 transition-all"
            >
              <HeartPulse className="h-6 w-6 mb-3 opacity-90" />
              <p className="font-black">ارزیابی سلامت</p>
              <p className="text-xs opacity-80 mt-1">سنجش ریسک بیماری</p>
            </button>
            <button
              onClick={() => router.push('/patient/lab-tests')}
              className="group rounded-3xl bg-gradient-to-br from-sky-500 to-blue-600 p-5 text-right text-white shadow-lg shadow-blue-500/20 hover:shadow-xl hover:-translate-y-0.5 transition-all"
            >
              <FlaskConical className="h-6 w-6 mb-3 opacity-90" />
              <p className="font-black">آزمایش‌ها</p>
              <p className="text-xs opacity-80 mt-1">آپلود و مشاهده نتایج</p>
            </button>
            <button
              onClick={() => router.push('/')}
              className="group rounded-3xl bg-gradient-to-br from-violet-500 to-purple-600 p-5 text-right text-white shadow-lg shadow-purple-500/20 hover:shadow-xl hover:-translate-y-0.5 transition-all"
            >
              <MessageSquare className="h-6 w-6 mb-3 opacity-90" />
              <p className="font-black">گفتگو با پزشک هوشمند</p>
              <p className="text-xs opacity-80 mt-1">پرسش درباره وضعیت خود</p>
            </button>
            <button
              onClick={() => router.push('/')}
              className="group rounded-3xl bg-gradient-to-br from-slate-600 to-slate-800 p-5 text-right text-white shadow-lg shadow-slate-500/20 hover:shadow-xl hover:-translate-y-0.5 transition-all"
            >
              <UserRound className="h-6 w-6 mb-3 opacity-90" />
              <p className="font-black">پروفایل</p>
              <p className="text-xs opacity-80 mt-1">اطلاعات شخصی شما</p>
            </button>
          </div>

          {/* Active checklists */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600">
                  <ClipboardList className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-black text-slate-900 dark:text-white">چک‌لیست‌های فعال</h2>
              </div>
            </div>

            {loading ? (
              <div className="animate-pulse space-y-3">
                <div className="h-24 rounded-3xl bg-slate-100 dark:bg-slate-800" />
                <div className="h-24 rounded-3xl bg-slate-100 dark:bg-slate-800" />
              </div>
            ) : guides.length === 0 ? (
              <div className="text-center py-14 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-slate-400">
                <ClipboardList className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-medium">هنوز راهنمای عملی برای شما ثبت نشده است.</p>
              </div>
            ) : (
              guides.slice(0, 3).map((guide) => {
                const preOp = parseItems(guide.preOp)
                const postOp = parseItems(guide.postOp)
                const total = preOp.length + postOp.length
                const done = preOp.filter((i) => i.completed).length + postOp.filter((i) => i.completed).length
                const progress = total === 0 ? 0 : Math.round((done / total) * 100)
                const isOpen = expandedGuide === guide.id

                return (
                  <Card key={guide.id} className="rounded-3xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none overflow-hidden">
                    <CardContent className="p-6 space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 rounded-2xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600">
                            <ClipboardList className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="font-black text-slate-900 dark:text-white">راهنمای عمل {guide.surgeryType || 'جراحی'}</p>
                            <div className="flex items-center gap-1 text-xs text-slate-400 mt-0.5">
                              <CalendarDays className="h-3 w-3" />
                              {new Date(guide.createdAt).toLocaleDateString('fa-IR')}
                            </div>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => router.push(`/patient/surgery-guides/${guide.id}`)}
                          className="rounded-xl text-blue-600 hover:text-blue-700 text-xs font-bold"
                        >
                          جزئیات
                          <ArrowLeft className="h-4 w-4 mr-1" />
                        </Button>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span>پیشرفت</span>
                          <span>{progress}٪</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-green-500 transition-all duration-700"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>

                      <button
                        onClick={() => setExpandedGuide(isOpen ? null : guide.id)}
                        className="w-full flex items-center justify-center gap-2 rounded-2xl bg-slate-50 dark:bg-slate-800/50 py-2 text-xs font-bold text-slate-500 dark:text-slate-400"
                      >
                        {isOpen ? 'بستن چک‌لیست‌ها' : 'مشاهده و مدیریت چک‌لیست'}
                      </button>

                      {isOpen && (
                        <div className="grid md:grid-cols-2 gap-6 pt-2">
                          <PatientChecklist
                            guideId={guide.id}
                            phase="preOp"
                            title="قبل از عمل (Pre-op)"
                            items={preOp}
                            onChanged={handleChecklistChange(guide.id)}
                          />
                          <PatientChecklist
                            guideId={guide.id}
                            phase="postOp"
                            title="بعد از عمل (Post-op)"
                            items={postOp}
                            onChanged={handleChecklistChange(guide.id)}
                          />
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })
            )}
          </section>

          {/* Diet plan */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center text-green-600">
                <Utensils className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">برنامه تغذیه فعلی</h2>
            </div>

            {loading ? (
              <div className="animate-pulse h-32 rounded-3xl bg-slate-100 dark:bg-slate-800" />
            ) : plans.length === 0 ? (
              <div className="text-center py-14 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-slate-400">
                <Utensils className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-medium">هنوز برنامه رژیم غذایی برای شما ثبت نشده است.</p>
              </div>
            ) : (
              (() => {
                const latest = plans[0]
                let parsed: any = null
                try {
                  parsed = JSON.parse(latest.data)
                } catch {
                  parsed = null
                }
                return (
                  <Card className="rounded-[2rem] border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none overflow-hidden">
                    <CardContent className="p-6">
                      {parsed && parsed.days?.length ? (
                        <DietPlan data={parsed} patientName={patient?.fullName} type={latest.type === 'preOp' ? 'preOp' : 'postOp'} />
                      ) : (
                        <p className="text-sm text-slate-500">برنامه تغذیه شما در حال آماده‌سازی است.</p>
                      )}
                    </CardContent>
                  </Card>
                )
              })()
            )}
          </section>

          {/* Recent lab results */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-sky-50 dark:bg-sky-900/20 flex items-center justify-center text-sky-600">
                  <FlaskConical className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-black text-slate-900 dark:text-white">آخرین نتایج آزمایش</h2>
              </div>
              {recentLab.length > 0 && (
                <Button variant="ghost" size="sm" onClick={() => router.push('/patient/lab-tests')} className="rounded-xl text-sky-600 text-xs font-bold">
                  مشاهده همه
                  <ArrowLeft className="h-4 w-4 mr-1" />
                </Button>
              )}
            </div>

            {loading ? (
              <div className="animate-pulse h-20 rounded-3xl bg-slate-100 dark:bg-slate-800" />
            ) : recentLab.length === 0 ? (
              <div className="text-center py-10 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-slate-400">
                <FlaskConical className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-medium">هنوز نتیجه آزمایشی ثبت نشده است.</p>
              </div>
            ) : (
              <div className="grid gap-3">
                {recentLab.map((item) => (
                  <Card key={item.id} className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none">
                    <CardContent className="p-5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-sky-50 dark:bg-sky-900/20 flex items-center justify-center text-sky-600">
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
                      <Badge className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-none rounded-full text-xs">
                        تأییدشده
                      </Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
