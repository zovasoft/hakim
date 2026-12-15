'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  Check,
  Copy,
  FileText,
  FlaskConical,
  HelpCircle,
  Image as ImageIcon,
  Printer,
  ShieldAlert,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { apiFetch } from '@/lib/api'

interface RecordsResponse {
  patientId: string | null
  healthPassport: {
    fullName: string
    age: number | null
    gender: string
    bloodType: string | null
    currentMedications: string | null
    drugAllergies: string | null
    foodAllergies: string | null
    underlyingDiseases: string | null
    treatmentType: string | null
    surgeryDateLabel: string | null
    previousSurgeries: string | null
  }
  labTests: Array<{
    id: string
    fileUrl: string
    fileType: string
    status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'
    analysis: string | null
    createdAt: string
  }>
  doctorNotes: Array<{
    id: string
    content: string
    orderInstruction: string | null
    isAlertOrder: boolean
    doctorName: string
    createdAt: string
  }>
  surgeryGuides: Array<{
    id: string
    surgeryType: string | null
    status: string
    createdAt: string
  }>
  dietPlans: Array<{
    id: string
    title: string | null
    type: string
    status: string
    createdAt: string
  }>
  woundPhotos: Array<{
    id: string
    photoUrl: string | null
    photoCategory: string | null
    notes: string | null
    createdAt: string
  }>
}

interface LabExplainPayload {
  id: string
  status: string
  plainExplanation: string
  outOfRangeMarkers: string[]
  doctorQuestions: string[]
}

type ArchiveCategory =
  | 'ALL'
  | 'LABS'
  | 'IMAGING'
  | 'PRESCRIPTIONS'
  | 'DISCHARGE'
  | 'WOUND_PHOTOS'

export default function PatientRecordsPage() {
  const { toast } = useToast()

  const [data, setData] = useState<RecordsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState<ArchiveCategory>('ALL')
  const [uploading, setUploading] = useState(false)
  const [copiedPassport, setCopiedPassport] = useState(false)

  // Lab Explainer modal state
  const [explainOpen, setExplainOpen] = useState(false)
  const [explainLoading, setExplainLoading] = useState(false)
  const [explainData, setExplainData] = useState<LabExplainPayload | null>(null)

  const loadRecords = useCallback(async () => {
    try {
      const res = await apiFetch('/api/patient/records')
      if (res.ok) {
        const json: RecordsResponse = await res.json()
        setData(json)
      }
    } catch {
      toast({ variant: 'destructive', description: 'خطا در بارگذاری پرونده و مدارک' })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadRecords()
  }, [loadRecords])

  const handleUploadLab = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !data?.patientId) return
    e.target.value = ''

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('patientId', data.patientId)

      const res = await apiFetch('/api/lab-tests', {
        method: 'POST',
        body: formData,
      })
      if (!res.ok) throw new Error('Upload failed')
      toast({ description: 'برگه آزمایش آپلود شد و در صف بررسی قرار گرفت' })
      await loadRecords()
    } catch {
      toast({ variant: 'destructive', description: 'خطا در آپلود برگه آزمایش' })
    } finally {
      setUploading(false)
    }
  }

  const handleExplainLab = async (labId: string) => {
    setExplainOpen(true)
    setExplainLoading(true)
    setExplainData(null)
    try {
      const res = await apiFetch(`/api/lab-tests/${labId}/explain`)
      if (!res.ok) throw new Error('Explain failed')
      const json: LabExplainPayload = await res.json()
      setExplainData(json)
    } catch {
      toast({ variant: 'destructive', description: 'خطا در دریافت توضیح ساده آزمایش' })
      setExplainOpen(false)
    } finally {
      setExplainLoading(false)
    }
  }

  const handleCopyPassport = async () => {
    if (!data?.healthPassport) return
    const hp = data.healthPassport
    const summaryText = [
      `کارت خلاصه سلامت — ${hp.fullName}`,
      hp.age ? `سن: ${hp.age} سال` : null,
      hp.bloodType ? `گروه خونی: ${hp.bloodType}` : null,
      `درمان / جراحی فعال: ${hp.treatmentType || 'ثبت نشده'}`,
      `داروهای مصرفی: ${hp.currentMedications || 'ندارد / ثبت نشده'}`,
      `حساسیت دارویی: ${hp.drugAllergies || 'ندارد'}`,
      `حساسیت غذایی: ${hp.foodAllergies || 'ندارد'}`,
      `سوابق مهم: ${hp.underlyingDiseases || hp.previousSurgeries || 'ثبت نشده'}`,
    ]
      .filter(Boolean)
      .join('\n')

    try {
      await navigator.clipboard.writeText(summaryText)
      setCopiedPassport(true)
      setTimeout(() => setCopiedPassport(false), 2000)
    } catch {
      // ignore
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 rounded-3xl" />
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    )
  }

  const hp = data?.healthPassport

  const statusBadge = (status: string) => {
    if (status === 'APPROVED') {
      return {
        label: 'تایید پزشک',
        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50',
      }
    }
    if (status === 'REJECTED') {
      return {
        label: 'نیاز به بررسی مجدد',
        cls: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50',
      }
    }
    return {
      label: 'در انتظار بررسی',
      cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50',
    }
  }

  const categories: { id: ArchiveCategory; label: string }[] = [
    { id: 'ALL', label: 'همه مدارک' },
    { id: 'LABS', label: 'آزمایش‌ها' },
    { id: 'IMAGING', label: 'تصویربرداری / سونوگرافی' },
    { id: 'PRESCRIPTIONS', label: 'نسخه‌ها و دستورات' },
    { id: 'DISCHARGE', label: 'خلاصه ترخیص و مراقبت' },
    { id: 'WOUND_PHOTOS', label: 'تصاویر زخم' },
  ]

  const imagingTests = (data?.labTests ?? []).filter(
    (t) =>
      t.fileType.includes('pdf') ||
      (t.analysis || '').toLowerCase().includes('ultrasound') ||
      (t.analysis || '').includes('سونوگرافی') ||
      (t.analysis || '').includes('رادیولوژی'),
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            پرونده و آزمایش‌های من
          </h1>
          <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
            آرشیو دسته‌بندی‌شده مدارک، توضیح ساده آزمایش‌ها و کارت خلاصه سلامت
          </p>
        </div>

        {data?.patientId && (
          <label className="min-h-11 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shrink-0">
            <Upload className="w-4 h-4 stroke-[2]" />
            <span>{uploading ? 'در حال آپلود...' : 'آپلود برگه آزمایش'}</span>
            <Input
              type="file"
              accept="image/*,application/pdf"
              disabled={uploading}
              onChange={handleUploadLab}
              className="hidden"
            />
          </label>
        )}
      </div>

      {/* Health Passport / Summary Card */}
      {hp && (
        <section className="rounded-3xl border border-emerald-200/80 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/15 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              کارت خلاصه سلامت (Health Passport)
            </h2>
            <div className="flex items-center gap-2 print:hidden">
              <Button
                type="button"
                variant="outline"
                onClick={handleCopyPassport}
                className="min-h-11 rounded-xl gap-1.5 text-xs bg-white dark:bg-[#0f0f0f]"
              >
                {copiedPassport ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedPassport ? 'کپی شد' : 'کپی خلاصه'}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => window.print()}
                className="min-h-11 rounded-xl gap-1.5 text-xs bg-white dark:bg-[#0f0f0f]"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>چاپ / PDF</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs sm:text-sm">
            <div className="rounded-2xl bg-white dark:bg-[#0f0f0f] border border-slate-200/80 dark:border-white/10 p-3.5 space-y-1">
              <span className="text-slate-500 dark:text-slate-400 text-xs">هویت و گروه خونی</span>
              <p className="font-bold text-slate-900 dark:text-white">
                {hp.fullName} {hp.age ? `(${hp.age} سال)` : ''}{' '}
                {hp.bloodType ? `• ${hp.bloodType}` : ''}
              </p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#0f0f0f] border border-slate-200/80 dark:border-white/10 p-3.5 space-y-1">
              <span className="text-slate-500 dark:text-slate-400 text-xs">داروهای مصرفی فعلی</span>
              <p className="font-bold text-slate-900 dark:text-white">
                {hp.currentMedications || 'موردی ثبت نشده'}
              </p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#0f0f0f] border border-slate-200/80 dark:border-white/10 p-3.5 space-y-1">
              <span className="text-slate-500 dark:text-slate-400 text-xs">حساسیت‌ها</span>
              <p className="font-bold text-red-600 dark:text-red-400">
                {[hp.drugAllergies, hp.foodAllergies].filter(Boolean).join(' / ') ||
                  'حساسیتی ثبت نشده'}
              </p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#0f0f0f] border border-slate-200/80 dark:border-white/10 p-3.5 space-y-1 sm:col-span-2 lg:col-span-3">
              <span className="text-slate-500 dark:text-slate-400 text-xs">
                درمان / جراحی فعال و سوابق مهم
              </span>
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {hp.treatmentType || 'پایش عمومی'}
                {hp.surgeryDateLabel ? ` (${hp.surgeryDateLabel})` : ''}
                {hp.underlyingDiseases ? ` • بیماری زمینه‌ای: ${hp.underlyingDiseases}` : ''}
                {hp.previousSurgeries ? ` • جراحی قبلی: ${hp.previousSurgeries}` : ''}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Categorized Filter Chips */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={cn(
              'min-h-11 px-4 rounded-2xl border text-xs sm:text-sm font-bold transition-colors',
              category === cat.id
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white dark:bg-[#0f0f0f] text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10',
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Labs & Imaging Section */}
      {(category === 'ALL' || category === 'LABS' || category === 'IMAGING') && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FlaskConical className="w-5 h-5 stroke-[1.5] text-emerald-600" />
            <span>
              {category === 'IMAGING' ? 'تصویربرداری و مدارک PDF' : 'آزمایش‌ها و مدارک'}
            </span>
          </h2>

          {(category === 'IMAGING' ? imagingTests : data?.labTests ?? []).length === 0 ? (
            <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-8 text-center text-sm text-slate-500">
              موردی در این دسته ثبت نشده است.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(category === 'IMAGING' ? imagingTests : data?.labTests ?? []).map((test) => {
                const badge = statusBadge(test.status)
                return (
                  <div
                    key={test.id}
                    className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {new Date(test.createdAt).toLocaleDateString('fa-IR')}
                      </span>
                      <span
                        className={cn(
                          'px-2.5 py-0.5 rounded-full text-xs font-bold border',
                          badge.cls,
                        )}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                      {test.analysis || 'در انتظار تحلیل و تایید پزشک معالج'}
                    </p>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleExplainLab(test.id)}
                      className="w-full min-h-11 rounded-xl gap-2 text-xs sm:text-sm font-bold border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                    >
                      <HelpCircle className="w-4 h-4 stroke-[1.75]" />
                      <span>توضیح ساده و سوالات ویزیت</span>
                    </Button>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* Prescriptions & Doctor Orders */}
      {(category === 'ALL' || category === 'PRESCRIPTIONS') && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 stroke-[1.5] text-emerald-600" />
            <span>نسخه‌ها و دستورات پزشک</span>
          </h2>

          {!data?.doctorNotes.length ? (
            <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-6 text-center text-sm text-slate-500">
              هنوز دستور یا یادداشتی از پزشک ثبت نشده است.
            </div>
          ) : (
            <div className="space-y-3">
              {data.doctorNotes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {note.doctorName || 'پزشک معالج'}
                    </span>
                    <span>{new Date(note.createdAt).toLocaleDateString('fa-IR')}</span>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-200">{note.content}</p>
                  {note.orderInstruction && (
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      دستور: {note.orderInstruction}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Discharge Summaries & Care Guides */}
      {(category === 'ALL' || category === 'DISCHARGE') && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            خلاصه ترخیص، راهنمای جراحی و رژیم‌ها
          </h2>
          {!data?.surgeryGuides.length && !data?.dietPlans.length ? (
            <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-6 text-center text-sm text-slate-500">
              موردی ثبت نشده است.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data?.surgeryGuides.map((g) => (
                <div
                  key={g.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-4 space-y-1"
                >
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    راهنمای جراحی: {g.surgeryType || 'عمومی'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {new Date(g.createdAt).toLocaleDateString('fa-IR')}
                  </p>
                </div>
              ))}
              {data?.dietPlans.map((d) => (
                <div
                  key={d.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-4 space-y-1"
                >
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {d.title || 'برنامه تغذیه'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {new Date(d.createdAt).toLocaleDateString('fa-IR')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Wound Photos */}
      {(category === 'ALL' || category === 'WOUND_PHOTOS') && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ImageIcon className="w-5 h-5 stroke-[1.5] text-emerald-600" />
            <span>تصاویر ثبت‌شده زخم و پانسمان</span>
          </h2>
          {!data?.woundPhotos.length ? (
            <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-6 text-center text-sm text-slate-500">
              هنوز تصویری ثبت نشده است.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {data.woundPhotos.map((wp) => (
                <div
                  key={wp.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-3 space-y-2"
                >
                  {wp.photoUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={wp.photoUrl}
                      alt="تصویر زخم"
                      className="w-full h-40 object-contain rounded-xl bg-slate-50 dark:bg-black/30"
                    />
                  )}
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {new Date(wp.createdAt).toLocaleString('fa-IR')}
                  </p>
                  {wp.notes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {wp.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Plain-Language Lab Explainer Modal */}
      <Dialog open={explainOpen} onOpenChange={setExplainOpen}>
        <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 dark:text-white">
              توضیح ساده آزمایش و سوالات ویزیت
            </DialogTitle>
            <DialogDescription>
              این توضیح برای درک بهتر شما آماده شده است و جایگزین نظر پزشک نیست.
            </DialogDescription>
          </DialogHeader>

          {explainLoading ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl" />
            </div>
          ) : explainData ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 p-4 space-y-1.5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  توضیح به زبان ساده
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {explainData.plainExplanation}
                </p>
              </div>

              {explainData.outOfRangeMarkers.length > 0 && (
                <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/15 p-4 space-y-2">
                  <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 stroke-[1.75] text-amber-600" />
                    <span>موارد نیازمند توجه یا خارج از محدوده</span>
                  </h3>
                  <ul className="space-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    {explainData.outOfRangeMarkers.map((marker, idx) => (
                      <li key={idx}>• {marker}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/15 p-4 space-y-2">
                <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 stroke-[1.75] text-emerald-600" />
                  <span>سوالات پیشنهادی برای پرسیدن از پزشک در ویزیت بعدی</span>
                </h3>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                  {explainData.doctorQuestions.map((q, idx) => (
                    <li key={idx}>
                      {(idx + 1).toLocaleString('fa-IR')}. {q}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
