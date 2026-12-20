import { check, byCode, asInt, choice, line, uid, atomic } from './db.mjs'
import {
  categories,
  delivery,
  conditions,
  drawCode,
  winningTicket,
  totals,
  random,
  hash,
  sample,
  DAY,
  HANDOVER,
  coins,
  isStaff,
  isAdmin,
  isOwner,
} from '../lib/prizes.mjs'
const openTasks = "status IN ('review','live','frozen','handover','dispute')"
export const validNames = [
  'submit',
  'publish',
  'reject',
  'cancel',
  'freeze',
  'resume',
  'buy',
  'sent',
  'received',
  'chat',
  'report',
  'intervene',
  'payout',
  'conceal',
  'restore',
]
const contestReason = (b) => line(b.reason, 3, 300)
const participant = (p, d) => p.id === d.owner || p.id === d.winner
export const requireDraw = async (tx, id) => {
  const d = await tx.read('draws', byCode(id))
  check(d, 'Розыгрыш не найден.', 404, 'missing')
  return d
}
function noteAll(tx, d, msg) {
  tx.add(
    `INSERT INTO notices(id,pid,message,kind,link,created)
 SELECT lower(hex(randomblob(12))),t.pid,?,'draw',?,? FROM tickets t WHERE t.draw=? GROUP BY t.pid`,
    msg,
    d.id,
    tx.now,
    d.id,
  )
}
function update(tx, d, updates) {
  tx.update('draws', d, { updated: tx.now, ...updates })
}
function validateFields(b, cfg) {
  const category = choice(b.category, categories)
  check(!cfg.disabled.includes(category), 'Публикации в этой категории временно отключены.', 409)
  const condition = choice(b.condition, conditions)
  const method = choice(b.delivery, delivery)
  const quantity = asInt(b.quantity, 2, cfg.maxCount)
  const duration = asInt(b.duration, 1, 30)
  const cap = asInt(b.cap ?? quantity, 1, quantity)
  const price = asInt(b.price, 1, cfg.maxPrice)
  const title = line(b.title, 3, 70),
    details = line(b.details, 15, 1800),
    city = line(b.city, 2, 70),
    terms = line(b.terms ?? '', 0, 400)
  const photos = b.photos || []
  check(
    Array.isArray(photos) &&
      photos.length <= 3 &&
      photos.every((i) => typeof i === 'string' && /^[a-f0-9]{24}$/.test(i)) &&
      new Set(photos).size === photos.length,
    'Добавьте до трёх разных фотографий.',
  )
  check(b.accepted === true, 'Подтвердите, что можете передать приз и принимаете условия проведения.')
  return {
    category,
    condition,
    delivery: method,
    quantity,
    price,
    duration,
    cap,
    title,
    details,
    city,
    terms,
    hidden: b.hidden === true ? 1 : 0,
    photos: JSON.stringify(photos),
    lookup: (title + ' ' + city).toLocaleLowerCase('ru'),
  }
}
async function submit(tx, p, b) {
  const cfg = await tx.config()
  check(cfg.creation, 'Создание розыгрышей на паузе.', 409)
  const v = validateFields(b, cfg)
  const prior = b.id ? await requireDraw(tx, b.id) : null
  if (prior) {
    check(
      prior.owner === p.id && ['review', 'rejected'].includes(prior.status),
      'Эту заявку уже нельзя изменить.',
      403,
    )
    check(b.rev === prior.rev, 'Заявка была изменена. Откройте её заново.', 409, 'conflict')
  } else check(tx.now - p.last_draw >= 3000, 'Между публикациями должно пройти три секунды.', 429)
  if (prior?.status !== 'review') {
    const sql = 'SELECT count(*) AS n FROM draws WHERE owner=? AND ' + openTasks
    const { n } = await tx.db.one(sql, p.id)
    check(n < cfg.maxOpen, 'Достигнут лимит одновременных розыгрышей.', 409)
    tx.guard('(' + sql + ')<?', p.id, cfg.maxOpen)
  }
  const id = prior?.id || drawCode()
  const identifiers = JSON.parse(v.photos)
  for (const key of identifiers) {
    const file = await tx.read('photos', key)
    check(file?.pid === p.id && (!file.draw || file.draw === id), 'Фотография недоступна.', 403)
    if (!file.draw) tx.update('photos', file, { draw: id })
  }
  if (prior) {
    for (const key of JSON.parse(prior.photos))
      if (!identifiers.includes(key))
        tx.add('UPDATE photos SET draw=NULL,rev=rev+1 WHERE id=? AND draw=?', key, id)
    update(tx, prior, { ...v, status: 'review', reason: '' })
  } else {
    const fields = { id, ...v, owner: p.id, status: 'review', created: tx.now, updated: tx.now }
    tx.add(
      'INSERT INTO draws(' +
        Object.keys(fields).join(',') +
        ') VALUES(' +
        Object.keys(fields)
          .map(() => '?')
          .join(',') +
        ')',
      ...Object.values(fields),
    )
  }
  tx.change(p, { last_draw: tx.now })
  return { id, status: 'review' }
}
async function buy(tx, p, d, b) {
  const cfg = await tx.config()
  check(cfg.purchases, 'Покупки временно приостановлены.', 409)
  check(
    d.status === 'live' && d.until > tx.now && !d.concealed,
    'Продажа билетов завершена или приостановлена.',
    409,
    'closed',
  )
  check(d.owner !== p.id, 'Организатор не может участвовать в своём розыгрыше.', 403)
  check(d.price === b.price, 'Проверьте цену билета.', 409, 'conflict')
  check(!(await tx.player(d.owner)).ban, 'Организатор временно недоступен.', 409)
  const qty = asInt(b.qty, 1, Math.min(100, d.quantity))
  check(d.sold + qty <= d.quantity, 'Осталось меньше свободных билетов. Обновите список.', 409, 'taken')
  const rows = await tx.db.all('SELECT number,pid FROM tickets WHERE draw=?', d.id)
  check(
    rows.filter((t) => t.pid === p.id).length + qty <= d.cap,
    'Превышен лимит билетов на одного участника.',
    409,
    'limit',
  )
  const used = new Set(rows.map((r) => r.number))
  let chosen = []
  if (b.numbers !== undefined) {
    check(
      Array.isArray(b.numbers) && b.numbers.length === qty && new Set(b.numbers).size === qty,
      'Выберите разные номера билетов.',
    )
    chosen = b.numbers.map((v) => asInt(v, 1, d.quantity))
    check(
      chosen.every((n) => !used.has(n)),
      'Один из номеров уже занят. Выберите другой.',
      409,
      'taken',
    )
  } else {
    const options = Array.from({ length: d.quantity }, (_, i) => i + 1).filter((n) => !used.has(n))
    check(options.length >= qty, 'Изменилась доступность билетов.', 409, 'taken')
    for (let i = 0; i < qty; i++) chosen.push(options.splice(sample(options.length), 1)[0])
  }
  const order = uid(),
    cost = totals(d.price, qty).gross
  tx.money(p, -cost, 'buy', order, d.title + ' · ' + qty + ' шт.', d.id)
  tx.add(
    'INSERT INTO tickets(draw,number,pid,order_id,created) SELECT ?,value,?,?,? FROM json_each(?)',
    d.id,
    p.id,
    order,
    tx.now,
    JSON.stringify(chosen),
  )
  const sold = d.sold + qty
  if (sold === d.quantity) {
    const winning = await winningTicket(d.seed, d.id, d.quantity)
    const winner = chosen.includes(winning) ? p.id : rows.find((t) => t.number === winning)?.pid
    check(!!winner, 'Расчёт обновляется. Повторите покупку.', 409, 'conflict')
    update(tx, d, { sold, winning, winner, status: 'handover', drawn: tx.now, until: tx.now + HANDOVER })
    noteAll(tx, d, '«' + d.title + '» · победил билет №' + winning + '. Результат доступен для проверки.')
    tx.notice(d.owner, 'Все билеты проданы. Передайте приз «' + d.title + '» победителю.', 'draw', d.id)
    tx.notice(
      winner,
      'Поздравляем! Ваш билет №' + winning + ' выиграл «' + d.title + '». Свяжитесь с организатором.',
      'draw',
      d.id,
    )
  } else update(tx, d, { sold })
  return { id: d.id, numbers: chosen.sort((a, b) => a - b), cost, order }
}
function refund(tx, d, why) {
  check(!['cancelled', 'completed'].includes(d.status), 'Розыгрыш уже закрыт.', 409)
  if (d.sold) {
    // The draw revision fixes the ticket set. In one atomic batch, credit current balances
    // directly in SQL before adding exactly one journal entry per buyer.
    tx.add(
      `UPDATE players SET coins=coins+?*(SELECT count(*) FROM tickets WHERE draw=? AND pid=players.id),rev=rev+1
     WHERE id IN (SELECT pid FROM tickets WHERE draw=?)`,
      d.price * 10,
      d.id,
      d.id,
    )
    tx.add(
      `INSERT INTO ledger(id,pid,delta,balance,kind,ref,note,draw,created)
    SELECT lower(hex(randomblob(12))),p.id,count(*)*?,p.coins,'refund',?,?,?,? FROM tickets t JOIN players p ON p.id=t.pid WHERE t.draw=? GROUP BY p.id,p.coins`,
      d.price * 10,
      d.id,
      d.title + ' · ' + why,
      d.id,
      tx.now,
      d.id,
    )
    noteAll(tx, d, 'По розыгрышу «' + d.title + '» все монеты возвращены. ' + why)
  }
  tx.notice(d.owner, 'Розыгрыш «' + d.title + '» отменён. ' + why, 'draw', d.id)
  update(tx, d, { status: 'cancelled', reason: why, until: 0, closed: tx.now })
}
async function release(tx, d, why) {
  check(
    ['handover', 'dispute'].includes(d.status) && d.sold === d.quantity && d.winner,
    'Розыгрыш не готов к выплате.',
    409,
    'closed',
  )
  const payout = totals(d.price, d.quantity)
  const creator = await tx.player(d.owner)
  tx.money(creator, payout.net, 'payout', d.id, d.title + ' · за вычетом 10%', d.id)
  tx.add(
    'INSERT INTO commissions(id,owner,gross,fee,net,created) VALUES(?,?,?,?,?,?)',
    d.id,
    creator.id,
    payout.gross,
    payout.fee,
    payout.net,
    tx.now,
  )
  tx.notice(
    d.owner,
    '«' + d.title + '» · вам начислено ' + coins(payout.net) + '. Комиссия · ' + coins(payout.fee) + '.',
    'draw',
    d.id,
  )
  tx.notice(d.winner, 'Передача приза «' + d.title + '» подтверждена.', 'draw', d.id)
  update(tx, d, { status: 'completed', reason: why, closed: tx.now, until: 0 })
}
function dispute(tx, d, why) {
  update(tx, d, { status: 'dispute', until: 0, reason: why })
  for (const pid of [d.owner, d.winner])
    tx.notice(pid, '«' + d.title + '» · передача приза на проверке. Выплата приостановлена.', 'draw', d.id)
}
async function feedback(tx, p, d, b) {
  check(d.published && (d.status !== 'cancelled' || participant(p, d)), 'Обращение недоступно.', 403)
  check(tx.now - p.last_report >= 30000, 'Повторить обращение можно через 30 секунд.', 429)
  const msg = line(b.note, 5, 600)
  const r = await tx.db.one(
    "SELECT 1 AS yes FROM reports WHERE pid=? AND draw=? AND status='pending'",
    p.id,
    d.id,
  )
  check(!r, 'Предыдущее обращение ещё на рассмотрении.', 409)
  tx.change(p, { last_report: tx.now })
  tx.add(
    "INSERT INTO reports(id,pid,draw,note,status,created) VALUES(?,?,?,?,'pending',?)",
    uid(),
    p.id,
    d.id,
    msg,
    tx.now,
  )
  if (d.status === 'handover' && participant(p, d)) dispute(tx, d, 'Запрошена помощь администрации')
  return { ok: true }
}
export async function actOnDraw(tx, p, b) {
  if (b.op === 'submit') return submit(tx, p, b)
  const d = await requireDraw(tx, b.id)
  const op = b.op
  const side = participant(p, d)
  if (op === 'buy') return buy(tx, p, d, b)
  if (op === 'report') return feedback(tx, p, d, b)
  if (op === 'chat') {
    check(
      side && ['handover', 'dispute'].includes(d.status),
      'Переписка доступна только организатору и победителю до закрытия.',
      403,
    )
    check(tx.now - p.last_chat >= 1200, 'Сообщения отправляются слишком часто.', 429)
    const msg = line(b.message, 1, 600)
    tx.add('INSERT INTO chat(id,draw,pid,message,created) VALUES(?,?,?,?,?)', uid(), d.id, p.id, msg, tx.now)
    tx.change(p, { last_chat: tx.now })
    tx.notice(
      p.id === d.owner ? d.winner : d.owner,
      'Новое сообщение о передаче приза «' + d.title + '».',
      'draw',
      d.id,
    )
    return { ok: true }
  }
  if (op === 'sent') {
    check(
      d.owner === p.id && d.status === 'handover' && !d.sent,
      'Отправку отмечает организатор один раз.',
      403,
    )
    update(tx, d, { sent: tx.now, until: tx.now + HANDOVER })
    tx.notice(
      d.winner,
      'Организатор отметил отправку «' + d.title + '». Подтвердите только после получения.',
      'draw',
      d.id,
    )
    return { ok: true }
  }
  if (op === 'received') {
    check(
      d.winner === p.id && d.status === 'handover' && d.sent && b.confirm === true,
      'Подтверждение доступно победителю после отметки о передаче.',
      403,
    )
    await release(tx, d, 'Победитель подтвердил получение')
    return { ok: true }
  }
  if (
    op === 'cancel' &&
    d.owner === p.id &&
    !d.sold &&
    ['review', 'rejected', 'live', 'frozen'].includes(d.status)
  ) {
    refund(tx, d, 'Отмена организатором')
    return { ok: true }
  }
  check(isStaff(p), 'Действие доступно сотрудникам.', 403)
  check(b.rev === d.rev, 'Данные обновились. Откройте свежую карточку.', 409, 'conflict')
  const self =
    side || !!(await tx.db.one('SELECT 1 AS yes FROM tickets WHERE draw=? AND pid=? LIMIT 1', d.id, p.id))
  check(!self || isOwner(p), 'Дело участника должен рассмотреть другой сотрудник.', 403)
  let why = ''
  if (op === 'publish' || op === 'reject') {
    check(d.status === 'review', 'Статус заявки уже изменился.', 409)
    if (op === 'reject') {
      why = contestReason(b)
      update(tx, d, { status: 'rejected', reason: why })
      tx.notice(d.owner, 'Заявка «' + d.title + '» отправлена на доработку. ' + why, 'draw', d.id)
    } else {
      const cfg = await tx.config()
      check(
        !cfg.disabled.includes(d.category) && d.quantity <= cfg.maxCount && d.price <= cfg.maxPrice,
        'Условия выходят за действующие лимиты. Верните заявку на доработку.',
        409,
      )
      check(!(await tx.player(d.owner)).ban, 'Организатор заблокирован.', 409)
      const seed = random(32)
      update(tx, d, {
        status: 'live',
        published: tx.now,
        until: tx.now + d.duration * DAY,
        reason: '',
        seed,
        commitment: await hash(seed),
      })
      tx.notice(
        d.owner,
        'Розыгрыш «' + d.title + '» опубликован. Теперь можно приглашать участников.',
        'draw',
        d.id,
      )
    }
  } else {
    why = contestReason(b)
    if (op === 'freeze') {
      check(d.status === 'live' && d.until > tx.now, 'Поставить на паузу можно активный розыгрыш.', 409)
      update(tx, d, { status: 'frozen', frozen: tx.now, reason: why })
      tx.notice(d.owner, 'Пауза «' + d.title + '». ' + why, 'draw', d.id)
    } else if (op === 'resume') {
      check(
        d.status === 'frozen' && !(await tx.player(d.owner)).ban,
        'Возобновить этот розыгрыш нельзя.',
        409,
      )
      update(tx, d, { status: 'live', until: d.until + tx.now - d.frozen, frozen: 0, reason: '' })
      tx.notice(d.owner, 'Розыгрыш «' + d.title + '» возобновлён.', 'draw', d.id)
    } else if (op === 'intervene') {
      check(d.status === 'handover', 'Передача уже завершена или проверяется.', 409)
      dispute(tx, d, 'Проверка по инициативе администрации')
    } else if (op === 'cancel') {
      check(isAdmin(p), 'Отмена с возвратами доступна администратору.', 403)
      refund(tx, d, why)
    } else if (op === 'payout') {
      check(
        isAdmin(p) && d.status === 'dispute' && b.confirm === true,
        'Подтвердить передачу в споре может администратор.',
        403,
      )
      await release(tx, d, 'Решение администрации о передаче приза')
    } else if (op === 'conceal' || op === 'restore') {
      check(
        d.published &&
          ['completed', 'cancelled'].includes(d.status) &&
          Number(op === 'restore') === d.concealed,
        'Скрыть можно только архивный розыгрыш. Для активного используйте паузу.',
        409,
      )
      update(tx, d, { concealed: op === 'conceal' ? 1 : 0 })
    } else check(false, 'Неизвестная операция.', 404)
  }
  tx.log(p, op, d.id, d.title + (why ? ' · ' + why : ''))
  return { ok: true }
}
export async function expire(db, id) {
  return atomic(db, async (tx) => {
    const d = await tx.read('draws', id)
    if (!d || !d.until || d.until > tx.now) return false
    if (d.status === 'live') refund(tx, d, 'Не все билеты разобраны в срок')
    else if (d.status === 'handover') dispute(tx, d, 'Срок подтверждения истёк')
    else return false
    return true
  })
}
export async function settleDue(db, now, id) {
  if (id) {
    const row = await db.one(
      "SELECT id FROM draws WHERE id=? AND status IN ('live','handover') AND until<=?",
      byCode(id),
      now,
    )
    if (row) await expire(db, row.id)
    return
  }
  const tasks = await db.all(
    "SELECT id FROM draws WHERE status IN ('live','handover') AND until<=? ORDER BY until LIMIT 2",
    now,
  )
  for (const r of tasks) await expire(db, r.id)
}
