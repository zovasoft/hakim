'use client'

import React, { createContext, useContext, useState, useEffect } from 'react'
import type { Language } from '@/lib/i18n'
import type { Role } from '@/lib/roles'
import { apiFetch, clearAuthToken } from '@/lib/api'

export interface AuthUser {
  id: string
  username: string
  role?: Role
  firstName?: string | null
  lastName?: string | null
  onboardingCompleted?: boolean
}

export interface UserProfile {
  id?: string
  userId?: string
  firstName: string
  lastName: string
  email?: string
  phone: string
  age: number
  location: string
  language: Language
  role: Role
  communicationTone?: 'FORMAL' | 'FRIENDLY'
  referralSource?: string
  clinicalFocus?: string
  primaryGoal?: string
  reportingPreference?: string
  onboardingCompleted?: boolean
  specialization?: string
  level?: 'specialist' | 'subspecialist' | 'general'
  department?: string
  gender?: string
  weight?: string
  height?: string
  bloodType?: string
  underlyingDiseases?: string
  drugAllergies?: string
  foodAllergies?: string
  currentMedications?: string
  previousSurgeries?: string
  smokingAlcohol?: string
  activityLevel?: string
  createdAt: Date
}

interface UserContextType {
  user: AuthUser | null
  profile: UserProfile | null
  isOnboarded: boolean
  onboardingCompleted: boolean
  isMedicalComplete: boolean
  language: Language
  isLoading: boolean
  authLoading: boolean
  setProfile: (profile: UserProfile) => Promise<void>
  setLanguage: (lang: Language) => void
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>
  refreshUser: () => Promise<void>
  logout: () => Promise<void>
}

const UserContext = createContext<UserContextType | undefined>(undefined)

function applyDocumentDirection(lang: Language) {
  if (typeof document === 'undefined') return
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' || lang === 'fa' ? 'rtl' : 'ltr'
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null)
  const [profile, setProfileState] = useState<UserProfile | null>(null)
  const [language, setLanguageState] = useState<Language>('fa')
  const [isLoading, setIsLoading] = useState(true)
  const [authLoading, setAuthLoading] = useState(true)

  const refreshUser = async () => {
    setAuthLoading(true)
    try {
      const response = await apiFetch('/api/auth/me')
      const data = await response.json()
      if (data.user) {
        setUserState(data.user)
        const profileRes = await apiFetch('/api/profile')
        if (profileRes.ok) {
          const profileData = await profileRes.json()
          if (profileData && (profileData.id || profileData.userId || profileData.firstName)) {
            setProfileState(profileData as UserProfile)
            const savedLanguage = localStorage.getItem('language') as Language | null
            if (!savedLanguage && profileData.language) {
              const profileLang = profileData.language as Language
              setLanguageState(profileLang)
              applyDocumentDirection(profileLang)
            }
          } else {
            setProfileState(null)
          }
        }
      } else {
        clearAuthToken()
        setUserState(null)
        setProfileState(null)
      }
    } catch (error) {
      console.error('Failed to fetch user:', error)
      setUserState(null)
    } finally {
      setAuthLoading(false)
    }
  }

  useEffect(() => {
    const init = async () => {
      const savedLanguage = (localStorage.getItem('language') as Language | null) || 'fa'
      setLanguageState(savedLanguage)
      applyDocumentDirection(savedLanguage)
      await refreshUser()
      setIsLoading(false)
    }
    init()
  }, [])

  const setProfile = async (newProfile: UserProfile) => {
    setProfileState(newProfile)
    try {
      const res = await apiFetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProfile),
      })
      if (res.ok) {
        const saved = await res.json()
        setProfileState(saved as UserProfile)
        setUserState((prev) =>
          prev
            ? {
                ...prev,
                role: saved.role ?? prev.role,
                firstName: saved.firstName ?? prev.firstName,
                lastName: saved.lastName ?? prev.lastName,
                onboardingCompleted:
                  typeof saved.onboardingCompleted === 'boolean'
                    ? saved.onboardingCompleted
                    : prev.onboardingCompleted,
              }
            : prev
        )
      }
    } catch (error) {
      console.error('Failed to save profile:', error)
    }
  }

  const setLanguage = (lang: Language) => {
    setLanguageState(lang)
    localStorage.setItem('language', lang)
    applyDocumentDirection(lang)
  }

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (profile) {
      const updated = { ...profile, ...updates }
      await setProfile(updated)
    }
  }

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' })
    } catch (error) {
      console.error('Logout failed:', error)
    } finally {
      clearAuthToken()
      setUserState(null)
      setProfileState(null)
    }
  }

  const onboardingCompleted = Boolean(
    profile?.onboardingCompleted ?? user?.onboardingCompleted ?? false
  )
  const hasBloodType = !!profile?.bloodType
  const isMedicalComplete = !!(
    profile &&
    profile.gender &&
    profile.weight &&
    profile.height &&
    hasBloodType
  )

  return (
    <UserContext.Provider
      value={{
        user,
        profile,
        isOnboarded: onboardingCompleted,
        onboardingCompleted,
        isMedicalComplete,
        language,
        isLoading,
        authLoading,
        setProfile,
        setLanguage,
        updateProfile,
        refreshUser,
        logout,
      }}
    >
      {children}
    </UserContext.Provider>
  )
}

export function useUser() {
  const context = useContext(UserContext)
  if (!context) {
    throw new Error('useUser must be used within UserProvider')
  }
  return context
}
