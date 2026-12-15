'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeftRight,
  BotMessageSquare,
  Check,
  ClipboardCheck,
  Edit3,
  Languages,
  Mic,
  MicOff,
  NotebookPen,
  Send,
  ShieldAlert,
  FileText,
  XCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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

interface PatientOption {
  id: string
  fullName: string
  treatmentType?: string | null
  patientLanguage?: string
}

interface ReviewItem {
  id: string
  kind: 'LAB_TEST' | 'DIET_PLAN' | 'SURGERY_GUIDE' | 'ALERT_DRAFT'
  patientId: string
  patientName: string
  title: string
  content: string
  createdAt: string
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

export default function DoctorAssistantPage() {
  const { toast } = useToast()

  const [patients, setPatients] = useState<PatientOption[]>([])
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>([])
  const [loadingQueue, setLoadingQueue] = useState(true)

  // Tab 1: Consultation & Drafts
  const [draftPatientId, setDraftPatientId] = useState<string>('GENERAL')
  const [draftLang, setDraftLang] = useState<'fa' | 'ar' | 'en'>('fa')
  const [draftTone, setDraftTone] = useState<'FRIENDLY' | 'FORMAL'>('FRIENDLY')
  const [draftQuery, setDraftQuery] = useState('')
  const [draftResponse, setDraftResponse] = useState('')
  const [generatingDraft, setGeneratingDraft] = useState(false)
  const [sendingDraft, setSendingDraft] = useState(false)

  // Tab 2: Review Queue
  const [editingReviewKey, setEditingReviewKey] = useState<string | null>(null)
  const [editingReviewText, setEditingReviewText] = useState('')
  const [processingReviewKey, setProcessingReviewKey] = useState<string | null>(null)

  // Tab 3: Clinical Translator
  const [sourceLang, setSourceLang] = useState<'fa' | 'ar' | 'en'>('fa')
  const [targetLang, setTargetLang] = useState<'fa' | 'ar' | 'en'>('ar')
  const [sourceText, setSourceText] = useState('')
  const [translatedText, setTranslatedText] = useState('')
  const [translatorPatientId, setTranslatorPatientId] = useState<string>('NONE')
  const [translating, setTranslating] = useState(false)
  const [savingTranslation, setSavingTranslation] = useState(false)
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

  const loadPatients = useCallback(async () => {
    try {
      const res = await apiFetch('/api/patients')
      if (res.ok) {
        const data = await res.json()
        setPatients(Array.isArray(data) ? data : [])
      }
    } catch {
      // ignore
    }
  }, [])

  const loadReviewQueue = useCallback(async () => {
    setLoadingQueue(true)
    try {
      const res = await apiFetch('/api/doctor/assistant/review-queue')
      if (res.ok) {
        const data = await res.json()
        setReviewItems(Array.isArray(data.items) ? data.items : [])
      }
    } catch {
      // ignore
    } finally {
      setLoadingQueue(false)
    }
  }, [])

  useEffect(() => {
    loadPatients()
    loadReviewQueue()
  }, [loadPatients, loadReviewQueue])

  const handleSelectDraftPatient = (val: string) => {
    setDraftPatientId(val)
    const found = patients.find((p) => p.id === val)
    if (found?.patientLanguage === 'fa' || found?.patientLanguage === 'ar' || found?.patientLanguage === 'en') {
      setDraftLang(found.patientLanguage)
    }
  }

  const handleGenerateDraft = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draftQuery.trim() || generatingDraft) return
    setGeneratingDraft(true)
    try {
      const res = await apiFetch('/api/doctor/assistant/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: draftPatientId !== 'GENERAL' ? draftPatientId : undefined,
          query: draftQuery.trim(),
          targetLanguage: draftLang,
          tone: draftTone,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || `خطای سرور (${res.status})`)
      setDraftResponse(data.draft || '')
      if (data.notice) {
        toast({ description: data.notice })
      }
    } catch (err) {
      toast({
        variant: 'destructive',
        description: err instanceof Error ? err.message : 'خطا در تولید پیش‌نویس پاسخ',
      })
    } finally {
      setGeneratingDraft(false)
    }
  }

  const handleSendDraftToPatient = async () => {
    if (draftPatientId === 'GENERAL') {
      toast({ variant: 'destructive', description: 'برای ارسال به پرونده، ابتدا یک بیمار انتخاب کنید' })
      return
    }
    if (!draftResponse.trim() || sendingDraft) return

    setSendingDraft(true)
    try {
      const res = await apiFetch(`/api/patients/${draftPatientId}/clinical`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          note: {
            content: draftResponse.trim(),
            orderInstruction: draftResponse.trim(),
          },
        }),
      })
      if (!res.ok) throw new Error('Failed')
      toast({ description: 'پیش‌نویس تایید و در پرونده بیمار ثبت شد' })
    } catch {
      toast({ variant: 'destructive', description: 'خطا در ارسال پاسخ به پرونده بیمار' })
    } finally {
      setSendingDraft(false)
    }
  }

  const handleReviewAction = async (
    item: ReviewItem,
    action: 'approve' | 'reject',
    editedText?: string,
  ) => {
    const key = `${item.kind}-${item.id}`
    setProcessingReviewKey(key)
    try {
      const res = await apiFetch('/api/doctor/assistant/review-queue', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          kind: item.kind,
          action,
          editedText,
        }),
      })
      if (!res.ok) throw new Error('Failed')
      toast({
        description:
          action === 'approve'
            ? 'مورد با موفقیت تایید و اعمال شد'
            : 'مورد از صف تایید حذف/رد شد',
      })
      setEditingReviewKey(null)
      await loadReviewQueue()
    } catch {
      toast({ variant: 'destructive', description: 'خطا در ثبت تصمیم پزشک' })
    } finally {
      setProcessingReviewKey(null)
    }
  }

  const handleTranslate = async (saveToRecord = false) => {
    if (!sourceText.trim()) return
    if (saveToRecord && translatorPatientId === 'NONE') {
      toast({ variant: 'destructive', description: 'لطفاً ابتدا بیمار مورد نظر را انتخاب کنید' })
      return
    }

    if (saveToRecord) setSavingTranslation(true)
    else setTranslating(true)

    try {
      const res = await apiFetch('/api/doctor/assistant/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sourceText.trim(),
          sourceLang,
          targetLang,
          patientId: translatorPatientId !== 'NONE' ? translatorPatientId : undefined,
          saveToRecord,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || `خطای سرور (${res.status})`)

      setTranslatedText(data.translatedText || '')
      if (saveToRecord && data.savedNoteId) {
        toast({ description: 'خلاصه ترجمه در پرونده بیمار ثبت شد' })
      } else if (data.notice) {
        toast({ description: data.notice })
      }
    } catch (err) {
      toast({
        variant: 'destructive',
        description: err instanceof Error ? err.message : 'خطا در ترجمه بالینی',
      })
    } finally {
      setTranslating(false)
      setSavingTranslation(false)
    }
  }

  const toggleTranslatorVoice = () => {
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
      toast({ variant: 'destructive', description: 'مرورگر از تبدیل صدا به متن پشتیبانی نمی‌کند' })
      return
    }

    const recognition = new SpeechRec()
    recognition.lang =
      sourceLang === 'en' ? 'en-US' : sourceLang === 'ar' ? 'ar-SA' : 'fa-IR'
    recognition.continuous = true
    recognition.interimResults = false

    recognition.onresult = (event) => {
      let chunk = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i]?.isFinal) {
          chunk += `${event.results[i][0].transcript} `
        }
      }
      if (chunk.trim()) {
        setSourceText((prev) => (prev ? `${prev.trim()} ${chunk.trim()}` : chunk.trim()))
      }
    }
    recognition.onerror = () => setListening(false)
    recognition.onend = () => setListening(false)

    recognitionRef.current = recognition
    recognition.start()
    setListening(true)
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
          دستیار و مترجم بالینی
        </h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
          تولید پیش‌نویس پاسخ، بررسی صف پیشنهادهای هوشمند و ترجمه هم‌زمان پزشکی
        </p>
      </div>

      <Tabs defaultValue="drafts" className="space-y-5">
        <TabsList className="w-full sm:w-auto h-auto p-1.5 rounded-2xl bg-slate-100 dark:bg-white/5 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
          <TabsTrigger value="drafts" className="min-h-11 rounded-xl gap-2 text-xs sm:text-sm font-bold">
            <BotMessageSquare className="w-4 h-4 stroke-[1.75]" />
            <span>مشاوره و پیش‌نویس پاسخ</span>
          </TabsTrigger>
          <TabsTrigger value="review" className="min-h-11 rounded-xl gap-2 text-xs sm:text-sm font-bold">
            <ClipboardCheck className="w-4 h-4 stroke-[1.75]" />
            <span>صف تایید پیشنهادها ({reviewItems.length.toLocaleString('fa-IR')})</span>
          </TabsTrigger>
          <TabsTrigger value="translator" className="min-h-11 rounded-xl gap-2 text-xs sm:text-sm font-bold">
            <Languages className="w-4 h-4 stroke-[1.75]" />
            <span>مترجم همراه بالینی</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Consultation & Drafts */}
        <TabsContent value="drafts" className="space-y-5">
          <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/40 bg-amber-50/60 dark:bg-amber-950/20 px-4 py-3 flex items-center gap-2.5 text-sm font-semibold text-amber-900 dark:text-amber-200">
            <ShieldAlert className="w-4 h-4 stroke-[1.75] text-amber-600 shrink-0" />
            <span>دستیار پیشنهاد و پیش‌نویس ارائه می‌دهد؛ مسئولیت و تصمیم نهایی با پزشک است.</span>
          </div>

          <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-5">
            <form onSubmit={handleGenerateDraft} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label>زمینه پرونده بیمار</Label>
                  <Select value={draftPatientId} onValueChange={handleSelectDraftPatient}>
                    <SelectTrigger className="min-h-11 rounded-xl">
                      <SelectValue placeholder="انتخاب بیمار" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GENERAL">حالت عمومی (بدون بیمار خاص)</SelectItem>
                      {patients.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.fullName} {p.treatmentType ? `(${p.treatmentType})` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>زبان پیش‌نویس</Label>
                  <Select
                    value={draftLang}
                    onValueChange={(v) => setDraftLang(v as 'fa' | 'ar' | 'en')}
                  >
                    <SelectTrigger className="min-h-11 rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fa">فارسی</SelectItem>
                      <SelectItem value="ar">العربية</SelectItem>
                      <SelectItem value="en">English</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>لحن پاسخ</Label>
                  <Select
                    value={draftTone}
                    onValueChange={(v) => setDraftTone(v as 'FRIENDLY' | 'FORMAL')}
                  >
                    <SelectTrigger className="min-h-11 rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FRIENDLY">حمایتی و شفاف</SelectItem>
                      <SelectItem value="FORMAL">رسمی و بالینی</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="draft-query">سوال بالینی یا موضوع پاسخ به بیمار</Label>
                <Textarea
                  id="draft-query"
                  rows={3}
                  required
                  value={draftQuery}
                  onChange={(e) => setDraftQuery(e.target.value)}
                  placeholder="مثلاً: بیمار روز سوم پس از جراحی است و درباره کبودی خفیف و زمان استحمام سوال دارد..."
                  className="rounded-2xl"
                />
              </div>

              <Button
                type="submit"
                disabled={generatingDraft || !draftQuery.trim()}
                className="min-h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
              >
                <FileText className="w-4 h-4 stroke-[1.75]" />
                <span>{generatingDraft ? 'در حال تولید پیش‌نویس...' : 'تولید پیش‌نویس'}</span>
              </Button>
            </form>

            {draftResponse && (
              <div className="pt-4 border-t border-slate-100 dark:border-white/10 space-y-3">
                <Label htmlFor="draft-editable">پیش‌نویس قابل ویرایش پزشک</Label>
                <Textarea
                  id="draft-editable"
                  rows={5}
                  value={draftResponse}
                  onChange={(e) => setDraftResponse(e.target.value)}
                  className="rounded-2xl"
                />
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    disabled={sendingDraft || draftPatientId === 'GENERAL'}
                    onClick={handleSendDraftToPatient}
                    className="min-h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
                  >
                    <Send className="w-4 h-4 stroke-[1.75]" />
                    <span>
                      {sendingDraft ? 'در حال ارسال...' : 'تایید و ارسال به پرونده بیمار'}
                    </span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Tab 2: Review Queue */}
        <TabsContent value="review" className="space-y-4">
          {loadingQueue ? (
            <div className="space-y-3">
              {[0, 1].map((idx) => (
                <Skeleton key={idx} className="h-36 rounded-3xl" />
              ))}
            </div>
          ) : reviewItems.length === 0 ? (
            <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-10 text-center space-y-2">
              <ClipboardCheck className="w-8 h-8 stroke-[1.5] text-emerald-600 mx-auto" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                صف تایید خالی است
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                در حال حاضر هیچ گزارش آزمایش، رژیم یا هشدار در انتظار بررسی وجود ندارد.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {reviewItems.map((item) => {
                const key = `${item.kind}-${item.id}`
                const isEditing = editingReviewKey === key
                const isBusy = processingReviewKey === key

                return (
                  <div
                    key={key}
                    className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                          {item.patientName} — {item.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {new Date(item.createdAt).toLocaleString('fa-IR')}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'px-2.5 py-1 rounded-full text-xs font-bold border',
                          item.kind === 'ALERT_DRAFT'
                            ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50'
                            : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50',
                        )}
                      >
                        در انتظار تایید پزشک
                      </span>
                    </div>

                    {isEditing ? (
                      <Textarea
                        rows={4}
                        value={editingReviewText}
                        onChange={(e) => setEditingReviewText(e.target.value)}
                        className="rounded-2xl"
                      />
                    ) : (
                      <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed bg-slate-50/70 dark:bg-white/5 p-3.5 rounded-2xl">
                        {item.content}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {!isEditing ? (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => {
                            setEditingReviewKey(key)
                            setEditingReviewText(item.content)
                          }}
                          className="min-h-11 rounded-xl gap-1.5"
                        >
                          <Edit3 className="w-4 h-4 stroke-[1.5]" />
                          <span>ویرایش</span>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => setEditingReviewKey(null)}
                          className="min-h-11 rounded-xl"
                        >
                          لغو ویرایش
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => handleReviewAction(item, 'reject')}
                        className="min-h-11 rounded-xl gap-1.5 text-red-600 hover:text-red-700 border-red-200 dark:border-red-900/50"
                      >
                        <XCircle className="w-4 h-4 stroke-[1.5]" />
                        <span>رد / نادیده گرفتن</span>
                      </Button>

                      <Button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleReviewAction(
                            item,
                            'approve',
                            isEditing ? editingReviewText : undefined,
                          )
                        }
                        className="min-h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5"
                      >
                        <Check className="w-4 h-4 stroke-[2]" />
                        <span>تایید و اعمال</span>
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </TabsContent>

        {/* Tab 3: Clinical Translator */}
        <TabsContent value="translator" className="space-y-5">
          <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <Select
                value={sourceLang}
                onValueChange={(v) => setSourceLang(v as 'fa' | 'ar' | 'en')}
              >
                <SelectTrigger className="min-h-11 rounded-xl flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fa">مبدا: فارسی (FA)</SelectItem>
                  <SelectItem value="ar">مبدا: العربية (AR)</SelectItem>
                  <SelectItem value="en">مبدا: English (EN)</SelectItem>
                </SelectContent>
              </Select>

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const s = sourceLang
                  setSourceLang(targetLang)
                  setTargetLang(s)
                }}
                aria-label="جابه‌جایی زبان‌ها"
                className="min-h-11 min-w-11 rounded-xl shrink-0"
              >
                <ArrowLeftRight className="w-4 h-4 stroke-[1.75]" />
              </Button>

              <Select
                value={targetLang}
                onValueChange={(v) => setTargetLang(v as 'fa' | 'ar' | 'en')}
              >
                <SelectTrigger className="min-h-11 rounded-xl flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fa">مقصد: فارسی (FA)</SelectItem>
                  <SelectItem value="ar">مقصد: العربية (AR)</SelectItem>
                  <SelectItem value="en">مقصد: English (EN)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="translator-source">متن یا گفتار بالینی</Label>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={toggleTranslatorVoice}
                    className={cn(
                      'min-h-11 px-3 rounded-xl gap-1.5 text-xs',
                      listening && 'border-red-400 text-red-600 bg-red-50 dark:bg-red-950/30',
                    )}
                  >
                    {listening ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" />
                        <span>توقف ضبط</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" />
                        <span>تبدیل صدا به متن</span>
                      </>
                    )}
                  </Button>
                </div>
                <Textarea
                  id="translator-source"
                  rows={5}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="جمله پزشک یا بیمار را بنویسید یا با میکروفون ضبط کنید..."
                  className="rounded-2xl"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="translator-target">ترجمه دقیق پزشکی</Label>
                <Textarea
                  id="translator-target"
                  rows={5}
                  readOnly
                  value={translatedText}
                  placeholder="نتیجه ترجمه اینجا نمایش داده می‌شود..."
                  className="rounded-2xl bg-slate-50/70 dark:bg-white/5"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-2.5">
                <Select value={translatorPatientId} onValueChange={setTranslatorPatientId}>
                  <SelectTrigger className="min-h-11 w-56 rounded-xl">
                    <SelectValue placeholder="انتخاب بیمار (برای ثبت خلاصه)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">بدون اتصال به پرونده</SelectItem>
                    {patients.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  type="button"
                  variant="outline"
                  disabled={savingTranslation || !sourceText.trim() || translatorPatientId === 'NONE'}
                  onClick={() => handleTranslate(true)}
                  className="min-h-11 rounded-xl gap-2"
                >
                  <NotebookPen className="w-4 h-4 stroke-[1.5]" />
                  <span>{savingTranslation ? 'در حال ثبت...' : 'ثبت خلاصه در پرونده بیمار'}</span>
                </Button>
              </div>

              <Button
                type="button"
                disabled={translating || !sourceText.trim()}
                onClick={() => handleTranslate(false)}
                className="min-h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
              >
                <Languages className="w-4 h-4 stroke-[1.75]" />
                <span>{translating ? 'در حال ترجمه...' : 'ترجمه کن'}</span>
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
