import { check, profile, uid, atomic } from './db.mjs'
import { hash } from '../lib/prizes.mjs'
export function assertOrigin(req) {
  const origin = req.headers.get('Origin')
  check(
    (!origin || origin === new URL(req.url).origin) &&
      req.headers.get('X-Priz') === '1' &&
      !['cross-site', 'same-site'].includes(req.headers.get('Sec-Fetch-Site')),
    'Недоступный источник запроса.',
    403,
  )
}
export async function readBytes(req, limit) {
  check(Number(req.headers.get('Content-Length') || 0) <= limit, 'Запрос слишком большой.', 413)
  const stream = req.body?.getReader()
  check(stream, 'Отсутствуют данные.')
  const bytes = new Uint8Array(limit)
  let length = 0
  for (;;) {
    const { value, done } = await stream.read()
    if (done) break
    check(length + value.length <= limit, 'Запрос слишком большой.', 413)
    bytes.set(value, length)
    length += value.length
  }
  return bytes.subarray(0, length)
}
export async function readBody(req) {
  check(req.method === 'POST', 'Для API используйте POST.', 405)
  assertOrigin(req)
  check(/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type') || ''), 'Нужны данные JSON.', 415)
  const data = await readBytes(req, 16384)
  let b
  try {
    b = JSON.parse(new TextDecoder().decode(data))
  } catch {
    check(false, 'Не удалось прочитать запрос.')
  }
  check(b && typeof b === 'object' && typeof b.op === 'string', 'Неизвестный формат.')
  return b
}
export async function account(db, auth, now) {
  if (!auth.auth) return null
  let player = await db.one('SELECT * FROM players WHERE auth=?', auth.auth)
  if (!player && auth.guest && auth.signed) {
    const old = await db.one("SELECT * FROM players WHERE auth=? AND kind='guest'", auth.guest)
    if (old) {
      try {
        await db.run(
          "UPDATE players SET kind='member',auth=?,rev=rev+1 WHERE id=? AND auth=? AND kind='guest'",
          auth.auth,
          old.id,
          auth.guest,
        )
      } catch (e) {
        if (!/players.auth/.test(e.message)) throw e
      }
      player = await db.one('SELECT * FROM players WHERE auth=?', auth.auth)
    }
  }
  if (!player) return null
  if ((auth.root && player.role !== 'owner') || (!auth.root && player.role === 'owner')) {
    const role = auth.root ? 'owner' : 'player'
    await db.run('UPDATE players SET role=?,rev=rev+1 WHERE id=? AND auth=?', role, player.id, auth.auth)
    player = await db.one('SELECT * FROM players WHERE auth=?', auth.auth)
  }
  if (!player) return null
  if (player && player.seen < now - 18000) {
    await db.run('UPDATE players SET seen=? WHERE id=? AND seen<?', now, player.id, now - 18000)
    player.seen = now
  }
  return player
}
export async function register(db, req, auth, b, now) {
  check(
    auth.auth,
    'Чтобы создать профиль, разрешите хранение данных или войдите через ChatGPT.',
    401,
    'signin',
  )
  const source = await hash(
    'player:' + Math.floor(now / 86400000) + ':' + (req.headers.get('CF-Connecting-IP') || auth.auth),
  )
  return atomic(db, async (tx) => {
    const cfg = await tx.config()
    check(auth.root || cfg.registrations, 'Создание профилей временно закрыто.', 403)
    const { name, slug, face } = profile(b)
    if (await db.one('SELECT id FROM players WHERE auth=?', auth.auth)) return { ok: true }
    if (!auth.signed) {
      const n = await db.one("SELECT count(*) AS n FROM players WHERE source=? AND kind='guest'", source)
      check(n.n < 25, 'Достигнут лимит гостевых профилей за день. Войдите через ChatGPT.', 429)
      tx.guard("(SELECT count(*) FROM players WHERE source=? AND kind='guest')<25", source)
    }
    const id = uid()
    tx.add(
      'INSERT INTO players(id,auth,kind,name,slug,face,role,created,seen,source) VALUES(?,?,?,?,?,?,?,?,?,?)',
      id,
      auth.auth,
      auth.signed ? 'member' : 'guest',
      name,
      slug,
      face,
      auth.root ? 'owner' : 'player',
      now,
      now,
      source,
    )
    if (auth.root) tx.log({ id }, 'owner', id, 'Вход владельца клуба')
    return { ok: true }
  })
}

// Only a guest may discard their own unprocessed drafts. Any financial record, staff
// action, reviewed listing or participation prevents deletion. Recheck inside the batch.
export async function forget(db, p, sso, b, bucket) {
  check(
    !sso.signed && p.kind === 'guest' && b.pid === p.id && b.confirm === true,
    'Подтвердите удаление собственного гостевого профиля.',
    403,
  )
  const deleted = await atomic(db, async (tx) => {
    const actor = await tx.player(p.id)
    check(
      !actor.ban &&
        actor.auth === sso.auth &&
        actor.kind === 'guest' &&
        actor.role === 'player' &&
        actor.coins === 0,
      'Доступно только для пустого гостевого профиля.',
      403,
    )
    const eligibility = `NOT EXISTS(SELECT 1 FROM ledger WHERE pid=?)
    AND NOT EXISTS(SELECT 1 FROM tickets WHERE pid=?)
    AND NOT EXISTS(SELECT 1 FROM reports WHERE pid=?)
    AND NOT EXISTS(SELECT 1 FROM requests WHERE pid=? AND (status<>'cancelled' OR paid>0))
    AND NOT EXISTS(SELECT 1 FROM draws WHERE owner=? AND (status<>'cancelled' OR published>0))
    AND NOT EXISTS(SELECT 1 FROM audit WHERE ref=? OR ref IN (SELECT id FROM draws WHERE owner=?))`
    const args = Array(7).fill(actor.id)
    const row = await db.one('SELECT (' + eligibility + ') AS allowed', ...args)
    check(
      row.allowed,
      'Удаление недоступно. Проверьте незакрытые заявки, билеты и историю операций. Профили с проверенными лотами или решениями сотрудников сохраняются.',
      409,
    )
    tx.guard(eligibility, ...args)
    tx.add('UPDATE photos SET draw=NULL,created=0,rev=rev+1 WHERE pid=?', actor.id)
    for (const table of ['requests', 'actions', 'notices'])
      tx.add('DELETE FROM ' + table + ' WHERE pid=?', actor.id)
    tx.add('DELETE FROM draws WHERE owner=?', actor.id)
    tx.add('DELETE FROM players WHERE id=?', actor.id)
    return actor.id
  })
  // If object storage is briefly unavailable the regular unattached-photo cleanup retries.
  if (bucket) {
    const files = await db.all('SELECT id FROM photos WHERE pid=?', deleted)
    try {
      for (const file of files) await bucket.delete('prizes/' + file.id + '.jpg')
      await db.run('DELETE FROM photos WHERE pid=?', deleted)
    } catch {
      console.error('Photo cleanup deferred')
    }
  }
  return { ok: true }
}
