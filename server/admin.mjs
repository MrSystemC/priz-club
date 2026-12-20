import { check, asInt, line, byId, uid, settings } from './db.mjs'
import { coins, isStaff, isAdmin, isOwner } from '../lib/prizes.mjs'
export const funds = ['withdraw', 'approve', 'decline', 'request']
export const management = ['adjust', 'role', 'respond', 'message', 'settings', 'block', 'unblock']
export async function finance(tx, p, b) {
  if (b.op === 'request') {
    const cfg = await tx.config()
    const amount = asInt(b.amount, 1, cfg.maxRequest)
    const note = line(b.note || '')
    check(
      tx.now - p.last_request >= 30000,
      'Новый запрос можно отправить через 30 секунд после предыдущего.',
      429,
    )
    const req = uid()
    tx.add(
      "INSERT INTO requests(id,pid,amount,note,status,pending,created) VALUES(?,?,?,?,'pending',?,?)",
      req,
      p.id,
      amount,
      note,
      p.id,
      tx.now,
    )
    tx.change(p, { last_request: tx.now })
    return { id: req }
  }
  const cancel = b.op === 'withdraw'
  check(cancel || isAdmin(p), 'Доступ только для администратора.', 403)
  const request = await tx.read('requests', b.id)
  check(request && request.status === 'pending', 'Запрос уже обработан.', 409)
  if (cancel) check(request.pid === p.id, 'Чужой запрос.', 403)
  else check(['approve', 'decline'].includes(b.op), 'Неизвестное действие.')
  const player = await tx.player(request.pid)
  const paid = b.op === 'approve' ? asInt(b.amount, 1, request.amount) : 0
  const status = cancel ? 'cancelled' : paid ? 'approved' : 'rejected'
  const reply = cancel ? '' : line(b.reply || '', paid ? 0 : 3)
  if (paid) {
    check(!player.ban, 'Нельзя пополнить счёт заблокированного участника.', 409)
    check(player.id !== p.id || isOwner(p), 'Свой запрос может одобрить только владелец.', 403)
    tx.money(player, paid * 10, 'topup', request.id, reply || 'Запрос на пополнение')
  }
  tx.update('requests', request, { pending: null, actor: p.id, closed: tx.now, status, paid, reply })
  if (!cancel) {
    tx.notice(
      player.id,
      (paid ? 'Начислено ' + coins(paid * 10) + '.' : 'Запрос отклонён.') + (reply ? ' ' + reply : ''),
      'wallet',
      'wallet',
    )
    tx.log(
      p,
      b.op,
      request.id,
      player.name + ' · ' + paid + ' из ' + request.amount + (reply ? ' · ' + reply : ''),
    )
  }
  return { ok: true }
}
export async function govern(tx, p, b) {
  check(isStaff(p), 'Недостаточно прав.', 403)
  const roleNames = { player: 'Участник', admin: 'Администратор', mod: 'Модератор' }
  if (b.op === 'respond') {
    const r = await tx.read('reports', b.id)
    check(r && r.status === 'pending', 'Это обращение уже закрыто.', 409)
    const d = await tx.read('draws', r.draw)
    check(
      ![r.pid, d.owner, d.winner].includes(p.id) || isOwner(p),
      'Спор должен разрешить другой сотрудник.',
      403,
    )
    const reply = line(b.reply, 3, 400)
    tx.update('reports', r, { status: 'closed', actor: p.id, closed: tx.now, reply })
    tx.notice(r.pid, 'Ответ по розыгрышу ' + r.draw + ' · ' + reply, 'report', r.draw)
    tx.log(p, b.op, r.id, r.draw + ' · ' + reply)
  } else if (b.op === 'settings') {
    check(isAdmin(p), 'Недостаточно прав.', 403)
    const previous = await tx.config()
    check(b.config && previous.rev === b.config.rev, 'Настройки изменились. Откройте раздел заново.', 409)
    const next = settings(b.config)
    if (previous.rev === -1) tx.add("INSERT INTO config(id,data) VALUES('main',?)", JSON.stringify(next))
    else tx.add("UPDATE config SET data=?,rev=rev+1 WHERE id='main'", JSON.stringify(next))
    const diff = Object.keys(next).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(previous[k]))
    check(diff.length, 'Настройки уже сохранены.')
    const labels = {
      creation: 'Приём лотов',
      registrations: 'Регистрация',
      purchases: 'Продажи',
      maxCount: 'Тираж',
      maxPrice: 'Цена',
      maxOpen: 'Лотов у организатора',
      maxRequest: 'Макс. запрос',
      disabled: 'Отключены',
      banner: 'Объявление',
    }
    tx.log(
      p,
      'settings',
      'main',
      diff
        .map(
          (k) =>
            labels[k] +
            ' — ' +
            (typeof next[k] === 'boolean' ? (next[k] ? 'да' : 'нет') : String(next[k]) || 'нет'),
        )
        .join(' · '),
    )
  } else {
    const target = await tx.player(byId(b.pid))
    const log = (description) => tx.log(p, b.op, target.id, target.name + ' · ' + description)
    if (b.op === 'role') {
      check(
        isOwner(p) && target.role !== 'owner' && target.kind === 'member' && target.id !== p.id,
        'Сотрудником можно сделать только участника с входом через ChatGPT. Роли назначает владелец.',
        403,
      )
      check(
        typeof b.role === 'string' &&
          Object.hasOwn(roleNames, b.role) &&
          !target.ban &&
          target.role !== b.role,
        'Укажите новую роль активного участника.',
      )
      const reason = line(b.reason, 3)
      tx.change(target, { role: b.role })
      tx.notice(target.id, 'Назначена роль «' + roleNames[b.role] + '».', 'info')
      log(roleNames[b.role] + ' · ' + reason)
    } else if (b.op === 'adjust') {
      check(isAdmin(p) && (target.role === 'player' || isOwner(p)), 'Недостаточно прав.', 403)
      check(!target.ban, 'Сначала разблокируйте профиль.')
      const amount = asInt(b.amount, -1000000, 1000000)
      check(amount !== 0, 'Укажите ненулевую сумму.')
      const reason = line(b.reason, 3)
      tx.money(target, amount * 10, 'adjust', uid(), reason)
      tx.notice(
        target.id,
        'Корректировка баланса ' + (amount > 0 ? '+' : '') + amount + ' · ' + reason,
        'wallet',
        'wallet',
      )
      log((amount > 0 ? '+' : '') + amount + ' · ' + reason)
    } else if (b.op === 'block' || b.op === 'unblock') {
      check(
        target.id !== p.id && target.role !== 'owner' && (target.role === 'player' || isOwner(p)),
        'Доступ к профилю ограничен.',
        403,
      )
      const reason = line(b.reason, 3)
      check(b.op === 'block' ? !target.ban : !!target.ban, 'Статус участника уже изменился.', 409)
      if (b.op === 'block') {
        const open = "SELECT 1 FROM draws WHERE (owner=? OR winner=?) AND status IN ('live','handover')"
        check(
          !(await tx.db.one(open, target.id, target.id)),
          'Сначала поставьте активные лоты участника на паузу и передайте на проверку незакрытые выдачи призов.',
          409,
        )
        tx.guard('NOT EXISTS(' + open + ')', target.id, target.id)
      }
      tx.change(target, { ban: b.op === 'block' ? reason : '' })
      tx.notice(
        target.id,
        (b.op === 'block' ? 'Доступ ограничен. ' : 'Доступ восстановлен. ') + reason,
        'info',
      )
      log(reason)
    } else if (b.op === 'message') {
      const msg = line(b.message, 2, 350)
      tx.notice(target.id, 'Администрация · ' + msg, 'info')
      log(msg)
    } else check(false, 'Неизвестная операция.', 404)
  }
  return { ok: true }
}
