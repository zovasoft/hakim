'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useUser } from '@/context/user-context'
import { useRouter } from 'next/navigation'
import {
  Users,
  UserCog,
  MessageSquare,
  Activity,
  LogOut,
  ShieldCheck,
  CheckCircle,
  XCircle,
  RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface DoctorProfile {
  id: string
  userId: string
  firstName: string | null
  lastName: string | null
  specialization: string | null
  department: string | null
  isActive: boolean
  isSponsored: boolean
  createdAt: string
  user: { username: string }
}

export default function AdminDoctorsPage() {
  const { user, profile, logout, authLoading } = useUser()
  const router = useRouter()
  const [doctors, setDoctors] = useState<DoctorProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  useEffect(() => {
    if (!authLoading && (!user || (profile?.role as string) !== 'ADMIN')) {
      router.push('/')
    }
  }, [user, profile, authLoading, router])

  const loadDoctors = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/doctors')
      if (res.ok) {
        const data = await res.json()
        setDoctors(data)
      }
    } catch (err) {
      console.error('Failed to load doctors:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user && (profile?.role as string) === 'ADMIN') {
      loadDoctors()
    }
  }, [user, profile, loadDoctors])

  const toggleActive = async (doctor: DoctorProfile) => {
    setTogglingId(doctor.id)
    try {
      const res = await fetch(`/api/admin/doctors/${doctor.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !doctor.isActive }),
      })
      if (res.ok) {
        const updated = await res.json()
        setDoctors((prev) =>
          prev.map((d) => (d.id === updated.id ? { ...d, isActive: updated.isActive } : d)),
        )
      }
    } catch (err) {
      console.error('Failed to toggle doctor status:', err)
    } finally {
      setTogglingId(null)
    }
  }

  if (authLoading || !user || (profile?.role as string) !== 'ADMIN') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500" />
      </div>
    )
  }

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
              className="w-full justify-start gap-3 h-12 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-purple-600 dark:hover:text-purple-400 transition-all"
              onClick={() => router.push('/admin')}
            >
              <Activity className="h-5 w-5" />
              <span className="hidden md:inline">Overview</span>
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start gap-3 h-12 rounded-xl font-semibold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/20"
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
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-black text-slate-900 dark:text-white">Doctor Accounts</h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1">
                {doctors.length} doctor{doctors.length !== 1 ? 's' : ''} registered
              </p>
            </div>
            <Button
              variant="outline"
              className="rounded-xl gap-2"
              onClick={loadDoctors}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : doctors.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-slate-400">
              <Users className="h-16 w-16 mb-4 opacity-30" />
              <p className="text-lg font-medium">No doctors found</p>
            </div>
          ) : (
            <div className="space-y-3">
              {doctors.map((doctor) => (
                <div
                  key={doctor.id}
                  className="flex items-center justify-between p-6 rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-slate-200 dark:hover:border-slate-700 transition-all"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="h-12 w-12 rounded-xl bg-green-50 dark:bg-green-900/20 text-green-600 flex items-center justify-center font-bold text-lg shrink-0">
                      {doctor.lastName?.[0]?.toUpperCase() ?? 'D'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-slate-900 dark:text-white">
                          Dr. {doctor.firstName} {doctor.lastName}
                        </p>
                        {doctor.isSponsored && (
                          <Badge className="bg-amber-100 text-amber-700 border-none text-xs">
                            Sponsored
                          </Badge>
                        )}
                        <Badge
                          className={
                            doctor.isActive
                              ? 'bg-green-100 text-green-700 border-none text-xs'
                              : 'bg-red-100 text-red-600 border-none text-xs'
                          }
                        >
                          {doctor.isActive ? 'Active' : 'Disabled'}
                        </Badge>
                      </div>
                      <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                        {doctor.specialization ?? 'No specialization'} · @{doctor.user.username}
                      </p>
                    </div>
                  </div>

                  <Button
                    variant={doctor.isActive ? 'outline' : 'default'}
                    size="sm"
                    className={`rounded-xl gap-2 shrink-0 ml-4 ${
                      doctor.isActive
                        ? 'text-red-600 border-red-200 hover:bg-red-50 dark:hover:bg-red-900/20'
                        : 'bg-green-600 hover:bg-green-700 text-white'
                    }`}
                    onClick={() => toggleActive(doctor)}
                    disabled={togglingId === doctor.id}
                  >
                    {togglingId === doctor.id ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : doctor.isActive ? (
                      <>
                        <XCircle className="h-4 w-4" />
                        Disable
                      </>
                    ) : (
                      <>
                        <CheckCircle className="h-4 w-4" />
                        Enable
                      </>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
