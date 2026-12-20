import { sqliteTable, text, integer, uniqueIndex, index, check, primaryKey } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'
const key = () => text('id').primaryKey().notNull(),
  str = (n: string) => text(n).notNull(),
  num = (n: string) => integer(n).notNull()
const zero = (n: string) => num(n).default(0),
  blank = (n: string) => str(n).default(''),
  rev = () => zero('rev')
export const players = sqliteTable(
  'players',
  {
    id: key(),
    auth: str('auth').unique(),
    kind: str('kind'),
    name: str('name'),
    slug: str('slug').unique(),
    face: num('face'),
    role: str('role'),
    ban: blank('ban'),
    coins: zero('coins'),
    created: num('created'),
    seen: num('seen'),
    source: str('source'),
    lastRequest: zero('last_request'),
    lastReport: zero('last_report'),
    lastDraw: zero('last_draw'),
    lastChat: zero('last_chat'),
    rev: rev(),
  },
  (t) => [
    index('recent').on(t.seen),
    index('origin').on(t.source, t.created),
    index('accounts').on(t.created),
    check('nonnegative', sql`${t.coins}>=0`),
  ],
)
export const draws = sqliteTable(
  'draws',
  {
    id: key(),
    owner: str('owner'),
    title: str('title'),
    lookup: str('lookup'),
    details: str('details'),
    category: str('category'),
    city: str('city'),
    delivery: str('delivery'),
    terms: str('terms'),
    condition: str('condition'),
    photos: str('photos'),
    price: num('price'),
    quantity: num('quantity'),
    cap: num('cap'),
    duration: num('duration'),
    hidden: zero('hidden'),
    status: str('status'),
    sold: zero('sold'),
    seed: blank('seed'),
    commitment: blank('commitment'),
    winning: zero('winning'),
    winner: text('winner'),
    created: num('created'),
    updated: num('updated'),
    published: zero('published'),
    until: zero('until'),
    frozen: zero('frozen'),
    drawn: zero('drawn'),
    sent: zero('sent'),
    closed: zero('closed'),
    reason: blank('reason'),
    concealed: zero('concealed'),
    rev: rev(),
  },
  (t) => [
    index('catalog').on(t.status, t.hidden, t.category, t.published),
    index('byOwner').on(t.owner, t.status, t.updated),
    index('byDate').on(t.updated),
    index('byWinner').on(t.winner, t.status),
    index('due').on(t.status, t.until),
    check('quantity', sql`${t.sold}>=0 and ${t.sold}<=${t.quantity} and ${t.price}>0 and ${t.quantity}>=2`),
  ],
)
export const entries = sqliteTable(
  'tickets',
  {
    draw: str('draw'),
    number: num('number'),
    pid: str('pid'),
    orderId: str('order_id'),
    created: num('created'),
  },
  (t) => [
    primaryKey({ columns: [t.draw, t.number] }),
    index('byBuyer').on(t.pid, t.created, t.draw),
    index('byDrawBuyer').on(t.draw, t.pid),
  ],
)
export const photos = sqliteTable(
  'photos',
  { id: key(), pid: str('pid'), draw: text('draw'), created: num('created'), size: num('size'), rev: rev() },
  (t) => [index('byUploader').on(t.pid, t.created), index('cleanup').on(t.draw, t.created)],
)
export const chat = sqliteTable(
  'chat',
  { id: key(), draw: str('draw'), pid: str('pid'), message: str('message'), created: num('created') },
  (t) => [index('byChat').on(t.draw, t.created)],
)
export const commissions = sqliteTable(
  'commissions',
  {
    id: key(),
    owner: str('owner'),
    gross: num('gross'),
    fee: num('fee'),
    net: num('net'),
    created: num('created'),
  },
  (t) => [
    index('feeSince').on(t.created),
    check('commission', sql`${t.gross}=10*${t.fee} and ${t.net}=9*${t.fee}`),
  ],
)
export const requests = sqliteTable(
  'requests',
  {
    id: key(),
    pid: str('pid'),
    amount: num('amount'),
    paid: zero('paid'),
    note: str('note'),
    status: str('status'),
    pending: text('pending'),
    reply: blank('reply'),
    actor: text('actor'),
    created: num('created'),
    closed: zero('closed'),
    rev: rev(),
  },
  (t) => [
    uniqueIndex('oneRequest').on(t.pending),
    index('byRequestOwner').on(t.pid, t.created),
    index('pendingRequest').on(t.status, t.created),
  ],
)
export const ledger = sqliteTable(
  'ledger',
  {
    id: key(),
    pid: str('pid'),
    delta: num('delta'),
    balance: num('balance'),
    kind: str('kind'),
    ref: str('ref'),
    draw: blank('draw'),
    note: str('note'),
    created: num('created'),
  },
  (t) => [
    index('byWallet').on(t.pid, t.created),
    index('operations').on(t.created),
    index('drawOperations').on(t.draw),
    uniqueIndex('movement').on(t.pid, t.kind, t.ref),
  ],
)
export const reports = sqliteTable(
  'reports',
  {
    id: key(),
    pid: str('pid'),
    draw: str('draw'),
    note: str('note'),
    status: str('status'),
    reply: blank('reply'),
    actor: text('actor'),
    created: num('created'),
    closed: zero('closed'),
    rev: rev(),
  },
  (t) => [
    index('openReport').on(t.status, t.created),
    index('reportDraw').on(t.draw, t.status),
    index('reportPerson').on(t.pid, t.created),
  ],
)
export const notices = sqliteTable(
  'notices',
  {
    id: key(),
    pid: str('pid'),
    message: str('message'),
    kind: str('kind'),
    link: str('link'),
    seen: zero('seen'),
    created: num('created'),
  },
  (t) => [index('byUser').on(t.pid, t.created), index('byRead').on(t.pid, t.seen)],
)
export const audit = sqliteTable(
  'audit',
  {
    id: key(),
    actor: str('actor'),
    kind: str('kind'),
    ref: str('ref'),
    detail: str('detail'),
    created: num('created'),
  },
  (t) => [index('auditTime').on(t.created), index('auditRef').on(t.ref)],
)
export const config = sqliteTable('config', { id: key(), rev: rev(), data: str('data') })
export const locks = sqliteTable('preconditions', { id: key() })
export const actions = sqliteTable(
  'actions',
  { id: key(), pid: str('pid'), created: num('created'), result: str('result') },
  (t) => [index('expiredActions').on(t.created), index('actorActions').on(t.pid)],
)
