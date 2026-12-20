import type { ReactNode } from 'react'
import {
  baseConfig,
  categories,
  conditions,
  delivery,
  statuses,
  roles,
  ledgerLabels,
  random,
} from '../lib/prizes.mjs'
import { demoMode, simulate } from './demo'
export type Category = keyof typeof categories
export type Delivery = keyof typeof delivery
export type Condition = keyof typeof conditions
export type Status = keyof typeof statuses
export type Person = { id: string; name: string; face: number }
export type User = Person & {
  role: keyof typeof roles
  ban: string
  coins: number
  kind: 'guest' | 'member'
  created: number
  seen?: number
  rev?: number
}
export type Config = Omit<typeof baseConfig, 'disabled'> & { rev: number; disabled: Category[] }
export type Draft = {
  title: string
  details: string
  category: Category
  price: number
  quantity: number
  city: string
  condition: Condition
  delivery: Delivery
  terms: string
  duration: number
  hidden: boolean
  photos: string[]
  cap: number
}
export type Card = Omit<Draft, 'hidden' | 'terms' | 'details' | 'duration'> & {
  id: string
  owner: string
  host: string
  hostFace: number
  status: Status
  hidden: number
  concealed: number
  winning: number
  rev: number
  created: number
  sold: number
  until: number
  drawn: number
  published: number
  updated: number
  closed: number
  reason?: string
  numbers?: number[]
}
export type Report = {
  id: string
  draw: string
  note: string
  status: string
  reply: string
  created: number
  name?: string
  pid?: string
}
export type Deposit = {
  id: string
  amount: number
  paid: number
  note: string
  reply: string
  status: string
  created: number
}
export type Entry = {
  id: string
  kind: keyof typeof ledgerLabels
  delta: number
  balance: number
  note: string
  draw: string
  created: number
  ref: string
}
export type Draw = Card & {
  details: string
  duration: number
  terms: string
  sent: number
  frozen: number
  commitment: string
  seed?: string
  winName: string
  winFace: number
  mine: number[]
  won: boolean
  ownerView: boolean
  hostBlocked: boolean
  taken: number[]
  chat: { id: string; pid: string; name: string; face: number; message: string; created: number }[]
  holders?: { pid: string; number: number; name: string; created: number }[]
  winnerId?: string
  reports?: Report[]
}
export type Inspection = {
  player: User
  draws: Card[]
  entries: (Pick<Card, 'id' | 'status' | 'title' | 'created'> & { count: number })[]
  reports: Report[]
  ledger?: Entry[]
  requests?: Deposit[]
}
export type Page = 'home' | 'entries' | 'mine' | 'create' | 'draw' | 'wallet' | 'admin' | 'guide'
export const tabs = {
  overview: 'Сводка',
  draws: 'Розыгрыши',
  requests: 'Пополнения',
  reports: 'Обращения',
  players: 'Участники',
  ledger: 'Операции',
  commissions: 'Комиссия',
  audit: 'Журнал',
  settings: 'Настройки',
}
export type Tab = keyof typeof tabs
export type Query = {
  page: Page
  id?: string
  tab?: Tab
  search?: string
  category?: string
  status?: string
  sort?: string
  maxPrice?: number
  delivery?: string
  offset?: number
}
export type Paged<T> = { rows: T[]; offset: number; total: number; size: number }
export type AdminItem = {
  id: string
  name: string
  face: number
  created: number
  pid: string
  owner: string
  actor: string
  updated: number
  ban: string
  kind: string
  status: string
  ref: string
  detail: string
  draw: string
  title: string
  note: string
  reply: string
  paid: number
  amount: number
  coins: number
  gross: number
  fee: number
  net: number
  balance: number
  delta: number
  closed: number
}
export type Funds = {
  wallets: number
  held: number
  fees: number
  payouts: number
  issued: number
  refunds: number
  topups: number
}
export type Data = {
  now: number
  config: Config
  me: User | null
  signed: boolean
  isOwner: boolean
  list?: Paged<Card>
  draw?: Draw
  pending?: Deposit
  unread?: number
  alerts?: { id: string; message: string; link: string; seen: number; created: number }[]
  wallet?: { ledger: Paged<Entry>; requests: Deposit[]; reports: Report[] }
  attention?: { review: number; dispute: number; requests?: number; reports: number }
  overview?: {
    total: number
    live: number
    completed: number
    sold: number
    cats: { category: Category; n: number }[]
    recent: Card[]
  }
  admin?: Paged<AdminItem> & {
    stats: Record<string, number>
    series: { day: number; n: number }[]
    queue: Card[]
    funds?: Funds
  }
}
export const initial: Data = {
  now: Date.now(),
  config: { ...baseConfig, disabled: [], rev: -1 },
  me: null,
  signed: false,
  isOwner: false,
}
export type Params = Record<string, unknown>
export type Reply = { ok?: boolean; id: string; numbers: number[]; cost: number; order: string }
export type Confirm = {
  kind: 'action'
  title: string
  body?: ReactNode
  op: string
  params: Params
  button: string
  tone?: string
  reason?: 'reason' | 'message' | 'note' | 'reply'
  amount?: number
  role?: string
  max?: number
  success?: string
  after?: (r: Reply) => void
}
export type DialogSpec =
  | { kind: 'profile' | 'edit' | 'alerts' | 'code' | 'help' | 'account' | 'topup'; next?: () => void }
  | { kind: 'inspect'; pid: string }
  | { kind: 'record'; tab: Tab; item: AdminItem }
  | { kind: 'receipt'; reply: Reply }
  | { kind: 'example'; index: number }
  | Confirm
export const dt = (ts: number, full = false) =>
  ts
    ? new Date(ts).toLocaleString('ru-RU', {
        day: 'numeric',
        month: 'short',
        ...(full ? { year: 'numeric' } : {}),
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'
export const countdown = (ms: number) => {
  if (ms < 1) return 'Срок истёк'
  const mins = Math.ceil(ms / 60000)
  if (mins < 60) return mins + ' мин'
  const h = Math.floor(mins / 60)
  return h < 24 ? h + ' ч ' + (mins % 60) + ' мин' : Math.floor(h / 24) + ' дн. ' + (h % 24) + ' ч'
}
export const shareUrl = (id: string) => location.origin + (demoMode ? '/demo' : '/') + '#draw/' + id
export const signIn = () =>
  '/signin-with-chatgpt?return_to=' + encodeURIComponent(location.pathname + location.hash)
export const signOut = '/signout-with-chatgpt?return_to=/'
const storageKey = 'prizclub.v1.'
export function save(key: string, s?: string) {
  try {
    if (s === undefined) localStorage.removeItem(storageKey + key)
    else localStorage.setItem(storageKey + key, s)
  } catch {}
}
export function local(key: string) {
  try {
    return localStorage.getItem(storageKey + key)
  } catch {
    return null
  }
}
export function headers(): Record<string, string> {
  if (demoMode) throw Error('Для демоверсии используется отдельное хранилище.')
  let key = local('key')
  if (!key) {
    save('key', random(32))
    key = local('key')
  }
  return { 'X-Priz': '1', ...(key ? { 'X-Member': key } : {}) }
}
export class ProblemResponse extends Error {
  code: string
  constructor(s: string, code: string) {
    super(s)
    this.code = code
  }
}
export async function decode<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({ message: 'Нет ответа от клуба. Проверьте подключение.' }))
  if (!response.ok || data.message)
    throw new ProblemResponse(data.message || 'Запрос не выполнен', data.code || 'connection')
  return data as T
}
export async function call<T>(op: string, fields: Params = {}): Promise<T> {
  const b = { ...fields, requestId: random(), op }
  if (demoMode) return decode<T>(await simulate(op, b))
  const body = JSON.stringify(b)
  for (let n = 0; ; n++) {
    const controller = new AbortController()
    const task = window.setTimeout(() => controller.abort(), 14500)
    try {
      const res = await fetch('/api', {
        method: 'POST',
        headers: { ...headers(), 'Content-Type': 'application/json' },
        body,
        signal: controller.signal,
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if ([502, 503, 504].includes(res.status) && n === 0) continue
      return await decode<T>(res)
    } catch (e) {
      if (e instanceof ProblemResponse) throw e
      if (n === 1)
        throw new ProblemResponse(
          'Связь с клубом прервалась. Обновите страницу и проверьте историю операций.',
          'connection',
        )
    } finally {
      clearTimeout(task)
    }
  }
}
export const err = (e: unknown) => (e instanceof Error ? e.message : 'Повторите попытку.')
