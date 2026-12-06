import prisma from '@/lib/prisma'

export type NotificationType =
  | 'SURGERY_GUIDE'
  | 'DIET_PLAN'
  | 'LAB_REVIEW'
  | 'REMINDER'
  | 'GENERAL'

/**
 * Creates a Notification row for a user (typically the patient when a doctor
 * takes an action on their record, or a self-reminder).
 */
export async function createNotification(input: {
  userId: string
  title: string
  message: string
  type?: NotificationType
}) {
  return prisma.notification.create({
    data: {
      userId: input.userId,
      title: input.title,
      message: input.message,
      type: input.type ?? 'GENERAL',
    },
  })
}
