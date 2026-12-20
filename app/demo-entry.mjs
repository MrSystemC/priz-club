import { api } from '../server/api.mjs'
import { memoryDB, localCalls, checked } from '../lib/memory.mjs'
import { demos, DAY, random } from '../lib/prizes.mjs'

// This module ships only to the isolated demo route. No production transport is used.
export async function createSandbox(sql, wasm) {
  const DB = await memoryDB(sql, wasm)
  const get = localCalls(api, { DB, CLUB_OWNER_EMAIL: 'manager@training.invalid' }, 'X-Priz')
  const as = (key) => checked(get(key))
  const manager = as('manager')
  const club = [
    ['manager', 'Ника', 0],
    ['member', 'Борис', 2],
    ['friend', 'Алиса', 3],
    ['guest', 'Марк', 4],
    ['viewer', 'Тимур', 1],
    ['max', 'Оля', 5],
  ]
  for (const [key, name, face] of club) await as(key)('register', { name, face })
  for (const key of ['manager', 'member', 'friend']) {
    const { id } = await as(key)('request', { amount: 20000 })
    await manager('approve', { id, amount: 20000 })
  }
  const hosts = ['Лиза', 'Саша', 'Игорь', 'Соня', 'Лёва', 'Глеб', 'Анна', 'Миша', 'Катя']
  for (let i = 0; i < hosts.length; i++) {
    const u = as('host' + i)
    await u('register', { name: hosts[i], face: (i + 2) % 6 })
    const listing = { ...demos[i % 5], duration: 14, accepted: true }
    if (i === 4) Object.assign(listing, { quantity: 6 })
    if (i === 5) Object.assign(listing, { title: 'Городской велосипед', quantity: 6 })
    if (i === 6) Object.assign(listing, { title: 'Телефон с чехлом', quantity: 7 })
    if (i === 7) Object.assign(listing, { title: 'Геймпад для компьютера' })
    if (i === 8) Object.assign(listing, { title: 'Кофеварка и набор чашек' })
    const { id } = await u('submit', listing)
    if (i > 6) continue
    await manager('publish', { id, rev: 0 })
    const qty = [68, 37, 57, 14, 6, 6, 7][i],
      price = listing.price
    const buyer = i === 2 ? 'manager' : i % 2 ? 'friend' : 'member'
    await as(buyer)('buy', { id, price, qty })
    if (i < 4)
      DB.prepare('UPDATE tickets SET created=created-?*(number%?) WHERE draw=?')
        .bind(DAY, i + 3, id)
        .run()
    if (i === 4 || i === 5) {
      await u('sent', { id })
      if (i === 4) await as(buyer)('received', { id, confirm: true })
      else {
        await u('chat', { id, message: 'Посылку отправил. Проверю срок доставки.' })
        await as(buyer)('report', { id, note: 'Посылка задерживается. Помогите проверить отправку.' })
      }
    }
  }
  for (const [key, amount, note] of [
    ['guest', 500, 'На розыгрыш велосипеда'],
    ['viewer', 1200, 'На билеты для участия'],
    ['max', 300, 'Хочу попробовать'],
  ]) {
    await as(key)('request', { amount, note })
  }
  const files = new Map()
  const photo = (bytes) => {
    const id = random(12)
    DB.prepare("INSERT INTO photos(id,pid,created,size) SELECT ?,id,?,? FROM players WHERE role='owner'")
      .bind(id, Date.now(), bytes.size)
      .run()
    files.set(id, bytes)
    return id
  }
  return {
    run: get('manager'),
    photo,
    getPhoto: (id) => files.get(id),
    close: () => {
      DB.close()
      files.clear()
    },
  }
}
