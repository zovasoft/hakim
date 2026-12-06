import prisma from '@/lib/prisma'
import type { Prisma } from '@prisma/client'

/**
 * Returns true if the given doctor (by User id) manages this patient —
 * either as the primary/creator doctor or via a junction link (PatientDoctor).
 */
export async function isPatientDoctor(patientId: string, doctorUserId: string): Promise<boolean> {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: {
      doctorId: true,
      doctors: { where: { doctorId: doctorUserId }, select: { doctorId: true } },
    },
  })
  if (!patient) return false
  return patient.doctorId === doctorUserId || patient.doctors.length > 0
}

/**
 * Prisma `where` fragment matching patients managed by a doctor (primary or linked).
 */
export function patientManagedBy(doctorUserId: string): Prisma.PatientWhereInput {
  return {
    OR: [
      { doctorId: doctorUserId },
      { doctors: { some: { doctorId: doctorUserId } } },
    ],
  }
}

/**
 * Returns the Patient record owned by the given user account (from the session),
 * or null when the user is not (yet) linked to a patient record.
 */
export async function getPatientForUser(userId: string) {
  return prisma.patient.findUnique({ where: { userId } })
}
