import { useState } from 'react'
import {
  ChevronRight,
  ClipboardCheck,
  Eye,
  EyeOff,
  HandCoins,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
  Undo2,
  XCircle,
} from 'lucide-react'
import { coins, isAdmin, isOwner, totals } from '../lib/prizes.mjs'
import { dt, type Card, type Confirm, type Draw, type Report } from './model'
import { useClub } from './state'
import { Pager, StatusFlag } from './ui'
export function Review({ d }: { d: Card }) {
  const c = useClub(),
    params = { id: d.id, rev: d.rev }
  return (
    <div className="row review-buttons">
      <button
        className="btn small sun"
        onClick={() =>
          c.open({
            kind: 'action',
            title: 'Опубликовать лот?',
            body: (
              <>
                <h3>{d.title}</h3>
                <p>
                  Организатор · {d.host}. Проверьте описание, фото и условия передачи. Сразу после одобрения
                  начнётся продажа {d.quantity} билетов по {coins(d.price * 10)}.
                </p>
                {!!d.hidden && <p>Доступ по коду или ссылке.</p>}
              </>
            ),
            op: 'publish',
            params,
            button: 'Опубликовать',
            success: 'Лот опубликован',
          })
        }
      >
        <ClipboardCheck />
        Одобрить
      </button>
      <button
        className="btn small"
        onClick={() =>
          c.open({
            kind: 'action',
            title: 'Вернуть на доработку',
            body: d.title,
            op: 'reject',
            params,
            reason: 'reason',
            button: 'Вернуть',
            success: 'Организатор получил замечание',
          })
        }
      >
        <Undo2 />
        Вернуть
      </button>
    </div>
  )
}
export function Answer({ r }: { r: Pick<Report, 'id' | 'note' | 'draw'> }) {
  const c = useClub()
  return (
    <button
      className="btn sun small"
      onClick={() =>
        c.open({
          kind: 'action',
          title: 'Ответить на обращение',
          body: (
            <>
              <p className="quote">{r.note}</p>
              <small>
                После ответа обращение закроется. Если открыт спор, отдельно примите решение о выплате или
                возврате в карточке лота.
              </small>
            </>
          ),
          op: 'respond',
          reason: 'reply',
          button: 'Ответить',
          params: { id: r.id },
          success: 'Ответ отправлен, обращение закрыто',
        })
      }
    >
      Ответить и закрыть
    </button>
  )
}
export function StaffControls({ d }: { d: Draw }) {
  const c = useClub(),
    admin = isAdmin(c.me),
    [offset, page] = useState(0)
  const self = (d.ownerView || d.mine.length > 0) && !isOwner(c.me)
  const closed = d.status === 'completed' || d.status === 'cancelled'
  const payout = totals(d.price, d.quantity)
  const open = (op: string, title: string, button: string, body: string, tone = 'sun') => {
    const m: Confirm = {
      kind: 'action',
      title,
      body,
      button,
      tone,
      op,
      params: { id: d.id, rev: d.rev, confirm: true },
      reason: 'reason',
      success: 'Решение сохранено в журнале',
    }
    c.open(m)
  }
  const show = (pid: string) => c.open({ kind: 'inspect', pid })
  return (
    <section className="panel pad stack controls">
      <div className="spread">
        <h3>
          <ShieldCheck />
          Управление лотом
        </h3>
        <StatusFlag status={d.status} />
      </div>
      <div className="spread">
        <span>Организатор</span>
        <button className="under" onClick={() => show(d.owner)}>
          {d.host}
        </button>
      </div>
      {d.winnerId && (
        <div className="spread">
          <span>Победитель</span>
          <button className="under" onClick={() => show(d.winnerId!)}>
            {d.winName}
          </button>
        </div>
      )}
      <div className="spread">
        <small>Код {d.id}</small>
        <small>Создан {dt(d.created, true)}</small>
      </div>
      <div className="spread">
        <span>Срок продажи</span>
        <b>{d.duration} дн.</b>
      </div>
      {d.reason && <p className="quote">{d.reason}</p>}
      {self ? (
        <p className="note">Лот с вашим участием должен проверить другой сотрудник.</p>
      ) : (
        <>
          {d.status === 'review' && <Review d={d} />}
          {d.status === 'live' && (
            <button
              className="btn"
              onClick={() =>
                open(
                  'freeze',
                  'Приостановить продажи?',
                  'Пауза',
                  'Продажи и таймер будут остановлены. Причина будет видна организатору.',
                )
              }
            >
              <Pause />
              Поставить на паузу
            </button>
          )}
          {d.status === 'frozen' && (
            <button
              className="btn sun"
              onClick={() =>
                open('resume', 'Продолжить продажи?', 'Возобновить', 'Срок продажи продлится на время паузы.')
              }
            >
              <Play />
              Возобновить
            </button>
          )}
          {d.status === 'handover' && (
            <button
              className="btn"
              onClick={() =>
                open(
                  'intervene',
                  'Открыть спор?',
                  'Открыть спор',
                  'Выплата будет приостановлена до решения администратора. Чат передачи станет доступен для проверки.',
                )
              }
            >
              <ShieldAlert />
              Открыть спор
            </button>
          )}
          {d.status === 'dispute' && admin && (
            <button
              className="btn sun"
              onClick={() =>
                open(
                  'payout',
                  'Подтвердить передачу?',
                  'Выплатить',
                  'Проверьте чат и доказательства передачи. Организатор получит ' +
                    coins(payout.net) +
                    ', клуб — ' +
                    coins(payout.fee) +
                    '. Решение окончательное.',
                )
              }
            >
              <HandCoins />
              Передача подтверждена
            </button>
          )}
          {!closed && admin && (
            <button
              className="btn coral"
              onClick={() =>
                open(
                  'cancel',
                  'Отменить розыгрыш?',
                  'Отменить лот',
                  d.sold
                    ? 'Вернём покупателям ' +
                        coins(d.price * d.sold * 10) +
                        '. Комиссия не удерживается. Причина будет видна участникам. Отменить решение нельзя.'
                    : 'Лот закроется без возможности возобновления. Причина будет видна организатору.',
                  'coral',
                )
              }
            >
              <XCircle />
              {d.sold ? 'Отменить с возвратами' : 'Отменить розыгрыш'}
            </button>
          )}
          {closed &&
            !!d.published &&
            (d.concealed ? (
              <button
                className="btn"
                onClick={() =>
                  open(
                    'restore',
                    'Открыть архивный лот?',
                    'Открыть',
                    'Прежний режим видимости будет восстановлен.',
                  )
                }
              >
                <Eye />
                Восстановить видимость
              </button>
            ) : (
              <button
                className="btn"
                onClick={() =>
                  open(
                    'conceal',
                    'Скрыть архивный лот?',
                    'Скрыть',
                    'Доступ останется у организатора, участников и сотрудников.',
                  )
                }
              >
                <EyeOff />
                Скрыть лот
              </button>
            ))}
        </>
      )}
      {!!d.holders?.length && (
        <details className="rules">
          <summary>
            Билеты и владельцы · {d.holders.length}
            <ChevronRight />
          </summary>
          <div className="stack small">
            {d.holders.slice(offset, offset + 20).map((h) => (
              <div className="spread holder" key={h.number}>
                <b>№{h.number}</b>
                <button className="under" onClick={() => show(h.pid)}>
                  {h.name}
                </button>
                <small>{dt(h.created)}</small>
              </div>
            ))}
            <Pager offset={offset} total={d.holders.length} limit={20} onChange={page} />
          </div>
        </details>
      )}
      {!!d.reports?.length && (
        <div className="stack">
          <h3>Обращения</h3>
          {d.reports.map((r) => (
            <div className="stack small quote" key={r.id}>
              <div className="spread">
                <b>{r.name}</b>
                <small>{dt(r.created)}</small>
              </div>
              <p>{r.note}</p>
              {r.status === 'pending' ? <Answer r={r} /> : <p>Ответ · {r.reply}</p>}
            </div>
          ))}
        </div>
      )}
      <button className="text-button" onClick={() => c.go('admin', { tab: 'draws' })}>
        Все розыгрыши
        <ChevronRight />
      </button>
    </section>
  )
}
