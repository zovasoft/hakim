'use client'

import React, { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useUser } from '@/context/user-context'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PatientChecklist, type ChecklistItem, type ChecklistPhase } from '@/components/patient-checklist'
import { useToast } from '@/hooks/use-toast'
import { Activity, ArrowRight, CalendarDays, ClipboardList, Utensils } from 'lucide-react'
import { DietPlan } from '@/components/diet-plan'
import { apiFetch } from '@/lib/api'

interface Guide {
  id: string
  patientId: string
  surgeryType?: string | null
  preOp: string
  postOp: string
  createdAt: string
}

interface DietRecord {
  id: string
  data: string
  type: string
}

const parseItems = (raw: string): ChecklistItem[] => {
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

export default function PatientGuideDetailsPage() {
  const { user, profile, authLoading } = useUser()
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const { toast } = useToast()

  const [guide, setGuide] = useState<Guide | null>(null)
  const [diet, setDiet] = useState<DietRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    if (authLoading || !user || profile?.role !== 'PATIENT') return
    ;(async () => {
      try {
        const [guideRes, dietRes] = await Promise.all([
          apiFetch(`/api/surgery-guides/${params.id}`),
          apiFetch('/api/diet-plans'),
        ])
        if (guideRes.ok) {
          setGuide(await guideRes.json())
        } else {
          setNotFound(true)
        }
        if (dietRes.ok) {
          const plans = await dietRes.json()
          if (plans.length > 0) setDiet(plans[0])
        }
      } catch {
        setNotFound(true)
      } finally {
        setLoading(false)
      }
    })()
  }, [user, profile, authLoading, params.id])

  const handleChecklistChange = () => {
    setGuide((prev) => (prev ? { ...prev } : prev))
    toast({ title: 'ذخیره شد', description: 'تغییرات چک‌لیست ثبت شد.' })
  }

  if (authLoading || !user || profile?.role !== 'PATIENT') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-green-500" />
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-green-500" />
      </div>
    )
  }

  if (notFound || !guide) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0a0a0a] px-4" dir="rtl">
        <div className="text-center space-y-4 max-w-md">
          <ClipboardList className="h-12 w-12 text-slate-300 mx-auto" />
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">راهنما یافت نشد</h1>
          <p className="text-slate-500">این راهنما وجود ندارد یا به پرونده شما تعلق ندارد.</p>
          <Button onClick={() => router.push('/patient/dashboard')} className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-2xl">
            بازگشت به داشبورد
          </Button>
        </div>
      </div>
    )
  }

  const preOp = parseItems(guide.preOp)
  const postOp = parseItems(guide.postOp)
  const total = preOp.length + postOp.length
  const done = preOp.filter((i) => i.completed).length + postOp.filter((i) => i.completed).length
  const progress = total === 0 ? 0 : Math.round((done / total) * 100)

  let parsedDiet: any = null
  if (diet) {
    try {
      parsedDiet = JSON.parse(diet.data)
    } catch {
      parsedDiet = null
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50/40 to-white dark:from-[#0a0a0a] dark:to-[#0a0a0a] px-4 py-10" dir="rtl">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Back */}
        <button
          onClick={() => router.push('/patient/dashboard')}
          className="flex items-center gap-2 text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-green-600 transition-colors"
        >
          <ArrowRight className="h-4 w-4" />
          بازگشت به داشبورد
        </button>

        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-blue-500 to-sky-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
            <ClipboardList className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white">
              راهنمای عمل {guide.surgeryType || 'جراحی'}
            </h1>
            <div className="flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400">
              <CalendarDays className="h-4 w-4" />
              ثبت‌شده در {new Date(guide.createdAt).toLocaleDateString('fa-IR')}
            </div>
          </div>
        </div>

        {/* Progress */}
        <Card className="rounded-3xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none">
          <CardContent className="p-6 space-y-2">
            <div className="flex justify-between text-sm text-slate-500 dark:text-slate-400">
              <span>پیشرفت کل</span>
              <span className="font-black text-slate-900 dark:text-white">{progress}٪</span>
            </div>
            <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-green-500 transition-all duration-700"
                style={{ width: `${progress}%` }}
              />
            </div>
          </CardContent>
        </Card>

        {/* Checklists */}
        <div className="grid md:grid-cols-2 gap-6">
          <Card className="rounded-3xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-blue-500" />
                <h2 className="font-black text-slate-900 dark:text-white">قبل از عمل (Pre-op)</h2>
              </div>
              <PatientChecklist
                guideId={guide.id}
                phase="preOp"
                title=""
                items={preOp}
                onChanged={handleChecklistChange}
              />
              {preOp.length === 0 && (
                <p className="text-sm text-slate-400">موردی در این بخش ثبت نشده است.</p>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-orange-500" />
                <h2 className="font-black text-slate-900 dark:text-white">بعد از عمل (Post-op)</h2>
              </div>
              <PatientChecklist
                guideId={guide.id}
                phase="postOp"
                title=""
                items={postOp}
                onChanged={handleChecklistChange}
              />
              {postOp.length === 0 && (
                <p className="text-sm text-slate-400">موردی در این بخش ثبت نشده است.</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Diet plan */}
        {parsedDiet && parsedDiet.days?.length ? (
          <Card className="rounded-3xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none overflow-hidden">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 mb-2">
                <Utensils className="h-5 w-5 text-green-500" />
                <h2 className="font-black text-slate-900 dark:text-white">برنامه تغذیه</h2>
              </div>
              <DietPlan data={parsedDiet} type={diet?.type === 'preOp' ? 'preOp' : 'postOp'} />
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  )
}
