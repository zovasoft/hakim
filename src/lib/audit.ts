import prisma from '@/lib/prisma'

export type AuditAction =
  | 'TASK_TOGGLED'
  | 'SURGERY_GUIDE_CREATED'
  | 'SURGERY_GUIDE_UPDATED'
  | 'DIET_PLAN_CREATED'

/**
 * Records an entry in the AuditLog table for sensitive medical-plan changes.
 * Details are serialized to a JSON string. Failures are swallowed so audit
 * logging never breaks the primary action.
 */
export async function logAudit(input: {
  action: AuditAction
  performedBy: string
  patientId?: string | null
  details?: unknown
}) {
  try {
    await prisma.auditLog.create({
      data: {
        action: input.action,
        performedBy: input.performedBy,
        patientId: input.patientId ?? null,
        details: input.details === undefined ? undefined : JSON.stringify(input.details),
      },
    })
  } catch (err) {
    console.error('[audit] failed to write log:', err)
  }
}
