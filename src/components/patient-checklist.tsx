'use client'

import React, { useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { useToast } from '@/hooks/use-toast'
import { apiFetch } from '@/lib/api'

export type ChecklistPhase = 'preOp' | 'postOp'

export interface ChecklistItem {
  id: string
  text: string
  completed: boolean
}

interface PatientChecklistProps {
  guideId: string
  phase: ChecklistPhase
  title: string
  items: ChecklistItem[]
  onChanged: (phase: ChecklistPhase, itemId: string, completed: boolean) => void
}

// Read-only + interactive checklist for the patient side.
// Each toggle PATCHes the item state so it is synced back to the doctor's record.
export function PatientChecklist({ guideId, phase, title, items, onChanged }: PatientChecklistProps) {
  const { toast } = useToast()
  const [pending, setPending] = useState<Set<string>>(new Set())

  if (!items || items.length === 0) return null

  const handleToggle = async (item: ChecklistItem, completed: boolean) => {
    if (pending.has(item.id)) return
    setPending((prev) => new Set(prev).add(item.id))
    try {
      const res = await apiFetch(`/api/surgery-guides/${guideId}/tasks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phase, itemId: item.id, completed }),
      })
      if (!res.ok) {
        toast({ variant: 'destructive', title: 'خطا', description: 'ذخیره تغییرات ممکن نشد.' })
        return
      }
      onChanged(phase, item.id, completed)
    } catch {
      toast({ variant: 'destructive', title: 'خطا', description: 'ارتباط با سرور برقرار نشد.' })
    } finally {
      setPending((prev) => {
        const next = new Set(prev)
        next.delete(item.id)
        return next
      })
    }
  }

  const done = items.filter((i) => i.completed).length

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-sm text-slate-700 dark:text-slate-200">{title}</h4>
        <span className="text-xs font-medium text-slate-400">
          {done} از {items.length}
        </span>
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={item.id}
            className={`flex items-start gap-3 rounded-xl border border-slate-100 dark:border-slate-800 p-3 transition-colors ${
              item.completed ? 'bg-green-50/50 dark:bg-green-900/10' : 'bg-white dark:bg-slate-900/50'
            }`}
          >
            <Checkbox
              checked={item.completed}
              onCheckedChange={(checked) => handleToggle(item, checked === true)}
              className="mt-0.5 h-5 w-5 rounded-md border-slate-300 data-[state=checked]:bg-green-600 data-[state=checked]:border-green-600"
            />
            <p
              className={`text-sm leading-relaxed ${
                item.completed
                  ? 'line-through text-slate-400 dark:text-slate-500'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {item.text}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
