import { check, byCode, byId, line, me, person, asInt, readConfig } from './db.mjs'
import {
  statuses,
  roles,
  categories,
  ledgerLabels,
  actionLabels,
  requestLabels,
  DAY,
  isAdmin,
  isStaff,
} from '../lib/prizes.mjs'
const publicDraw = 'd.hidden=0 AND d.published>0 AND d.concealed=0'
const cardCols =
  'd.id,d.owner,d.title,d.category,d.photos,d.city,d.delivery,d.condition,d.price,d.quantity,d.sold,d.cap,d.status,d.hidden,d.concealed,d.until,d.drawn,d.winning,d.closed,d.created,d.updated,d.published,d.rev,h.name AS host,h.face AS hostFace'
const cardJoin = ' FROM draws d JOIN players h ON d.owner=h.id '
const asCard = (d) => ({ ...d, photos: JSON.parse(d.photos) })
const accessError = 'Для этого раздела нужны права сотрудника.'
const requireStaff = (p) => check(isStaff(p), accessError, 403)
const requireAdmin = (p) => check(isAdmin(p), 'Этот раздел доступен администраторам.', 403)
const search = (b) => line(b.search || '', 0, 70).toLocaleLowerCase('ru')
const match = (where, args, fields, q) => {
  if (!q) return
  where.push('(' + fields.map((f) => 'instr(' + f + ',?)>0').join(' OR ') + ')')
  args.push(...fields.map(() => q))
}
async function page(db, b, select, from, where, args, order, size = 30) {
  const offset = asInt(b.offset || 0, 0, 5000000)
  const base = from + (where.length ? ' WHERE ' + where.join(' AND ') : '')
  const [[{ total }], rows] = await db.batch([
    db.q('SELECT count(*) AS total ' + base, ...args),
    db.q('SELECT ' + select + ' ' + base + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?', ...args, size, offset),
  ])
  return { total, rows, offset, size }
}
export async function inspect(db, p, b) {
  requireStaff(p)
  const id = byId(b.pid),
    manage = isAdmin(p)
  const [[player], draws, entries, reports, ledger, requests] = await db.batch([
    db.q(
      'SELECT id,name,face,kind,role,ban,created,seen,rev' +
        (manage ? ',coins' : '') +
        ' FROM players WHERE id=?',
      id,
    ),
    db.q(
      'SELECT id,title,status,price,quantity,sold,updated FROM draws WHERE owner=? ORDER BY updated DESC LIMIT 20',
      id,
    ),
    db.q(
      'SELECT d.id,d.title,d.status,count(*) AS count,max(t.created) AS created FROM tickets t JOIN draws d ON d.id=t.draw WHERE t.pid=? GROUP BY t.draw ORDER BY created DESC LIMIT 20',
      id,
    ),
    db.q(
      'SELECT id,note,reply,draw,status,created FROM reports WHERE pid=? ORDER BY created DESC LIMIT 10',
      id,
    ),
    db.q(
      'SELECT id,kind,note,delta,balance,draw,created FROM ledger WHERE pid=? AND ?=1 ORDER BY created DESC,rowid DESC LIMIT 20',
      id,
      +manage,
    ),
    db.q(
      'SELECT id,amount,paid,status,created FROM requests WHERE pid=? AND ?=1 ORDER BY created DESC LIMIT 10',
      id,
      +manage,
    ),
  ])
  check(player, 'Участник не найден.', 404)
  return { player, draws, entries, reports, ...(manage ? { ledger, requests } : {}) }
}
async function catalog(db, p, b, now) {
  const own = b.page === 'mine',
    entered = b.page === 'entries'
  const where = [],
    args = [],
    q = search(b)
  const mode = b.status
  let join = cardJoin,
    cols = cardCols
  if (own || entered) {
    if (!p) return { rows: [], total: 0, offset: 0, size: 12 }
    if (own) {
      where.push('d.owner=?')
      args.push(p.id)
      cols += ',d.reason'
    } else {
      join +=
        ' JOIN (SELECT draw,group_concat(number) AS numbers,max(created) AS last FROM tickets WHERE pid=? GROUP BY draw) t ON t.draw=d.id '
      args.push(p.id)
      cols += ',t.numbers,t.last'
    }
    if (Object.hasOwn(statuses, mode)) {
      where.push('d.status=?')
      args.push(mode)
    } else if (mode === 'win') {
      where.push('d.winner=?')
      args.push(p.id)
    } else if (mode === 'active') where.push("d.status IN ('live','handover','dispute','frozen','review')")
    else if (mode === 'archive') where.push("d.status IN ('completed','cancelled','rejected')")
  } else {
    where.push(publicDraw)
    if (mode === 'archive') where.push("d.status IN ('completed','handover','dispute','cancelled')")
    else {
      where.push("d.status='live' AND d.until>? AND h.ban=''")
      args.push(now)
    }
  }
  if (Object.hasOwn(categories, b.category)) {
    where.push('d.category=?')
    args.push(b.category)
  }
  match(where, args, ['d.lookup', 'h.slug', 'lower(d.id)'], q)
  if (b.maxPrice) {
    where.push('d.price<=?')
    args.push(asInt(b.maxPrice, 1, 1000000))
  }
  if (b.delivery === 'meet' || b.delivery === 'ship') {
    where.push("d.delivery IN (?,'both')")
    args.push(b.delivery)
  }
  const sorts = {
    price: 'd.price ASC',
    expensive: 'd.price DESC',
    popular: 'd.sold*1.0/d.quantity DESC',
    ending: 'CASE WHEN d.until>0 THEN d.until ELSE 9999999999999 END ASC',
    new: entered
      ? 't.last DESC'
      : own
        ? 'd.updated DESC'
        : mode === 'archive'
          ? 'd.updated DESC'
          : 'd.published DESC',
  }
  const order = Object.hasOwn(sorts, b.sort) ? sorts[b.sort] : sorts.new
  const list = await page(db, b, cols, join, where, args, order + ',d.created DESC,d.id', 12)
  list.rows = list.rows.map((r) => ({
    ...asCard(r),
    ...(entered
      ? {
          numbers: r.numbers
            .split(',')
            .map(Number)
            .sort((a, b) => a - b),
        }
      : {}),
  }))
  return list
}
async function detail(db, p, b) {
  const id = byCode(b.id),
    pid = p?.id || ''
  const row = await db.one(
    'SELECT ' +
      cardCols +
      ',d.duration,d.terms,d.details,d.sent,d.frozen,d.reason,d.commitment,d.seed,d.winner,w.name AS winName,w.face AS winFace,h.ban AS hostBan' +
      cardJoin +
      ' LEFT JOIN players w ON w.id=d.winner WHERE d.id=?',
    id,
  )
  const staff = isStaff(p)
  const owner = row && row.owner === pid
  const won = row && row.winner === pid
  const privileged = staff || owner
  check(row && (row.published || privileged), 'Розыгрыш не найден.', 404, 'missing')
  const entries = await db.all(
    'SELECT t.number,t.pid,t.created' +
      (staff ? ',p.name' : '') +
      ' FROM tickets t ' +
      (staff ? 'JOIN players p ON p.id=t.pid ' : '') +
      'WHERE t.draw=? ORDER BY t.number',
    id,
  )
  const mine = entries.filter((t) => t.pid === pid).map((t) => t.number)
  check(!row.concealed || privileged || mine.length, 'Розыгрыш недоступен.', 404, 'missing')
  const { seed, hostBan, reason, winner, ...visible } = row
  const canChat = won || owner || (staff && row.status === 'dispute')
  const chat =
    canChat && row.drawn
      ? (
          await db.all(
            'SELECT c.id,c.message,c.created,c.pid,p.name,p.face FROM chat c JOIN players p ON c.pid=p.id WHERE c.draw=? ORDER BY c.created DESC LIMIT 100',
            id,
          )
        ).reverse()
      : []
  const d = {
    ...asCard(visible),
    mine,
    won,
    ownerView: owner,
    hostBlocked: !!hostBan,
    taken: entries.map((x) => x.number),
    chat,
  }
  if (row.drawn) d.seed = seed
  if (privileged || won || (row.status === 'cancelled' && mine.length)) d.reason = reason
  if (staff) {
    d.holders = entries
    d.winnerId = winner
    d.reports = await db.all(
      'SELECT r.id,r.note,r.status,r.created,r.reply,r.pid,p.name FROM reports r JOIN players p ON p.id=r.pid WHERE r.draw=? ORDER BY r.created DESC LIMIT 40',
      id,
    )
  }
  return d
}
async function publicOverview(db, now) {
  const [[stats], cats, recent] = await db.batch([
    db.q(
      `SELECT count(*) AS total,
    coalesce(sum(CASE WHEN d.status='live' AND d.until>? AND h.ban='' THEN 1 ELSE 0 END),0) AS live,
    coalesce(sum(CASE WHEN d.status='completed' THEN 1 ELSE 0 END),0) AS completed,
    coalesce(sum(CASE WHEN d.status!='cancelled' THEN d.sold ELSE 0 END),0) AS sold
    ${cardJoin} WHERE ${publicDraw}`,
      now,
    ),
    db.q(
      'SELECT d.category,count(*) AS n FROM draws d WHERE ' +
        publicDraw +
        " AND d.status='live' AND d.until>? GROUP BY d.category ORDER BY n DESC",
      now,
    ),
    db.q(
      'SELECT d.id,d.title,d.category,d.status,d.quantity,d.winning,d.closed FROM draws d WHERE ' +
        publicDraw +
        " AND d.status='completed' ORDER BY d.closed DESC LIMIT 5",
    ),
  ])
  return { ...stats, cats, recent }
}
async function dashboard(db, p, now) {
  const manage = isAdmin(p)
  const [[stats], series, queue, [funds]] = await db.batch([
    db.q(
      `SELECT (SELECT count(*) FROM players) AS people,
     (SELECT count(*) FROM players WHERE seen>?) AS online,
     (SELECT count(*) FROM draws WHERE status='live') AS live,
     (SELECT count(*) FROM draws WHERE status='completed') AS done,
     (SELECT count(*) FROM draws WHERE status='frozen') AS frozen,
     (SELECT count(*) FROM draws WHERE status='handover') AS handover,
     (SELECT count(*) FROM tickets) AS sold`,
      now - 65000,
    ),
    db.q(
      'SELECT CAST(created/? AS INTEGER) AS day,count(*) AS n FROM tickets WHERE created>=? GROUP BY day ORDER BY day',
      DAY,
      (Math.floor(now / DAY) - 6) * DAY,
    ),
    db.q(
      'SELECT d.id,d.title,d.status,d.category,d.updated,h.name AS host ' +
        cardJoin +
        " WHERE d.status IN ('review','dispute') ORDER BY d.status ASC,d.updated LIMIT 6",
    ),
    manage
      ? db.q(`SELECT
       (SELECT coalesce(sum(coins),0) FROM players) AS wallets,
       (SELECT coalesce(sum(price*sold*10),0) FROM draws WHERE status IN ('live','frozen','handover','dispute')) AS held,
       (SELECT coalesce(sum(fee),0) FROM commissions) AS fees,
       (SELECT coalesce(sum(net),0) FROM commissions) AS payouts,
       (SELECT coalesce(sum(delta),0) FROM ledger WHERE kind IN ('adjust','topup')) AS issued,
       (SELECT coalesce(sum(delta),0) FROM ledger WHERE kind='refund') AS refunds,
       (SELECT coalesce(sum(paid)*10,0) FROM requests) AS topups`)
      : db.q('SELECT 1'),
  ])
  return { stats, series, queue, ...(manage ? { funds } : {}) }
}
async function adminPage(db, p, b, now) {
  requireStaff(p)
  const tab = b.tab || 'overview'
  if (tab === 'overview') return dashboard(db, p, now)
  if (!['draws', 'players', 'reports'].includes(tab)) requireAdmin(p)
  if (tab === 'settings') return {}
  const fields = [],
    args = [],
    q = search(b),
    mode = b.status
  const filter = (key, values) => {
    if (typeof mode === 'string' && Object.hasOwn(values, mode)) {
      fields.push(key + '=?')
      args.push(mode)
    }
  }
  let join,
    cols,
    order = 'r.created DESC,r.rowid DESC'
  if (tab === 'players') {
    cols = 'p.id,p.kind,p.name,p.face,p.role,p.ban,p.created,p.seen,p.rev' + (isAdmin(p) ? ',p.coins' : '')
    join = 'FROM players p'
    order = 'p.created DESC,p.id'
    filter('p.role', roles)
    if (mode === 'banned') fields.push("p.ban!=''")
    if (mode === 'member' || mode === 'guest') {
      fields.push('p.kind=?')
      args.push(mode)
    }
    match(fields, args, ['p.slug', 'p.id'], q)
  } else if (tab === 'draws') {
    join = cardJoin
    cols = cardCols + ',d.reason'
    order = 'd.updated DESC,d.id'
    filter('d.status', statuses)
    if (mode === 'hidden') fields.push('d.hidden=1 OR d.concealed=1')
    if (Object.hasOwn(categories, b.category)) {
      fields.push('d.category=?')
      args.push(b.category)
    }
    match(fields, args, ['d.lookup', 'h.slug', 'lower(d.id)'], q)
  } else if (tab === 'commissions') {
    cols = 'r.*,p.name,p.face,d.title'
    join = 'FROM commissions r JOIN players p ON p.id=r.owner JOIN draws d ON d.id=r.id'
    match(fields, args, ['p.slug', 'd.lookup', 'lower(r.id)'], q)
  } else if (tab === 'audit') {
    cols = 'r.*,p.name,p.face'
    join = 'FROM audit r JOIN players p ON p.id=r.actor'
    filter('r.kind', actionLabels)
    match(fields, args, ['p.slug', 'lower(r.ref)', 'r.detail'], q)
  } else if (['reports', 'requests', 'ledger'].includes(tab)) {
    const hasDraw = tab !== 'requests'
    cols = 'r.*,p.name,p.face,p.ban' + (hasDraw ? ',d.title' : '') + (tab === 'requests' ? ',p.coins' : '')
    join =
      'FROM ' + tab + ' r JOIN players p ON p.id=r.pid' + (hasDraw ? ' LEFT JOIN draws d ON d.id=r.draw' : '')
    filter(tab === 'ledger' ? 'r.kind' : 'r.status', tab === 'ledger' ? ledgerLabels : requestLabels)
    match(fields, args, ['p.slug', 'r.id', 'r.note', ...(hasDraw ? ['lower(r.draw)', 'd.lookup'] : [])], q)
  } else check(false, 'Неизвестный раздел.', 404)
  const list = await page(
    db,
    b,
    cols,
    join,
    fields.map((x) => '(' + x + ')'),
    args,
    order,
  )
  if (tab === 'draws') list.rows = list.rows.map(asCard)
  return list
}
async function accountPage(db, p, b) {
  if (!p) return {}
  const fields = ['pid=?'],
    args = [p.id]
  if (b.status && Object.hasOwn(ledgerLabels, b.status)) {
    fields.push('kind=?')
    args.push(b.status)
  }
  const ledger = await page(
    db,
    b,
    'id,delta,balance,kind,ref,note,draw,created',
    'FROM ledger',
    fields,
    args,
    'created DESC,rowid DESC',
    20,
  )
  const [requests, reports] = await db.batch([
    db.q(
      'SELECT id,amount,paid,note,reply,status,created,closed FROM requests WHERE pid=? ORDER BY created DESC LIMIT 30',
      p.id,
    ),
    db.q(
      'SELECT id,draw,note,reply,status,created,closed FROM reports WHERE pid=? ORDER BY created DESC LIMIT 30',
      p.id,
    ),
  ])
  return { ledger, requests, reports }
}
export async function sync(db, p, sso, b, now) {
  const config = await readConfig(db)
  const result = { now, config, me: me(p), signed: sso.signed, isOwner: sso.root }
  if (p) {
    const [[pending], [n], alerts] = await db.batch([
      db.q('SELECT id,amount,note,created FROM requests WHERE pending=?', p.id),
      db.q('SELECT count(*) AS n FROM notices WHERE pid=? AND seen=0', p.id),
      db.q(
        'SELECT id,message,kind,link,created,seen FROM notices WHERE pid=? ORDER BY created DESC,rowid DESC LIMIT 40',
        p.id,
      ),
    ])
    Object.assign(result, { pending: pending || null, unread: n.n, alerts })
  }
  if (isStaff(p)) {
    result.attention = await db.one(
      "SELECT (SELECT count(*) FROM draws WHERE status='review') AS review,(SELECT count(*) FROM draws WHERE status='dispute') AS dispute,(SELECT count(*) FROM reports WHERE status='pending') AS reports" +
        (isAdmin(p) ? ",(SELECT count(*) FROM requests WHERE status='pending') AS requests" : ''),
    )
  }
  switch (b.page) {
    case 'admin':
      if (isStaff(p)) result.admin = await adminPage(db, p, b, now)
      else result.overview = await publicOverview(db, now)
      break
    case 'wallet':
      result.wallet = await accountPage(db, p, b)
      break
    case 'draw':
      result.draw = await detail(db, p, b)
      break
    case 'create':
    case 'guide':
    case 'rules':
      break
    default:
      result.list = await catalog(db, p, b, now)
  }
  return result
}
