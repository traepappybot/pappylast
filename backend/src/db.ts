import { Pool } from 'pg'
import dotenv from 'dotenv'

dotenv.config()

const url = process.env.DATABASE_URL || ''

export const pool = new Pool({
  connectionString: url,
  ssl: url.includes('railway') ? { rejectUnauthorized: false } : undefined
})
