'use client'

import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { Download, Link, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface QrInviteProps {
  inviteToken: string
}

export default function QrInvite({ inviteToken }: QrInviteProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [copied, setCopied] = useState(false)

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/join/${inviteToken}`
      : `/join/${inviteToken}`

  useEffect(() => {
    if (!canvasRef.current || !inviteToken) return
    QRCode.toCanvas(canvasRef.current, inviteUrl, {
      width: 200,
      margin: 2,
      color: {
        dark: '#16a34a', // green-600
        light: '#ffffff',
      },
    })
  }, [inviteToken, inviteUrl])

  const handleDownload = () => {
    if (!canvasRef.current) return
    const link = document.createElement('a')
    link.download = 'hakim-invite-qr.png'
    link.href = canvasRef.current.toDataURL('image/png')
    link.click()
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // no-op if clipboard API unavailable
    }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <canvas
        ref={canvasRef}
        className="rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm"
        aria-label="QR code for patient invite link"
      />
      <div className="flex gap-3 w-full">
        <Button
          variant="outline"
          className="flex-1 gap-2 rounded-xl border-slate-200 dark:border-slate-700 hover:border-green-400 hover:text-green-600 transition-all"
          onClick={handleDownload}
        >
          <Download className="h-4 w-4" />
          <span className="text-sm font-bold">دانلود PNG</span>
        </Button>
        <Button
          variant="outline"
          className="flex-1 gap-2 rounded-xl border-slate-200 dark:border-slate-700 hover:border-green-400 hover:text-green-600 transition-all"
          onClick={handleCopy}
        >
          {copied ? (
            <Check className="h-4 w-4 text-green-600" />
          ) : (
            <Link className="h-4 w-4" />
          )}
          <span className="text-sm font-bold">{copied ? 'کپی شد!' : 'کپی لینک'}</span>
        </Button>
      </div>
    </div>
  )
}
