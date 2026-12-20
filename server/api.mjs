import { check, Failure, identity, dbAccess, atomic, profile, byId } from './db.mjs'
import { hash } from '../lib/prizes.mjs'
import { account, register, readBody, forget } from './auth.mjs'
import { sync, inspect } from './queries.mjs'
import { actOnDraw, validNames, settleDue } from './draws.mjs'
import { funds, management, finance, govern } from './admin.mjs'

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
}
export const output = (value, status = 200) => new Response(JSON.stringify(value), { headers, status })
export function handleError(e) {
  if (e instanceof Failure) return output({ message: e.message, code: e.code }, e.status)
  // Do not put request bodies, login identifiers, private messages or SQL values in logs.
  console.error('PrizClub service error', e?.name || 'Unknown')
  return output(
    { message: 'Не получилось обработать запрос. Обновите данные и повторите.', code: 'server' },
    500,
  )
}
async function action(tx, actor, b) {
  if (b.op === 'profile') {
    tx.change(actor, profile(b))
    return { ok: true }
  }
  if (validNames.includes(b.op)) return actOnDraw(tx, actor, b)
  if (funds.includes(b.op)) return finance(tx, actor, b)
  if (management.includes(b.op)) return govern(tx, actor, b)
  check(false, 'Неизвестная операция.', 404)
}
async function execute(req, env) {
  const b = await readBody(req),
    now = Date.now(),
    db = dbAccess(env.DB)
  for (const k of ['page', 'tab', 'category', 'sort', 'status', 'delivery', 'search']) {
    if (b[k] !== undefined)
      check(typeof b[k] === 'string' && b[k].length <= 100, 'Проверьте параметры запроса.')
  }
  const sso = await identity(req, env)
  if (b.op === 'register') return register(db, req, sso, b, now)
  if (b.op === 'sync') await settleDue(db, now, b.page === 'draw' ? b.id : undefined)
  else if (validNames.includes(b.op) && b.id) await settleDue(db, now, b.id)
  const p = await account(db, sso, now)
  if (b.op === 'sync') return sync(db, p, sso, b, now)
  check(p, 'Для этого действия нужен профиль.', 401, 'signin')
  if (b.op === 'seen') {
    await db.run(
      'UPDATE notices SET seen=1 WHERE pid=? AND seen=0 AND created<=?',
      p.id,
      Math.min(now, Number.isSafeInteger(b.before) ? b.before : now),
    )
    return { ok: true }
  }
  check(!p.ban, 'Доступ ограничен. ' + p.ban, 403, 'blocked')
  if (b.op === 'inspect') return inspect(db, p, b)
  check(
    typeof b.requestId === 'string' && /^[a-f0-9]{32}$/.test(b.requestId),
    'Укажите уникальный номер операции.',
  )
  if (b.op === 'forget') return forget(db, p, sso, b, env.BUCKET)
  const id = p.id + '.' + b.requestId
  const tag = await hash(JSON.stringify(b))
  return atomic(db, async (tx) => {
    const user = await tx.player(p.id)
    check(user.auth === sso.auth && !user.ban, 'Профиль изменился. Войдите заново.', 403)
    const prev = await db.one('SELECT result FROM actions WHERE id=?', byId(id))
    if (prev) {
      const record = JSON.parse(prev.result)
      check(record.tag === tag, 'Номер операции уже использован для другого запроса.', 409, 'conflict')
      return record.result
    }
    const result = await action(tx, user, b)
    tx.add(
      'INSERT INTO actions(id,pid,created,result) VALUES(?,?,?,?)',
      id,
      p.id,
      tx.now,
      JSON.stringify({ tag, result }),
    )
    return result
  })
}
export async function api(req, env) {
  try {
    return output(await execute(req, env))
  } catch (e) {
    return handleError(e)
  }
}
