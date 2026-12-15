'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  Bell,
  Building2,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Save,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react'
import { useUser } from '@/context/user-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { apiFetch } from '@/lib/api'

interface DoctorLocationItem {
  id: string
  clinicName: string
  address: string
  workingHours?: string | null
}

const LANGUAGE_OPTIONS = [
  { code: 'fa', label: 'فارسی' },
  { code: 'ar', label: 'العربية' },
  { code: 'en', label: 'English' },
] as const

export default function DoctorProfilePage() {
  const { refreshUser } = useUser()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingAlerts, setSavingAlerts] = useState(false)

  // Basic identity state
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [specialization, setSpecialization] = useState('')
  const [medicalCouncilId, setMedicalCouncilId] = useState('')
  const [phone, setPhone] = useState('')
  const [department, setDepartment] = useState('')
  const [bio, setBio] = useState('')
  const [workingLanguages, setWorkingLanguages] = useState<string[]>(['fa'])

  // Notification preferences state
  const [urgentRedInApp, setUrgentRedInApp] = useState(true)
  const [urgentRedSms, setUrgentRedSms] = useState(true)
  const [dailySummaryEnabled, setDailySummaryEnabled] = useState(true)
  const [dailySummaryTime, setDailySummaryTime] = useState('20:00')

  // Workplaces state
  const [locations, setLocations] = useState<DoctorLocationItem[]>([])
  const [editingLocationId, setEditingLocationId] = useState<string | null>(null)
  const [clinicName, setClinicName] = useState('')
  const [address, setAddress] = useState('')
  const [workingHours, setWorkingHours] = useState('')
  const [savingLocation, setSavingLocation] = useState(false)

  const loadDoctorProfile = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/doctor/profile')
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData?.error || `خطای سرور (${res.status})`)
      }
      const data = await res.json()
      const p = data.profile
      if (p) {
        setFirstName(p.firstName ?? '')
        setLastName(p.lastName ?? '')
        setSpecialization(p.specialization ?? '')
        setMedicalCouncilId(p.medicalCouncilId ?? '')
        setPhone(p.phone ?? '')
        setDepartment(p.department ?? '')
        setBio(p.bio ?? '')
        setWorkingLanguages(Array.isArray(p.workingLanguages) ? p.workingLanguages : ['fa'])
        if (p.alertPreferences) {
          setUrgentRedInApp(Boolean(p.alertPreferences.urgentRedInApp))
          setUrgentRedSms(Boolean(p.alertPreferences.urgentRedSms))
          setDailySummaryEnabled(Boolean(p.alertPreferences.dailySummaryEnabled))
          setDailySummaryTime(p.alertPreferences.dailySummaryTime || '20:00')
        }
      }
      setLocations(Array.isArray(data.locations) ? data.locations : [])
    } catch (err) {
      toast({
        variant: 'destructive',
        description: err instanceof Error ? err.message : 'خطا در بارگذاری اطلاعات پروفایل',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadDoctorProfile()
  }, [loadDoctorProfile])

  const toggleWorkingLang = (code: string) => {
    setWorkingLanguages((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((c) => c !== code)
          : prev
        : [...prev, code],
    )
  }

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault()
    if (savingProfile) return
    setSavingProfile(true)
    try {
      const res = await apiFetch('/api/doctor/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName,
          lastName,
          specialization,
          medicalCouncilId,
          phone,
          department,
          bio,
          workingLanguages,
        }),
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData?.error || `خطای سرور (${res.status})`)
      }
      await refreshUser()
      toast({ description: 'اطلاعات هویتی و تخصصی پزشک ذخیره شد' })
    } catch (err) {
      toast({
        variant: 'destructive',
        description: err instanceof Error ? err.message : 'خطا در ذخیره اطلاعات پروفایل',
      })
    } finally {
      setSavingProfile(false)
    }
  }

  const handleSaveAlertPreferences = async (e: React.FormEvent) => {
    e.preventDefault()
    if (savingAlerts) return
    setSavingAlerts(true)
    try {
      const res = await apiFetch('/api/doctor/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alertPreferences: {
            urgentRedInApp,
            urgentRedSms,
            dailySummaryEnabled,
            dailySummaryTime,
          },
        }),
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData?.error || `خطای سرور (${res.status})`)
      }
      toast({ description: 'تنظیمات اطلاع‌رسانی ذخیره شد' })
    } catch (err) {
      toast({
        variant: 'destructive',
        description: err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات اطلاع‌رسانی',
      })
    } finally {
      setSavingAlerts(false)
    }
  }

  const resetLocationForm = () => {
    setEditingLocationId(null)
    setClinicName('')
    setAddress('')
    setWorkingHours('')
  }

  const handleEditLocation = (loc: DoctorLocationItem) => {
    setEditingLocationId(loc.id)
    setClinicName(loc.clinicName)
    setAddress(loc.address)
    setWorkingHours(loc.workingHours || '')
  }

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!clinicName.trim() || !address.trim() || savingLocation) return

    setSavingLocation(true)
    try {
      const url = editingLocationId
        ? `/api/doctor/locations/${editingLocationId}`
        : '/api/doctor/locations'
      const method = editingLocationId ? 'PATCH' : 'POST'

      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clinicName: clinicName.trim(),
          address: address.trim(),
          workingHours: workingHours.trim(),
        }),
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData?.error || `خطای سرور (${res.status})`)
      }

      toast({
        description: editingLocationId ? 'محل کار به‌روزرسانی شد' : 'محل کار جدید اضافه شد',
      })
      resetLocationForm()
      await loadDoctorProfile()
    } catch (err) {
      toast({
        variant: 'destructive',
        description: err instanceof Error ? err.message : 'خطا در ذخیره محل کار',
      })
    } finally {
      setSavingLocation(false)
    }
  }

  const handleDeleteLocation = async (id: string) => {
    try {
      const res = await apiFetch(`/api/doctor/locations/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData?.error || `خطای سرور (${res.status})`)
      }
      toast({ description: 'محل کار حذف شد' })
      if (editingLocationId === id) resetLocationForm()
      await loadDoctorProfile()
    } catch (err) {
      toast({
        variant: 'destructive',
        description: err instanceof Error ? err.message : 'خطا در حذف محل کار',
      })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-64 rounded-3xl" />
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
          پروفایل و محل‌های کار پزشک
        </h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
          مدیریت مشخصات حرفه‌ای، کلینیک‌ها و تنظیمات دریافت هشدارهای فوری
        </p>
      </div>

      {/* Card 1: Basic Identity Card */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-5">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Stethoscope className="w-5 h-5 stroke-[1.5] text-emerald-600" />
          <span>مشخصات هویتی و حرفه‌ای</span>
        </h2>

        <form onSubmit={handleSaveIdentity} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="doc-firstName">نام</Label>
              <Input
                id="doc-firstName"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="min-h-11 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-lastName">نام خانوادگی</Label>
              <Input
                id="doc-lastName"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="min-h-11 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-specialty">تخصص</Label>
              <Input
                id="doc-specialty"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                placeholder="مثلاً: جراح پلاستیک و زیبایی"
                className="min-h-11 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-council">شماره نظام پزشکی</Label>
              <Input
                id="doc-council"
                dir="ltr"
                value={medicalCouncilId}
                onChange={(e) => setMedicalCouncilId(e.target.value)}
                placeholder="e.g. 123456"
                className="min-h-11 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-phone">شماره تماس مطب / منشی</Label>
              <Input
                id="doc-phone"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="min-h-11 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-dept">بخش / کلینیک اصلی</Label>
              <Input
                id="doc-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="min-h-11 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>زبان‌های کاری قابل پشتیبانی</Label>
            <div className="flex flex-wrap gap-2">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = workingLanguages.includes(opt.code)
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => toggleWorkingLang(opt.code)}
                    className={cn(
                      'min-h-11 px-4 rounded-xl text-sm font-semibold border transition-colors',
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10',
                    )}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="doc-bio">معرفی کوتاه حرفه‌ای</Label>
            <Textarea
              id="doc-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="سوابق، فلوشیپ‌ها و حوزه‌های تخصصی..."
              className="rounded-2xl"
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={savingProfile}
              className="min-h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
            >
              <Save className="w-4 h-4 stroke-[1.75]" />
              <span>{savingProfile ? 'در حال ذخیره...' : 'ذخیره مشخصات'}</span>
            </Button>
          </div>
        </form>
      </section>

      {/* Card 2: Workplaces Manager */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-5">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Building2 className="w-5 h-5 stroke-[1.5] text-emerald-600" />
          <span>مدیریت محل‌های کار</span>
        </h2>

        <form
          onSubmit={handleSaveLocation}
          className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/5 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="loc-name">نام مطب / کلینیک / بیمارستان</Label>
              <Input
                id="loc-name"
                required
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                placeholder="مثلاً: کلینیک تخصصی مهر"
                className="min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="loc-address">آدرس</Label>
              <Input
                id="loc-address"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="تهران، خیابان..."
                className="min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="loc-hours">ساعات حضور</Label>
              <Input
                id="loc-hours"
                value={workingHours}
                onChange={(e) => setWorkingHours(e.target.value)}
                placeholder="شنبه تا چهارشنبه ۱۶ تا ۲۰"
                className="min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f]"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            {editingLocationId && (
              <Button
                type="button"
                variant="outline"
                onClick={resetLocationForm}
                className="min-h-11 rounded-xl gap-1.5"
              >
                <X className="w-4 h-4" />
                <span>لغو ویرایش</span>
              </Button>
            )}
            <Button
              type="submit"
              disabled={savingLocation}
              className="min-h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
            >
              <Plus className="w-4 h-4 stroke-[2]" />
              <span>
                {savingLocation
                  ? 'در حال ذخیره...'
                  : editingLocationId
                    ? 'به‌روزرسانی محل کار'
                    : 'افزودن محل کار'}
              </span>
            </Button>
          </div>
        </form>

        {locations.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-4">
            هنوز محل کاری ثبت نشده است.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {locations.map((loc) => (
              <div
                key={loc.id}
                className="rounded-2xl border border-slate-200/80 dark:border-white/10 p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {loc.clinicName}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{loc.address}</span>
                  </p>
                  {loc.workingHours && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span>{loc.workingHours}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => handleEditLocation(loc)}
                    aria-label="ویرایش محل کار"
                    className="min-h-11 min-w-11 rounded-xl text-slate-500 hover:text-emerald-600"
                  >
                    <Pencil className="w-4 h-4 stroke-[1.5]" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => handleDeleteLocation(loc.id)}
                    aria-label="حذف محل کار"
                    className="min-h-11 min-w-11 rounded-xl text-slate-500 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4 stroke-[1.5]" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Card 3: Notification Preferences */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-5">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Bell className="w-5 h-5 stroke-[1.5] text-emerald-600" />
          <span>تنظیمات اطلاع‌رسانی</span>
        </h2>

        <form onSubmit={handleSaveAlertPreferences} className="space-y-4">
          <div className="space-y-3">
            <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 p-4 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  هشدار فوری وضعیت قرمز (درون‌برنامه‌ای)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  نمایش اعلان فوری هنگام انتقال بیمار به وضعیت قرمز
                </p>
              </div>
              <Switch checked={urgentRedInApp} onCheckedChange={setUrgentRedInApp} />
            </div>

            <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 p-4 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  اطلاع‌رسانی پیامکی هشدارهای قرمز
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ارسال پیامک فوری به شماره تماس پزشک در موارد اورژانسی
                </p>
              </div>
              <Switch checked={urgentRedSms} onCheckedChange={setUrgentRedSms} />
            </div>

            <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  گزارش خلاصه روزانه بیماران
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ارسال جمع‌بندی روزانه چک‌این‌ها و موارد نیازمند توجه
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Input
                  type="time"
                  dir="ltr"
                  value={dailySummaryTime}
                  onChange={(e) => setDailySummaryTime(e.target.value)}
                  disabled={!dailySummaryEnabled}
                  className="min-h-11 w-32 rounded-xl"
                />
                <Switch
                  checked={dailySummaryEnabled}
                  onCheckedChange={setDailySummaryEnabled}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={savingAlerts}
              className="min-h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
            >
              <Save className="w-4 h-4 stroke-[1.75]" />
              <span>{savingAlerts ? 'در حال ذخیره...' : 'ذخیره تنظیمات اطلاع‌رسانی'}</span>
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}
