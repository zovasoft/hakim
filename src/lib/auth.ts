import crypto from 'crypto'
import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

export const SESSION_MAX_AGE_SHORT = 24 * 60 * 60 // 24 hours in seconds
export const SESSION_MAX_AGE_LONG = 30 * 24 * 60 * 60 // 30 days in seconds

const globalForAuth = globalThis as unknown as {
  __hakimDevJwtSecret?: string
  __hakimJwtWarningLogged?: boolean
}

function getSecretKey(): Uint8Array {
  const envSecret = process.env.JWT_SECRET
  if (envSecret && envSecret.trim().length > 0) {
    return new TextEncoder().encode(envSecret)
  }

  if (process.env.NODE_ENV === 'production') {
    if (!globalForAuth.__hakimJwtWarningLogged) {
      console.warn(
        '[auth] JWT_SECRET is not set in production; deriving deterministic fallback secret from DATABASE_URL.'
      )
      globalForAuth.__hakimJwtWarningLogged = true
    }

    const seed = process.env.DATABASE_URL || 'hakim-default-fallback-seed'
    const fallbackSecret = crypto
      .createHash('sha256')
      .update(`hakim-jwt-fallback:${seed}`)
      .digest('hex')
    return new TextEncoder().encode(fallbackSecret)
  }

  if (!globalForAuth.__hakimDevJwtSecret) {
    globalForAuth.__hakimDevJwtSecret = crypto.randomBytes(32).toString('hex')
  }

  return new TextEncoder().encode(globalForAuth.__hakimDevJwtSecret)
}

export function getSessionDurationSeconds(rememberMe = false): number {
  return rememberMe ? SESSION_MAX_AGE_LONG : SESSION_MAX_AGE_SHORT
}

export function getSessionCookieOptions(rememberMe = false) {
  const maxAge = getSessionDurationSeconds(rememberMe)
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge,
  }
}

export async function encrypt(payload: Record<string, any>, rememberMe = false) {
  const expiresIn = rememberMe ? '30d' : '24h'
  return await new SignJWT({ ...payload, rememberMe })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getSecretKey())
}

export async function decrypt(input: string): Promise<any> {
  const { payload } = await jwtVerify(input, getSecretKey(), {
    algorithms: ['HS256'],
  })
  return payload
}

export async function getSession() {
  const cookieStore = await cookies()
  const session = cookieStore.get('session')?.value
  if (!session) return null
  try {
    return await decrypt(session)
  } catch {
    return null
  }
}

export async function updateSession(request: NextRequest) {
  const session = request.cookies.get('session')?.value
  if (!session) return

  try {
    const parsed = await decrypt(session)
    const rememberMe = Boolean(parsed.rememberMe)
    const maxAge = getSessionDurationSeconds(rememberMe)
    const expires = new Date(Date.now() + maxAge * 1000)

    const res = NextResponse.next()
    res.cookies.set('session', await encrypt(parsed, rememberMe), {
      ...getSessionCookieOptions(rememberMe),
      expires,
    })
    return res
  } catch {
    return
  }
}
