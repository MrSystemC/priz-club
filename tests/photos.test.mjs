import { test } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { platform, listing } from './fixture.mjs'
import { site } from '../server/site.mjs'
import { jpeg } from '../server/photos.mjs'
import { DAY } from '../lib/prizes.mjs'
const jpg = () =>
  sharp({ create: { width: 720, height: 540, channels: 3, background: '#d9c638' } })
    .jpeg()
    .toBuffer()
const app = site({})
const uploads =
  (env) =>
  (user, data, type = 'image/jpeg', tag = '1') =>
    app.fetch(
      new Request('https://training.invalid/photo', {
        method: 'POST',
        headers: { 'oai-authenticated-user-id': 'training-' + user, 'X-Priz': tag, 'Content-Type': type },
        body: data,
      }),
      env,
    )
const photos =
  (env) =>
  (id, user = '', suffix = '') =>
    app.fetch(
      new Request('https://training.invalid/media/' + id + suffix, {
        headers: user ? { 'oai-authenticated-user-id': 'training-' + user } : {},
      }),
      env,
    )
test('Photo storage separates authors, honors review, code-only access and closed archive', async (t) => {
  const { env, root, a, host, draw } = await platform(t)
  const data = await jpg(),
    upload = uploads(env),
    get = photos(env)
  const photo = await upload('host', data)
  assert.equal(photo.status, 200)
  const { id } = await photo.json()
  assert.equal((await get(id)).status, 404)
  assert.equal((await get(id, 'host')).status, 200)
  assert.equal((await get(id, 'manager')).status, 200)
  await assert.rejects(a('submit', { ...listing, photos: [id] }))
  const v = await host('submit', { ...listing, hidden: true, photos: [id] })
  assert.equal((await get(id, 'anna', '?draw=' + v.id)).status, 404)
  await root('publish', { id: v.id, rev: 0 })
  assert.equal((await get(id)).status, 404)
  const file = await get(id, '', '?draw=' + v.id)
  assert.equal(file.status, 200)
  assert.equal(file.headers.get('Content-Type'), 'image/jpeg')
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), data)
  await host('cancel', { id: v.id })
  await root('conceal', { id: v.id, rev: (await draw(v.id)).rev, reason: 'Отзыв из архива' })
  assert.equal((await get(id, '', '?draw=' + v.id)).status, 404)
})
test('Upload checks format, size, metadata and user and cleans stale unattached photos', async (t) => {
  const { env, DB, bucket } = await platform(t)
  const upload = uploads(env),
    data = await jpg()
  assert.doesNotThrow(() => jpeg(data))
  assert.equal((await upload('nobody', data)).status, 403)
  assert.equal((await upload('host', data, 'image/jpeg', '0')).status, 403)
  assert.equal((await upload('host', data, 'image/png')).status, 415)
  assert.equal((await upload('host', new Uint8Array(1024 * 1024 + 1))).status, 413)
  assert.equal((await upload('host', Buffer.from('<svg></svg>'))).status, 400)
  const large = await sharp(data).resize(1800, 1200).jpeg().toBuffer()
  assert.equal((await upload('host', large)).status, 400)
  const meta = await sharp(data).withMetadata().jpeg().toBuffer()
  assert.equal((await upload('host', meta)).status, 400)
  const { id } = await (await upload('anna', data)).json()
  DB.prepare('UPDATE photos SET created=? WHERE id=?')
    .bind(Date.now() - DAY * 3, id)
    .run()
  await upload('host', data)
  assert.equal(bucket.size, 1)
  assert.equal((await photos(env)(id, 'anna')).status, 404)
})
