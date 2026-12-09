'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { useUser } from '@/context/user-context'
import { SlackOnboardingChat } from '@/components/onboarding/slack-onboarding-chat'
import { getPostAuthRedirectPath } from '@/lib/routes'

export default function OnboardingPage() {
  const { user, profile, onboardingCompleted, authLoading } = useUser()
  const router = useRouter()
  const [inviteToken, setInviteToken] = useState<string | undefined>(undefined)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const token = params.get('inviteToken')
      if (token) setInviteToken(token)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return

    if (!user) {
      router.replace('/login')
      return
    }

    if (onboardingCompleted) {
      router.replace(
        getPostAuthRedirectPath({
          role: profile?.role ?? user.role,
          onboardingCompleted: true,
        })
      )
    }
  }, [authLoading, user, profile, onboardingCompleted, router])

  if (authLoading || !user || onboardingCompleted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0a0a0a]" dir="rtl">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
      </div>
    )
  }

  return <SlackOnboardingChat initialInviteToken={inviteToken} />
}
