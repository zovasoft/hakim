import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'
import { encrypt } from '@/lib/auth'
import { isRole } from '@/lib/roles'
import { cookies } from 'next/headers'

export async function POST(request: NextRequest) {
  try {
    const { username, password, referringDoctorId } = await request.json()

    if (!username || !password) {
      return NextResponse.json(
        { error: 'نام کاربری و رمز عبور الزامی است' },
        { status: 400 }
      )
    }

    // Username validation: 3-20 characters, alphanumeric and underscore
    const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/
    if (!usernameRegex.test(username)) {
      return NextResponse.json(
        { error: 'نام کاربری باید بین ۳ تا ۲۰ کاراکتر و شامل حروف، اعداد یا خط تیره باشد' },
        { status: 400 }
      )
    }

    // Password validation: minimum 8 characters
    if (password.length < 8) {
      return NextResponse.json(
        { error: 'رمز عبور باید حداقل ۸ کاراکتر باشد' },
        { status: 400 }
      )
    }

    const existingUser = await prisma.user.findUnique({
      where: { username },
    })

    if (existingUser) {
      return NextResponse.json(
        { error: 'این نام کاربری قبلاً انتخاب شده است' },
        { status: 400 }
      )
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = await prisma.user.create({
      data: {
        username,
        password: hashedPassword,
      },
    })

    await prisma.profile.create({
      data: {
        userId: user.id,
        role: 'PATIENT',
      },
    })

    // If referred by a doctor, create a Patient record linked to that doctor
    if (referringDoctorId && typeof referringDoctorId === 'string') {
      const doctorProfile = await prisma.profile.findUnique({
        where: { userId: referringDoctorId },
      })
      if (doctorProfile && isRole(doctorProfile.role, 'DOCTOR')) {
        const existingPatient = await prisma.patient.findUnique({
          where: { userId: user.id },
        })

        if (existingPatient) {
          // Link the doctor to the patient's existing record (multi-doctor support)
          await prisma.patientDoctor.upsert({
            where: { patientId_doctorId: { patientId: existingPatient.id, doctorId: referringDoctorId } },
            create: { patientId: existingPatient.id, doctorId: referringDoctorId },
            update: {},
          })
          if (!existingPatient.doctorId) {
            await prisma.patient.update({
              where: { id: existingPatient.id },
              data: { doctorId: referringDoctorId },
            })
          }
        } else {
          await prisma.patient.create({
            data: {
              userId: user.id,
              doctorId: referringDoctorId,
              doctors: {
                create: { doctorId: referringDoctorId },
              },
              fullName: username,
              nationalId: '',
            },
          })
        }
      }
    }

    const role = 'PATIENT'

    // Create session
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    const session = await encrypt({ userId: user.id, username: user.username, role, expires })

    // Save session in cookie
    const cookieStore = await cookies()
    cookieStore.set('session', session, { expires, httpOnly: true })

    return NextResponse.json({
      message: 'ثبت‌نام با موفقیت انجام شد',
      user: { id: user.id, username: user.username, role },
    })
  } catch (error: any) {
    console.error('Registration error:', error)
    return NextResponse.json(
      { error: 'خطایی در ثبت‌نام رخ داد' },
      { status: 500 }
    )
  }
}
