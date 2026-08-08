'use client'

import React, { useState, useEffect } from 'react'
import { useUser } from '@/context/user-context'
import { useRouter } from 'next/navigation'
import { Users, UserCog, MessageSquare, Activity, LogOut, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

interface Stats {
  patientCount: number
  doctorCount: number
  chatSessionCount: number
}

export default function AdminDashboard() {
  const { user, profile, logout, authLoading } = useUser()
  const router = useRouter()
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!authLoading && (!user || (profile?.role as string) !== 'ADMIN')) {
      router.push('/')
    }
  }, [user, profile, authLoading, router])

  useEffect(() => {
    if (user && (profile?.role as string) === 'ADMIN') {
      fetch('/api/admin/stats')
        .then((r) => r.json())
        .then((data) => setStats(data))
        .catch(console.error)
        .finally(() => setLoading(false))
    }
  }, [user, profile])

  if (authLoading || !user || (profile?.role as string) !== 'ADMIN') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500" />
      </div>
    )
  }

  const statCards = [
    {
      label: 'Total Patients',
      value: stats?.patientCount ?? '—',
      icon: Users,
      color: 'text-blue-600',
      bg: 'bg-blue-50 dark:bg-blue-900/20',
    },
    {
      label: 'Total Doctors',
      value: stats?.doctorCount ?? '—',
      icon: UserCog,
      color: 'text-green-600',
      bg: 'bg-green-50 dark:bg-green-900/20',
    },
    {
      label: 'AI Conversations',
      value: stats?.chatSessionCount ?? '—',
      icon: MessageSquare,
      color: 'text-purple-600',
      bg: 'bg-purple-50 dark:bg-purple-900/20',
    },
  ]

  return (
    <div className="min-h-screen bg-white dark:bg-[#0a0a0a] flex">
      {/* Sidebar */}
      <aside className="w-20 md:w-64 bg-slate-50/50 dark:bg-[#0c0c0c]/50 backdrop-blur-2xl border-r border-slate-200/60 dark:border-white/5 flex flex-col sticky top-0 h-screen z-50">
        <div className="p-4 md:p-6 flex flex-col h-full">
          <div className="flex flex-col items-center md:items-start mb-10 px-2">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white shadow-lg">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <span className="hidden md:block mt-3 font-bold text-lg text-slate-900 dark:text-white">
              Admin Panel
            </span>
          </div>

          <nav className="flex-1 space-y-2">
            <Button
              variant="ghost"
              className="w-full justify-start gap-3 h-12 rounded-xl font-semibold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/20"
              onClick={() => router.push('/admin')}
            >
              <Activity className="h-5 w-5" />
              <span className="hidden md:inline">Overview</span>
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start gap-3 h-12 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-purple-600 dark:hover:text-purple-400 transition-all"
              onClick={() => router.push('/admin/doctors')}
            >
              <UserCog className="h-5 w-5" />
              <span className="hidden md:inline">Doctors</span>
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start gap-3 h-12 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-purple-600 dark:hover:text-purple-400 transition-all"
              onClick={() => router.push('/admin/sponsorship')}
            >
              <MessageSquare className="h-5 w-5" />
              <span className="hidden md:inline">Sponsorship</span>
            </Button>
          </nav>

          <div className="mt-auto pt-6 border-t border-slate-200/60 dark:border-white/5">
            <Button
              variant="ghost"
              className="w-full justify-start gap-3 h-12 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all"
              onClick={logout}
            >
              <LogOut className="h-5 w-5" />
              <span className="hidden md:inline font-semibold text-sm">Sign Out</span>
            </Button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 p-6 md:p-12 overflow-auto">
        <div className="max-w-4xl mx-auto space-y-10">
          <div>
            <h1 className="text-3xl font-black text-slate-900 dark:text-white">Platform Overview</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1">Real-time platform statistics</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {statCards.map((card) => (
              <Card
                key={card.label}
                className="rounded-2xl border border-slate-100 dark:border-slate-800 shadow-none"
              >
                <CardContent className="p-8 space-y-4">
                  <div className={`h-12 w-12 rounded-xl ${card.bg} ${card.color} flex items-center justify-center`}>
                    <card.icon className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">{card.label}</p>
                    <p className="text-4xl font-black text-slate-900 dark:text-white mt-1">
                      {loading ? (
                        <span className="inline-block h-8 w-16 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                      ) : (
                        card.value
                      )}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="flex gap-4">
            <Button
              className="rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold px-6 h-12"
              onClick={() => router.push('/admin/doctors')}
            >
              Manage Doctors
            </Button>
            <Button
              variant="outline"
              className="rounded-xl font-bold px-6 h-12"
              onClick={() => router.push('/admin/sponsorship')}
            >
              Manage Sponsorship
            </Button>
          </div>
        </div>
      </main>
    </div>
  )
}
