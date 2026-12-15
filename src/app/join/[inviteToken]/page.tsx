'use client'

import React, { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Stage1RegisterForm } from '@/components/auth/stage1-register-form'
import { apiFetch } from '@/lib/api'

interface DoctorInfo {
  doctorId: string
  doctorName: string
}

export default function JoinPage() {
  const params = useParams<{ inviteToken: string }>()
  const router = useRouter()

  const [doctorInfo, setDoctorInfo] = useState<DoctorInfo | null>(null)
  const [loadingDoctor, setLoadingDoctor] = useState(true)
  const [invalidToken, setInvalidToken] = useState(false)

  useEffect(() => {
    async function resolveToken() {
      try {
        const res = await apiFetch(`/api/invite/${params.inviteToken}`)
        if (!res.ok) {
          setInvalidToken(true)
          return
        }
        const data = await res.json()
        setDoctorInfo(data)
      } catch {
        setInvalidToken(true)
      } finally {
        setLoadingDoctor(false)
      }
    }
    resolveToken()
  }, [params.inviteToken])

  if (loadingDoctor) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0a0a0a]">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
      </div>
    )
  }

  if (invalidToken) {
    return (
      <div
        className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0a0a0a] px-4"
        dir="rtl"
      >
        <div className="text-center space-y-4 max-w-sm">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            لینک دعوت نامعتبر است
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            این لینک منقضی شده یا وجود ندارد. می‌توانید به‌صورت عادی ثبت‌نام کنید یا وارد شوید.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Button
              onClick={() => router.push('/register')}
              className="min-h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              ثبت‌نام عادی
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push('/login')}
              className="min-h-11 rounded-2xl border-slate-200 dark:border-white/10"
            >
              ورود
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <Stage1RegisterForm
      inviteToken={params.inviteToken}
      invitedDoctorName={doctorInfo?.doctorName ?? null}
    />
  )
}
