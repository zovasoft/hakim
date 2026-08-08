'use client'

import React, { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { Heart, Loader2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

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

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    async function resolveToken() {
      try {
        const res = await fetch(`/api/invite/${params.inviteToken}`)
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!username.trim() || !password.trim()) {
      setError('نام کاربری و رمز عبور الزامی است')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          password,
          referringDoctorId: doctorInfo?.doctorId,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'خطایی رخ داد')
        return
      }

      router.push('/')
    } catch {
      setError('خطا در اتصال به سرور')
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingDoctor) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0a0a0a]">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
      </div>
    )
  }

  if (invalidToken) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0a0a0a]" dir="rtl">
        <div className="text-center space-y-3">
          <p className="text-xl font-bold text-slate-800 dark:text-white">لینک دعوت نامعتبر است</p>
          <p className="text-slate-500 dark:text-gray-400">این لینک منقضی شده یا وجود ندارد.</p>
          <Button variant="outline" onClick={() => router.push('/login')}>
            رفتن به صفحه ورود
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-white dark:bg-[#030712] px-4"
      dir="rtl"
    >
      <div className="w-full max-w-md space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center">
              <Heart className="w-7 h-7 text-emerald-500" />
            </div>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
            دکتر <span className="text-emerald-500">{doctorInfo?.doctorName}</span> شما را دعوت کرده
          </h1>
          <p className="text-slate-500 dark:text-gray-400">
            برای ثبت‌نام و اتصال به پزشک خود، حساب کاربری بسازید.
          </p>
        </div>

        {/* Form */}
        <div className="bg-white/70 dark:bg-[#0f172a]/80 backdrop-blur-xl rounded-3xl border border-black/5 dark:border-white/5 shadow-xl p-8 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-semibold text-slate-700 dark:text-gray-300">
                نام کاربری
              </label>
              <Input
                type="text"
                placeholder="نام کاربری را وارد کنید"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-12 rounded-2xl bg-black/5 dark:bg-[#030712]/50 border-black/5 dark:border-white/5 text-slate-900 dark:text-white"
                disabled={submitting}
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-semibold text-slate-700 dark:text-gray-300">
                رمز عبور
              </label>
              <Input
                type="password"
                placeholder="حداقل ۸ کاراکتر"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 rounded-2xl bg-black/5 dark:bg-[#030712]/50 border-black/5 dark:border-white/5 text-slate-900 dark:text-white"
                disabled={submitting}
              />
            </div>

            {error && (
              <p className="text-sm text-red-500 font-medium">{error}</p>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-12 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-2xl text-base"
            >
              {submitting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                'ثبت‌نام و اتصال به پزشک'
              )}
            </Button>
          </form>

          <p className="text-center text-sm text-slate-400 dark:text-gray-500">
            قبلاً حساب دارید؟{' '}
            <button
              onClick={() => router.push('/login')}
              className="text-emerald-500 font-semibold hover:underline"
            >
              ورود
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
