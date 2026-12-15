'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Stethoscope,
  User,
} from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'
import { useUser } from '@/context/user-context'
import { publicTranslations } from '@/lib/public-i18n'
import { getPostAuthRedirectPath } from '@/lib/routes'
import { apiFetch, setAuthToken } from '@/lib/api'
import { LanguageSwitcher } from '@/components/language-switcher'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/
const PERSIAN_OR_SPACE_REGEX = /[\u0600-\u06FF\s]/

interface Stage1RegisterFormProps {
  inviteToken?: string
  invitedDoctorName?: string | null
}

export function Stage1RegisterForm({
  inviteToken,
  invitedDoctorName,
}: Stage1RegisterFormProps) {
  const { refreshUser, user, profile, onboardingCompleted, language, authLoading } = useUser()
  const router = useRouter()
  const { toast } = useToast()

  const copy = publicTranslations[language] ?? publicTranslations.fa
  const isRtl = language === 'fa' || language === 'ar'
  const ForwardArrow = isRtl ? ArrowLeft : ArrowRight

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [serverError, setServerError] = useState('')

  useEffect(() => {
    if (!authLoading && user) {
      router.replace(
        getPostAuthRedirectPath({
          role: profile?.role ?? user.role,
          onboardingCompleted,
        })
      )
    }
  }, [user, profile, onboardingCompleted, authLoading, router])

  // Real-time username validation
  let usernameError = ''
  if (username.length > 0) {
    if (PERSIAN_OR_SPACE_REGEX.test(username)) {
      usernameError = 'فقط از حروف انگلیسی، اعداد، نقطه، خط تیره یا زیرخط بدون فاصله استفاده کنید.'
    } else if (username.length < 3) {
      usernameError = 'نام کاربری باید حداقل ۳ کاراکتر باشد.'
    } else if (!USERNAME_REGEX.test(username)) {
      usernameError = 'فقط حروف انگلیسی (a-z)، اعداد (0-9)، نقطه، خط تیره و زیرخط مجاز است.'
    }
  }

  // Real-time password & confirm mismatch validation
  let passwordError = ''
  if (password.length > 0 && password.length < 6) {
    passwordError = 'رمز عبور باید حداقل ۶ کاراکتر باشد.'
  }

  let confirmError = ''
  if (confirmPassword.length > 0 && password !== confirmPassword) {
    confirmError = 'رمز عبور و تکرار آن یکسان نیستند.'
  }

  const canSubmit =
    USERNAME_REGEX.test(username) &&
    password.length >= 6 &&
    password === confirmPassword &&
    !isLoading

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setServerError('')

    if (!USERNAME_REGEX.test(username)) {
      setServerError('نام کاربری باید با حروف انگلیسی و بین ۳ تا ۳۰ کاراکتر باشد.')
      return
    }
    if (password.length < 6) {
      setServerError('رمز عبور باید حداقل ۶ کاراکتر باشد.')
      return
    }
    if (password !== confirmPassword) {
      setServerError('رمز عبور و تکرار آن یکسان نیستند.')
      return
    }

    setIsLoading(true)
    try {
      const response = await apiFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          password,
          confirmPassword,
          ...(inviteToken ? { inviteToken } : {}),
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        setServerError(data.error || 'خطایی در ثبت‌نام رخ داد')
        return
      }

      if (data.token) {
        setAuthToken(data.token)
      }

      toast({
        title: copy.register.successTitle,
        description: copy.register.successDesc,
      })

      await refreshUser()
      const nextUrl = inviteToken
        ? `/onboarding?inviteToken=${encodeURIComponent(inviteToken)}`
        : '/onboarding'
      router.push(nextUrl)
    } catch {
      setServerError('خطا در ارتباط با سرور')
    } finally {
      setIsLoading(false)
    }
  }

  if (authLoading) return null

  return (
    <div
      className="min-h-screen bg-white dark:bg-[#0a0a0a] text-slate-900 dark:text-white flex flex-col"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 min-h-11 px-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
        >
          <BrandLogo size="md" />
          <span className="noto-nastaliq-urdu-custom text-lg text-slate-900 dark:text-white leading-none pt-1">
            {copy.brand}
          </span>
        </Link>

        <LanguageSwitcher />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2.5">
            {invitedDoctorName && (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-medium">
                <Stethoscope className="w-4 h-4 stroke-[1.5]" />
                <span>دعوت‌شده توسط دکتر {invitedDoctorName}</span>
              </div>
            )}
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-[1.25]">
              {copy.register.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.register.subtitle}
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-[#0f0f0f] p-6 sm:p-8 space-y-6">
            {serverError && (
              <div
                role="alert"
                className="rounded-2xl border border-amber-300/80 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-amber-900 dark:text-amber-200"
              >
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 stroke-[1.5]" />
                <p className="text-sm leading-relaxed">{serverError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Username */}
              <div className="space-y-1.5">
                <label
                  htmlFor="reg-username"
                  className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  نام کاربری
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 start-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4 stroke-[1.5]" />
                  </span>
                  <Input
                    id="reg-username"
                    type="text"
                    dir="ltr"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="ali.rezaei"
                    className="h-12 ps-10 pe-4 rounded-2xl bg-white dark:bg-[#0a0a0a] border-slate-200 dark:border-white/10 text-base text-start"
                    required
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  نام کاربری باید با حروف انگلیسی نوشته شود (مثلاً: ali.rezaei)
                </p>
                {usernameError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                    {usernameError}
                  </p>
                )}
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="reg-password"
                  className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  رمز عبور
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 start-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4 stroke-[1.5]" />
                  </span>
                  <Input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-12 ps-10 pe-12 rounded-2xl bg-white dark:bg-[#0a0a0a] border-slate-200 dark:border-white/10 text-base"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? copy.login.hidePassword : copy.login.showPassword}
                    className="absolute inset-y-0 end-1 min-w-11 min-h-11 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-xl transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4 stroke-[1.5]" />
                    ) : (
                      <Eye className="w-4 h-4 stroke-[1.5]" />
                    )}
                  </button>
                </div>
                {passwordError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                    {passwordError}
                  </p>
                )}
              </div>

              {/* Confirm Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="reg-confirm-password"
                  className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  تکرار رمز عبور
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 start-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4 stroke-[1.5]" />
                  </span>
                  <Input
                    id="reg-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-12 ps-10 pe-12 rounded-2xl bg-white dark:bg-[#0a0a0a] border-slate-200 dark:border-white/10 text-base"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? copy.login.hidePassword : copy.login.showPassword
                    }
                    className="absolute inset-y-0 end-1 min-w-11 min-h-11 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-xl transition-colors"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4 stroke-[1.5]" />
                    ) : (
                      <Eye className="w-4 h-4 stroke-[1.5]" />
                    )}
                  </button>
                </div>
                {confirmError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                    {confirmError}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                disabled={!canSubmit}
                className="w-full min-h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-base gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{copy.register.submitting}</span>
                  </>
                ) : (
                  <>
                    <span>مرحله بعدی: شروع گفت‌وگوی آشنایی</span>
                    <ForwardArrow className="w-4 h-4 stroke-[2]" />
                  </>
                )}
              </Button>
            </form>

            <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {copy.register.haveAccountPrefix}{' '}
                <Link
                  href="/login"
                  className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center min-h-11 px-1"
                >
                  {copy.register.loginLink}
                </Link>
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
