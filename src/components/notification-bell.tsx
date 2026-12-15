'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  Bell,
  BellRing,
  CheckCheck,
  ClipboardList,
  FlaskConical,
  Info,
  Plus,
  Utensils,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useToast } from '@/hooks/use-toast'
import { apiFetch } from '@/lib/api'

interface AppNotification {
  id: string
  title: string
  message: string
  type: string
  read: boolean
  createdAt: string
}

const TYPE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  SURGERY_GUIDE: ClipboardList,
  DIET_PLAN: Utensils,
  LAB_REVIEW: FlaskConical,
  REMINDER: BellRing,
  GENERAL: Info,
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'همین حالا'
  if (mins < 60) return `${mins} دقیقه پیش`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} ساعت پیش`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} روز پیش`
  return new Date(iso).toLocaleDateString('fa-IR')
}

export function NotificationBell({ dir = 'rtl' }: { dir?: 'rtl' | 'ltr' }) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unread, setUnread] = useState(0)
  const [loading] = useState(false)
  const [addingReminder, setAddingReminder] = useState(false)
  const [reminder, setReminder] = useState({ title: '', message: '' })

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/api/notifications?limit=15')
      if (res.ok) {
        const data = await res.json()
        setNotifications(data.notifications ?? [])
        setUnread(data.unreadCount ?? 0)
      }
    } catch (err) {
      console.error('[bell] Failed to load notifications:', err)
    }
  }, [])

  useEffect(() => {
    load()
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [load])

  const markRead = async (id: string) => {
    const res = await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' })
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
      setUnread((prev) => Math.max(0, prev - 1))
    }
  }

  const markAllRead = async () => {
    const res = await apiFetch('/api/notifications', { method: 'PATCH' })
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      setUnread(0)
    }
  }

  const addReminder = async () => {
    if (!reminder.title.trim()) {
      toast({ variant: 'destructive', title: 'خطا', description: 'عنوان یادآوری الزامی است.' })
      return
    }
    const res = await apiFetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reminder),
    })
    if (res.ok) {
      setReminder({ title: '', message: '' })
      setAddingReminder(false)
      toast({ title: 'یادآوری ثبت شد' })
      await load()
    } else {
      toast({ variant: 'destructive', title: 'خطا', description: 'ثبت یادآوری ممکن نشد.' })
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative h-11 w-11 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-white/5 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-green-600 dark:hover:text-green-400 transition-colors"
          aria-label="اعلان‌ها"
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -top-1 -start-1 h-5 min-w-5 px-1 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center">
              {unread > 99 ? '۹۹+' : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        dir={dir}
        align="start"
        sideOffset={8}
        collisionPadding={16}
        avoidCollisions={true}
        className="w-[calc(100vw-2rem)] sm:w-96 p-0 rounded-2xl bg-white dark:bg-[#111] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
          <p className="font-black text-slate-900 dark:text-white">اعلان‌ها</p>
          <div className="flex items-center gap-1">
            {notifications.some((n) => !n.read) && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-[11px] font-bold text-green-600 hover:text-green-700 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-green-50 dark:hover:bg-green-900/20"
              >
                <CheckCheck className="h-3 w-3" />
                خواندن همه
              </button>
            )}
            <button
              type="button"
              onClick={() => setAddingReminder((a) => !a)}
              className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20"
            >
              <Plus className="h-3 w-3" />
              یادآوری
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="بستن اعلان‌ها"
              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Reminder composer */}
        {addingReminder && (
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-2 bg-slate-50/50 dark:bg-slate-900/30">
            <input
              value={reminder.title}
              onChange={(e) => setReminder({ ...reminder, title: e.target.value })}
              placeholder="عنوان یادآوری (مثلاً: مصرف دارو)"
              className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500/50"
            />
            <input
              value={reminder.message}
              onChange={(e) => setReminder({ ...reminder, message: e.target.value })}
              placeholder="توضیح (اختیاری)"
              className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500/50"
            />
            <Button
              onClick={addReminder}
              className="w-full h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
            >
              ثبت یادآوری
            </Button>
          </div>
        )}

        {/* List */}
        <div className="max-h-80 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-10">
              <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-green-500" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-12 text-slate-400 dark:text-slate-600">
              <Bell className="h-8 w-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-medium">اعلانی وجود ندارد</p>
            </div>
          ) : (
            notifications.map((n) => {
              const Icon = TYPE_ICONS[n.type] ?? Info
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => !n.read && markRead(n.id)}
                  className={`w-full flex items-start gap-3 p-4 text-start transition-colors border-b border-slate-50 dark:border-slate-800/50 last:border-0 ${
                    n.read ? 'bg-white dark:bg-[#111]' : 'bg-green-50/50 dark:bg-green-900/10'
                  } hover:bg-slate-50 dark:hover:bg-white/5`}
                >
                  <div className="h-9 w-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center text-green-600 shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                        {n.title}
                      </p>
                      {!n.read && <span className="h-2 w-2 rounded-full bg-green-500 shrink-0" />}
                    </div>
                    {n.message && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                        {n.message}
                      </p>
                    )}
                    <p className="text-[10px] text-slate-400 mt-1">{relativeTime(n.createdAt)}</p>
                  </div>
                </button>
              )
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
