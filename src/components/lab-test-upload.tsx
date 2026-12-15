'use client'

import React, { useRef, useState } from 'react'
import { Upload, FileImage, FileText, X, CheckCircle, Clock, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiFetch } from '@/lib/api'

export interface LabTestResult {
  id: string
  fileType: string
  analysis: string | null
  status: string
  createdAt: string
}

interface LabTestUploadProps {
  patientId: string
  onUploadComplete: (result: { id: string; status: string; createdAt: string }) => void
}

export function LabTestUpload({ patientId, onUploadComplete }: LabTestUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const MAX_SIZE = 10 * 1024 * 1024 // 10 MB

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    setError(null)
    setDone(false)

    if (!file) return

    if (file.size > MAX_SIZE) {
      setError('حجم فایل نباید بیشتر از ۱۰ مگابایت باشد')
      return
    }

    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']
    if (!allowed.includes(file.type)) {
      setError('فقط فایل‌های تصویری (JPEG، PNG) و PDF پذیرفته می‌شوند')
      return
    }

    setSelectedFile(file)
  }

  const handleUpload = async () => {
    if (!selectedFile) return

    setUploading(true)
    setProgress(10)
    setError(null)

    const formData = new FormData()
    formData.append('file', selectedFile)
    formData.append('patientId', patientId)

    try {
      // Simulate incremental progress while waiting for AI
      const interval = setInterval(() => {
        setProgress((p) => Math.min(p + 5, 85))
      }, 800)

      const res = await apiFetch('/api/lab-tests', { method: 'POST', body: formData })
      clearInterval(interval)
      setProgress(100)

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'خطا در بارگذاری فایل')
      }

      const result = await res.json()
      setDone(true)
      setSelectedFile(null)
      if (inputRef.current) inputRef.current.value = ''
      onUploadComplete(result)
    } catch (err: any) {
      setError(err.message || 'خطا در بارگذاری فایل')
    } finally {
      setUploading(false)
    }
  }

  const clearFile = () => {
    setSelectedFile(null)
    setError(null)
    setDone(false)
    setProgress(0)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onClick={() => !uploading && inputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center gap-3 transition-all duration-300 cursor-pointer
          ${uploading ? 'opacity-60 cursor-not-allowed' : 'hover:border-green-400 dark:hover:border-green-500 hover:bg-green-50/30 dark:hover:bg-green-900/10'}
          ${selectedFile ? 'border-green-400 dark:border-green-600 bg-green-50/20 dark:bg-green-900/10' : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30'}
        `}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={handleFileChange}
          disabled={uploading}
        />

        {selectedFile ? (
          <>
            <div className="h-12 w-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center text-green-600">
              {selectedFile.type === 'application/pdf'
                ? <FileText className="h-6 w-6" />
                : <FileImage className="h-6 w-6" />}
            </div>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 text-center">{selectedFile.name}</p>
            <p className="text-xs text-slate-400">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
            {!uploading && (
              <button
                onClick={(e) => { e.stopPropagation(); clearFile() }}
                className="absolute top-3 left-3 text-slate-400 hover:text-red-500 transition-colors"
                aria-label="حذف فایل"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </>
        ) : (
          <>
            <div className="h-12 w-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
              <Upload className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-600 dark:text-slate-300">برای آپلود کلیک کنید</p>
            <p className="text-xs text-slate-400 text-center">تصویر (JPEG، PNG) یا PDF — حداکثر ۱۰ مگابایت</p>
          </>
        )}
      </div>

      {/* Progress bar */}
      {uploading && (
        <div className="space-y-1">
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className="h-2 bg-green-500 rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-slate-400 text-center flex items-center justify-center gap-1">
            <Loader2 className="h-3 w-3 animate-spin" />
            در حال تحلیل توسط هوش مصنوعی...
          </p>
        </div>
      )}

      {/* Success message */}
      {done && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400">
          <Clock className="h-4 w-4 shrink-0" />
          <p className="text-sm font-medium">آپلود موفق بود. نتایج پس از تأیید پزشک نمایش داده می‌شوند.</p>
        </div>
      )}

      {/* Error */}
      {error && (
        <p className="text-sm text-red-500 font-medium px-1">{error}</p>
      )}

      {/* Upload button */}
      {selectedFile && !uploading && !done && (
        <Button
          onClick={handleUpload}
          className="w-full h-12 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-base gap-2"
        >
          <Upload className="h-4 w-4" />
          بارگذاری و تحلیل
        </Button>
      )}
    </div>
  )
}
