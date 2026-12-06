/**
 * Shared, single source of truth for user roles.
 * All roles are stored and compared in UPPERCASE: PATIENT | DOCTOR | ADMIN.
 * This module has no server-only imports so it is safe for both client and server.
 */

export const ROLES = ['PATIENT', 'DOCTOR', 'ADMIN'] as const

export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  PATIENT: 'بیمار',
  DOCTOR: 'پزشک',
  ADMIN: 'مدیر',
}

/**
 * Normalizes any role string to its canonical UPPERCASE value.
 * Returns null for unknown/empty values.
 */
export function normalizeRole(role?: string | null): Role | null {
  if (!role) return null
  const normalized = role.toUpperCase()
  return ROLES.includes(normalized as Role) ? (normalized as Role) : null
}

/**
 * Case-insensitive role equality check.
 */
export function isRole(role: string | null | undefined, expected: Role): boolean {
  return normalizeRole(role) === expected
}
