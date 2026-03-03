import dotenv from 'dotenv'
import { Telegraf, Markup } from 'telegraf'
import { pool } from './db'
import { getOrCreateUser, saveInviteLink, findByInviteLink, stats, leaderboard } from './services/user'
import { recordMessageAndReward } from './services/activity'
import { readFile } from 'fs/promises'
import path from 'path'

dotenv.config()

const token = process.env.BOT_TOKEN || ''
const adminId = Number(process.env.ADMIN_ID || '0')
const targetChatId = process.env.TARGET_CHAT_ID ? BigInt(process.env.TARGET_CHAT_ID) : BigInt(0)

if (!token) {
  throw new Error('BOT_TOKEN is required')
}

const bot = new Telegraf(token)

async function runSchema() {
  try {
    const sql = await readFile(path.join(process.cwd(), 'schema.sql'), 'utf-8')
    await pool.query(sql)
  } catch {}
}
void runSchema()

bot.start(async (ctx) => {
  const u = await getOrCreateUser(ctx.from!.id, ctx.from!.username)
  let link = (u.invite_link as string | null) || null
  if (!link && targetChatId) {
    const created = await bot.telegram.createChatInviteLink(Number(targetChatId), {
      creates_join_request: false,
      name: `u_${u.id}`
    })
    link = created.invite_link
    await saveInviteLink(u.id, link)
  }
  const s = await stats(u.id)
  const kb = link ? Markup.inlineKeyboard([[Markup.button.url('Моя ссылка', link)]]) : undefined
  await ctx.reply(`Привет. Баланс: ${Number(s.pappy || 0).toFixed(2)} PAPPY, уровень: ${Number(s.level || 0)}`, kb as any)
})

bot.help(async (ctx) => {
  await ctx.reply('/start — приветствие\n/ping — проверка\n/admin <msg> — администратору\n/link — пригласительная ссылка\n/stats — баланс и уровень\n/top — топ‑20')
})

bot.command('ping', async (ctx) => {
  await ctx.reply('pong')
})

bot.command('admin', async (ctx) => {
  const text = ctx.message?.text?.replace(/^\/admin\s*/i, '')?.trim()
  if (!text) return void ctx.reply('Введите текст: /admin ваш_текст')
  if (adminId > 0) {
    await bot.telegram.sendMessage(adminId, `Сообщение от @${ctx.from?.username || ctx.from?.id}: ${text}`)
    await ctx.reply('Отправлено администратору')
  } else {
    await ctx.reply('ADMIN_ID не задан')
  }
})

bot.command('link', async (ctx) => {
  const u = await getOrCreateUser(ctx.from!.id, ctx.from!.username)
  let link = (u.invite_link as string | null) || null
  if (!link && targetChatId) {
    const created = await bot.telegram.createChatInviteLink(Number(targetChatId), {
      creates_join_request: false,
      name: `u_${u.id}`
    })
    link = created.invite_link
    await saveInviteLink(u.id, link)
  }
  if (link) {
    await ctx.reply('Ваша пригласительная ссылка:', Markup.inlineKeyboard([[Markup.button.url('Открыть', link)]]))
  } else {
    await ctx.reply('TARGET_CHAT_ID не задан или у бота нет прав создавать ссылки')
  }
})

bot.command('stats', async (ctx) => {
  const u = await getOrCreateUser(ctx.from!.id, ctx.from!.username)
  const s = await stats(u.id)
  await ctx.reply(`Баланс: ${Number(s.pappy || 0).toFixed(2)} PAPPY\nУровень: ${Number(s.level || 0)}`)
})

bot.command('top', async (ctx) => {
  const rows = await leaderboard(20)
  const text = rows
    .map((r, i) => `${i + 1}. ${r.username || 'без ник'} — ${Number(r.pappy || 0).toFixed(2)} PAPPY, lvl ${Number(r.level || 0)}`)
    .join('\n')
  await ctx.reply(text || 'Пока пусто')
})

bot.on('chat_member', async (ctx) => {
  const update: any = ctx.update
  const chatId = update.chat_member.chat.id as number
  if (BigInt(chatId) !== targetChatId) return
  const newMember = update.chat_member.new_chat_member
  if (!newMember || newMember.user.is_bot) return
  const inviteLink = update.chat_member?.invite_link?.invite_link as string | undefined
  const invitee = await getOrCreateUser(newMember.user.id, newMember.user.username)
  if (inviteLink) {
    const inviter = await findByInviteLink(inviteLink)
    if (inviter && inviter.id !== invitee.id) {
      await pool.query('UPDATE users SET inviter_id=$1 WHERE id=$2 AND inviter_id IS NULL', [inviter.id, invitee.id])
      await pool.query('INSERT INTO referrals(inviter_id, invitee_id) VALUES($1, $2) ON CONFLICT DO NOTHING', [inviter.id, invitee.id])
      await pool.query('UPDATE users SET pappy = COALESCE(pappy,0) + 1 WHERE id=$1', [inviter.id])
    }
  }
})

bot.on('message', async (ctx) => {
  const m = ctx.message as any
  const chatId = m.chat?.id as number
  if (BigInt(chatId) !== targetChatId) return
  if (!m.text) return
  const u = await getOrCreateUser(ctx.from!.id, ctx.from!.username)
  const inviterRes = await pool.query('SELECT inviter_id FROM users WHERE id=$1', [u.id])
  const inviterId = inviterRes.rows[0]?.inviter_id ? Number(inviterRes.rows[0].inviter_id) : undefined
  await recordMessageAndReward(u.id, inviterId)
})

bot.launch()

process.once('SIGINT', () => bot.stop('SIGINT'))
process.once('SIGTERM', () => bot.stop('SIGTERM'))
