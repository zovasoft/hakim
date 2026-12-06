'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useUser } from '@/context/user-context'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { useTheme } from 'next-themes'
import {
  Activity,
  Building2,
  Clock,
  LogOut,
  MapPin,
  MessageSquare,
  Moon,
  Pencil,
  Plus,
  Save,
  Stethoscope,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react'

interface DoctorLocation {
  id: string
  clinicName: string
  address: string
  workingHours?: string | null
  createdAt: string
}

interface LocationDraft {
  clinicName: string
  address: string
  workingHours: string
}

const emptyDraft: LocationDraft = { clinicName: '', address: '', workingHours: '' }

export default function DoctorProfilePage() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const { user, profile, refreshUser, logout, authLoading } = useUser()
  const router = useRouter()
  const { toast } = useToast()

  const [locations, setLocations] = useState<DoctorLocation[]>([])
  const [draft, setDraft] = useState<LocationDraft>(emptyDraft)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [savingLocations, setSavingLocations] = useState(false)
  const [basic, setBasic] = useState({ firstName: '', lastName: '', phone: '', specialization: '', department: '' })
  const [savingBasic, setSavingBasic] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (!authLoading && (!user || profile?.role !== 'DOCTOR')) {
      router.push('/')
    }
  }, [user, profile, authLoading, router])

  useEffect(() => {
    if (profile) {
      setBasic({
        firstName: profile.firstName ?? '',
        lastName: profile.lastName ?? '',
        phone: profile.phone ?? '',
        specialization: profile.specialization ?? '',
        department: profile.department ?? '',
      })
    }
  }, [profile])

  const loadLocations = async () => {
    try {
      const res = await fetch('/api/doctor/locations')
      if (res.ok) setLocations(await res.json())
    } catch (err) {
      console.error('[profile] Failed to load locations:', err)
    }
  }

  useEffect(() => {
    if (user && profile?.role === 'DOCTOR') loadLocations()
  }, [user, profile])

  const handleAddLocation = async () => {
    if (!draft.clinicName.trim() || !draft.address.trim()) {
      toast({ variant: 'destructive', title: 'خطا', description: 'نام مطب و آدرس الزامی است.' })
      return
    }
    setSavingLocations(true)
    try {
      const res = await fetch('/api/doctor/locations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast({ variant: 'destructive', title: 'خطا', description: data.error || 'ثبت محل کار ممکن نشد.' })
        return
      }
      const created = await res.json()
      setLocations((prev) => [...prev, created])
      setDraft(emptyDraft)
      toast({ title: 'محل کار اضافه شد' })
    } catch {
      toast({ variant: 'destructive', title: 'خطا', description: 'ارتباط با سرور برقرار نشد.' })
    } finally {
      setSavingLocations(false)
    }
  }

  const handleUpdateLocation = async (id: string, draftData: LocationDraft) => {
    setSavingLocations(true)
    try {
      const res = await fetch(`/api/doctor/locations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draftData),
      })
      if (!res.ok) {
        toast({ variant: 'destructive', title: 'خطا', description: 'ویرایش ممکن نشد.' })
        return
      }
      const updated = await res.json()
      setLocations((prev) => prev.map((l) => (l.id === id ? updated : l)))
      setEditingId(null)
      toast({ title: 'ذخیره شد' })
    } catch {
      toast({ variant: 'destructive', title: 'خطا', description: 'ارتباط با سرور برقرار نشد.' })
    } finally {
      setSavingLocations(false)
    }
  }

  const handleDeleteLocation = async (id: string) => {
    try {
      const res = await fetch(`/api/doctor/locations/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        toast({ variant: 'destructive', title: 'خطا', description: 'حذف ممکن نشد.' })
        return
      }
      setLocations((prev) => prev.filter((l) => l.id !== id))
      if (editingId === id) setEditingId(null)
      toast({ title: 'محل کار حذف شد' })
    } catch {
      toast({ variant: 'destructive', title: 'خطا', description: 'ارتباط با سرور برقرار نشد.' })
    }
  }

  const handleSaveBasic = async () => {
    setSavingBasic(true)
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'DOCTOR', ...basic }),
      })
      if (!res.ok) {
        toast({ variant: 'destructive', title: 'خطا', description: 'ذخیره اطلاعات ممکن نشد.' })
        return
      }
      await refreshUser()
      toast({ title: 'اطلاعات ذخیره شد' })
    } catch {
      toast({ variant: 'destructive', title: 'خطا', description: 'ارتباط با سرور برقرار نشد.' })
    } finally {
      setSavingBasic(false)
    }
  }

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
            <Button variant="ghost" className="w-full justify-start gap-4 h-14 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-green-600 dark:hover:text-green-400 transition-all duration-300 group px-4" onClick={() => router.push('/doctor/patients')}>
              <Users className="h-5 w-5 stroke-[1.5] text-green-600 dark:text-green-400" />
              <span className="hidden md:inline font-bold text-sm">بیماران من</span>
            </Button>
            <Button variant="ghost" className="w-full justify-start gap-4 h-14 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-green-600 dark:hover:text-green-400 transition-all duration-300 group px-4" onClick={() => router.push('/doctor/chat')}>
              <MessageSquare className="h-5 w-5 stroke-[1.5] text-green-600 dark:text-green-400" />
              <span className="hidden md:inline font-bold text-sm">مشاوره هوشمند</span>
            </Button>
            <Button variant="ghost" className="w-full justify-start gap-4 h-14 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 font-bold px-4" onClick={() => router.push('/doctor/profile')}>
              <Stethoscope className="h-5 w-5" />
              <span className="hidden md:inline font-bold text-sm">پروفایل و محل‌های کار</span>
            </Button>
            <Button variant="ghost" className="w-full justify-start gap-4 h-14 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-green-600 dark:hover:text-green-400 transition-all duration-300 group px-4" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              {!mounted ? <div className="h-5 w-5" /> : theme === 'dark' ? (
                <Sun className="h-5 w-5 stroke-[1.5] text-amber-500" />
              ) : (
                <Moon className="h-5 w-5 stroke-[1.5] text-blue-600" />
              )}
              <span className="hidden md:inline font-bold text-sm">{theme === 'dark' ? 'حالت روز' : 'حالت شب'}</span>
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
              <LogOut className="h-5 w-5 stroke-[1.5]" />
              <span className="hidden md:inline font-bold text-sm">خروج از حساب</span>
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-6 md:p-12 overflow-auto">
        <div className="max-w-3xl mx-auto space-y-10">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 flex items-center justify-center">
              <Stethoscope className="h-7 w-7 stroke-[1.5]" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-slate-900 dark:text-white">پروفایل پزشک</h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">اطلاعات تماس و محل‌های کار خود را مدیریت کنید</p>
            </div>
          </div>

          {/* Basic info */}
          <Card className="rounded-[2rem] border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none">
            <CardContent className="p-8 space-y-5">
              <h2 className="text-xl font-black text-slate-900 dark:text-white">اطلاعات پایه</h2>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">نام</label>
                  <Input value={basic.firstName} onChange={(e) => setBasic({ ...basic, firstName: e.target.value })} className="h-12 rounded-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">نام خانوادگی</label>
                  <Input value={basic.lastName} onChange={(e) => setBasic({ ...basic, lastName: e.target.value })} className="h-12 rounded-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">تلفن</label>
                  <Input value={basic.phone} onChange={(e) => setBasic({ ...basic, phone: e.target.value })} className="h-12 rounded-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">تخصص</label>
                  <Input value={basic.specialization} onChange={(e) => setBasic({ ...basic, specialization: e.target.value })} className="h-12 rounded-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50" />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">بخش / دپارتمان</label>
                  <Input value={basic.department} onChange={(e) => setBasic({ ...basic, department: e.target.value })} className="h-12 rounded-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50" />
                </div>
              </div>
              <Button onClick={handleSaveBasic} disabled={savingBasic} className="rounded-2xl bg-green-600 hover:bg-green-700 text-white font-bold gap-2 shadow-lg shadow-green-500/20">
                <Save className="h-4 w-4" />
                {savingBasic ? 'در حال ذخیره...' : 'ذخیره اطلاعات'}
              </Button>
            </CardContent>
          </Card>

          {/* Locations */}
          <Card className="rounded-[2rem] border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none">
            <CardContent className="p-8 space-y-6">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600">
                  <Building2 className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900 dark:text-white">محل‌های کار</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">مطب‌ها، کلینیک‌ها و ساعات کاری شما</p>
                </div>
              </div>

              {/* Add form */}
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 p-5 space-y-4">
                <div className="grid md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">نام مطب / کلینیک *</label>
                    <Input
                      placeholder="مثلاً: کلینیک تخصصی قلب"
                      value={draft.clinicName}
                      onChange={(e) => setDraft({ ...draft, clinicName: e.target.value })}
                      className="h-11 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">آدرس *</label>
                    <Input
                      placeholder="آدرس کامل"
                      value={draft.address}
                      onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                      className="h-11 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">ساعات کاری</label>
                    <Input
                      placeholder="مثلاً: شنبه تا چهارشنبه ۹ تا ۱۸"
                      value={draft.workingHours}
                      onChange={(e) => setDraft({ ...draft, workingHours: e.target.value })}
                      className="h-11 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 text-sm"
                    />
                  </div>
                </div>
                <Button onClick={handleAddLocation} disabled={savingLocations} className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold gap-2">
                  <Plus className="h-4 w-4" />
                  افزودن محل کار
                </Button>
              </div>

              {/* Locations list */}
              {locations.length === 0 ? (
                <div className="text-center py-10 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-slate-400">
                  <Building2 className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p className="text-sm font-medium">هنوز محلی ثبت نشده است. محل کار خود را اضافه کنید.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {locations.map((loc) =>
                    editingId === loc.id ? (
                      <div key={loc.id} className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-900/10 p-5 space-y-4">
                        <div className="grid md:grid-cols-3 gap-3">
                          <Input
                            value={loc.clinicName}
                            onChange={(e) => setLocations((prev) => prev.map((l) => (l.id === loc.id ? { ...l, clinicName: e.target.value } : l)))}
                            className="h-11 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 text-sm"
                            placeholder="نام مطب"
                          />
                          <Input
                            value={loc.address}
                            onChange={(e) => setLocations((prev) => prev.map((l) => (l.id === loc.id ? { ...l, address: e.target.value } : l)))}
                            className="h-11 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 text-sm"
                            placeholder="آدرس"
                          />
                          <Input
                            value={loc.workingHours ?? ''}
                            onChange={(e) => setLocations((prev) => prev.map((l) => (l.id === loc.id ? { ...l, workingHours: e.target.value } : l)))}
                            className="h-11 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 text-sm"
                            placeholder="ساعات کاری"
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button
                            onClick={() => handleUpdateLocation(loc.id, { clinicName: loc.clinicName, address: loc.address, workingHours: loc.workingHours ?? '' })}
                            disabled={savingLocations}
                            className="rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold gap-2 text-sm"
                          >
                            <Save className="h-4 w-4" />
                            ذخیره
                          </Button>
                          <Button variant="outline" onClick={() => setEditingId(null)} className="rounded-xl border-slate-200 text-slate-500 gap-2 text-sm">
                            <X className="h-4 w-4" />
                            انصراف
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div key={loc.id} className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-5 flex items-start justify-between gap-4">
                        <div className="space-y-2 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600 shrink-0">
                              <Building2 className="h-5 w-5" />
                            </div>
                            <p className="font-black text-slate-900 dark:text-white">{loc.clinicName}</p>
                            <Badge className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-none rounded-full text-[10px]">
                              فعال
                            </Badge>
                          </div>
                          <div className="flex items-start gap-1.5 text-sm text-slate-500 dark:text-slate-400">
                            <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
                            <span>{loc.address}</span>
                          </div>
                          {loc.workingHours && (
                            <div className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
                              <Clock className="h-4 w-4 shrink-0" />
                              <span>{loc.workingHours}</span>
                            </div>
                          )}
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <Button variant="ghost" size="icon" onClick={() => setEditingId(loc.id)} className="rounded-xl text-slate-400 hover:text-blue-600" aria-label="ویرایش">
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDeleteLocation(loc.id)} className="rounded-xl text-slate-400 hover:text-red-500" aria-label="حذف">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ),
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
