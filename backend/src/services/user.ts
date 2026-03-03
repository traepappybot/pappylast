import { pool } from '../db'

export async function getOrCreateUser(telegramId: number, username?: string) {
  const existing = await pool.query('SELECT * FROM users WHERE telegram_id=$1', [telegramId])
  if (existing.rows[0]) {
    if (username && existing.rows[0].username !== username) {
      await pool.query('UPDATE users SET username=$1 WHERE telegram_id=$2', [username, telegramId])
    }
    return existing.rows[0]
  }
  const res = await pool.query(
    'INSERT INTO users(telegram_id, username) VALUES($1,$2) RETURNING *',
    [telegramId, username || null]
  )
  return res.rows[0]
}

export async function addPappy(userId: number, amount: number) {
  const u = await pool.query(
    'UPDATE users SET pappy = COALESCE(pappy,0) + $1 WHERE id=$2 RETURNING pappy, level',
    [amount, userId]
  )
  const pappy = Number(u.rows[0].pappy)
  const oldLevel = Number(u.rows[0].level)
  const newLevel = Math.floor(pappy)
  if (newLevel !== oldLevel) {
    await pool.query('UPDATE users SET level=$1 WHERE id=$2', [newLevel, userId])
    if (newLevel > 0 && newLevel % 10 === 0) {
      await pool.query('UPDATE users SET pappy = COALESCE(pappy,0) + 0.5 WHERE id=$1', [userId])
    }
  }
}

export async function saveInviteLink(userId: number, link: string) {
  await pool.query('UPDATE users SET invite_link=$1 WHERE id=$2', [link, userId])
}

export async function findByInviteLink(link: string) {
  const res = await pool.query('SELECT * FROM users WHERE invite_link=$1', [link])
  return res.rows[0]
}

export async function stats(userId: number) {
  const u = await pool.query('SELECT pappy, level FROM users WHERE id=$1', [userId])
  return u.rows[0]
}

export async function leaderboard(limit = 20) {
  const res = await pool.query(
    'SELECT username, pappy, level FROM users ORDER BY pappy DESC, level DESC NULLS LAST LIMIT $1',
    [limit]
  )
  return res.rows
}
