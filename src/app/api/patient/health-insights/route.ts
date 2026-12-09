import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'
import { getPatientForUser } from '@/lib/patient-access'

const patchHealthSchema = z.object({
  age: z.number().int().min(1).max(120).nullable().optional(),
  gender: z.enum(['male', 'female']).optional(),
  underlyingDiseases: z.string().trim().max(500).nullable().optional(),
  currentMedications: z.string().trim().max(500).nullable().optional(),
  drugAllergies: z.string().trim().max(500).nullable().optional(),
  previousSurgeries: z.string().trim().max(500).nullable().optional(),
  lifestyleData: z
    .object({
      sleepHours: z.string().trim().max(30).optional(),
      activityLevel: z.string().trim().max(50).optional(),
      smokingStatus: z.string().trim().max(50).optional(),
      familyHistory: z.string().trim().max(500).optional(),
    })
    .optional(),
})

function parseLifestyle(raw: string | null | undefined) {
  const defaults = {
    sleepHours: '7',
    activityLevel: 'moderate',
    smokingStatus: 'none',
    familyHistory: '',
  }
  if (!raw) return defaults
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') {
      return {
        sleepHours: typeof parsed.sleepHours === 'string' ? parsed.sleepHours : defaults.sleepHours,
        activityLevel:
          typeof parsed.activityLevel === 'string' ? parsed.activityLevel : defaults.activityLevel,
        smokingStatus:
          typeof parsed.smokingStatus === 'string' ? parsed.smokingStatus : defaults.smokingStatus,
        familyHistory:
          typeof parsed.familyHistory === 'string' ? parsed.familyHistory : defaults.familyHistory,
      }
    }
  } catch {
    // ignore malformed JSON
  }
  return defaults
}

export async function GET() {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT'])
  if (authError) return authError

  const [profile, patient] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: session!.userId } }),
    getPatientForUser(session!.userId),
  ])

  const checkIns = patient
    ? await prisma.dailyCheckIn.findMany({
        where: { patientId: patient.id },
        orderBy: { createdAt: 'desc' },
        take: 30,
      })
    : []

  const lifestyle = parseLifestyle(patient?.lifestyleData)
  const age = profile?.age ?? 30
  const gender = profile?.gender ?? patient?.gender ?? 'female'
  const meds = profile?.currentMedications ?? patient?.currentMedications ?? ''
  const conditions = profile?.underlyingDiseases ?? patient?.medicalHistoryUnderlyingDiseases ?? ''

  // Preventive Lab & Checkup Suggestion Engine
  const suggestions: Array<{
    id: string
    title: string
    why: string
    preparation: string
    disclaimer: string
  }> = []

  if (age >= 35 || conditions.includes('دیابت') || lifestyle.familyHistory.includes('دیابت')) {
    suggestions.push({
      id: 'fbs-hba1c',
      title: 'آزمایش قند خون ناشتا (FBS) و هموگلوبین A1C',
      why: 'با توجه به سن یا سابقه ثبت‌شده، پایش دوره‌ای متابولیسم قند به پیشگیری زودهنگام کمک می‌کند.',
      preparation: '۸ تا ۱۲ ساعت ناشتایی پیش از خون‌گیری (نوشیدن آب ساده بلامانع است).',
      disclaimer: 'این پیشنهاد صرفاً جهت آگاهی‌بخشی است؛ انجام آزمایش باید با تایید پزشک معالج باشد.',
    })
  }

  if (age >= 35 || lifestyle.smokingStatus === 'smoker' || lifestyle.familyHistory.includes('قلب')) {
    suggestions.push({
      id: 'lipid-profile',
      title: 'پروفایل چربی خون (کلسترول، تری‌گلیسیرید، LDL/HDL)',
      why: 'برای ارزیابی سلامت قلب و عروق و پیشگیری از ریسک‌های متابولیک پیشنهاد می‌شود.',
      preparation: '۱۰ تا ۱۲ ساعت ناشتایی و پرهیز از غذای چرب در شب قبل.',
      disclaimer: 'این پیشنهاد صرفاً جهت آگاهی‌بخشی است؛ انجام آزمایش باید با تایید پزشک معالج باشد.',
    })
  }

  if (gender === 'female') {
    suggestions.push({
      id: 'cbc-ferritin-vitd',
      title: 'شمارش کامل خون (CBC)، فریتین و ویتامین D',
      why: 'پایش ذخایر آهن و ویتامین D در خانم‌ها از خستگی مزمن و کاهش تراکم استخوان پیشگیری می‌کند.',
      preparation: 'نیاز به ناشتایی سخت ندارد؛ ترجیحاً صبح انجام شود.',
      disclaimer: 'این پیشنهاد صرفاً جهت آگاهی‌بخشی است؛ انجام آزمایش باید با تایید پزشک معالج باشد.',
    })
  } else {
    suggestions.push({
      id: 'vitd-cbc',
      title: 'آزمایش کامل خون (CBC) و سطح ویتامین D',
      why: 'بررسی وضعیت عمومی سیستم ایمنی، هموگلوبین و سلامت استخوان‌ها.',
      preparation: 'بدون نیاز به ناشتایی؛ در صورت مصرف مکمل ویتامین D به آزمایشگاه اطلاع دهید.',
      disclaimer: 'این پیشنهاد صرفاً جهت آگاهی‌بخشی است؛ انجام آزمایش باید با تایید پزشک معالج باشد.',
    })
  }

  if (meds.trim().length > 0) {
    suggestions.push({
      id: 'liver-kidney',
      title: 'پایش عملکرد کبد و کلیه (ALT/AST, BUN, Creatinine)',
      why: 'با توجه به ثبت مصرف داروی منظم، پایش دوره‌ای کبد و کلیه ایمنی درمان را تضمین می‌کند.',
      preparation: 'مصرف آب کافی پیش از نمونه‌گیری؛ داروهای خود را طبق نظر پزشک ادامه دهید.',
      disclaimer: 'این پیشنهاد صرفاً جهت آگاهی‌بخشی است؛ انجام آزمایش باید با تایید پزشک معالج باشد.',
    })
  }

  // Trend & Pattern Watch
  const patterns: string[] = []
  const chronological = [...checkIns].reverse()
  const trendSeries = chronological.map((c) => ({
    dateLabel: new Date(c.createdAt).toLocaleDateString('fa-IR', {
      month: 'short',
      day: 'numeric',
    }),
    painScore: c.painScore ?? 0,
    temperature: c.temperature ?? null,
  }))

  if (checkIns.length >= 2) {
    const pains = checkIns.map((c) => c.painScore).filter((v): v is number => v != null)
    if (pains.length >= 2) {
      const avg = (pains.reduce((a, b) => a + b, 0) / pains.length).toFixed(1)
      patterns.push(`میانگین شدت درد در ${pains.length} ثبت اخیر برابر با ${avg} از ۱۰ بوده است.`)
    }
    const missedMeds = checkIns.filter((c) => !c.medicationsTaken).length
    if (missedMeds > 0) {
      patterns.push(
        `در ${missedMeds} روز مصرف دارو ناقص بوده است؛ پایبندی منظم به دارو به کاهش نوسان علائم کمک می‌کند.`,
      )
    } else {
      patterns.push('پایبندی به مصرف داروها در روزهای ثبت‌شده کامل (۱۰۰٪) بوده است.')
    }
  } else {
    patterns.push('با ثبت ۳ تا ۵ روز چک‌این متوالی، الگوهای پنهان درد، خواب و علائم اینجا تحلیل می‌شوند.')
  }

  const sleepNum = Number(lifestyle.sleepHours)
  if (Number.isFinite(sleepNum) && sleepNum < 6) {
    patterns.push('خواب کمتر از ۶ ساعت در شبانه‌روز می‌تواند آستانه تحمل درد و خستگی روزانه را تشدید کند.')
  }

  return NextResponse.json({
    healthProfile: {
      age: profile?.age ?? null,
      gender,
      underlyingDiseases: conditions,
      currentMedications: meds,
      drugAllergies: profile?.drugAllergies ?? patient?.drugAllergies ?? '',
      previousSurgeries: profile?.previousSurgeries ?? patient?.medicalHistoryPreviousSurgeries ?? '',
      lifestyleData: lifestyle,
    },
    suggestions,
    patterns,
    trendSeries,
  })
}

export async function PATCH(request: NextRequest) {
  const session = await getSession()
  const authError = await requireRole(session, ['PATIENT'])
  if (authError) return authError

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = patchHealthSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid health profile payload' }, { status: 400 })
  }

  const d = parsed.data

  await prisma.profile.update({
    where: { userId: session!.userId },
    data: {
      ...(d.age !== undefined ? { age: d.age } : {}),
      ...(d.gender !== undefined ? { gender: d.gender } : {}),
      ...(d.underlyingDiseases !== undefined ? { underlyingDiseases: d.underlyingDiseases } : {}),
      ...(d.currentMedications !== undefined ? { currentMedications: d.currentMedications } : {}),
      ...(d.drugAllergies !== undefined ? { drugAllergies: d.drugAllergies } : {}),
      ...(d.previousSurgeries !== undefined ? { previousSurgeries: d.previousSurgeries } : {}),
      ...(d.lifestyleData?.activityLevel ? { activityLevel: d.lifestyleData.activityLevel } : {}),
      ...(d.lifestyleData?.smokingStatus ? { smokingAlcohol: d.lifestyleData.smokingStatus } : {}),
    },
  })

  const patient = await getPatientForUser(session!.userId)
  if (patient) {
    await prisma.patient.update({
      where: { id: patient.id },
      data: {
        ...(d.gender !== undefined ? { gender: d.gender } : {}),
        ...(d.underlyingDiseases !== undefined
          ? { medicalHistoryUnderlyingDiseases: d.underlyingDiseases }
          : {}),
        ...(d.currentMedications !== undefined ? { currentMedications: d.currentMedications } : {}),
        ...(d.drugAllergies !== undefined ? { drugAllergies: d.drugAllergies } : {}),
        ...(d.previousSurgeries !== undefined
          ? { medicalHistoryPreviousSurgeries: d.previousSurgeries }
          : {}),
        ...(d.lifestyleData !== undefined
          ? { lifestyleData: JSON.stringify(d.lifestyleData) }
          : {}),
      },
    })
  }

  return NextResponse.json({ ok: true })
}
