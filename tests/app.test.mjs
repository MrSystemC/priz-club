import test from 'node:test'
import assert from 'node:assert/strict'
import React, { act } from 'react'
import { create } from 'react-test-renderer'
import { build } from 'esbuild'
import { mkdir, rm } from 'node:fs/promises'
import { api } from '../server/api.mjs'
import { makeDB } from '../scripts/local-db.mjs'
import { platform } from './fixture.mjs'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const blank = () => {}
function storage() {
  const m = new Map()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }
}
const stubs = { addEventListener: blank, removeEventListener: blank }
const location = { origin: 'https://test.example', hash: '#home', pathname: '/' }
const navigate = (_, title, url) => {
  const u = new URL(url, location.origin)
  location.hash = u.hash
  location.pathname = u.pathname
  history.state = _
}
for (const [k, v] of Object.entries({
  window: { ...stubs, scrollTo: blank, setTimeout, clearTimeout },
  location,
  history: { pushState: navigate, replaceState: navigate },
  localStorage: storage(),
  sessionStorage: storage(),
  document: { ...stubs, hidden: false, body: { style: {} }, getElementById: () => null },
}))
  Object.defineProperty(globalThis, k, { value: v, configurable: true })
const path = '.priz/club-test.mjs'
await mkdir('.priz', { recursive: true })
await build({
  stdin: {
    contents: "export * from './app/main';export * from './app/state'",
    resolveDir: process.cwd(),
    loader: 'tsx',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  outfile: path,
  external: ['react', 'react-dom', 'lucide-react'],
})
const { Context, useController, Application } = await import('../' + path)
await rm(path)
const flatten = (x) => (typeof x === 'string' ? x : x.children.map(flatten).join(''))
async function screen(t, db, auth = {}, hash = '#home') {
  const env = { CLUB_OWNER_EMAIL: 'manager@training.invalid', DB: db }
  const pending = new Set()
  globalThis.fetch = async (path, init) => {
    const request = api(
      new Request(location.origin + path, {
        ...init,
        headers: { ...init.headers, ...auth, Origin: location.origin },
      }),
      env,
    )
    pending.add(request)
    try {
      return await request
    } finally {
      pending.delete(request)
    }
  }
  location.pathname = '/'
  location.hash = hash
  let view,
    tree,
    mounted = true
  function Hook() {
    view = useController()
    return React.createElement(Context.Provider, { value: view }, React.createElement(Application))
  }
  const flush = () =>
    act(async () => {
      await Promise.all([...pending])
      await new Promise((r) => setImmediate(r))
    })
  const step = async (fn) => {
    await act(async () => {
      await fn(view)
    })
    await flush()
    for (let i = 0; i < 32 && (view.busy || view.loading || pending.size); i++) await flush()
    assert.ok(!pending.size && !view.busy && !view.loading, 'Ожидание ответа ' + view.query.page)
  }
  const close = async () => {
    if (mounted)
      await act(async () => {
        tree.unmount()
        mounted = false
      })
  }
  t.after(close)
  await step(() => {
    tree = create(React.createElement(Hook), {
      createNodeMock: (el) => (el.type === 'dialog' ? { showModal: blank, close: blank } : null),
    })
  })
  const find = (type, filter) => tree.root.findAllByType(type).find(filter)
  const button = (label) => find('button', (x) => flatten(x) === label || x.props['aria-label'] === label)
  const click = (label) =>
    step(() => {
      const el = button(label)
      assert.ok(el, 'Missing button ' + label)
      assert.ok(!el.props.disabled, 'Disabled ' + label)
      if (el.props.onClick) return el.props.onClick()
      if (el.props.type === 'submit' || el.props.type === undefined) {
        const form = tree.root.findAllByType('form').at(-1)
        return form.props.onSubmit({ preventDefault: blank })
      }
    })
  const input = (key, value) =>
    step(() => {
      const el = find(
        'input',
        (x) => x.props.placeholder === key || x.props.type === key || x.props['aria-label'] === key,
      )
      assert.ok(el, key)
      el.props.onChange({ target: { value } })
    })
  const submit = () =>
    step(async () => {
      const form = tree.root.findAllByType('form').at(-1)
      assert.ok(form)
      await form.props.onSubmit({ preventDefault: blank })
    })
  return {
    get v() {
      return view
    },
    get text() {
      return flatten(tree.root)
    },
    step,
    click,
    button,
    input,
    submit,
    close,
    find,
  }
}

const signed = (key) => ({
  'oai-authenticated-user-id': 'training-' + key,
  'oai-authenticated-user-email': key + '@training.invalid',
})
test('Guest UI walks through registration, top-up and inbox. Owner approves a partial request.', async (t) => {
  const db = makeDB()
  t.after(() => db.close())
  const guest = await screen(t, db)
  assert.match(guest.text, /Разыграйте/)
  assert.match(guest.text, /Горный велосипед/)
  assert.equal(guest.v.me, null)
  await guest.click('Запрос на пополнение')
  await guest.input('Например, Лиса', 'Ирина')
  await guest.submit()
  assert.equal(guest.v.me.kind, 'guest')
  assert.equal(guest.v.dialog.kind, 'topup')
  await guest.input('number', '243')
  await guest.submit()
  assert.equal(guest.v.data.pending.amount, 243)
  await guest.click('Кошелёк, баланс 0')
  await guest.click('Запросы')
  assert.match(guest.text, /На рассмотрении/)
  await guest.click('Админ-панель')
  assert.match(guest.text, /Открытая статистика/)
  assert.equal(guest.v.data.admin, undefined)
  await guest.close()
  const manager = await screen(t, db, { ...signed('manager'), 'X-Member': '' }, '#admin')
  await manager.input('Например, Лиса', 'Куратор')
  await manager.submit()
  assert.equal(manager.v.me.role, 'owner')
  assert.match(manager.text, /Баланс сходится/)
  await manager.step((v) => v.go('admin', { tab: 'requests' }))
  await manager.click('Одобрить')
  await manager.input('number', '123')
  await manager.submit()
  assert.equal(manager.v.data.admin.rows[0].paid, 123)
  await manager.close()
  const again = await screen(t, db, {}, '#wallet')
  assert.equal(again.v.me.coins, 1230)
  assert.match(again.text, /Пополнение/)
  await again.click('Уведомления')
  assert.match(again.text, /Начислено 123/)
  await again.close()
})
test('Editor from template, live moderation, manual ticket purchase and profile history', async (t) => {
  const { DB, host, a, grant } = await platform(t)
  await grant(a, 500)
  const seller = await screen(t, DB, signed('host'))
  await seller.step((v) => v.open({ kind: 'example', index: 0 }))
  await seller.click('Взять за основу')
  assert.equal(seller.v.query.page, 'create')
  await seller.submit()
  assert.match(seller.text, /Лимит билетов/)
  await seller.submit()
  await seller.step(() =>
    seller.find('input', (el) => el.props.type === 'checkbox').props.onChange({ target: { checked: true } }),
  )
  await seller.submit()
  assert.equal(seller.v.data.draw.status, 'review')
  const id = seller.v.data.draw.id
  await seller.close()
  const manager = await screen(t, DB, signed('manager'), '#admin/draws')
  assert.ok(manager.text.includes('На проверке'))
  await manager.step((v) => v.draw(id))
  await manager.click('Одобрить')
  await manager.submit()
  assert.equal(manager.v.data.draw.status, 'live')
  await manager.close()
  const buyer = await screen(t, DB, signed('anna'), '#draw/' + id)
  await buyer.click('По номерам')
  await buyer.click('15')
  await buyer.click('29')
  await buyer.click('Купить билеты')
  await buyer.submit()
  assert.equal(buyer.v.dialog.kind, 'receipt')
  assert.deepEqual(buyer.v.dialog.reply.numbers, [15, 29])
  await buyer.click('Продолжить')
  await buyer.click('Мои билеты')
  assert.equal(buyer.v.data.list.total, 1)
  assert.match(buyer.text, /15, 29/)
  assert.equal(buyer.v.me.coins, 4000)
  assert.equal((await host('sync', { page: 'draw', id })).draw.sold, 2)
  await buyer.close()
})
test('Owner can operate every admin section, set limits, inspect and adjust a member', async (t) => {
  const { DB, anna, a } = await platform(t)
  const s = await screen(t, DB, signed('manager'), '#admin')
  for (const tab of [
    'overview',
    'draws',
    'requests',
    'reports',
    'ledger',
    'commissions',
    'audit',
    'settings',
    'players',
  ]) {
    await s.step((v) => v.go('admin', { tab }))
    assert.equal(s.v.offline, '')
    assert.ok(s.v.data.admin, tab)
    assert.ok(!s.text.includes('Не удалось показать страницу'))
  }
  await s.step((v) => v.open({ kind: 'inspect', pid: anna.id }))
  await s.click('Баланс')
  await s.input('number', '17')
  await s.step(() =>
    s.find('textarea', () => true).props.onChange({ target: { value: 'Первое начисление' } }),
  )
  await s.submit()
  assert.equal((await a('sync')).me.coins, 170)
  await s.step((v) => v.go('admin', { tab: 'settings' }))
  await s.input('number', '123')
  await s.submit()
  assert.equal(s.v.data.config.maxPrice, 123)
  await s.close()
})
test('Winner and organizer complete handover, winner re-runs the draw proof inside UI', async (t) => {
  const { DB, grant, publish, a } = await platform(t)
  const id = await publish()
  await grant(a, 30)
  await a('buy', { id, qty: 3, price: 7 })
  const org = await screen(t, DB, signed('host'), '#draw/' + id)
  await org.input('Сообщение', 'Доставим завтра.')
  await org.submit()
  await org.click('Я передал приз')
  await org.submit()
  await org.close()
  const win = await screen(t, DB, signed('anna'), '#draw/' + id)
  assert.match(win.text, /Доставим завтра/)
  await win.click('Проверить результат')
  assert.match(win.text, /Хеш совпал/)
  await win.click('Подтвердить получение')
  await win.submit()
  assert.equal(win.v.data.draw.status, 'completed')
  await win.close()
})
