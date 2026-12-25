'use client'

import React, { useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  HeartPulse,
  HelpCircle,
  MessageSquare,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'
import { useUser } from '@/context/user-context'
import { publicTranslations } from '@/lib/public-i18n'
import { getPostAuthRedirectPath } from '@/lib/routes'
import { LanguageSwitcher } from '@/components/language-switcher'
import { MedicalHeroIllustration } from '@/components/medical-hero-illustration'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export default function LandingPage() {
  const { user, profile, onboardingCompleted, language, authLoading } = useUser()
  const router = useRouter()
  const [howItWorksOpen, setHowItWorksOpen] = useState(false)

  const copy = publicTranslations[language] ?? publicTranslations.fa
  const isRtl = language === 'fa' || language === 'ar'
  const ForwardArrow = isRtl ? ArrowLeft : ArrowRight

  const continuePath = getPostAuthRedirectPath({
    role: profile?.role ?? user?.role,
    onboardingCompleted,
  })

  return (
    <div
      className="min-h-screen bg-white dark:bg-[#0a0a0a] text-slate-900 dark:text-white flex flex-col"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-100 dark:border-white/10 bg-white/85 dark:bg-[#0a0a0a]/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="md" />
            <span className="noto-nastaliq-urdu-custom text-xl text-slate-900 dark:text-white leading-none pt-1">
              {copy.brand}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher />
            {!authLoading && user ? (
              <Button
                onClick={() => router.push(continuePath)}
                className="min-h-11 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm gap-2 shrink-0"
              >
                <span className="hidden sm:inline">{copy.nav.continuePath}</span>
                <span className="sm:hidden">{copy.nav.login}</span>
                <ForwardArrow className="w-4 h-4 stroke-[2]" />
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => router.push('/login')}
                className="min-h-11 px-4 rounded-2xl border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 font-semibold text-sm shrink-0"
              >
                {copy.nav.login}
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-14 space-y-12 sm:space-y-16">
        {/* Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-10 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1 space-y-4 sm:space-y-5 text-center lg:text-start">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 dark:text-white leading-[1.3]">
              {copy.landing.headline}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-[1.8] max-w-xl mx-auto lg:mx-0">
              {copy.landing.subheadline}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-2">
              <Button
                onClick={() => router.push('/register')}
                className="min-h-12 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-base gap-2"
              >
                <span>{copy.landing.primaryCta}</span>
                <ForwardArrow className="w-4 h-4 stroke-[2]" />
              </Button>
              <Button
                variant="outline"
                onClick={() => router.push('/login')}
                className="min-h-12 px-6 rounded-2xl border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 font-semibold text-base"
              >
                {copy.landing.secondaryCta}
              </Button>
            </div>

            <div className="pt-1 flex justify-center lg:justify-start">
              <button
                type="button"
                onClick={() => setHowItWorksOpen(true)}
                className="min-h-11 px-3 inline-flex items-center gap-2 text-sm font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 transition-colors rounded-xl"
              >
                <HelpCircle className="w-4 h-4 stroke-[1.5]" />
                <span>{copy.landing.howItWorksTrigger}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 order-1 lg:order-2">
            <MedicalHeroIllustration />
          </div>
        </section>

        {/* 3 Value Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-[#0f0f0f] p-6 space-y-3">
            <div className="h-12 w-12 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/15 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <HeartPulse className="w-6 h-6 stroke-[1.5]" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-[1.3]">
              {copy.landing.cards.patientsTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.landing.cards.patientsDesc}
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-[#0f0f0f] p-6 space-y-3">
            <div className="h-12 w-12 rounded-2xl bg-teal-500/10 dark:bg-teal-500/15 flex items-center justify-center text-teal-600 dark:text-teal-400">
              <Stethoscope className="w-6 h-6 stroke-[1.5]" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-[1.3]">
              {copy.landing.cards.doctorsTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.landing.cards.doctorsDesc}
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-[#0f0f0f] p-6 space-y-3">
            <div className="h-12 w-12 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/15 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <MessageSquare className="w-6 h-6 stroke-[1.5]" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-[1.3]">
              {copy.landing.cards.chatTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.landing.cards.chatDesc}
            </p>
          </div>
        </section>

        {/* Trust & Medical Privacy Notice */}
        <section className="rounded-3xl border border-emerald-200/80 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/20 p-5 sm:p-6 flex items-start gap-4">
          <div className="h-11 w-11 rounded-2xl bg-white dark:bg-[#0f0f0f] border border-emerald-200/70 dark:border-emerald-800/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <ShieldCheck className="w-5 h-5 stroke-[1.5]" />
          </div>
          <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed pt-1">
            {copy.landing.privacyNotice}
          </p>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-100 dark:border-white/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-600 dark:text-slate-400">
          <p className="text-center sm:text-start">{copy.landing.footer.copyright}</p>

          <a
            href="https://paasta.cloud/"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-11 inline-flex items-center gap-3 rounded-xl px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
          >
            <span>{copy.landing.footer.poweredBy}</span>
            <span className="inline-flex items-center rounded-lg dark:bg-white/95 dark:px-2 dark:py-1">
              <Image
                src="/paasta-cloud-logo.png"
                alt={copy.landing.footer.paastaLogoAlt}
                width={90}
                height={20}
                className="h-5 w-auto object-contain shrink-0"
              />
            </span>
          </a>
        </div>
      </footer>

      {/* How It Works Modal */}
      <Dialog open={howItWorksOpen} onOpenChange={setHowItWorksOpen}>
        <DialogContent
          className="sm:max-w-lg rounded-3xl bg-white dark:bg-[#0f0f0f] border-slate-200 dark:border-white/10"
          dir={isRtl ? 'rtl' : 'ltr'}
        >
          <DialogHeader className="text-start space-y-2">
            <DialogTitle className="text-xl font-bold text-slate-900 dark:text-white">
              {copy.landing.howItWorksTitle}
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-500 dark:text-slate-400">
              {copy.landing.howItWorksSubtitle}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {copy.landing.steps.map((step, index) => (
              <div
                key={index}
                className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#161616] p-4 space-y-1"
              >
                <h3 className="text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-400">
                  {step.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
