import { pool } from '../db'
import { addPappy } from './user'

export async function recordMessageAndReward(userId: number, inviterId?: number) {
  const now = new Date()
  const u = await pool.query('SELECT last_message_at FROM users WHERE id=$1', [userId])
  const last = u.rows[0]?.last_message_at ? new Date(u.rows[0].last_message_at) : undefined
  if (last && now.getTime() - last.getTime() < 10000) return
  await pool.query('UPDATE users SET last_message_at=NOW() WHERE id=$1', [userId])
  await pool.query('INSERT INTO activities(user_id) VALUES($1)', [userId])
  if (inviterId) {
    const c = await pool.query('SELECT COUNT(*)::int AS cnt FROM activities WHERE user_id=$1', [userId])
    const cnt = Number(c.rows[0].cnt)
    if (cnt % 5 === 0) {
      await addPappy(inviterId, 0.03)
    }
  }
}
