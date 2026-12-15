'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  MessageSquarePlus,
  Mic,
  MicOff,
  NotebookPen,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useUser } from '@/context/user-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { formatRelativePostOpDay, formatRelativeTimestamp } from '@/lib/doctor-i18n'
import { apiFetch } from '@/lib/api'

interface ClinicalResponse {
  patient: {
    id: string
    fullName: string
    nationalId: string
    birthDate?: string | null
    gender: string
    phoneNumber?: string | null
    addressCity?: string | null
    treatmentType?: string | null
    surgeryDate?: string | null
    surgeryDateLabel?: string | null
    priorityLevel: 'RED' | 'YELLOW' | 'GREEN'
    priorityReason?: string | null
    clinicalStatus: 'ACTIVE' | 'NEEDS_VISIT' | 'COMPLETED'
    isConnected: boolean
    patientLanguage: string
    currentMedications?: string | null
    drugAllergies?: string | null
    foodAllergies?: string | null
    activeProtocols: Array<{ id: string; title: string; surgeryType: string }>
  }
  clinicalSummary: {
    safetyBadge: string
    lines: string[]
  }
  timeline: Array<{
    id: string
    type: 'CHECK_IN' | 'LAB_TEST' | 'DOCTOR_NOTE' | 'CARE_TASK'
    title: string
    description: string
    isUrgent: boolean
    createdAt: string
  }>
  trendData: Array<{
    id: string
    dateLabel: string
    fullDate: string
    painScore: number
    temperature: number | null
    symptomCount: number
  }>
  galleryItems: Array<{
    id: string
    kind: 'WOUND_PHOTO' | 'LAB_TEST'
    title: string
    url: string
    fileType: string
    createdAt: string
    meta?: string
  }>
  doctorNotes: Array<{
    id: string
    content: string
    orderInstruction?: string | null
    isAlertOrder: boolean
    seenByPatientAt?: string | null
    createdAt: string
    doctorName: string
  }>
  careTasks: Array<{
    id: string
    title: string
    category: string
    dueLabel?: string | null
    completed: boolean
    createdAt: string
  }>
}

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike
  isFinal: boolean
}

interface SpeechRecognitionEventLike {
  resultIndex: number
  results: ArrayLike<SpeechRecognitionResultLike>
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

export default function PatientClinicalRecordPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { language } = useUser()
  const { toast } = useToast()

  const patientId = params?.id
  const isRtl = language === 'fa' || language === 'ar'
  const BackArrow = isRtl ? ArrowRight : ArrowLeft

  const [data, setData] = useState<ClinicalResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  // Gallery comparison state
  const [leftGalleryId, setLeftGalleryId] = useState<string>('')
  const [rightGalleryId, setRightGalleryId] = useState<string>('')

  // Note & Order Composer state
  const noteSectionRef = useRef<HTMLDivElement>(null)
  const noteTextareaRef = useRef<HTMLTextAreaElement>(null)
  const [noteContent, setNoteContent] = useState('')
  const [orderInstruction, setOrderInstruction] = useState('')
  const [isAlertOrder, setIsAlertOrder] = useState(false)
  const [attachTask, setAttachTask] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskCategory, setTaskCategory] = useState<'MEDICATION' | 'DRESSING' | 'CHECKLIST' | 'VISIT'>('MEDICATION')
  const [taskDueLabel, setTaskDueLabel] = useState('')
  const [savingNote, setSavingNote] = useState(false)

  // Voice-to-text state
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

  const loadClinical = useCallback(async () => {
    if (!patientId) return
    try {
      const res = await apiFetch(`/api/patients/${patientId}/clinical`)
      if (!res.ok) {
        if (res.status === 403 || res.status === 404) {
          router.replace('/doctor/patients')
          return
        }
        throw new Error('Failed to load clinical record')
      }
      const json: ClinicalResponse = await res.json()
      setData(json)
      if (json.galleryItems.length > 0) {
        setLeftGalleryId((prev) => prev || json.galleryItems[0].id)
        setRightGalleryId((prev) => prev || (json.galleryItems[1]?.id ?? json.galleryItems[0].id))
      }
    } catch {
      toast({ variant: 'destructive', description: 'خطا در دریافت پرونده بالینی بیمار' })
    } finally {
      setLoading(false)
    }
  }, [patientId, router, toast])

  useEffect(() => {
    loadClinical()
  }, [loadClinical])

  const handleClinicalStatusChange = async (
    nextStatus: 'ACTIVE' | 'NEEDS_VISIT' | 'COMPLETED',
  ) => {
    if (!patientId || updatingStatus) return
    setUpdatingStatus(true)
    try {
      const res = await apiFetch(`/api/patients/${patientId}/clinical`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clinicalStatus: nextStatus }),
      })
      if (!res.ok) throw new Error('Failed')
      setData((prev) =>
        prev
          ? {
              ...prev,
              patient: { ...prev.patient, clinicalStatus: nextStatus },
            }
          : prev,
      )
      toast({ description: 'وضعیت پرونده بیمار به‌روزرسانی شد' })
    } catch {
      toast({ variant: 'destructive', description: 'خطا در تغییر وضعیت پرونده' })
    } finally {
      setUpdatingStatus(false)
    }
  }

  const scrollToComposer = (withAlertMessage = false) => {
    if (withAlertMessage) {
      setIsAlertOrder(true)
    }
    noteSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setTimeout(() => noteTextareaRef.current?.focus(), 250)
  }

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop()
      setListening(false)
      return
    }

    if (typeof window === 'undefined') return
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition

    if (!SpeechRec) {
      toast({
        variant: 'destructive',
        description: 'مرورگر شما از تبدیل صوت به متن پشتیبانی نمی‌کند.',
      })
      return
    }

    const recognition = new SpeechRec()
    recognition.lang = language === 'en' ? 'en-US' : language === 'ar' ? 'ar-SA' : 'fa-IR'
    recognition.continuous = true
    recognition.interimResults = false

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let transcript = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i]?.isFinal) {
          transcript += `${event.results[i][0].transcript} `
        }
      }
      if (transcript.trim()) {
        setNoteContent((prev) => (prev ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()))
      }
    }

    recognition.onerror = () => {
      setListening(false)
    }
    recognition.onend = () => {
      setListening(false)
    }

    recognitionRef.current = recognition
    recognition.start()
    setListening(true)
  }

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!patientId || !noteContent.trim() || savingNote) return

    setSavingNote(true)
    try {
      const res = await apiFetch(`/api/patients/${patientId}/clinical`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          note: {
            content: noteContent.trim(),
            orderInstruction: orderInstruction.trim() || undefined,
            isAlertOrder,
            careTask:
              attachTask && taskTitle.trim()
                ? {
                    title: taskTitle.trim(),
                    category: taskCategory,
                    dueLabel: taskDueLabel.trim() || undefined,
                  }
                : undefined,
          },
        }),
      })

      if (!res.ok) throw new Error('Failed')

      setNoteContent('')
      setOrderInstruction('')
      setIsAlertOrder(false)
      setAttachTask(false)
      setTaskTitle('')
      setTaskDueLabel('')
      toast({ description: 'یادداشت و دستور پیگیری با موفقیت ثبت شد' })
      await loadClinical()
    } catch {
      toast({ variant: 'destructive', description: 'خطا در ثبت یادداشت پزشک' })
    } finally {
      setSavingNote(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 rounded-3xl" />
        <Skeleton className="h-40 rounded-3xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-72 rounded-3xl" />
          <Skeleton className="h-72 rounded-3xl" />
        </div>
      </div>
    )
  }

  if (!data) return null

  const { patient, clinicalSummary, timeline, trendData, galleryItems, doctorNotes, careTasks } = data
  const pathwayDay =
    formatRelativePostOpDay(patient.surgeryDate, language) ||
    patient.surgeryDateLabel ||
    'پایش عمومی'

  const leftGalleryItem = galleryItems.find((g) => g.id === leftGalleryId) ?? galleryItems[0] ?? null
  const rightGalleryItem =
    galleryItems.find((g) => g.id === rightGalleryId) ?? galleryItems[1] ?? galleryItems[0] ?? null

  const priorityBadgeClass =
    patient.priorityLevel === 'RED'
      ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50'
      : patient.priorityLevel === 'YELLOW'
        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50'

  const priorityLabel =
    patient.priorityLevel === 'RED'
      ? 'فوری (قرمز)'
      : patient.priorityLevel === 'YELLOW'
        ? 'نیازمند توجه (زرد)'
        : 'عادی (سبز)'

  const renderGalleryPreview = (item: ClinicalResponse['galleryItems'][number] | null) => {
    if (!item) {
      return (
        <div className="h-64 rounded-2xl border border-dashed border-slate-200 dark:border-white/10 flex items-center justify-center text-sm text-slate-400">
          موردی برای نمایش وجود ندارد
        </div>
      )
    }

    const isPdf = item.fileType === 'application/pdf' || item.url.startsWith('data:application/pdf')

    return (
      <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/50 dark:bg-white/5 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
            {item.title}
          </span>
          <span className="text-slate-500 dark:text-slate-400 shrink-0" dir="ltr">
            {new Date(item.createdAt).toLocaleString('fa-IR')}
          </span>
        </div>

        {isPdf ? (
          <div className="h-56 rounded-xl bg-white dark:bg-[#0f0f0f] border border-slate-200/80 dark:border-white/10 flex flex-col items-center justify-center gap-2 p-4 text-center">
            <FileText className="w-8 h-8 stroke-[1.5] text-emerald-600" />
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              فایل PDF آزمایش
            </p>
            <a
              href={item.url}
              download={`lab-${item.id}.pdf`}
              className="text-xs font-bold text-emerald-600 hover:underline"
            >
              دانلود فایل PDF
            </a>
          </div>
        ) : (
          <div className="relative h-56 rounded-xl overflow-hidden bg-slate-100 dark:bg-black/40 border border-slate-200/60 dark:border-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.url}
              alt={item.title}
              className="w-full h-full object-contain"
            />
          </div>
        )}

        {item.meta && (
          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
            {item.meta}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Back button */}
      <div>
        <Button
          variant="ghost"
          onClick={() => router.push('/doctor/patients')}
          className="min-h-11 px-3 rounded-xl gap-2 text-slate-600 dark:text-slate-300"
        >
          <BackArrow className="w-4 h-4 stroke-[1.75]" />
          <span>بازگشت به لیست بیماران</span>
        </Button>
      </div>

      {/* Record Header */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                {patient.fullName}
              </h1>
              <span
                className={cn(
                  'px-3 py-1 rounded-full text-xs font-bold border',
                  priorityBadgeClass,
                )}
              >
                {priorityLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <span>{patient.gender === 'female' ? 'زن' : 'مرد'}</span>
              {patient.birthDate && <span>• سن/تولد: {patient.birthDate}</span>}
              {patient.treatmentType && <span>• {patient.treatmentType}</span>}
              <span className="font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full">
                {pathwayDay}
              </span>
              <span className="inline-flex items-center gap-1 bg-slate-100 dark:bg-white/5 px-2.5 py-0.5 rounded-full">
                <UserCheck className="w-3.5 h-3.5 stroke-[1.5]" />
                <span>{patient.isConnected ? 'متصل به حساب بیمار' : 'در انتظار اتصال بیمار'}</span>
              </span>
              <span className="bg-slate-100 dark:bg-white/5 px-2.5 py-0.5 rounded-full uppercase">
                {patient.patientLanguage}
              </span>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => scrollToComposer(false)}
              className="min-h-11 rounded-xl gap-2"
            >
              <NotebookPen className="w-4 h-4 stroke-[1.5]" />
              <span>ثبت یادداشت</span>
            </Button>

            <Button
              type="button"
              onClick={() => scrollToComposer(true)}
              className="min-h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
            >
              <MessageSquarePlus className="w-4 h-4 stroke-[1.75]" />
              <span>ارسال پیام به بیمار</span>
            </Button>

            <Select
              value={patient.clinicalStatus}
              disabled={updatingStatus}
              onValueChange={(val) =>
                handleClinicalStatusChange(val as 'ACTIVE' | 'NEEDS_VISIT' | 'COMPLETED')
              }
            >
              <SelectTrigger className="min-h-11 w-44 rounded-xl border-slate-200/80 dark:border-white/10">
                <SelectValue placeholder="تغییر وضعیت پرونده" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">وضعیت: فعال</SelectItem>
                <SelectItem value="NEEDS_VISIT">وضعیت: نیاز به ویزیت</SelectItem>
                <SelectItem value="COMPLETED">وضعیت: تکمیل‌شده</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      {/* Automated Clinical Summary Box */}
      <section className="rounded-3xl border border-emerald-200/80 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/15 p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 stroke-[1.75] text-emerald-600" />
            <span>خلاصه وضعیت بالینی بیمار</span>
          </h2>
          <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-white dark:bg-[#0f0f0f] border border-emerald-200/80 dark:border-emerald-900/50 px-3 py-1 rounded-full">
            {clinicalSummary.safetyBadge}
          </span>
        </div>

        <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          {clinicalSummary.lines.map((line, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-2 shrink-0" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Trend Chart + Side-by-Side Comparison Gallery */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Interactive Recharts Trend Chart */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="w-5 h-5 stroke-[1.5] text-emerald-600" />
            <span>روند درد، تب و علائم روزانه</span>
          </h2>

          {trendData.length === 0 ? (
            <div className="h-64 rounded-2xl border border-dashed border-slate-200 dark:border-white/10 flex items-center justify-center text-sm text-slate-400">
              هنوز داده چک‌این روزانه‌ای برای رسم نمودار ثبت نشده است.
            </div>
          ) : (
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="dateLabel" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="left" domain={[0, 10]} tick={{ fontSize: 11 }} />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[35, 42]}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip />
                  <Legend />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="painScore"
                    name="شدت درد (۰-۱۰)"
                    stroke="#ef4444"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="symptomCount"
                    name="تعداد علائم"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="temperature"
                    name="دمای بدن (°C)"
                    stroke="#10b981"
                    strokeWidth={2}
                    connectNulls
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Side-by-Side Comparison Gallery */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ImageIcon className="w-5 h-5 stroke-[1.5] text-emerald-600" />
            <span>مقایسه هم‌زمان تصاویر زخم و برگه‌های آزمایش</span>
          </h2>

          {galleryItems.length === 0 ? (
            <div className="h-64 rounded-2xl border border-dashed border-slate-200 dark:border-white/10 flex items-center justify-center text-sm text-slate-400">
              هنوز تصویر یا برگه آزمایشی برای این بیمار ثبت نشده است.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <Select value={leftGalleryId} onValueChange={setLeftGalleryId}>
                  <SelectTrigger className="min-h-11 rounded-xl text-xs">
                    <SelectValue placeholder="انتخاب مورد اول" />
                  </SelectTrigger>
                  <SelectContent>
                    {galleryItems.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.title} — {new Date(item.createdAt).toLocaleDateString('fa-IR')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {renderGalleryPreview(leftGalleryItem)}
              </div>

              <div className="space-y-2.5">
                <Select value={rightGalleryId} onValueChange={setRightGalleryId}>
                  <SelectTrigger className="min-h-11 rounded-xl text-xs">
                    <SelectValue placeholder="انتخاب مورد دوم" />
                  </SelectTrigger>
                  <SelectContent>
                    {galleryItems.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.title} — {new Date(item.createdAt).toLocaleDateString('fa-IR')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {renderGalleryPreview(rightGalleryItem)}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Timeline + Doctor Notes & Follow-Up Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        {/* Care Pathway Timeline */}
        <section className="lg:col-span-3 rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarClock className="w-5 h-5 stroke-[1.5] text-emerald-600" />
            <span>تایم‌لاین مسیر مراقبت و رویدادها</span>
          </h2>

          {timeline.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              هنوز رویدادی در تایم‌لاین این بیمار ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-3">
              {timeline.map((event) => {
                const Icon =
                  event.type === 'LAB_TEST'
                    ? FlaskConical
                    : event.type === 'DOCTOR_NOTE'
                      ? NotebookPen
                      : event.type === 'CARE_TASK'
                        ? ClipboardCheck
                        : Activity
                return (
                  <div
                    key={event.id}
                    className={cn(
                      'rounded-2xl border p-4 flex items-start gap-3.5',
                      event.isUrgent
                        ? 'border-red-200/80 dark:border-red-900/50 bg-red-50/30 dark:bg-red-950/15'
                        : 'border-slate-200/80 dark:border-white/10 bg-slate-50/40 dark:bg-white/5',
                    )}
                  >
                    <div
                      className={cn(
                        'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
                        event.isUrgent
                          ? 'bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400'
                          : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400',
                      )}
                    >
                      <Icon className="w-4 h-4 stroke-[1.75]" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {event.title}
                        </h3>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {formatRelativeTimestamp(event.createdAt, language)}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {event.description}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Doctor Notes & Follow-Up Orders */}
        <section
          ref={noteSectionRef}
          className="lg:col-span-2 rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-5"
        >
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <NotebookPen className="w-5 h-5 stroke-[1.5] text-emerald-600" />
            <span>یادداشت پزشک و دستورات پیگیری</span>
          </h2>

          <form onSubmit={handleSaveNote} className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="doctor-note-content">متن یادداشت بالینی</Label>
                <Button
                  type="button"
                  variant="outline"
                  onClick={toggleVoiceInput}
                  className={cn(
                    'min-h-11 px-3 rounded-xl gap-1.5 text-xs',
                    listening && 'border-red-400 text-red-600 bg-red-50 dark:bg-red-950/30',
                  )}
                >
                  {listening ? (
                    <>
                      <MicOff className="w-3.5 h-3.5 stroke-[1.75]" />
                      <span>توقف ضبط</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 stroke-[1.75]" />
                      <span>تبدیل صوت به متن</span>
                    </>
                  )}
                </Button>
              </div>
              <Textarea
                id="doctor-note-content"
                ref={noteTextareaRef}
                required
                rows={3}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="ارزیابی بالینی، تغییر دوز دارو یا توصیه مراقبتی..."
                className="rounded-2xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="doctor-order-instruction">دستور یا پیام مستقیم به بیمار (اختیاری)</Label>
              <Input
                id="doctor-order-instruction"
                value={orderInstruction}
                onChange={(e) => setOrderInstruction(e.target.value)}
                placeholder="مثلاً: لطفاً فردا صبح عکس جدید از محل پانسمان ارسال کنید"
                className="min-h-11 rounded-xl"
              />
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none min-h-11">
              <Checkbox
                checked={isAlertOrder}
                onCheckedChange={(checked) => setIsAlertOrder(Boolean(checked))}
              />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 stroke-[1.5] text-red-500" />
                <span>ارسال به‌عنوان دستور / هشدار مهم برای بیمار</span>
              </span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer select-none min-h-11">
              <Checkbox
                checked={attachTask}
                onCheckedChange={(checked) => setAttachTask(Boolean(checked))}
              />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                افزودن یک وظیفه / یادآور جدید به چک‌لیست بیمار
              </span>
            </label>

            {attachTask && (
              <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 p-3.5 space-y-3">
                <Input
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="عنوان وظیفه (مثلاً: تعویض پانسمان)"
                  className="min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Select
                    value={taskCategory}
                    onValueChange={(v) =>
                      setTaskCategory(v as 'MEDICATION' | 'DRESSING' | 'CHECKLIST' | 'VISIT')
                    }
                  >
                    <SelectTrigger className="min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MEDICATION">دارو</SelectItem>
                      <SelectItem value="DRESSING">پانسمان</SelectItem>
                      <SelectItem value="CHECKLIST">چک‌لیست</SelectItem>
                      <SelectItem value="VISIT">ویزیت</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    value={taskDueLabel}
                    onChange={(e) => setTaskDueLabel(e.target.value)}
                    placeholder="زمان (مثلاً: امشب ساعت ۲۱)"
                    className="min-h-11 rounded-xl bg-white dark:bg-[#0f0f0f]"
                  />
                </div>
              </div>
            )}

            <Button
              type="submit"
              disabled={savingNote || !noteContent.trim()}
              className="w-full min-h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
            >
              <Send className="w-4 h-4 stroke-[1.75]" />
              <span>{savingNote ? 'در حال ثبت...' : 'ثبت یادداشت و ارسال'}</span>
            </Button>
          </form>

          {/* Action History */}
          <div className="pt-4 border-t border-slate-100 dark:border-white/10 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              تاریخچه یادداشت‌ها و وظایف ({doctorNotes.length + careTasks.length})
            </h3>
            <div className="space-y-2.5 max-h-80 overflow-y-auto pe-1">
              {doctorNotes.map((note) => (
                <div
                  key={note.id}
                  className={cn(
                    'rounded-2xl border p-3 space-y-1 text-xs',
                    note.isAlertOrder
                      ? 'border-red-200/80 dark:border-red-900/50 bg-red-50/40 dark:bg-red-950/15'
                      : 'border-slate-200/80 dark:border-white/10 bg-slate-50/50 dark:bg-white/5',
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {note.doctorName || 'پزشک معالج'}
                    </span>
                    <span>{formatRelativeTimestamp(note.createdAt, language)}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{note.content}</p>
                  {note.orderInstruction && (
                    <p className="text-emerald-700 dark:text-emerald-300 font-semibold">
                      دستور: {note.orderInstruction}
                    </p>
                  )}
                </div>
              ))}

              {careTasks.map((task) => (
                <div
                  key={task.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-white/10 p-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2
                      className={cn(
                        'w-4 h-4 shrink-0',
                        task.completed ? 'text-emerald-600' : 'text-slate-300 dark:text-slate-600',
                      )}
                    />
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {task.title}
                    </span>
                  </div>
                  {task.dueLabel && (
                    <span className="text-slate-500 dark:text-slate-400 shrink-0">
                      {task.dueLabel}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
