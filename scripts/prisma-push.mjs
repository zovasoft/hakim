import path from 'node:path'
import { execSync } from 'node:child_process'

const raw = process.env.DATABASE_URL?.trim()
const env = { ...process.env }

if (!raw || raw.startsWith('file:./src/prisma/')) {
  const fileName = raw ? raw.slice('file:./src/prisma/'.length) || 'dev.db' : 'dev.db'
  env.DATABASE_URL = `file:${path.resolve(process.cwd(), 'src/prisma', fileName)}`
} else if (raw === 'file:./dev.db') {
  env.DATABASE_URL = `file:${path.resolve(process.cwd(), 'src/prisma/dev.db')}`
}

execSync('npx prisma db push --schema=src/prisma/schema.prisma --accept-data-loss', {
  stdio: 'inherit',
  env,
})
