'use client'

import React from 'react'
import { Check, ChevronDown, Globe } from 'lucide-react'
import { useUser } from '@/context/user-context'
import type { Language } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const LANGUAGES: { code: Language; label: string; shortLabel: string }[] = [
  { code: 'fa', label: 'فارسی', shortLabel: 'فارسی' },
  { code: 'ar', label: 'العربية', shortLabel: 'العربية' },
  { code: 'en', label: 'English', shortLabel: 'EN' },
]

export function LanguageSwitcher({ className }: { className?: string }) {
  const { language, setLanguage } = useUser()
  const current = LANGUAGES.find((l) => l.code === language) ?? LANGUAGES[0]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="تغییر زبان"
          className={cn(
            'group min-h-11 px-3.5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 text-sm font-medium transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40',
            className
          )}
        >
          <Globe className="w-4 h-4 stroke-[1.5] text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{current.shortLabel}</span>
          <ChevronDown className="w-3.5 h-3.5 stroke-[1.5] text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180 shrink-0" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="min-w-44 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-[#121212]/95 backdrop-blur-xl p-1.5 shadow-lg"
      >
        {LANGUAGES.map((item) => {
          const active = language === item.code
          return (
            <DropdownMenuItem
              key={item.code}
              onClick={() => setLanguage(item.code)}
              className={cn(
                'min-h-11 px-3 rounded-xl flex items-center justify-between gap-3 text-sm cursor-pointer transition-colors',
                active
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-semibold focus:bg-emerald-50 dark:focus:bg-emerald-950/40 focus:text-emerald-700 dark:focus:text-emerald-400'
                  : 'text-slate-700 dark:text-slate-300 font-medium focus:bg-slate-100/80 dark:focus:bg-white/5'
              )}
            >
              <span>{item.label}</span>
              {active && (
                <Check className="w-4 h-4 stroke-[2] text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
