import { makeDB } from '../scripts/local-db.mjs'
import { api } from '../server/api.mjs'
import { localCalls, checked } from '../lib/memory.mjs'
import { demos } from '../lib/prizes.mjs'
import assert from 'node:assert/strict'
export const listing = { ...demos[0], price: 7, quantity: 3, duration: 7, hidden: false, accepted: true }
export async function platform(t, DB = makeDB()) {
  const bucket = new Map()
  const env = {
    DB,
    CLUB_OWNER_EMAIL: 'manager@training.invalid',
    BUCKET: {
      put: (k, value) => bucket.set(k, value),
      get: (k) => (bucket.has(k) ? { body: bucket.get(k) } : null),
      delete: (k) => bucket.delete(k),
    },
  }
  t.after(() => DB.close())
  const call = localCalls(api, env, 'X-Priz')
  const as = (key) => checked(call(key)),
    root = as('manager'),
    host = as('host'),
    a = as('anna'),
    b = as('boris')
  async function person(key, name, face = 0) {
    const u = as(key)
    await u('register', { name, face })
    return (await u('sync')).me
  }
  const admin = await person('manager', 'Центр', 0)
  const owner = await person('host', 'Саша', 1)
  const anna = await person('anna', 'Анна', 2)
  const boris = await person('boris', 'Борис', 3)
  async function grant(u, n, paid = n) {
    const { id } = await u('request', { amount: n, note: 'На билеты' })
    await root('approve', { id, amount: paid })
    return id
  }
  async function publish(fields = {}) {
    const { id } = await host('submit', { ...listing, ...fields })
    await root('publish', { id, rev: 0 })
    return id
  }
  const draw = async (id, user = host) => (await user('sync', { page: 'draw', id })).draw
  const wallet = async (u) => await u('sync', { page: 'wallet' })
  const desk = async (tab = 'overview', params = {}, user = root) =>
    (await user('sync', { page: 'admin', tab, ...params })).admin
  async function balance() {
    const { funds } = await desk()
    assert.equal(funds.issued, funds.wallets + funds.fees + funds.held)
    return funds
  }
  return {
    env,
    DB,
    call,
    as,
    root,
    host,
    a,
    b,
    admin,
    owner,
    anna,
    boris,
    person,
    grant,
    publish,
    draw,
    wallet,
    desk,
    balance,
    bucket,
  }
}
export const asGuest =
  (env, member, extra = {}) =>
  async (op = 'sync', body = {}) =>
    api(
      new Request('https://training.invalid/api', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Priz': '1',
          ...(member ? { 'X-Member': member } : {}),
          ...extra,
        },
        body: JSON.stringify({ op, requestId: crypto.randomUUID().replaceAll('-', ''), ...body }),
      }),
      env,
    )
