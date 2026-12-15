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
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'

export default function LoginPage() {
  const { refreshUser, user, profile, onboardingCompleted, language, authLoading } = useUser()
  const router = useRouter()
  const { toast } = useToast()

  const copy = publicTranslations[language] ?? publicTranslations.fa
  const isRtl = language === 'fa' || language === 'ar'
  const ForwardArrow = isRtl ? ArrowLeft : ArrowRight

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  // OTP Forgot Password Dialog state
  const [otpOpen, setOtpOpen] = useState(false)
  const [otpStep, setOtpStep] = useState<1 | 2>(1)
  const [otpIdentifier, setOtpIdentifier] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [devOtpCode, setDevOtpCode] = useState<string | null>(null)
  const [otpError, setOtpError] = useState('')
  const [otpLoading, setOtpLoading] = useState(false)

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage('')
    setIsLoading(true)

    try {
      const response = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier,
          password,
          rememberMe,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setErrorMessage(
          response.status === 401
            ? copy.login.invalidCredentials
            : data.error || copy.login.invalidCredentials
        )
        return
      }

      if (data.token) {
        setAuthToken(data.token)
      }

      toast({
        title: copy.login.welcomeSuccess,
        description: copy.login.welcomeSuccessDesc,
      })

      await refreshUser()
      const target = getPostAuthRedirectPath(data.user)
      router.push(`${target}?welcome=1`)
    } catch {
      setErrorMessage(copy.login.invalidCredentials)
    } finally {
      setIsLoading(false)
    }
  }

  const openOtpDialog = () => {
    setOtpIdentifier(identifier)
    setOtpCode('')
    setNewPassword('')
    setConfirmNewPassword('')
    setDevOtpCode(null)
    setOtpError('')
    setOtpStep(1)
    setOtpOpen(true)
  }

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setOtpError('')
    setOtpLoading(true)

    try {
      const res = await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: otpIdentifier }),
      })
      const data = await res.json()
      if (!res.ok) {
        setOtpError(data.error || 'خطا در ارسال کد تایید')
        return
      }
      if (data.devCode) {
        setDevOtpCode(data.devCode)
      }
      setOtpStep(2)
    } catch {
      setOtpError('خطا در ارتباط با سرور')
    } finally {
      setOtpLoading(false)
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setOtpError('')
    setOtpLoading(true)

    try {
      const res = await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: otpIdentifier,
          code: otpCode,
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setOtpError(data.error || 'خطا در تغییر رمز عبور')
        return
      }

      toast({
        title: copy.login.otpDialog.title,
        description: copy.login.otpDialog.successToast,
      })
      setOtpOpen(false)
      setIdentifier(otpIdentifier)
      setPassword('')
    } catch {
      setOtpError('خطا در ارتباط با سرور')
    } finally {
      setOtpLoading(false)
    }
  }

  if (authLoading) return null

  return (
    <div
      className="min-h-screen bg-white dark:bg-[#0a0a0a] text-slate-900 dark:text-white flex flex-col"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Top Bar */}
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

      {/* Login Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-[1.25]">
              {copy.login.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.login.subtitle}
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-[#0f0f0f] p-6 sm:p-8 space-y-6">
            {errorMessage && (
              <div
                role="alert"
                className="rounded-2xl border border-amber-300/80 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-amber-900 dark:text-amber-200"
              >
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 stroke-[1.5]" />
                <p className="text-sm leading-relaxed">{errorMessage}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label
                  htmlFor="login-identifier"
                  className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  {copy.login.identifierLabel}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 start-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4 stroke-[1.5]" />
                  </span>
                  <Input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={copy.login.identifierPlaceholder}
                    className="h-12 ps-10 pe-4 rounded-2xl bg-white dark:bg-[#0a0a0a] border-slate-200 dark:border-white/10 text-base"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="login-password"
                  className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  {copy.login.passwordLabel}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 start-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4 stroke-[1.5]" />
                  </span>
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={copy.login.passwordPlaceholder}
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
              </div>

              {/* Helper Row */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="inline-flex items-center gap-2.5 min-h-11 cursor-pointer select-none">
                  <Checkbox
                    checked={rememberMe}
                    onCheckedChange={(checked) => setRememberMe(Boolean(checked))}
                  />
                  <span className="text-sm text-slate-600 dark:text-slate-300">
                    {copy.login.rememberMe}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={openOtpDialog}
                  className="min-h-11 px-2 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline rounded-xl"
                >
                  {copy.login.forgotPassword}
                </button>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full min-h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-base gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{copy.login.submitting}</span>
                  </>
                ) : (
                  <>
                    <span>{copy.login.submit}</span>
                    <ForwardArrow className="w-4 h-4 stroke-[2]" />
                  </>
                )}
              </Button>
            </form>

            <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {copy.login.noAccountPrefix}{' '}
                <Link
                  href="/register"
                  className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center min-h-11 px-1"
                >
                  {copy.login.registerLink}
                </Link>
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* OTP Password Recovery Dialog */}
      <Dialog open={otpOpen} onOpenChange={setOtpOpen}>
        <DialogContent
          className="sm:max-w-md rounded-3xl bg-white dark:bg-[#0f0f0f] border-slate-200 dark:border-white/10"
          dir={isRtl ? 'rtl' : 'ltr'}
        >
          <DialogHeader className="text-start space-y-2">
            <DialogTitle className="text-xl font-bold text-slate-900 dark:text-white">
              {copy.login.otpDialog.title}
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-500 dark:text-slate-400">
              {otpStep === 1 ? copy.login.otpDialog.step1Desc : copy.login.otpDialog.step2Desc}
            </DialogDescription>
          </DialogHeader>

          {otpError && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-3 text-sm text-red-700 dark:text-red-300"
            >
              {otpError}
            </div>
          )}

          {otpStep === 1 ? (
            <form onSubmit={handleSendOtp} className="space-y-4 pt-1">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {copy.login.otpDialog.identifierLabel}
                </label>
                <Input
                  value={otpIdentifier}
                  onChange={(e) => setOtpIdentifier(e.target.value)}
                  placeholder={copy.login.identifierPlaceholder}
                  className="h-12 rounded-2xl bg-slate-50 dark:bg-[#0a0a0a] border-slate-200 dark:border-white/10"
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={otpLoading}
                className="w-full min-h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                {otpLoading ? copy.login.otpDialog.sendingCode : copy.login.otpDialog.sendCode}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4 pt-1">
              {devOtpCode && (
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 text-sm text-emerald-800 dark:text-emerald-300">
                  {copy.login.otpDialog.devCodeNotice}{' '}
                  <span className="font-mono font-bold" dir="ltr">
                    {devOtpCode}
                  </span>
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {copy.login.otpDialog.codeLabel}
                </label>
                <Input
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                  className="h-12 rounded-2xl bg-slate-50 dark:bg-[#0a0a0a] border-slate-200 dark:border-white/10 text-center tracking-widest font-mono"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {copy.login.otpDialog.newPasswordLabel}
                </label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="h-12 rounded-2xl bg-slate-50 dark:bg-[#0a0a0a] border-slate-200 dark:border-white/10"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {copy.login.otpDialog.confirmPasswordLabel}
                </label>
                <Input
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="h-12 rounded-2xl bg-slate-50 dark:bg-[#0a0a0a] border-slate-200 dark:border-white/10"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOtpStep(1)}
                  className="min-h-12 rounded-2xl border-slate-200 dark:border-white/10"
                >
                  {copy.login.otpDialog.back}
                </Button>
                <Button
                  type="submit"
                  disabled={otpLoading}
                  className="flex-1 min-h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  {otpLoading ? copy.login.otpDialog.resetting : copy.login.otpDialog.resetSubmit}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
