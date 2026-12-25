'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera,
  History,
  Image as ImageIcon,
  Mic,
  MicOff,
  Plus,
  Send,
  MessageSquare,
  X,
} from 'lucide-react'
import { useUser } from '@/context/user-context'
import { ChatMessage } from '@/components/chat-message'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { apiFetch } from '@/lib/api'

interface Message {
  role: 'user' | 'assistant'
  content: string
  image?: string
  comparison?: {
    previousUrl: string
    previousDate: string
    currentUrl: string
  }
}

interface ChatSessionRecord {
  id: string
  title: string
  messages: Message[]
  updatedAt: string
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

export default function PatientChatPage() {
  const { profile, language, setLanguage, updateProfile } = useUser()
  const { toast } = useToast()

  const [sessions, setSessions] = useState<ChatSessionRecord[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<string>('')
  const [messages, setMessages] = useState<Message[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)

  const [tone, setTone] = useState<'FRIENDLY' | 'FORMAL'>(
    profile?.communicationTone === 'FORMAL' ? 'FORMAL' : 'FRIENDLY',
  )
  const [inputText, setInputText] = useState('')
  const [pendingImage, setPendingImage] = useState<string | null>(null)
  const [isWoundPhoto, setIsWoundPhoto] = useState(true)
  const [previousWoundPhoto, setPreviousWoundPhoto] = useState<{
    url: string
    createdAt: string
  } | null>(null)

  const [sending, setSending] = useState(false)
  const [listening, setListening] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

  useEffect(() => {
    if (profile?.communicationTone === 'FORMAL' || profile?.communicationTone === 'FRIENDLY') {
      setTone(profile.communicationTone)
    }
  }, [profile?.communicationTone])

  const loadPreviousWoundPhoto = useCallback(async () => {
    try {
      const res = await apiFetch('/api/patient/check-ins')
      if (!res.ok) return
      const data = await res.json()
      const checkIns = Array.isArray(data.checkIns) ? data.checkIns : []
      const withPhoto = checkIns.find((c: { photoUrl?: string | null }) => Boolean(c.photoUrl))
      if (withPhoto) {
        setPreviousWoundPhoto({
          url: withPhoto.photoUrl,
          createdAt: withPhoto.createdAt,
        })
      }
    } catch {
      // ignore
    }
  }, [])

  const loadSessions = useCallback(async () => {
    try {
      const res = await apiFetch('/api/chat-sessions')
      if (!res.ok) return
      const data = await res.json()
      if (Array.isArray(data) && data.length > 0) {
        const mapped: ChatSessionRecord[] = data.map(
          (s: { id: string; title: string; messages: string | Message[]; updatedAt: string }) => {
            let parsedMsgs: Message[] = []
            try {
              parsedMsgs =
                typeof s.messages === 'string' ? JSON.parse(s.messages) : s.messages
            } catch {
              parsedMsgs = []
            }
            return {
              id: s.id,
              title: s.title,
              messages: Array.isArray(parsedMsgs) ? parsedMsgs : [],
              updatedAt: s.updatedAt,
            }
          },
        )
        setSessions(mapped)
        setCurrentSessionId((prev) => prev || mapped[0].id)
        setMessages((prev) => (prev.length > 0 ? prev : mapped[0].messages))
      }
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    loadSessions()
    loadPreviousWoundPhoto()
  }, [loadSessions, loadPreviousWoundPhoto])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  const handleToneChange = async (nextTone: 'FRIENDLY' | 'FORMAL') => {
    setTone(nextTone)
    try {
      await updateProfile({ communicationTone: nextTone })
    } catch {
      // ignore non-critical profile sync error
    }
  }

  const handleNewSession = async () => {
    try {
      const res = await apiFetch('/api/chat-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'گفتگوی جدید', messages: [] }),
      })
      if (res.ok) {
        const created = await res.json()
        const next: ChatSessionRecord = {
          id: created.id,
          title: created.title,
          messages: [],
          updatedAt: created.updatedAt,
        }
        setSessions((prev) => [next, ...prev])
        setCurrentSessionId(next.id)
        setMessages([])
        setHistoryOpen(false)
      }
    } catch {
      setCurrentSessionId('')
      setMessages([])
    }
  }

  const handleSelectSession = (sessionRecord: ChatSessionRecord) => {
    setCurrentSessionId(sessionRecord.id)
    setMessages(sessionRecord.messages)
    setHistoryOpen(false)
  }

  const persistMessages = async (sessionId: string, nextMessages: Message[], titleHint?: string) => {
    if (!sessionId) {
      const createRes = await apiFetch('/api/chat-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: titleHint ? titleHint.slice(0, 40) : 'گفتگوی جدید',
          messages: nextMessages,
        }),
      })
      if (createRes.ok) {
        const created = await createRes.json()
        setCurrentSessionId(created.id)
        await loadSessions()
      }
      return
    }

    await apiFetch(`/api/chat-sessions/${sessionId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: nextMessages,
        ...(titleHint ? { title: titleHint.slice(0, 40) } : {}),
      }),
    }).catch(() => {})
  }

  const quickReplyChips = useMemo(() => {
    const lastText = messages[messages.length - 1]?.content?.toLowerCase() || ''
    if (lastText.includes('درد') || lastText.includes('pain') || lastText.includes('ألم')) {
      return ['کمی بهتر شده', 'تغییری نکرده', 'بیشتر شده', 'همراه با تب']
    }
    if (
      lastText.includes('زخم') ||
      lastText.includes('پانسمان') ||
      lastText.includes('بخیه') ||
      lastText.includes('wound')
    ) {
      return ['پانسمان تمیز است', 'قرمزی خفیف دارد', 'ترشح دارد', 'ارسال عکس زخم']
    }
    if (
      lastText.includes('دارو') ||
      lastText.includes('قرص') ||
      lastText.includes('آنتی') ||
      lastText.includes('medication')
    ) {
      return ['داروها را کامل خوردم', 'یک نوبت فراموش شد', 'عوارض گوارشی دارم']
    }
    return ['وضعیت امروز من خوب است', 'درباره درد بعد از عمل سوال دارم', 'داروها را چطور مصرف کنم؟']
  }, [messages])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      toast({ variant: 'destructive', description: 'حجم فایل نباید بیشتر از ۱۰ مگابایت باشد' })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingImage(reader.result)
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop()
      setListening(false)
      return
    }
    if (typeof window === 'undefined') return
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition

    if (!SpeechRec) {
      toast({ variant: 'destructive', description: 'مرورگر شما از ضبط صوت پشتیبانی نمی‌کند' })
      return
    }

    const recognition = new SpeechRec()
    recognition.lang = language === 'en' ? 'en-US' : language === 'ar' ? 'ar-SA' : 'fa-IR'
    recognition.continuous = true
    recognition.interimResults = false

    recognition.onresult = (event) => {
      let chunk = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i]?.isFinal) {
          chunk += `${event.results[i][0].transcript} `
        }
      }
      if (chunk.trim()) {
        setInputText((prev) => (prev ? `${prev.trim()} ${chunk.trim()}` : chunk.trim()))
      }
    }
    recognition.onerror = () => setListening(false)
    recognition.onend = () => setListening(false)

    recognitionRef.current = recognition
    recognition.start()
    setListening(true)
  }

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? inputText).trim()
    if (!text && !pendingImage) return
    if (sending) return

    const imageToSend = pendingImage
    const comparisonData =
      imageToSend && isWoundPhoto && previousWoundPhoto
        ? {
            previousUrl: previousWoundPhoto.url,
            previousDate: previousWoundPhoto.createdAt,
            currentUrl: imageToSend,
          }
        : undefined

    const userMsg: Message = {
      role: 'user',
      content: text || 'تصویر ارسال شد',
      ...(imageToSend ? { image: imageToSend } : {}),
      ...(comparisonData ? { comparison: comparisonData } : {}),
    }

    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    setInputText('')
    setPendingImage(null)
    setSending(true)

    // Archive wound photo to DailyCheckIn so doctor sees it and future comparisons have it
    if (imageToSend && isWoundPhoto) {
      apiFetch('/api/patient/check-ins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photoUrl: imageToSend,
          photoCategory: 'WOUND',
          notes: text || 'تصویر ارسال‌شده در گفت‌وگوی بیمار',
        }),
      })
        .then(() => {
          setPreviousWoundPhoto({
            url: imageToSend,
            createdAt: new Date().toISOString(),
          })
        })
        .catch(() => {})
    }

    try {
      const res = await apiFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
            ...(m.image ? { image: m.image } : {}),
          })),
          userProfile: {
            firstName: profile?.firstName || '',
            lastName: profile?.lastName || '',
            age: profile?.age || 30,
            location: profile?.location || '',
            language,
            role: 'PATIENT',
            communicationTone: tone,
          },
        }),
      })

      if (!res.ok) throw new Error('Chat error')

      const reader = res.body?.getReader()
      const decoder = new TextDecoder()
      let assistantText = ''

      setMessages((prev) => [...prev, { role: 'assistant', content: '' }])

      if (reader) {
        let buffer = ''
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() ?? ''

          for (const line of lines) {
            const trimmed = line.trim()
            if (!trimmed) continue

            const payload = trimmed.startsWith('data:') ? trimmed.slice(5).trim() : trimmed
            if (payload === '[DONE]') continue

            try {
              const json = JSON.parse(payload)
              const delta =
                json.type === 'content'
                  ? json.content
                  : json.choices?.[0]?.delta?.content
              if (delta) {
                assistantText += delta
                setMessages((prev) => {
                  const copy = [...prev]
                  copy[copy.length - 1] = { role: 'assistant', content: assistantText }
                  return copy
                })
              }
            } catch {
              // ignore partial JSON line
            }
          }
        }

        if (buffer.trim()) {
          const payload = buffer.trim().startsWith('data:')
            ? buffer.trim().slice(5).trim()
            : buffer.trim()
          if (payload && payload !== '[DONE]') {
            try {
              const json = JSON.parse(payload)
              const delta =
                json.type === 'content'
                  ? json.content
                  : json.choices?.[0]?.delta?.content
              if (delta) {
                assistantText += delta
              }
            } catch {
              // ignore trailing partial JSON
            }
          }
        }
      }

      const finalMessages: Message[] = [
        ...nextMessages,
        { role: 'assistant', content: assistantText || 'پاسخ دریافت شد.' },
      ]
      setMessages(finalMessages)
      await persistMessages(currentSessionId, finalMessages, text || 'گفتگو با تصویر')
    } catch {
      toast({ variant: 'destructive', description: 'خطا در دریافت پاسخ از دستیار حکیم' })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-11rem)] lg:h-[calc(100vh-5rem)] space-y-4">
      {/* Top Chat Controls */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setHistoryOpen((prev) => !prev)}
            className="min-h-11 rounded-xl gap-2 text-xs sm:text-sm"
          >
            <History className="w-4 h-4 stroke-[1.5]" />
            <span>تاریخچه ({sessions.length.toLocaleString('fa-IR')})</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleNewSession}
            className="min-h-11 rounded-xl gap-1.5 text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4 stroke-[1.75]" />
            <span>گفتگوی جدید</span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Select
            value={tone}
            onValueChange={(v) => handleToneChange(v as 'FRIENDLY' | 'FORMAL')}
          >
            <SelectTrigger className="min-h-11 w-auto flex-1 sm:flex-initial rounded-xl text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="FRIENDLY">لحن: صمیمی و خودمونی</SelectItem>
              <SelectItem value="FORMAL">لحن: رسمی و دقیق</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={language}
            onValueChange={(v) => setLanguage(v as 'fa' | 'ar' | 'en')}
          >
            <SelectTrigger className="min-h-11 w-auto min-w-28 rounded-xl text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="fa">فارسی</SelectItem>
              <SelectItem value="ar">العربية</SelectItem>
              <SelectItem value="en">English</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Collapsible Session History */}
      {historyOpen && sessions.length > 0 && (
        <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-3 flex flex-wrap gap-2 max-h-40 overflow-y-auto">
          {sessions.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => handleSelectSession(s)}
              className={cn(
                'min-h-11 px-3 rounded-xl text-xs font-semibold border transition-colors',
                s.id === currentSessionId
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300',
              )}
            >
              {s.title}
            </button>
          ))}
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 min-h-0 overflow-y-auto rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-4 sm:p-6 space-y-5">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-10">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
              <MessageSquare className="w-6 h-6 stroke-[1.5]" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              سلام! همراه سلامت حکیم آماده گفتگوست
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">
              می‌توانید سوال بپرسید، پیام صوتی ضبط کنید یا تصویر زخم و برگه آزمایش خود را برای بررسی و مقایسه ارسال کنید.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div key={idx} className="space-y-3">
              <ChatMessage
                role={msg.role}
                content={msg.content}
                image={msg.image}
                isStreaming={sending && idx === messages.length - 1 && msg.role === 'assistant'}
              />

              {/* In-Chat Side-by-Side Wound Photo Comparison Card */}
              {msg.comparison && (
                <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/15 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    <span className="inline-flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 stroke-[1.75]" />
                      <span>مقایسه روند ترمیم تصویر زخم / پانسمان</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          عکس قبلی
                        </span>
                        <span>
                          {new Date(msg.comparison.previousDate).toLocaleDateString('fa-IR')}
                        </span>
                      </div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={msg.comparison.previousUrl}
                        alt="عکس قبلی"
                        className="w-full h-40 object-contain rounded-lg bg-slate-50 dark:bg-black/30"
                      />
                    </div>
                    <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/40 bg-white dark:bg-[#0f0f0f] p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300">
                        <span className="font-bold">عکس امروز</span>
                        <span>هم‌اکنون</span>
                      </div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={msg.comparison.currentUrl}
                        alt="عکس امروز"
                        className="w-full h-40 object-contain rounded-lg bg-slate-50 dark:bg-black/30"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Context-Aware Quick-Reply Chips + Multimodal Composer */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0f0f0f] p-3.5 sm:p-4 space-y-3">
        {/* Quick Reply Chips */}
        <div className="flex flex-wrap gap-2">
          {quickReplyChips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => {
                if (chip === 'ارسال عکس زخم') {
                  fileInputRef.current?.click()
                } else {
                  sendMessage(chip)
                }
              }}
              className="min-h-11 px-3.5 rounded-full border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/40 text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-300 transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Pending Image Preview */}
        {pendingImage && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 p-2.5">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pendingImage}
                alt="پیش‌نمایش"
                className="w-12 h-12 rounded-xl object-cover"
              />
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setIsWoundPhoto(true)}
                  className={cn(
                    'min-h-11 px-3 rounded-xl font-semibold border',
                    isWoundPhoto
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-[#0f0f0f] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10',
                  )}
                >
                  عکس زخم / پانسمان
                </button>
                <button
                  type="button"
                  onClick={() => setIsWoundPhoto(false)}
                  className={cn(
                    'min-h-11 px-3 rounded-xl font-semibold border',
                    !isWoundPhoto
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-[#0f0f0f] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10',
                  )}
                >
                  سند / آزمایش
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPendingImage(null)}
              aria-label="حذف تصویر"
              className="min-h-11 min-w-11 rounded-xl text-slate-500 hover:text-red-600 inline-flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            aria-label="آپلود تصویر"
            className="min-h-11 min-w-11 rounded-2xl shrink-0"
          >
            <Camera className="w-4 h-4 stroke-[1.75]" />
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={toggleVoiceInput}
            aria-label="ضبط صوت"
            className={cn(
              'min-h-11 min-w-11 rounded-2xl shrink-0',
              listening && 'border-red-400 text-red-600 bg-red-50 dark:bg-red-950/30',
            )}
          >
            {listening ? (
              <MicOff className="w-4 h-4 stroke-[1.75]" />
            ) : (
              <Mic className="w-4 h-4 stroke-[1.75]" />
            )}
          </Button>

          <Textarea
            rows={1}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                sendMessage()
              }
            }}
            placeholder="پیام خود را بنویسید..."
            className="min-h-11 max-h-32 rounded-2xl resize-none"
          />

          <Button
            type="button"
            disabled={sending || (!inputText.trim() && !pendingImage)}
            onClick={() => sendMessage()}
            aria-label="ارسال پیام"
            className="min-h-11 min-w-11 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
          >
            <Send className="w-4 h-4 stroke-[2]" />
          </Button>
        </div>
      </div>
    </div>
  )
}
