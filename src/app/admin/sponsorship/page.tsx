'use client'

import { useState, useEffect, useCallback } from 'react'
import { useUser } from '@/context/user-context'
import { useRouter } from 'next/navigation'
import {
  Users,
  UserCog,
  Activity,
  LogOut,
  ShieldCheck,
  Star,
  RefreshCw,
  Save,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'

interface DoctorProfile {
  id: string
  userId: string
  firstName: string | null
  lastName: string | null
  specialization: string | null
  isActive: boolean
  isSponsored: boolean
  sponsorPriority: number
  sponsorExpiresAt: string | null
  user: { username: string }
}

interface EditState {
  isSponsored: boolean
  sponsorPriority: number
  sponsorExpiresAt: string
}

export default function SponsorshipPage() {
  const { user, profile, logout, authLoading } = useUser()
  const router = useRouter()
  const [doctors, setDoctors] = useState<DoctorProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [editStates, setEditStates] = useState<Record<string, EditState>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)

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
        const data: DoctorProfile[] = await res.json()
        setDoctors(data)
        // Initialise edit state from current DB values
        const initial: Record<string, EditState> = {}
        for (const doc of data) {
          initial[doc.id] = {
            isSponsored: doc.isSponsored,
            sponsorPriority: doc.sponsorPriority,
            sponsorExpiresAt: doc.sponsorExpiresAt
              ? new Date(doc.sponsorExpiresAt).toISOString().split('T')[0]
              : '',
          }
        }
        setEditStates(initial)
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

  const handleSave = async (doctorId: string) => {
    const state = editStates[doctorId]
    if (!state) return
    setSavingId(doctorId)
    try {
      const res = await fetch(`/api/admin/sponsorship/${doctorId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isSponsored: state.isSponsored,
          sponsorPriority: state.sponsorPriority,
          sponsorExpiresAt: state.sponsorExpiresAt || null,
        }),
      })
      if (res.ok) {
        const updated = await res.json()
        setDoctors((prev) =>
          prev.map((d) =>
            d.id === doctorId
              ? {
                  ...d,
                  isSponsored: updated.isSponsored,
                  sponsorPriority: updated.sponsorPriority,
                  sponsorExpiresAt: updated.sponsorExpiresAt,
                }
              : d,
          ),
        )
        setSavedId(doctorId)
        setTimeout(() => setSavedId(null), 2000)
      }
    } catch (err) {
      console.error('Failed to save sponsorship:', err)
    } finally {
      setSavingId(null)
    }
  }

  const updateEdit = (doctorId: string, patch: Partial<EditState>) => {
    setEditStates((prev) => ({
      ...prev,
      [doctorId]: { ...prev[doctorId], ...patch },
    }))
  }

  const isExpired = (expiresAt: string | null) => {
    if (!expiresAt) return false
    return new Date(expiresAt) < new Date()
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
              className="w-full justify-start gap-3 h-12 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-purple-600 dark:hover:text-purple-400 transition-all"
              onClick={() => router.push('/admin/doctors')}
            >
              <UserCog className="h-5 w-5" />
              <span className="hidden md:inline">Doctors</span>
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start gap-3 h-12 rounded-xl font-semibold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/20"
              onClick={() => router.push('/admin/sponsorship')}
            >
              <Star className="h-5 w-5" />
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
              <h1 className="text-3xl font-black text-slate-900 dark:text-white">
                Sponsorship Management
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1">
                Control which doctors appear as sponsored in triage and search results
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
                  className="h-32 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : doctors.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-slate-400">
              <Users className="h-16 w-16 mb-4 opacity-30" />
              <p className="text-lg font-medium">No doctors found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {doctors.map((doctor) => {
                const edit = editStates[doctor.id]
                if (!edit) return null
                const activeSponsorship =
                  doctor.isSponsored && !isExpired(doctor.sponsorExpiresAt)
                return (
                  <div
                    key={doctor.id}
                    className="p-6 rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 space-y-5"
                  >
                    {/* Doctor header */}
                    <div className="flex items-center gap-4">
                      <div className="h-12 w-12 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 flex items-center justify-center font-bold text-lg shrink-0">
                        {doctor.lastName?.[0]?.toUpperCase() ?? 'D'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-bold text-slate-900 dark:text-white">
                            Dr. {doctor.firstName} {doctor.lastName}
                          </p>
                          {activeSponsorship && (
                            <Badge className="bg-amber-100 text-amber-700 border-none text-xs">
                              Sponsored
                            </Badge>
                          )}
                          {doctor.isSponsored && isExpired(doctor.sponsorExpiresAt) && (
                            <Badge className="bg-slate-100 text-slate-500 border-none text-xs">
                              Expired
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                          {doctor.specialization ?? 'No specialization'} · @{doctor.user.username}
                        </p>
                      </div>
                    </div>

                    {/* Sponsorship controls */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                      {/* Toggle */}
                      <div className="flex flex-col gap-2">
                        <Label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                          Sponsored
                        </Label>
                        <div className="flex items-center gap-3 h-10">
                          <Switch
                            checked={edit.isSponsored}
                            onCheckedChange={(checked) =>
                              updateEdit(doctor.id, { isSponsored: checked })
                            }
                          />
                          <span className="text-sm text-slate-500">
                            {edit.isSponsored ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                      </div>

                      {/* Priority */}
                      <div className="flex flex-col gap-2">
                        <Label
                          htmlFor={`priority-${doctor.id}`}
                          className="text-sm font-medium text-slate-700 dark:text-slate-300"
                        >
                          Priority
                        </Label>
                        <Input
                          id={`priority-${doctor.id}`}
                          type="number"
                          min={0}
                          value={edit.sponsorPriority}
                          onChange={(e) =>
                            updateEdit(doctor.id, {
                              sponsorPriority: parseInt(e.target.value, 10) || 0,
                            })
                          }
                          className="rounded-xl h-10"
                          placeholder="0"
                        />
                      </div>

                      {/* Expiry date */}
                      <div className="flex flex-col gap-2">
                        <Label
                          htmlFor={`expires-${doctor.id}`}
                          className="text-sm font-medium text-slate-700 dark:text-slate-300"
                        >
                          Expires At
                        </Label>
                        <Input
                          id={`expires-${doctor.id}`}
                          type="date"
                          value={edit.sponsorExpiresAt}
                          onChange={(e) =>
                            updateEdit(doctor.id, { sponsorExpiresAt: e.target.value })
                          }
                          className="rounded-xl h-10"
                        />
                      </div>
                    </div>

                    {/* Save button */}
                    <div className="flex justify-end">
                      <Button
                        className={`rounded-xl gap-2 min-w-28 ${
                          savedId === doctor.id
                            ? 'bg-green-600 hover:bg-green-700 text-white'
                            : 'bg-purple-600 hover:bg-purple-700 text-white'
                        }`}
                        onClick={() => handleSave(doctor.id)}
                        disabled={savingId === doctor.id}
                      >
                        {savingId === doctor.id ? (
                          <RefreshCw className="h-4 w-4 animate-spin" />
                        ) : savedId === doctor.id ? (
                          'Saved!'
                        ) : (
                          <>
                            <Save className="h-4 w-4" />
                            Save
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
