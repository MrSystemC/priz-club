import { test } from 'node:test'
import assert from 'node:assert/strict'
import { platform, listing, asGuest } from './fixture.mjs'
import { checked } from '../lib/memory.mjs'
import { hash, winningTicket, totals, random } from '../lib/prizes.mjs'

test('Approval, selected and random tickets, proof, private handover, exact fractional commission', async (t) => {
  const { root, host, a, b, call, grant, publish, draw, wallet, desk, balance, env } = await platform(t)
  await grant(a, 100, 30)
  await grant(b, 30)
  const id = await publish()
  for (const u of [a, host, root]) {
    const d = await draw(id, u)
    assert.equal(d.status, 'live')
    assert.equal(d.seed, undefined)
    assert.equal(d.commitment.length, 64)
  }
  const commitment = (await draw(id)).commitment
  assert.equal((await call('host')('buy', { id, price: 7, qty: 1 })).status, 403)
  await a('buy', { id, price: 7, qty: 2, numbers: [2, 1] })
  assert.equal((await balance()).held, 140)
  const d1 = await draw(id, b)
  assert.deepEqual(d1.taken, [1, 2])
  assert.deepEqual(d1.mine, [])
  assert.equal(d1.holders, undefined)
  assert.deepEqual((await a('sync', { page: 'entries' })).list.rows[0].numbers, [1, 2])
  assert.equal((await call('boris')('buy', { id, price: 7, qty: 1, numbers: [2] })).status, 409)
  const receipt = await b('buy', { id, price: 7, qty: 1 })
  assert.deepEqual(receipt.numbers, [3])
  const d = await draw(id)
  assert.equal(d.status, 'handover')
  assert.equal(d.commitment, await hash(d.seed))
  assert.equal(commitment, d.commitment)
  assert.equal(d.winning, await winningTicket(d.seed, d.id, 3))
  assert.equal((await balance()).held, 210)
  const winner = d.winning === 3 ? b : a,
    other = winner === a ? b : a
  assert.equal((await draw(id, winner)).won, true)
  await host('chat', { id, message: 'Передаю в пятницу' })
  await winner('chat', { id, message: 'Хорошо' })
  assert.equal((await draw(id, other)).chat.length, 0)
  assert.equal((await draw(id, root)).chat.length, 0)
  assert.equal((await draw(id)).chat.length, 2)
  await assert.rejects(winner('received', { id, confirm: true }))
  await host('sent', { id })
  await assert.rejects(other('received', { id, confirm: true }))
  await winner('received', { id, confirm: true })
  await assert.rejects(winner('received', { id, confirm: true }))
  assert.equal((await wallet(host)).me.coins, 189)
  const funds = await balance()
  assert.equal(funds.held, 0)
  assert.equal(funds.fees, 21)
  assert.equal(funds.payouts, 189)
  assert.equal((await desk('commissions')).rows[0].gross, 210)
  assert.equal((await desk('ledger', { status: 'payout' })).total, 1)
  const publicView = await checked(asGuest(env))('sync', { page: 'admin', tab: 'players' })
  assert.equal(publicView.admin, undefined)
  assert.equal(publicView.overview.completed, 1)
  assert.equal(publicView.overview.recent[0].winning, d.winning)
})
test('Purchase retry is safe and operation identifiers reject different payloads', async (t) => {
  const { grant, publish, wallet, a, call } = await platform(t)
  const id = await publish()
  await grant(a, 10)
  const order = { id, price: 7, qty: 1, requestId: random() }
  const [first, again] = await Promise.all([a('buy', order), a('buy', order)])
  assert.deepEqual(first, again)
  assert.equal((await wallet(a)).me.coins, 30)
  assert.equal((await call('anna')('buy', { ...order, qty: 2 })).status, 409)
})
test('Two clients race for one ticket, no double spend, limits and amounts validated', async (t) => {
  const { grant, publish, a, b, call, draw, balance } = await platform(t)
  const id = await publish({ cap: 1 })
  for (const u of [a, b]) await grant(u, 20)
  const payload = { id, price: 7, qty: 1, numbers: [1] }
  const res = await Promise.all([call('anna')('buy', payload), call('boris')('buy', payload)])
  assert.deepEqual(res.map((r) => r.status).sort(), [200, 409])
  const buyer = res[0].ok ? a : b
  await assert.rejects(buyer('buy', { id, qty: 1, price: 7, numbers: [2] }))
  for (const fields of [
    { qty: 0 },
    { qty: 2.5 },
    { qty: -1 },
    { qty: 3, numbers: [2, 2, 2] },
    { price: 1 },
    { numbers: [4] },
  ]) {
    await assert.rejects((buyer === a ? b : a)('buy', { ...payload, ...fields }))
  }
  assert.equal((await draw(id)).sold, 1)
  assert.equal((await balance()).held, 70)
})
test('Hidden by code, paused, resumed, cancelled and refunded once per participant', async (t) => {
  const { env, root, grant, a, b, publish, draw, wallet, balance, desk, host } = await platform(t)
  const id = await publish({ quantity: 10, hidden: true })
  const anon = checked(asGuest(env))
  assert.equal((await anon('sync')).list.total, 0)
  assert.equal((await anon('sync', { page: 'admin' })).overview.live, 0)
  assert.equal((await draw(id, anon)).id, id)
  for (const u of [a, b]) {
    await grant(u, 50)
    await u('buy', { id, price: 7, qty: 2 })
  }
  await b('buy', { id, price: 7, qty: 1 })
  await assert.rejects(host('cancel', { id }))
  await root('freeze', { id, rev: (await draw(id)).rev, reason: 'Проверяем товар' })
  await assert.rejects(a('buy', { id, price: 7, qty: 1 }))
  await root('resume', { id, rev: (await draw(id)).rev, reason: 'Проверка пройдена' })
  await root('cancel', { id, rev: (await draw(id)).rev, reason: 'Товар повреждён' })
  assert.equal((await draw(id)).status, 'cancelled')
  for (const u of [a, b]) assert.equal((await wallet(u)).me.coins, 500)
  assert.equal((await balance()).fees, 0)
  assert.equal((await desk('ledger', { status: 'refund' })).total, 2)
  await root('conceal', { id, rev: (await draw(id)).rev, reason: 'Архив закрыт' })
  await assert.rejects(draw(id, anon))
  assert.ok((await draw(id, a)).mine.length)
})
test('Expired unsold listing automatically refunds and cannot sell again', async (t) => {
  const { DB, grant, publish, a, b, draw, wallet, balance } = await platform(t)
  const id = await publish()
  await grant(a, 35)
  await a('buy', { id, price: 7, qty: 1 })
  DB.prepare('UPDATE draws SET until=1').run()
  await assert.rejects(b('buy', { id, price: 7, qty: 1 }))
  assert.equal((await draw(id)).status, 'cancelled')
  assert.equal((await wallet(a)).me.coins, 350)
  assert.equal((await balance()).refunds, 70)
})
test('Winner dispute freezes payout until admin decision, reply appears in wallet', async (t) => {
  const { root, grant, publish, host, a, draw, wallet, balance, desk } = await platform(t)
  const id = await publish()
  await grant(a, 21)
  await a('buy', { id, price: 7, qty: 3 })
  await host('sent', { id })
  await a('chat', { id, message: 'Есть проблема' })
  await a('report', { id, note: 'Не пришёл приз' })
  await assert.rejects(a('received', { id, confirm: true }))
  const d = await draw(id, root)
  assert.equal(d.status, 'dispute')
  assert.equal(d.chat.length, 1)
  assert.equal((await balance()).held, 210)
  const [r] = (await desk('reports', { status: 'pending' })).rows
  await root('respond', { id: r.id, reply: 'Связались с организатором' })
  assert.equal((await wallet(a)).wallet.reports[0].status, 'closed')
  await root('payout', { id, rev: d.rev, confirm: true, reason: 'Предъявлена квитанция о вручении' })
  assert.equal((await balance()).fees, 21)
  assert.equal((await draw(id)).status, 'completed')
})
test('Timeout in handover escalates, never pays by default', async (t) => {
  const { DB, grant, publish, a, draw, balance } = await platform(t)
  const id = await publish()
  await grant(a, 21)
  await a('buy', { id, price: 7, qty: 3 })
  DB.prepare('UPDATE draws SET until=2').run()
  assert.equal((await draw(id)).status, 'dispute')
  assert.equal((await balance()).payouts, 0)
})
test('Review and rework do not leak drafts, quantity, strings and consent validated', async (t) => {
  const { env, root, host, draw, a, desk } = await platform(t)
  for (const bad of [
    { accepted: false },
    { price: 0 },
    { quantity: 1001 },
    { duration: 0 },
    { duration: 31 },
    { cap: 4 },
    { category: 'toString' },
    { terms: 'a'.repeat(401) },
    { title: 'xx' },
    { photos: ['abcd'] },
  ]) {
    await assert.rejects(host('submit', { ...listing, ...bad }))
  }
  const { id } = await host('submit', listing)
  await assert.rejects(draw(id, checked(asGuest(env))))
  await assert.rejects(draw(id, a))
  await assert.rejects(a('publish', { id, rev: 0 }))
  await root('reject', { id, rev: 0, reason: 'Уточните описание' })
  await host('submit', { ...listing, id, rev: 1, city: 'Москва' })
  await assert.rejects(root('publish', { id, rev: 0 }))
  await root('publish', { id, rev: 2 })
  assert.equal((await draw(id)).city, 'Москва')
  assert.equal((await desk('draws', { search: 'МОСКВА' })).total, 1)
  await assert.rejects(host('submit', { ...listing, id, rev: 3 }))
})
test('Integer tenth accounting scales exactly up to platform limits', () => {
  assert.deepEqual(totals(1, 3), { gross: 30, fee: 3, net: 27 })
  assert.deepEqual(totals(1000000, 1000), { gross: 10000000000, fee: 1000000000, net: 9000000000 })
})
