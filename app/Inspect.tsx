import { useEffect, useState } from 'react'
import {
  BadgeCheck,
  Ban,
  Check,
  ChevronRight,
  Gift,
  HandCoins,
  Mail,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react'
import {
  actionLabels,
  coins,
  isAdmin,
  isOwner,
  ledgerLabels,
  requestLabels,
  roles,
  ticks,
} from '../lib/prizes.mjs'
import { call, dt, err, tabs, type AdminItem, type Inspection, type Tab } from './model'
import { useClub } from './state'
import { Amount, Avatar, Copy, Dialog, Flag, Pl, Problem, Spinner, StatusFlag } from './ui'
import { Answer } from './Moderation'
export function Inspect({ pid }: { pid: string }) {
  const c = useClub(),
    [info, set] = useState<Inspection>(),
    [error, fail] = useState('')
  useEffect(() => {
    let active = true
    call<Inspection>('inspect', { pid })
      .then((d) => {
        if (active) set(d)
      })
      .catch((e) => {
        if (active) fail(err(e))
      })
    return () => {
      active = false
    }
  }, [pid])
  const p = info?.player,
    owner = isOwner(c.me)
  if (!info || !p)
    return <Dialog title="Профиль участника">{error ? <Problem text={error} /> : <Spinner />}</Dialog>
  const allowed = p.role === 'player' || owner
  const other = p.id !== c.me?.id && p.role !== 'owner'
  const params = { pid: p.id }
  return (
    <Dialog title="Профиль участника" big>
      <div className="profile-summary spread">
        <div className="row">
          <Avatar face={p.face} size={52} />
          <div>
            <h3>{p.name}</h3>
            <span>
              {roles[p.role]} · {p.kind === 'member' ? 'ChatGPT' : 'Гость'}
            </span>
          </div>
        </div>
        {isAdmin(c.me) && <Amount n={p.coins} />}
      </div>
      <div className="stack small">
        <small>
          Профиль с {dt(p.created, true)} · Активность {dt(p.seen || 0)}
        </small>
        <div className="row">
          <code>{p.id}</code>
          <Copy value={p.id} compact />
        </div>
        {p.ban && <p className="problem">Доступ ограничен · {p.ban}</p>}
      </div>
      <div className="admin-buttons">
        <button
          className="btn small"
          onClick={() =>
            c.open({
              kind: 'action',
              title: 'Уведомление участнику',
              body: p.name,
              op: 'message',
              button: 'Отправить',
              reason: 'message',
              params,
              success: 'Уведомление отправлено',
            })
          }
        >
          <Mail />
          Написать
        </button>
        {isAdmin(c.me) && allowed && !p.ban && (
          <button
            className="btn small"
            onClick={() =>
              c.open({
                kind: 'action',
                title: 'Корректировка баланса',
                body: p.name + ' · Сейчас ' + coins(p.coins),
                op: 'adjust',
                params,
                amount: 0,
                reason: 'reason',
                button: 'Изменить',
                success: 'Баланс обновлён',
              })
            }
          >
            <HandCoins />
            Баланс
          </button>
        )}
        {owner && other && p.kind === 'member' && !p.ban && (
          <button
            className="btn small"
            onClick={() =>
              c.open({
                kind: 'action',
                title: 'Назначить роль',
                body:
                  p.name +
                  ' · Модератор проверяет лоты и обращения. Администратор также управляет монетами и настройками.',
                op: 'role',
                params,
                role: p.role,
                button: 'Назначить',
                reason: 'reason',
                success: 'Права изменены',
              })
            }
          >
            <ShieldCheck />
            Роль
          </button>
        )}
        {other && allowed && (
          <button
            className="btn small"
            onClick={() =>
              c.open({
                kind: 'action',
                title: p.ban ? 'Восстановить доступ?' : 'Ограничить доступ?',
                body:
                  p.name +
                  ' · ' +
                  (p.ban
                    ? 'Профиль снова сможет участвовать.'
                    : 'Перед блокировкой приостановите активные лоты и переведите незакрытые передачи в спор.'),
                op: p.ban ? 'unblock' : 'block',
                params,
                button: p.ban ? 'Восстановить' : 'Ограничить',
                tone: p.ban ? 'sun' : 'coral',
                reason: 'reason',
                success: 'Статус доступа изменён',
              })
            }
          >
            {p.ban ? <BadgeCheck /> : <Ban />}
            {p.ban ? 'Разблокировать' : 'Заблокировать'}
          </button>
        )}
      </div>
      {p.kind === 'guest' && owner && (
        <small>Назначить роль можно после привязки профиля к аккаунту ChatGPT.</small>
      )}
      {info.draws.length > 0 && (
        <details className="rules">
          <summary>
            Последние лоты <ChevronRight />
          </summary>
          {info.draws.map((d) => (
            <button key={d.id} className="admin-compact" onClick={() => c.draw(d.id)}>
              <span className="ell">{d.title}</span>
              <StatusFlag status={d.status} />
            </button>
          ))}
        </details>
      )}
      {info.entries.length > 0 && (
        <details className="rules">
          <summary>
            Участие <ChevronRight />
          </summary>
          {info.entries.map((d) => (
            <button key={d.id} className="admin-compact" onClick={() => c.draw(d.id)}>
              <span className="ell">{d.title}</span>
              <b>×{d.count}</b>
            </button>
          ))}
        </details>
      )}
      {!!info.ledger?.length && (
        <details className="rules">
          <summary>
            Последние операции <ChevronRight />
          </summary>
          <div className="stack small">
            {info.ledger.map((l) => (
              <div key={l.id} className="spread">
                <div>
                  <b>{ledgerLabels[l.kind]}</b> <small>{dt(l.created)}</small>
                  <p className="subtle">{l.note}</p>
                </div>
                <b>
                  {l.delta > 0 ? '+' : ''}
                  {ticks(l.delta)}
                </b>
              </div>
            ))}
          </div>
        </details>
      )}
      {!!info.requests?.length && (
        <details className="rules">
          <summary>
            Запросы на пополнение
            <ChevronRight />
          </summary>
          <div className="stack small">
            {info.requests.map((r) => (
              <div key={r.id} className="spread">
                <small>{dt(r.created)}</small>
                <Flag>{requestLabels[r.status as keyof typeof requestLabels]}</Flag>
                <b>
                  {r.paid} / {r.amount}
                </b>
              </div>
            ))}
          </div>
        </details>
      )}
      {!!info.reports?.length && (
        <details className="rules">
          <summary>
            Обращения <ChevronRight />
          </summary>
          <div className="stack small">
            {info.reports.map((r) => (
              <button className="admin-compact" key={r.id} onClick={() => c.draw(r.draw)}>
                {r.note}
                <ChevronRight />
              </button>
            ))}
          </div>
        </details>
      )}
    </Dialog>
  )
}
export function RequestActions({ r }: { r: AdminItem }) {
  const c = useClub(),
    params = { id: r.id }
  const body = (
    <>
      <Pl player={r} />
      <div className="spread">
        Запрошено <Amount n={r.amount} whole />
      </div>
      <div className="spread">
        Текущий баланс <Amount n={r.coins} />
      </div>
      {r.note && <p className="quote">{r.note}</p>}
    </>
  )
  const own = c.me?.id === r.pid && !isOwner(c.me)
  return (
    <div className="row request-buttons">
      <button
        className="btn small sun"
        disabled={!!r.ban || own}
        onClick={() =>
          c.open({
            kind: 'action',
            op: 'approve',
            params,
            title: 'Одобрить пополнение',
            amount: r.amount,
            max: r.amount,
            reason: 'reply',
            body,
            button: 'Начислить',
            success: 'Монеты начислены',
          })
        }
      >
        <Check />
        Одобрить
      </button>
      <button
        className="btn small"
        onClick={() =>
          c.open({
            kind: 'action',
            op: 'decline',
            params,
            title: 'Отклонить запрос',
            reason: 'reply',
            body,
            tone: 'coral',
            button: 'Отклонить',
            success: 'Запрос отклонён',
          })
        }
      >
        <X />
        Отказать
      </button>
    </div>
  )
}
export function RecordDialog({ tab, item: r }: { tab: Tab; item: AdminItem }) {
  const c = useClub(),
    pid = r.pid || r.owner || r.actor
  const id = tab === 'commissions' ? r.id : r.draw
  const ledger = ledgerLabels[r.kind as keyof typeof ledgerLabels],
    action = actionLabels[r.kind as keyof typeof actionLabels]
  return (
    <Dialog title={tabs[tab]}>
      <div className="spread">
        <button onClick={() => c.open({ kind: 'inspect', pid })}>
          <Pl player={r} />
          <ChevronRight />
        </button>
        <small>{dt(r.created, true)}</small>
      </div>
      <div className="row">
        <code className="grow">{r.id}</code>
        <Copy value={r.id} compact />
      </div>
      {r.status && <Flag>{requestLabels[r.status as keyof typeof requestLabels]}</Flag>}
      {r.note && <p className="quote">{r.note}</p>}
      {r.reply && <p>Ответ · {r.reply}</p>}
      {!!r.closed && <small>Закрыто {dt(r.closed, true)}</small>}
      {tab === 'requests' && (
        <>
          <div className="spread">
            <b>Запрошено</b>
            <Amount n={r.amount} whole />
          </div>
          <div className="spread">
            <span>Начислено</span>
            <Amount n={r.paid} whole />
          </div>
          {r.ban && <p className="problem">Профиль заблокирован</p>}
          {r.status === 'pending' && <RequestActions r={r} />}
        </>
      )}
      {tab === 'commissions' && (
        <>
          <div className="spread">
            Сбор
            <Amount n={r.gross} />
          </div>
          <div className="spread">
            Выплата организатору
            <Amount n={r.net} />
          </div>
          <div className="spread">
            <b>Комиссия 10%</b>
            <Amount n={r.fee} />
          </div>
        </>
      )}
      {tab === 'ledger' && (
        <>
          <div className="spread">
            <b>{ledger}</b>
            <strong>
              {r.delta > 0 ? '+' : ''}
              {ticks(r.delta)}
            </strong>
          </div>
          <div className="spread">
            Баланс после операции
            <Amount n={r.balance} />
          </div>
        </>
      )}
      {tab === 'audit' && (
        <>
          <h3>{action || r.kind}</h3>
          <p className="quote">{r.detail}</p>
        </>
      )}
      {r.ref && (
        <div className="row">
          <span className="grow">Связь · {r.ref}</span>
          <Copy value={r.ref} compact />
        </div>
      )}
      {id && (
        <button className="btn" onClick={() => c.draw(id)}>
          <Gift />
          {r.title || id}
        </button>
      )}
      {tab === 'reports' && r.status === 'pending' && <Answer r={r} />}
      {pid && (
        <button className="text-button" onClick={() => c.open({ kind: 'inspect', pid })}>
          <UserRound />
          Профиль участника
        </button>
      )}
    </Dialog>
  )
}
