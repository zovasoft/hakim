import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { requireRole } from '@/lib/rbac'

// GET /api/notifications?limit=20 — the session user's notifications, newest first
export async function GET(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '20', 10) || 20, 100)

  const [notifications, unreadCount, total] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }),
    prisma.notification.count({ where: { userId: session.userId, read: false } }),
    prisma.notification.count({ where: { userId: session.userId } }),
  ])

  return NextResponse.json({ notifications, unreadCount, total })
}

// PATCH /api/notifications — mark all notifications as read for the session user
export async function PATCH() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { count } = await prisma.notification.updateMany({
    where: { userId: session.userId, read: false },
    data: { read: true },
  })

  return NextResponse.json({ ok: true, updated: count })
}

// POST /api/notifications — create a self-reminder (e.g. medication/lab reminder)
// Body: { title, message }
export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  if (!body || typeof body.title !== 'string' || !body.title.trim()) {
    return NextResponse.json({ error: 'title is required' }, { status: 400 })
  }

  const notification = await prisma.notification.create({
    data: {
      userId: session.userId,
      title: body.title.trim(),
      message: typeof body.message === 'string' ? body.message.trim() : '',
      type: 'REMINDER',
    },
  })

  return NextResponse.json(notification, { status: 201 })
}
