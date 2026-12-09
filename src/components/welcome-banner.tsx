'use client'

import React from 'react'
import { Bell, ClipboardCheck, HeartPulse, MessageSquare, Users, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface WelcomeAction {
  label: string
  icon: 'status' | 'reminders' | 'question' | 'patients' | 'review'
  onClick: () => void
}

interface WelcomeBannerProps {
  message: string
  actions: WelcomeAction[]
  onDismiss: () => void
  className?: string
}

const ICON_MAP = {
  status: HeartPulse,
  reminders: Bell,
  question: MessageSquare,
  patients: Users,
  review: ClipboardCheck,
}

export function WelcomeBanner({ message, actions, onDismiss, className }: WelcomeBannerProps) {
  return (
    <div
      className={cn(
        'rounded-3xl border border-emerald-200/80 dark:border-emerald-900/40 bg-emerald-50/70 dark:bg-emerald-950/20 p-5 sm:p-6 space-y-4',
        className
      )}
      dir="rtl"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white leading-relaxed pt-1">
          {message}
        </p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="بستن پیام خوش‌آمدگویی"
          className="min-h-11 min-w-11 -m-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/10 transition-colors shrink-0"
        >
          <X className="w-4 h-4 stroke-[1.5]" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {actions.map((action) => {
          const Icon = ICON_MAP[action.icon]
          return (
            <button
              key={action.label}
              type="button"
              onClick={action.onClick}
              className="min-h-11 px-4 rounded-2xl bg-white dark:bg-[#0f0f0f] border border-emerald-200/80 dark:border-white/10 hover:border-emerald-400 dark:hover:border-emerald-600 text-sm font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-2 transition-colors"
            >
              <Icon className="w-4 h-4 stroke-[1.5] text-emerald-600 dark:text-emerald-400" />
              <span>{action.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
