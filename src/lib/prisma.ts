import path from 'path'
import { PrismaClient } from '@prisma/client'

function resolveDatabaseUrl(): string {
  const raw = process.env.DATABASE_URL?.trim()
  if (!raw) {
    return `file:${path.resolve(process.cwd(), 'src/prisma/dev.db')}`
  }
  if (raw.startsWith('file:./src/prisma/')) {
    const fileName = raw.slice('file:./src/prisma/'.length) || 'dev.db'
    return `file:${path.resolve(process.cwd(), 'src/prisma', fileName)}`
  }
  if (raw === 'file:./dev.db') {
    return `file:${path.resolve(process.cwd(), 'src/prisma/dev.db')}`
  }
  return raw
}

const prismaClientSingleton = () => {
  return new PrismaClient({
    datasources: {
      db: {
        url: resolveDatabaseUrl(),
      },
    },
  })
}

declare global {
  var prisma: undefined | ReturnType<typeof prismaClientSingleton>
}

const prisma = globalThis.prisma ?? prismaClientSingleton()

export default prisma

if (process.env.NODE_ENV !== 'production') globalThis.prisma = prisma
