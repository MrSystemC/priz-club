import { check, identity, uid, atomic, dbAccess } from './db.mjs'
import { assertOrigin, readBytes } from './auth.mjs'
import { isStaff, DAY } from '../lib/prizes.mjs'
import { output, handleError } from './api.mjs'

const limit = 1024 * 1024
const bad = 'Добавьте обычную фотографию JPEG размером до 1600 × 1600 пикселей.'
const key = (id) => 'prizes/' + id + '.jpg'
export function jpeg(data) {
  const n = data.length
  check(n >= 100 && data[0] === 255 && data[1] === 216 && data[n - 2] === 255 && data[n - 1] === 217, bad)
  let start = 2,
    found = false
  const word = (i) => data[i] * 256 + data[i + 1]
  while (start < n - 6) {
    check(data[start] === 255, bad)
    const marker = data[start + 1],
      length = word(start + 2)
    check(length >= 2 && start + 2 + length < n, bad)
    if (marker === 218) {
      check(found, bad)
      return
    }
    // Reject EXIF/IPTC and comment segments. The UI always re-encodes before upload.
    check(![225, 237, 254].includes(marker), 'Уберите метаданные фотографии.')
    if ([192, 194].includes(marker)) {
      const h = word(start + 5),
        w = word(start + 7)
      check(!found && length >= 11 && w >= 16 && h >= 16 && w <= 1600 && h <= 1600, bad)
      found = true
    }
    start += length + 2
  }
  check(false, bad)
}
async function clean(db, bucket, now) {
  const stale = await db.all(
    'SELECT id FROM photos WHERE draw IS NULL AND created<? ORDER BY created LIMIT 4',
    now - 2 * DAY,
  )
  for (const f of stale) {
    const row = await db.one('DELETE FROM photos WHERE id=? AND draw IS NULL RETURNING id', f.id)
    if (row) await bucket.delete(key(row.id))
  }
}
async function upload(req, env, db, sso, p) {
  check(req.method === 'POST', 'Загрузите файл через форму.', 405)
  assertOrigin(req)
  check(p && !p.ban, 'Для загрузки нужен активный профиль.', 403)
  check(req.headers.get('Content-Type') === 'image/jpeg', bad, 415)
  const bytes = await readBytes(req, limit)
  jpeg(bytes)
  const id = uid()
  await clean(db, env.BUCKET, Date.now())
  await atomic(db, async (tx) => {
    const actor = await tx.player(p.id)
    check(actor.auth === sso.auth && !actor.ban, 'Профиль изменился.', 403)
    const sql = 'SELECT count(*) AS n FROM photos WHERE pid=? AND created>?'
    const n = await db.one(sql, p.id, tx.now - DAY)
    const max = p.kind === 'guest' ? 15 : 50
    check(n.n < max, 'Дневной лимит фотографий исчерпан.', 429)
    tx.guard('(' + sql + ')<?', p.id, tx.now - DAY, max)
    tx.add('INSERT INTO photos(id,pid,created,size) VALUES(?,?,?,?)', id, p.id, tx.now, bytes.byteLength)
  })
  try {
    await env.BUCKET.put(key(id), bytes, { httpMetadata: { contentType: 'image/jpeg' } })
  } catch (e) {
    await db.run('DELETE FROM photos WHERE id=? AND draw IS NULL', id)
    throw e
  }
  if (!(await db.one('SELECT id FROM photos WHERE id=? AND pid=?', id, p.id))) {
    await env.BUCKET.delete(key(id))
    check(false, 'Профиль изменился во время загрузки.', 409)
  }
  return output({ id })
}
export async function media(req, env) {
  try {
    const url = new URL(req.url),
      db = dbAccess(env.DB)
    const sso = await identity(req, env)
    const p = sso.auth ? await db.one('SELECT * FROM players WHERE auth=?', sso.auth) : null
    if (url.pathname === '/photo') return await upload(req, env, db, sso, p)
    const id = url.pathname.slice('/media/'.length)
    check(/^[0-9a-f]{24}$/.test(id) && ['GET', 'HEAD'].includes(req.method), 'Фото недоступно.', 404)
    const r = await db.one(
      'SELECT f.pid,f.draw,d.published,d.hidden,d.concealed FROM photos f LEFT JOIN draws d ON d.id=f.draw WHERE f.id=?',
      id,
    )
    const visible = r?.published && !r.concealed && (!r.hidden || url.searchParams.get('draw') === r.draw)
    check(r && (visible || r.pid === p?.id || isStaff(p)), 'Фото недоступно.', 404)
    const object = await env.BUCKET.get(key(id))
    check(object, 'Фото недоступно.', 404)
    return new Response(req.method === 'HEAD' ? null : object.body, {
      headers: {
        'Content-Type': 'image/jpeg',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (e) {
    return handleError(e)
  }
}
