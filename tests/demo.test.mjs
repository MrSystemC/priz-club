import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bundle } from '../scripts/bundle.mjs'
import { site } from '../server/site.mjs'
import { readFile, mkdir, rm, writeFile } from 'node:fs/promises'
import { createSandbox } from '../app/demo-entry.mjs'
import { checked } from '../lib/memory.mjs'
test('Демоверсия в сборке · рабочие действия локальны и исчезают при сбросе', async (t) => {
  const assets = await bundle()
  const handler = site(assets)
  const req = (path) => handler.fetch(new Request('https://preview.invalid' + path), {})
  const pg = await req('/admin/demo')
  assert.equal(pg.status, 200)
  assert.match(pg.headers.get('content-security-policy'), /wasm-unsafe-eval/)
  assert.ok(!(await req('/admin')).headers.get('content-security-policy').includes('wasm-unsafe-eval'))
  const src = (await pg.text()).match(/name="demo-module" content="([^"]+)"/)[1]
  await mkdir('.priz', { recursive: true })
  await writeFile('.priz/preview-test.mjs', assets[src].data)
  t.after(() => rm('.priz/preview-test.mjs', { force: true }))
  const original = globalThis.fetch
  let wasmCalls = 0
  globalThis.fetch = async (path, init) => {
    assert.match(path, /^\/preview-db-[a-f0-9]{12}\.wasm$/)
    assert.equal(init.credentials, 'omit')
    wasmCalls++
    return req(path)
  }
  t.after(() => {
    globalThis.fetch = original
  })
  const mod = await import('../.priz/preview-test.mjs')
  const demo = await mod.create()
  t.after(() => demo.close())
  const call = checked(demo.run)
  const admin = async (tab) => (await call('sync', { page: 'admin', tab })).admin

  const stats = await call('sync', { page: 'admin' })
  assert.deepEqual(stats.attention, { requests: 3, review: 2, reports: 1, dispute: 1 })
  const { funds } = stats.admin
  assert.equal(funds.wallets + funds.fees + funds.held, funds.issued)
  const pending = (await admin('requests')).rows.find((r) => r.status === 'pending')
  await call('approve', { id: pending.id, amount: 35 })
  const { rows } = await admin('draws')
  const disputed = rows.find((d) => d.status === 'dispute')
  await call('cancel', { id: disputed.id, rev: disputed.rev, reason: 'Восстановление баланса' })
  const review = rows.find((d) => d.status === 'review')
  await call('publish', { id: review.id, rev: review.rev })
  await call('respond', { id: (await admin('reports')).rows[0].id, reply: 'Возврат проведён' })
  const id = rows.find((d) => d.category === 'play' && d.status === 'live').id
  const receipt = await call('buy', { id, price: 20, qty: 3 })
  assert.equal(receipt.numbers.length, 3)
  const { draw } = await call('sync', { page: 'draw', id })
  assert.equal(draw.status, 'handover')
  assert.equal(draw.won, true)
  const after = await call('sync', { page: 'admin' })
  assert.deepEqual(after.attention, { requests: 2, reports: 0, review: 1, dispute: 0 })
  const cfg = after.config
  await call('settings', { config: { ...cfg, maxCount: 300 } })
  assert.equal((await admin('audit')).total >= 5, true)
  assert.equal(wasmCalls, 1)
  const file = new Blob(['testing'])
  assert.equal(demo.getPhoto(demo.photo(file)), file)
  const fresh = await createSandbox(await readFile('drizzle/0000_priz_club.sql', 'utf8'))
  const current = await checked(fresh.run)('sync', { page: 'admin' })
  assert.deepEqual(current.attention, stats.attention)
  assert.equal(current.config.maxCount, 1000)
  fresh.close()
  for (const path of ['/admin', '/', '/admin/demo', '/demo']) {
    const doc = await req(path)
    const source = await doc.text()
    const isDemo = path.endsWith('demo')
    assert.equal(source.includes('name="demo-module"'), isDemo)
    assert.equal(doc.headers.get('content-security-policy').includes('wasm-unsafe-eval'), isDemo)
    assert.equal(doc.headers.get('x-content-type-options'), 'nosniff')
  }
})
