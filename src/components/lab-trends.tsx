'use client'

import React, { useMemo, useState } from 'react'
import { TrendingUp, TrendingDown, Minus, ChevronDown, ChevronUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { buildLabTrends, readingStatus, type TrendStatus } from '@/lib/lab-trends'

interface TrendTest {
  id: string
  createdAt: string
  analysis?: string | null
}

interface LabTrendsProps {
  tests: TrendTest[]
}

const STATUS_META: Record<TrendStatus, { label: string; className: string }> = {
  improved: { label: 'بهبود', className: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' },
  worsened: { label: 'بدتر شده', className: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' },
  stable: { label: 'پایدار', className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400' },
  base: { label: '—', className: 'bg-transparent text-slate-400' },
  unknown: { label: 'نامشخص', className: 'bg-slate-100 dark:bg-slate-800 text-slate-400' },
}

function Sparkline({ values }: { values: number[] }) {
  const width = 140
  const height = 44
  const padding = 4

  const points = useMemo(() => {
    const min = Math.min(...values)
    const max = Math.max(...values)
    const span = max - min || 1
    return values.map((v, i) => {
      const x = values.length === 1 ? width / 2 : padding + (i * (width - 2 * padding)) / (values.length - 1)
      const y = padding + ((max - v) / span) * (height - 2 * padding)
      return { x, y }
    })
  }, [values])

  if (values.length === 1) {
    const p = points[0]
    return (
      <svg width={width} height={height} className="overflow-visible">
        <circle cx={p.x} cy={p.y} r={3.5} className="fill-green-500" />
      </svg>
    )
  }

  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const area = `${path} L${points[points.length - 1].x.toFixed(1)},${height} L${points[0].x.toFixed(1)},${height} Z`

  const up = values[values.length - 1] >= values[0]

  return (
    <svg width={width} height={height} className="overflow-visible">
      <defs>
        <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.25" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} className={up ? 'fill-green-500/20' : 'fill-red-500/20'} />
      <path
        d={path}
        fill="none"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={up ? 'stroke-green-500' : 'stroke-red-500'}
      />
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={2.5} className="fill-white dark:fill-[#0a0a0a]" strokeWidth={1.5} />
      ))}
    </svg>
  )
}

function StatusBadge({ status }: { status: TrendStatus }) {
  const meta = STATUS_META[status]
  const Icon = status === 'improved' ? TrendingUp : status === 'worsened' ? TrendingDown : Minus
  return (
    <Badge className={`${meta.className} border-none rounded-full text-[10px] gap-1`}>
      <Icon className="h-3 w-3" />
      {meta.label}
    </Badge>
  )
}

function formatRange(range?: { low: number; high: number } | null, unit?: string): string {
  if (!range) return '—'
  return `${range.low}–${range.high}${unit ? ` ${unit}` : ''}`
}

export function LabTrends({ tests }: LabTrendsProps) {
  const [open, setOpen] = useState<Set<string>>(new Set())

  const trends = useMemo(() => {
    const filtered = tests
      .filter((t) => t.analysis)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    return buildLabTrends(filtered)
  }, [tests])

  if (trends.length === 0) return null

  const toggle = (key: string) => {
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const formatValue = (v: number | null) => (v == null ? '—' : String(v))

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center text-emerald-600">
          <TrendingUp className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white">روند تغییرات آزمایش</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">تغییرات پارامترهای قابل استخراج در طول زمان</p>
        </div>
      </div>

      <div className="space-y-3">
        {trends.map((trend) => {
          const key = trend.parameter
          const isOpen = open.has(key)
          const values = trend.points.map((p) => p.value).filter((v): v is number => v != null)

          return (
            <div
              key={key}
              className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 overflow-hidden"
            >
              <button
                onClick={() => toggle(key)}
                className="w-full flex items-center justify-between gap-3 p-4 text-right hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="min-w-0">
                    <p className="font-black text-slate-900 dark:text-white text-sm truncate">{trend.parameter}</p>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="font-bold text-green-600 dark:text-green-400">
                        آخرین: {formatValue(trend.latestValue)}
                        {trend.unit ? ` ${trend.unit}` : ''}
                      </span>
                      <span className="text-slate-300 dark:text-slate-600">|</span>
                      <span>محدوده مرجع: {formatRange(trend.range, trend.unit)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {values.length > 0 && (
                    <div className="hidden sm:block text-green-500">
                      <Sparkline values={values} />
                    </div>
                  )}
                  {isOpen ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-slate-100 dark:border-slate-800 p-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-right text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                        <th className="py-2 pr-1 font-bold">تاریخ</th>
                        <th className="py-2 font-bold">مقدار</th>
                        <th className="py-2 font-bold">محدوده مرجع</th>
                        <th className="py-2 pl-1 font-bold">وضعیت</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trend.points.map((point, i) => {
                        const status = readingStatus(trend.points[i - 1], point)
                        return (
                          <tr key={i} className="border-b border-slate-50 dark:border-slate-800/50 last:border-0">
                            <td className="py-2.5 pr-1 text-slate-500 dark:text-slate-400">
                              {new Date(point.date).toLocaleDateString('fa-IR', { month: 'short', day: 'numeric', year: 'numeric' })}
                            </td>
                            <td className="py-2.5 font-black text-slate-900 dark:text-white">
                              {formatValue(point.value)}
                              {point.unit ? <span className="text-xs font-medium text-slate-400 mr-1">{point.unit}</span> : null}
                            </td>
                            <td className="py-2.5 text-slate-500 dark:text-slate-400">{formatRange(point.range, point.unit)}</td>
                            <td className="py-2.5 pl-1">
                              <StatusBadge status={status} />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
