import { normalizeRole } from './roles'

export function getPostAuthRedirectPath(
  user?: {
    role?: string | null
    onboardingCompleted?: boolean | null
  } | null
): string {
  if (!user) return '/login'
  if (!user.onboardingCompleted) return '/onboarding'

  const role = normalizeRole(user.role)
  if (role === 'DOCTOR') return '/doctor'
  if (role === 'ADMIN') return '/admin'
  return '/patient'
}
