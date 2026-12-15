'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Link2,
  Plus,
  Search,
  Users,
} from 'lucide-react'
import { useUser } from '@/context/user-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import {
  doctorTranslations,
  formatRelativePostOpDay,
  formatRelativeTimestamp,
} from '@/lib/doctor-i18n'
import { apiFetch } from '@/lib/api'

interface PatientRecord {
  id: string
  fullName: string
  nationalId: string
  birthDate?: string | null
  gender: string
  addressCity?: string | null
  treatmentType?: string | null
  surgeryDate?: string | null
  surgeryDateLabel?: string | null
  priorityLevel: 'RED' | 'YELLOW' | 'GREEN'
  priorityReason?: string | null
  clinicalStatus: string
  patientLanguage?: string
  updatedAt: string
  latestCheckIn?: {
    id: string
    painScore?: number | null
    temperature?: number | null
    medicationsTaken: boolean
    createdAt: string
  } | null
}

interface DoctorLocationItem {
  id: string
  clinicName: string
  address: string
}

type CareStageFilter = 'ALL' | 'PRE_OP' | 'POST_OP' | 'GENERAL'

export default function DoctorPatientsPage() {
  const router = useRouter()
  const { language } = useUser()
  const { toast } = useToast()

  const copy = doctorTranslations[language] ?? doctorTranslations.fa
  const isRtl = language === 'fa' || language === 'ar'
  const ForwardArrow = isRtl ? ArrowLeft : ArrowRight

  const [patients, setPatients] = useState<PatientRecord[]>([])
  const [locations, setLocations] = useState<DoctorLocationItem[]>([])
  const [loading, setLoading] = useState(true)

  // Search & filters
  const [searchQuery, setSearchQuery] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'RED' | 'YELLOW' | 'GREEN'>('ALL')
  const [stageFilter, setStageFilter] = useState<CareStageFilter>('ALL')
  const [workplaceFilter, setWorkplaceFilter] = useState<string>('ALL')
  const [langFilter, setLangFilter] = useState<string>('ALL')

  // Fast intake modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [fullName, setFullName] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [gender, setGender] = useState<'male' | 'female'>('female')
  const [treatmentType, setTreatmentType] = useState('')
  const [surgeryDate, setSurgeryDate] = useState('')
  const [generateInvite, setGenerateInvite] = useState(true)

  const [createdResult, setCreatedResult] = useState<{
    patientId: string
    inviteUrl: string | null
  } | null>(null)
  const [copiedInvite, setCopiedInvite] = useState(false)

  const loadData = async () => {
    setLoading(true)
    try {
      const [patientsRes, locationsRes] = await Promise.all([
        apiFetch('/api/patients'),
        apiFetch('/api/doctor/locations'),
      ])
      if (patientsRes.ok) {
        const data = await patientsRes.json()
        setPatients(Array.isArray(data) ? data : [])
      }
      if (locationsRes.ok) {
        const locs = await locationsRes.json()
        setLocations(Array.isArray(locs) ? locs : [])
      }
    } catch {
      // Ignore fetch errors; empty state handles gracefully
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const getCareStage = (patient: PatientRecord): Exclude<CareStageFilter, 'ALL'> => {
    if (!patient.surgeryDate) return 'GENERAL'
    const sDate = new Date(patient.surgeryDate)
    if (Number.isNaN(sDate.getTime())) return 'GENERAL'
    const now = new Date()
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const startSurgery = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate()).getTime()
    return startSurgery > startToday ? 'PRE_OP' : 'POST_OP'
  }

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return patients.filter((p) => {
      if (q) {
        const matchesName = p.fullName.toLowerCase().includes(q)
        const matchesId =
          p.id.toLowerCase().includes(q) || (p.nationalId || '').toLowerCase().includes(q)
        const matchesTreatment = (p.treatmentType || '').toLowerCase().includes(q)
        if (!matchesName && !matchesId && !matchesTreatment) return false
      }

      if (priorityFilter !== 'ALL' && p.priorityLevel !== priorityFilter) {
        return false
      }

      if (stageFilter !== 'ALL' && getCareStage(p) !== stageFilter) {
        return false
      }

      if (workplaceFilter !== 'ALL') {
        const selectedLoc = locations.find((l) => l.id === workplaceFilter)
        if (selectedLoc) {
          const cityOrAddr = (p.addressCity || '').toLowerCase()
          const matchesClinic =
            cityOrAddr.includes(selectedLoc.clinicName.toLowerCase()) ||
            selectedLoc.address.toLowerCase().includes(cityOrAddr)
          if (!cityOrAddr || !matchesClinic) return false
        }
      }

      if (langFilter !== 'ALL' && (p.patientLanguage || 'fa') !== langFilter) {
        return false
      }

      return true
    })
  }, [patients, searchQuery, priorityFilter, stageFilter, workplaceFilter, langFilter, locations])

  const resetModal = () => {
    setFullName('')
    setBirthDate('')
    setGender('female')
    setTreatmentType('')
    setSurgeryDate('')
    setGenerateInvite(true)
    setCreatedResult(null)
    setCopiedInvite(false)
  }

  const handleOpenModal = () => {
    resetModal()
    setModalOpen(true)
  }

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim() || submitting) return

    setSubmitting(true)
    try {
      const res = await apiFetch('/api/patients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          birthDate: birthDate.trim() || undefined,
          gender,
          treatmentType: treatmentType.trim() || undefined,
          surgeryDate: surgeryDate || undefined,
        }),
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData?.error || `خطای سرور (${res.status})`)
      }
      const created = await res.json()

      const inviteUrl =
        created.inviteToken && typeof window !== 'undefined'
          ? `${window.location.origin}/join/${created.inviteToken}`
          : created.inviteToken
            ? `/join/${created.inviteToken}`
            : null

      if (generateInvite && inviteUrl && navigator?.clipboard) {
        await navigator.clipboard.writeText(inviteUrl).catch(() => {})
        setCopiedInvite(true)
      }

      setCreatedResult({
        patientId: created.id,
        inviteUrl,
      })

      await loadData()
    } catch (err) {
      toast({
        variant: 'destructive',
        description:
          err instanceof Error
            ? err.message
            : language === 'en'
              ? 'Failed to create patient record'
              : language === 'ar'
                ? 'فشل إنشاء ملف المريض'
                : 'خطا در ثبت پرونده بیمار',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopyCreatedInvite = async () => {
    if (!createdResult?.inviteUrl) return
    try {
      await navigator.clipboard.writeText(createdResult.inviteUrl)
      setCopiedInvite(true)
      setTimeout(() => setCopiedInvite(false), 2000)
    } catch {
      // Clipboard unavailable
    }
  }

  const priorityPill = (level: 'RED' | 'YELLOW' | 'GREEN') => {
    if (level === 'RED') {
      return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50'
    }
    if (level === 'YELLOW') {
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50'
    }
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50'
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight">
            {copy.patients.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
            {copy.patients.subtitle}
          </p>
        </div>

        <Button
          onClick={handleOpenModal}
          className="min-h-11 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2]" />
          <span>{copy.patients.addNew}</span>
        </Button>
      </div>

      {/* Search & Multi-Filter Bar */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-4 sm:p-5 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 stroke-[1.5] text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={copy.patients.searchPlaceholder}
            className="min-h-11 ps-10 rounded-2xl border-slate-200/80 dark:border-white/10 bg-slate-50/50 dark:bg-white/5"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Priority filter */}
          <Select
            value={priorityFilter}
            onValueChange={(v) => setPriorityFilter(v as 'ALL' | 'RED' | 'YELLOW' | 'GREEN')}
          >
            <SelectTrigger className="min-h-11 rounded-xl border-slate-200/80 dark:border-white/10">
              <SelectValue placeholder={copy.patients.filters.priorityAll} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{copy.patients.filters.priorityAll}</SelectItem>
              <SelectItem value="RED">{copy.patients.filters.priorityRed}</SelectItem>
              <SelectItem value="YELLOW">{copy.patients.filters.priorityYellow}</SelectItem>
              <SelectItem value="GREEN">{copy.patients.filters.priorityGreen}</SelectItem>
            </SelectContent>
          </Select>

          {/* Care stage filter */}
          <Select
            value={stageFilter}
            onValueChange={(v) => setStageFilter(v as CareStageFilter)}
          >
            <SelectTrigger className="min-h-11 rounded-xl border-slate-200/80 dark:border-white/10">
              <SelectValue placeholder={copy.patients.filters.stageAll} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{copy.patients.filters.stageAll}</SelectItem>
              <SelectItem value="PRE_OP">{copy.patients.filters.stagePreOp}</SelectItem>
              <SelectItem value="POST_OP">{copy.patients.filters.stagePostOp}</SelectItem>
              <SelectItem value="GENERAL">{copy.patients.filters.stageGeneral}</SelectItem>
            </SelectContent>
          </Select>

          {/* Workplace filter */}
          <Select value={workplaceFilter} onValueChange={setWorkplaceFilter}>
            <SelectTrigger className="min-h-11 rounded-xl border-slate-200/80 dark:border-white/10">
              <SelectValue placeholder={copy.patients.filters.workplaceAll} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{copy.patients.filters.workplaceAll}</SelectItem>
              {locations.map((loc) => (
                <SelectItem key={loc.id} value={loc.id}>
                  {loc.clinicName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Patient Language filter */}
          <Select value={langFilter} onValueChange={setLangFilter}>
            <SelectTrigger className="min-h-11 rounded-xl border-slate-200/80 dark:border-white/10">
              <SelectValue placeholder={copy.patients.filters.languageAll} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{copy.patients.filters.languageAll}</SelectItem>
              <SelectItem value="fa">فارسی (FA)</SelectItem>
              <SelectItem value="ar">العربية (AR)</SelectItem>
              <SelectItem value="en">English (EN)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </section>

      {/* Patient Cards List */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((idx) => (
            <Skeleton key={idx} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : filteredPatients.length === 0 ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6 stroke-[1.5]" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {copy.patients.emptyTitle}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {copy.patients.emptySubtitle}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPatients.map((patient) => {
            const pathwayDay =
              formatRelativePostOpDay(patient.surgeryDate, language) ||
              patient.surgeryDateLabel ||
              copy.patients.filters.stageGeneral

            const lastUpdated = formatRelativeTimestamp(
              patient.latestCheckIn?.createdAt ?? patient.updatedAt,
              language,
            )

            const level =
              patient.priorityLevel === 'RED' ||
              patient.priorityLevel === 'YELLOW' ||
              patient.priorityLevel === 'GREEN'
                ? patient.priorityLevel
                : 'GREEN'

            return (
              <div
                key={patient.id}
                className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] hover:border-emerald-300/80 dark:hover:border-emerald-800/60 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                      {patient.fullName}
                    </h2>
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-full text-xs font-bold border',
                        priorityPill(level),
                      )}
                    >
                      {copy.patients.priorityBadge[level]}
                    </span>
                    {patient.treatmentType && (
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/5 px-2.5 py-0.5 rounded-full">
                        {patient.treatmentType}
                      </span>
                    )}
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full">
                      {pathwayDay}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {patient.priorityReason || copy.dashboard.queues.noCheckInYet}
                  </p>

                  {lastUpdated && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Clock className="w-3.5 h-3.5 stroke-[1.5]" />
                      <span>{lastUpdated}</span>
                    </div>
                  )}
                </div>

                <Button
                  onClick={() => router.push(`/doctor/patients/${patient.id}`)}
                  variant="outline"
                  className="min-h-11 px-4 rounded-xl border-slate-200/80 dark:border-white/10 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 font-semibold gap-2 shrink-0"
                >
                  <span>{copy.patients.openRecord}</span>
                  <ForwardArrow className="w-4 h-4 stroke-[1.75]" />
                </Button>
              </div>
            )
          })}
        </div>
      )}

      {/* Fast New Patient Creation Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl">
          {createdResult ? (
            <div className="space-y-5">
              <DialogHeader>
                <DialogTitle className="text-xl font-black text-slate-900 dark:text-white">
                  {copy.patients.modal.createdTitle}
                </DialogTitle>
                <DialogDescription>{copy.patients.modal.createdSubtitle}</DialogDescription>
              </DialogHeader>

              {createdResult.inviteUrl && (
                <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 p-3.5 flex items-center justify-between gap-2">
                  <span
                    dir="ltr"
                    className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate"
                  >
                    {createdResult.inviteUrl}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCopyCreatedInvite}
                    className="min-h-11 rounded-xl gap-2 shrink-0"
                  >
                    {copiedInvite ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Link2 className="w-4 h-4" />
                    )}
                    <span>
                      {copiedInvite
                        ? copy.patients.modal.inviteCopied
                        : copy.patients.modal.copyInvite}
                    </span>
                  </Button>
                </div>
              )}

              <DialogFooter className="gap-2 sm:gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                  className="min-h-11 rounded-xl"
                >
                  {copy.patients.modal.close}
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setModalOpen(false)
                    router.push(`/doctor/patients/${createdResult.patientId}`)
                  }}
                  className="min-h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
                >
                  <span>{copy.patients.modal.goToRecord}</span>
                  <ForwardArrow className="w-4 h-4 stroke-[2]" />
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={handleCreatePatient} className="space-y-4">
              <DialogHeader>
                <DialogTitle className="text-xl font-black text-slate-900 dark:text-white">
                  {copy.patients.modal.title}
                </DialogTitle>
                <DialogDescription>{copy.patients.modal.subtitle}</DialogDescription>
              </DialogHeader>

              <div className="space-y-2">
                <Label htmlFor="fast-patient-name">{copy.patients.modal.fullName}</Label>
                <Input
                  id="fast-patient-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={copy.patients.modal.fullNamePlaceholder}
                  className="min-h-11 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="fast-patient-age">{copy.patients.modal.ageOrBirthDate}</Label>
                  <Input
                    id="fast-patient-age"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    placeholder={copy.patients.modal.agePlaceholder}
                    className="min-h-11 rounded-xl"
                  />
                </div>

                <div className="space-y-2">
                  <Label>{copy.patients.modal.gender}</Label>
                  <Select
                    value={gender}
                    onValueChange={(v) => setGender(v === 'female' ? 'female' : 'male')}
                  >
                    <SelectTrigger className="min-h-11 rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="female">{copy.patients.modal.female}</SelectItem>
                      <SelectItem value="male">{copy.patients.modal.male}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="fast-patient-treatment">
                    {copy.patients.modal.treatmentType}
                  </Label>
                  <Input
                    id="fast-patient-treatment"
                    value={treatmentType}
                    onChange={(e) => setTreatmentType(e.target.value)}
                    placeholder={copy.patients.modal.treatmentPlaceholder}
                    className="min-h-11 rounded-xl"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="fast-patient-surgery-date">
                    {copy.patients.modal.surgeryDate}
                  </Label>
                  <Input
                    id="fast-patient-surgery-date"
                    type="date"
                    dir="ltr"
                    value={surgeryDate}
                    onChange={(e) => setSurgeryDate(e.target.value)}
                    className="min-h-11 rounded-xl"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none min-h-11">
                <Checkbox
                  checked={generateInvite}
                  onCheckedChange={(checked) => setGenerateInvite(Boolean(checked))}
                />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {copy.patients.modal.generateInvite}
                </span>
              </label>

              <DialogFooter className="gap-2 sm:gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                  className="min-h-11 rounded-xl"
                >
                  {copy.patients.modal.close}
                </Button>
                <Button
                  type="submit"
                  disabled={submitting || !fullName.trim()}
                  className="min-h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  {submitting ? copy.patients.modal.submitting : copy.patients.modal.submit}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
