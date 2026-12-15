'use client'

import React, { useEffect, useState } from 'react'
import {
  BellRing,
  CalendarDays,
  ClipboardList,
  Edit3,
  Plus,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { apiFetch } from '@/lib/api'

interface ScheduleItem {
  dayOffset: number
  title: string
  category: 'MEDICATION' | 'DRESSING' | 'CHECKLIST' | 'VISIT'
  dueLabel?: string
}

interface AlertRules {
  maxTemp: number
  maxPain: number
  redFlagSymptoms: string[]
}

interface CareProtocolRecord {
  id: string
  title: string
  surgeryType: string
  description?: string | null
  scheduleJson: string
  alertRulesJson: string
  updatedAt: string
  _count?: { assignments: number }
}

interface DoctorPatientOption {
  id: string
  fullName: string
  treatmentType?: string | null
  priorityLevel: string
}

const DEFAULT_RED_FLAGS = [
  'خونریزی',
  'ترشح چرکی',
  'تب و لرز',
  'تنگی نفس',
  'باز شدن بخیه',
  'تورم شدید',
]

const DEFAULT_SCHEDULE: ScheduleItem[] = [
  { dayOffset: 1, title: 'مصرف آنتی‌بیوتیک و مسکن طبق دستور', category: 'MEDICATION', dueLabel: 'روز ۱' },
  { dayOffset: 2, title: 'بررسی و تعویض پانسمان استریل', category: 'DRESSING', dueLabel: 'روز ۲' },
  { dayOffset: 3, title: 'ثبت چک‌این روزانه و ارسال عکس زخم', category: 'CHECKLIST', dueLabel: 'روز ۳' },
  { dayOffset: 7, title: 'ویزیت پیگیری و بررسی بخیه‌ها', category: 'VISIT', dueLabel: 'روز ۷' },
]

function parseScheduleJson(raw: string): ScheduleItem[] {
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function parseAlertRulesJson(raw: string): AlertRules {
  try {
    const parsed = JSON.parse(raw)
    return {
      maxTemp: typeof parsed?.maxTemp === 'number' ? parsed.maxTemp : 38.0,
      maxPain: typeof parsed?.maxPain === 'number' ? parsed.maxPain : 7,
      redFlagSymptoms: Array.isArray(parsed?.redFlagSymptoms) ? parsed.redFlagSymptoms : [],
    }
  } catch {
    return { maxTemp: 38.0, maxPain: 7, redFlagSymptoms: [] }
  }
}

export default function DoctorProtocolsPage() {
  const { toast } = useToast()

  const [protocols, setProtocols] = useState<CareProtocolRecord[]>([])
  const [patients, setPatients] = useState<DoctorPatientOption[]>([])
  const [loading, setLoading] = useState(true)

  // Editor modal state
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [surgeryType, setSurgeryType] = useState('')
  const [description, setDescription] = useState('')
  const [scheduleItems, setScheduleItems] = useState<ScheduleItem[]>(DEFAULT_SCHEDULE)
  const [maxTemp, setMaxTemp] = useState('38.0')
  const [maxPain, setMaxPain] = useState('7')
  const [redFlags, setRedFlags] = useState<string[]>(['خونریزی', 'ترشح چرکی'])
  const [customFlag, setCustomFlag] = useState('')
  const [saving, setSaving] = useState(false)

  // Quick assign modal state
  const [assignOpen, setAssignOpen] = useState(false)
  const [assignProtocol, setAssignProtocol] = useState<CareProtocolRecord | null>(null)
  const [selectedPatientIds, setSelectedPatientIds] = useState<string[]>([])
  const [matchSurgeryGroup, setMatchSurgeryGroup] = useState(false)
  const [assigning, setAssigning] = useState(false)

  const loadProtocols = async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/doctor/protocols')
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData?.error || `خطای سرور (${res.status})`)
      }
      const data = await res.json()
      setProtocols(Array.isArray(data.protocols) ? data.protocols : [])
      setPatients(Array.isArray(data.patients) ? data.patients : [])
    } catch (err) {
      toast({
        variant: 'destructive',
        description: err instanceof Error ? err.message : 'خطا در دریافت پروتکل‌های مراقبتی',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadProtocols()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openCreateModal = () => {
    setEditingId(null)
    setTitle('')
    setSurgeryType('')
    setDescription('')
    setScheduleItems(DEFAULT_SCHEDULE)
    setMaxTemp('38.0')
    setMaxPain('7')
    setRedFlags(['خونریزی', 'ترشح چرکی'])
    setCustomFlag('')
    setEditorOpen(true)
  }

  const openEditModal = (protocol: CareProtocolRecord) => {
    const parsedSchedule = parseScheduleJson(protocol.scheduleJson)
    const parsedRules = parseAlertRulesJson(protocol.alertRulesJson)
    setEditingId(protocol.id)
    setTitle(protocol.title)
    setSurgeryType(protocol.surgeryType)
    setDescription(protocol.description || '')
    setScheduleItems(parsedSchedule.length > 0 ? parsedSchedule : DEFAULT_SCHEDULE)
    setMaxTemp(String(parsedRules.maxTemp))
    setMaxPain(String(parsedRules.maxPain))
    setRedFlags(parsedRules.redFlagSymptoms)
    setCustomFlag('')
    setEditorOpen(true)
  }

  const handleAddScheduleRow = () => {
    setScheduleItems((prev) => [
      ...prev,
      { dayOffset: prev.length + 1, title: '', category: 'CHECKLIST', dueLabel: '' },
    ])
  }

  const handleUpdateScheduleRow = (index: number, patch: Partial<ScheduleItem>) => {
    setScheduleItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    )
  }

  const handleRemoveScheduleRow = (index: number) => {
    setScheduleItems((prev) => prev.filter((_, idx) => idx !== index))
  }

  const toggleRedFlag = (flag: string) => {
    setRedFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag],
    )
  }

  const handleAddCustomFlag = () => {
    const trimmed = customFlag.trim()
    if (!trimmed) return
    if (!redFlags.includes(trimmed)) {
      setRedFlags((prev) => [...prev, trimmed])
    }
    setCustomFlag('')
  }

  const handleSaveProtocol = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !surgeryType.trim() || saving) return

    const cleanSchedule = scheduleItems.filter((item) => item.title.trim())
    const rules: AlertRules = {
      maxTemp: Number(maxTemp) || 38.0,
      maxPain: Number(maxPain) || 7,
      redFlagSymptoms: redFlags,
    }

    setSaving(true)
    try {
      const res = await apiFetch('/api/doctor/protocols', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          title: title.trim(),
          surgeryType: surgeryType.trim(),
          description: description.trim() || null,
          scheduleJson: JSON.stringify(cleanSchedule),
          alertRulesJson: JSON.stringify(rules),
        }),
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData?.error || `خطای سرور (${res.status})`)
      }

      toast({
        description: editingId ? 'پروتکل مراقبتی به‌روزرسانی شد' : 'پروتکل مراقبتی جدید ایجاد شد',
      })
      setEditorOpen(false)
      await loadProtocols()
    } catch (err) {
      toast({
        variant: 'destructive',
        description: err instanceof Error ? err.message : 'خطا در ذخیره پروتکل',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteProtocol = async (id: string) => {
    try {
      const res = await apiFetch(`/api/doctor/protocols?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Failed')
      toast({ description: 'پروتکل حذف شد' })
      await loadProtocols()
    } catch {
      toast({ variant: 'destructive', description: 'خطا در حذف پروتکل' })
    }
  }

  const openAssignModal = (protocol: CareProtocolRecord) => {
    setAssignProtocol(protocol)
    setSelectedPatientIds([])
    setMatchSurgeryGroup(false)
    setAssignOpen(true)
  }

  const togglePatientSelection = (patientId: string) => {
    setSelectedPatientIds((prev) =>
      prev.includes(patientId) ? prev.filter((id) => id !== patientId) : [...prev, patientId],
    )
  }

  const handleAssignProtocol = async () => {
    if (!assignProtocol || assigning) return
    if (!matchSurgeryGroup && selectedPatientIds.length === 0) {
      toast({ variant: 'destructive', description: 'حداقل یک بیمار یا گروه جراحی انتخاب کنید' })
      return
    }

    setAssigning(true)
    try {
      const res = await apiFetch('/api/doctor/protocols/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          protocolId: assignProtocol.id,
          patientIds: matchSurgeryGroup ? undefined : selectedPatientIds,
          matchSurgeryGroup,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        throw new Error(json?.error || 'Failed')
      }

      toast({
        description: `پروتکل برای ${json.assignedCount} بیمار اعمال و ${json.tasksCreated} وظیفه مراقبتی ایجاد شد`,
      })
      setAssignOpen(false)
      await loadProtocols()
    } catch (err) {
      toast({
        variant: 'destructive',
        description:
          err instanceof Error && err.message === 'No matching patients selected'
            ? 'هیچ بیماری با این نوع جراحی یافت نشد'
            : 'خطا در اعمال پروتکل',
      })
    } finally {
      setAssigning(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight">
            پروتکل‌ها و هشدارهای بالینی
          </h1>
          <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
            ساخت قالب‌های مراقبتی روز ۱ تا ۷، تعریف قوانین هشدار قرمز و اعمال یک‌کلیکی به بیماران
          </p>
        </div>

        <Button
          onClick={openCreateModal}
          className="min-h-11 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2]" />
          <span>ساخت پروتکل جدید</span>
        </Button>
      </div>

      {/* Protocols Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1].map((idx) => (
            <Skeleton key={idx} className="h-52 rounded-3xl" />
          ))}
        </div>
      ) : protocols.length === 0 ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <ClipboardList className="w-6 h-6 stroke-[1.5]" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              هنوز پروتکل مراقبتی نساخته‌اید
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              یک قالب برای جراحی‌های پرتکرار خود بسازید تا برنامه مراقبت و قوانین هشدار خودکار فعال شوند.
            </p>
          </div>
          <Button
            onClick={openCreateModal}
            className="min-h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
          >
            <Plus className="w-4 h-4 stroke-[2]" />
            <span>ساخت اولین پروتکل</span>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {protocols.map((protocol) => {
            const schedule = parseScheduleJson(protocol.scheduleJson)
            const rules = parseAlertRulesJson(protocol.alertRulesJson)

            return (
              <div
                key={protocol.id}
                className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <h2 className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
                        {protocol.title}
                      </h2>
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        نوع جراحی/درمان: {protocol.surgeryType}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/5 px-2.5 py-1 rounded-full shrink-0">
                      {(protocol._count?.assignments ?? 0).toLocaleString('fa-IR')} بیمار متصل
                    </span>
                  </div>

                  {protocol.description && (
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {protocol.description}
                    </p>
                  )}

                  {/* Summary of Schedule & Alert Rules */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                        <CalendarDays className="w-3.5 h-3.5 stroke-[1.75] text-emerald-600" />
                        <span>برنامه مراقبت</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {schedule.length.toLocaleString('fa-IR')} مورد زمان‌بندی‌شده
                      </p>
                    </div>

                    <div className="rounded-2xl border border-red-200/70 dark:border-red-900/40 bg-red-50/40 dark:bg-red-950/15 p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-300">
                        <BellRing className="w-3.5 h-3.5 stroke-[1.75]" />
                        <span>آستانه هشدار قرمز</span>
                      </div>
                      <p className="text-xs text-red-600/90 dark:text-red-300/90">
                        دما ≥ {rules.maxTemp}°C • درد ≥ {rules.maxPain}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openEditModal(protocol)}
                      className="min-h-11 rounded-xl gap-1.5 text-xs"
                    >
                      <Edit3 className="w-3.5 h-3.5 stroke-[1.5]" />
                      <span>ویرایش</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => handleDeleteProtocol(protocol.id)}
                      aria-label="حذف پروتکل"
                      className="min-h-11 min-w-11 rounded-xl text-slate-500 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4 stroke-[1.5]" />
                    </Button>
                  </div>

                  <Button
                    type="button"
                    onClick={() => openAssignModal(protocol)}
                    className="min-h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 text-xs sm:text-sm"
                  >
                    <UserPlus className="w-4 h-4 stroke-[1.75]" />
                    <span>اعمال به بیماران</span>
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Protocol & Alert Rules Editor Modal */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl">
          <form onSubmit={handleSaveProtocol} className="space-y-5">
            <DialogHeader>
              <DialogTitle className="text-xl font-black text-slate-900 dark:text-white">
                {editingId ? 'ویرایش پروتکل مراقبتی و قوانین هشدار' : 'ساخت پروتکل مراقبتی جدید'}
              </DialogTitle>
              <DialogDescription>
                برنامه مراقبت روز ۱ تا ۷ و آستانه‌های تریاژ خودکار را تنظیم کنید.
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="protocol-title">عنوان پروتکل</Label>
                <Input
                  id="protocol-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: مراقبت هفته اول رینوپلاستی"
                  className="min-h-11 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="protocol-surgery">نوع جراحی / درمان</Label>
                <Input
                  id="protocol-surgery"
                  required
                  value={surgeryType}
                  onChange={(e) => setSurgeryType(e.target.value)}
                  placeholder="مثلاً: رینوپلاستی"
                  className="min-h-11 rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="protocol-desc">توضیحات کلی (اختیاری)</Label>
              <Textarea
                id="protocol-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="نکات کلی مراقبت پس از عمل..."
                className="rounded-xl"
              />
            </div>

            {/* Care Schedule Builder */}
            <div className="space-y-3 rounded-2xl border border-slate-200/80 dark:border-white/10 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  قالب مراقبتی (برنامه روز ۱ تا ۷)
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAddScheduleRow}
                  className="min-h-11 rounded-xl gap-1.5 text-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>افزودن ردیف</span>
                </Button>
              </div>

              <div className="space-y-2.5">
                {scheduleItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50/70 dark:bg-white/5 p-2.5 rounded-xl"
                  >
                    <Input
                      type="number"
                      min={0}
                      max={90}
                      value={item.dayOffset}
                      onChange={(e) =>
                        handleUpdateScheduleRow(idx, { dayOffset: Number(e.target.value) || 1 })
                      }
                      aria-label="روز"
                      className="sm:col-span-2 min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f] text-center"
                    />
                    <Input
                      value={item.title}
                      onChange={(e) => handleUpdateScheduleRow(idx, { title: e.target.value })}
                      placeholder="عنوان دستور یا یادآور"
                      className="sm:col-span-5 min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f]"
                    />
                    <Select
                      value={item.category}
                      onValueChange={(val) =>
                        handleUpdateScheduleRow(idx, {
                          category: val as ScheduleItem['category'],
                        })
                      }
                    >
                      <SelectTrigger className="sm:col-span-4 min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MEDICATION">دارو</SelectItem>
                        <SelectItem value="DRESSING">پانسمان</SelectItem>
                        <SelectItem value="CHECKLIST">چک‌لیست</SelectItem>
                        <SelectItem value="VISIT">ویزیت / آزمایش</SelectItem>
                      </SelectContent>
                    </Select>
                    <button
                      type="button"
                      onClick={() => handleRemoveScheduleRow(idx)}
                      aria-label="حذف ردیف"
                      className="sm:col-span-1 min-h-11 min-w-11 rounded-xl text-slate-400 hover:text-red-600 inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Alert Thresholds Builder */}
            <div className="space-y-3 rounded-2xl border border-red-200/80 dark:border-red-900/40 bg-red-50/30 dark:bg-red-950/10 p-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 stroke-[1.75] text-red-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  قوانین هشدار خودکار (انتقال به وضعیت قرمز)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="rule-max-temp">حداکثر دمای مجاز (°C)</Label>
                  <Input
                    id="rule-max-temp"
                    type="number"
                    step="0.1"
                    dir="ltr"
                    value={maxTemp}
                    onChange={(e) => setMaxTemp(e.target.value)}
                    className="min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rule-max-pain">حداکثر نمره درد مجاز (۰ تا ۱۰)</Label>
                  <Input
                    id="rule-max-pain"
                    type="number"
                    min={1}
                    max={10}
                    dir="ltr"
                    value={maxPain}
                    onChange={(e) => setMaxPain(e.target.value)}
                    className="min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>علائم هشدار قرمز</Label>
                <div className="flex flex-wrap gap-2">
                  {Array.from(new Set([...DEFAULT_RED_FLAGS, ...redFlags])).map((flag) => {
                    const active = redFlags.includes(flag)
                    return (
                      <button
                        key={flag}
                        type="button"
                        onClick={() => toggleRedFlag(flag)}
                        className={cn(
                          'min-h-11 px-3 rounded-xl text-xs font-semibold border transition-colors',
                          active
                            ? 'bg-red-600 text-white border-red-600'
                            : 'bg-white dark:bg-[#0f0f0f] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10',
                        )}
                      >
                        {flag}
                      </button>
                    )
                  })}
                </div>
                <div className="flex gap-2 pt-1">
                  <Input
                    value={customFlag}
                    onChange={(e) => setCustomFlag(e.target.value)}
                    placeholder="افزودن علامت هشدار دلخواه..."
                    className="min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f]"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAddCustomFlag}
                    className="min-h-11 rounded-xl shrink-0"
                  >
                    افزودن
                  </Button>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditorOpen(false)}
                className="min-h-11 rounded-xl"
              >
                انصراف
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="min-h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                {saving ? 'در حال ذخیره...' : 'ذخیره پروتکل'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick Assignment Modal */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 dark:text-white">
              اعمال سریع پروتکل: {assignProtocol?.title}
            </DialogTitle>
            <DialogDescription>
              بیماران مورد نظر را انتخاب کنید یا برای تمام بیماران «{assignProtocol?.surgeryType}» اعمال کنید.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <label className="flex items-center gap-2.5 p-3 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/20 cursor-pointer min-h-11">
              <Checkbox
                checked={matchSurgeryGroup}
                onCheckedChange={(checked) => setMatchSurgeryGroup(Boolean(checked))}
              />
              <span className="text-sm font-semibold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 stroke-[1.75]" />
                <span>اعمال به همه بیماران گروه جراحی «{assignProtocol?.surgeryType}»</span>
              </span>
            </label>

            {!matchSurgeryGroup && (
              <div className="space-y-2 max-h-64 overflow-y-auto pe-1">
                {patients.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-4">
                    بیماری برای انتخاب وجود ندارد.
                  </p>
                ) : (
                  patients.map((patient) => (
                    <label
                      key={patient.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer min-h-11"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Checkbox
                          checked={selectedPatientIds.includes(patient.id)}
                          onCheckedChange={() => togglePatientSelection(patient.id)}
                        />
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {patient.fullName}
                        </span>
                      </div>
                      {patient.treatmentType && (
                        <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                          {patient.treatmentType}
                        </span>
                      )}
                    </label>
                  ))
                )}
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAssignOpen(false)}
              className="min-h-11 rounded-xl"
            >
              انصراف
            </Button>
            <Button
              type="button"
              disabled={assigning}
              onClick={handleAssignProtocol}
              className="min-h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              {assigning ? 'در حال اعمال...' : 'تایید و ایجاد برنامه'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
