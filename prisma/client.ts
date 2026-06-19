import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import fs from 'fs'
import path from 'path'

// Robust fallback parsing for DATABASE_URL in case it's evaluated early by Next.js bundler
let databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  try {
    const envPath = path.resolve(process.cwd(), '.env')
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf-8')
      const match = envContent.match(/^DATABASE_URL\s*=\s*["']?([^"\n\r#]+)["']?/m)
      if (match) {
        databaseUrl = match[1].trim()
      }
    }
  } catch (err) {
    console.error('Failed to parse .env file in client.ts:', err)
  }
}

if (!databaseUrl) {
  throw new Error('DATABASE_URL is not set in environment or .env file.')
}

const prismaClientSingleton = () => {
  const pool = new Pool({ connectionString: databaseUrl })
  const adapter = new PrismaPg(pool)
  return new PrismaClient({ adapter })
}

declare global {
  var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>
}

const prisma = globalThis.prismaGlobal ?? prismaClientSingleton()

export default prisma

if (process.env.NODE_ENV !== 'production') globalThis.prismaGlobal = prisma