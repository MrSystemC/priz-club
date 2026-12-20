import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Clock3,
  Flag as Banner,
  Gift,
  HandCoins,
  Hash,
  LockKeyhole,
  MapPin,
  MessageSquare,
  Minus,
  PackageCheck,
  Pencil,
  Plus,
  RefreshCw,
  SearchCheck,
  Send,
  ShieldCheck,
  Shuffle,
  Ticket,
  Trophy,
} from 'lucide-react'
import {
  categories,
  coins,
  conditions,
  delivery,
  hash,
  isStaff,
  pretty,
  tickets,
  winningTicket,
} from '../lib/prizes.mjs'
import { countdown, dt, shareUrl, type Draw } from './model'
import { demoMode } from './demo'
import { useClub } from './state'
import { Amount, Avatar, Copy, Empty, Flag, Icon, Pager, Pl, Problem, Segments, StatusFlag } from './ui'
import { PrizeArt, Progress, Summary } from './Home'
import { Photo } from './Photo'
import { StaffControls } from './Moderation'
function Gallery({ d }: { d: Draw }) {
  const [index, set] = useState(0)
  return (
    <div className="stack small gallery">
      <PrizeArt category={d.category} photo={d.photos[index] || d.photos[0]} draw={d.id} title={d.title} />
      {d.photos.length > 1 && (
        <div className="photos">
          {d.photos.map((f, i) => (
            <button
              key={f}
              type="button"
              className="thumb"
              aria-label={'Фото ' + (i + 1)}
              aria-pressed={i === index}
              onClick={() => set(i)}
            >
              <Photo id={f} draw={d.id} />
            </button>
          ))}
        </div>
      )}
      {!d.photos.length && <small>Иллюстрация категории. Организатор не загрузил фотографии.</small>}
    </div>
  )
}
function Proof({ d }: { d: Draw }) {
  const [result, set] = useState<'ready' | 'ok' | 'wrong' | 'fail'>('ready')
  const check = async () => {
    if (!d.seed) return
    try {
      const same = (await hash(d.seed)) === d.commitment
      const n = await winningTicket(d.seed, d.id, d.quantity)
      set(same && n === d.winning ? 'ok' : 'wrong')
    } catch {
      set('fail')
    }
  }
  return (
    <div className="panel pad proof stack">
      <h3>
        <ShieldCheck />
        Проверка результата
      </h3>
      <p className="subtle">
        {d.seed
          ? 'Сверьте хеш с тем, который был опубликован перед началом продаж. Браузер может самостоятельно повторить выбор номера.'
          : 'До начала продаж клуб зафиксировал случайную строку. Сохраните её хеш сейчас, чтобы проверить результат после розыгрыша.'}
      </p>
      <div className="stack small">
        <small>Контрольный хеш SHA-256</small>
        <div className="row code-line">
          <code>{d.commitment}</code>
          <Copy value={d.commitment} compact />
        </div>
      </div>
      {d.seed && (
        <>
          <div className="stack small">
            <small>Раскрытая строка</small>
            <div className="row code-line">
              <code>{d.seed}</code>
              <Copy value={d.seed} compact />
            </div>
          </div>
          <button className="btn sun" onClick={check}>
            <SearchCheck />
            Проверить результат
          </button>
          {result === 'ok' ? (
            <p className="positive" role="status">
              Хеш совпал. Повторный расчёт дал билет №{d.winning}.
            </p>
          ) : (
            result !== 'ready' && (
              <Problem
                text={
                  result === 'wrong'
                    ? 'Результат не совпал. Обратитесь к администрации.'
                    : 'Не удалось выполнить проверку в браузере.'
                }
              />
            )
          )}
          <details className="rules">
            <summary>
              Алгоритм выбора
              <ChevronRight />
            </summary>
            <p>Посчитайте SHA-256 строки ниже в UTF-8. Последнее число — счётчик, начинается с 0.</p>
            <code className="formula">{'prizclub-v1|' + d.id + '|' + d.quantity + '|' + d.seed + '|0'}</code>
            <p>
              Прочитайте первые 8 шестнадцатеричных цифр как целое X. Если X ≥ ⌊2³² / N⌋ × N, увеличьте
              счётчик на 1 и повторите. Выиграл билет с номером 1 + остаток от деления X на N. Здесь N — весь
              тираж, {pretty(d.quantity)}.
            </p>
          </details>
        </>
      )}
    </div>
  )
}
function Chat({ d }: { d: Draw }) {
  const c = useClub(),
    [message, set] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const active = d.status === 'handover' || d.status === 'dispute'
  const side = d.won || d.ownerView
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [d.chat.at(-1)?.id])
  if (!side && (!isStaff(c.me) || d.status !== 'dispute')) return null
  return (
    <section className="panel pad stack chat">
      <h3>
        <MessageSquare />
        Чат передачи приза
      </h3>
      <p className="subtle">
        {side
          ? 'Чат видят организатор и победитель. При споре к нему получат доступ сотрудники. Не отправляйте пароли и банковские данные.'
          : 'Доступ на время спора. Сообщения видны обеим сторонам.'}
      </p>
      <div className="chat-log stack small" ref={ref} aria-live="polite">
        {!d.chat.length && <small>Сообщений пока нет.</small>}
        {d.chat.length === 100 && <small>Последние 100 сообщений</small>}
        {d.chat.map((m) => (
          <div key={m.id} className={m.pid === c.me?.id ? 'bubble own' : 'bubble'}>
            <div className="spread">
              <b>{m.name}</b>
              <time>{dt(m.created)}</time>
            </div>
            <p>{m.message}</p>
          </div>
        ))}
      </div>
      {active && side && !c.me?.ban && (
        <form
          className="row"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await c.run('chat', { id: d.id, message })) set('')
          }}
        >
          <input
            type="text"
            aria-label="Сообщение"
            value={message}
            onChange={(e) => set(e.target.value)}
            placeholder="Ваше сообщение…"
            maxLength={600}
            required
          />
          <button className="btn sun" disabled={!message.trim() || c.busy} aria-label="Отправить сообщение">
            <Send />
          </button>
        </form>
      )}
    </section>
  )
}
function Outcome({ d }: { d: Draw }) {
  const c = useClub()
  const [owner, winner] = [d.ownerView, d.won]
  return (
    <section
      className={'panel pad stack outcome ' + (d.status === 'cancelled' ? 'back' : d.won ? 'winning' : '')}
    >
      {d.status === 'cancelled' ? (
        <>
          <h3>Розыгрыш отменён</h3>
          <p>{d.reason}</p>
          {!!d.mine.length && <p>Вам возвращено {coins(d.mine.length * d.price * 10)}.</p>}
        </>
      ) : (
        <>
          <div className="row">
            <Trophy />
            <h3>{winner ? 'Вы выиграли!' : 'Победитель розыгрыша'}</h3>
          </div>
          <div className="spread winning-person">
            <Pl player={{ name: d.winName, face: d.winFace }} />
            <b>Билет №{d.winning}</b>
          </div>
          <small>Итоги подведены {dt(d.drawn, true)}</small>
          {d.status === 'completed' && (
            <p>
              <b>Передача подтверждена</b> · {dt(d.closed, true)}. Расчёты завершены.
            </p>
          )}
          {d.status === 'dispute' && (
            <p className="note">Администрация разбирает спор. Выплата приостановлена до решения.</p>
          )}
          {d.status === 'handover' && (owner || winner) && (
            <>
              <p>
                {owner
                  ? d.sent
                    ? 'Вы отметили передачу. Ждём подтверждения победителя.'
                    : 'Договоритесь с победителем в чате. Отметьте передачу только после отправки или вручения приза.'
                  : d.sent
                    ? 'Организатор отметил передачу. Подтвердите получение после проверки вещи.'
                    : 'Договоритесь с организатором о получении приза в чате.'}
              </p>
              <small>
                Срок {d.sent ? 'подтверждения' : 'передачи'} до {dt(d.until, true)}. Затем дело перейдёт
                администрации.
              </small>
              {owner && !d.sent && (
                <button
                  className="btn sun"
                  onClick={() =>
                    c.open({
                      kind: 'action',
                      title: 'Приз уже передан?',
                      body: 'Победителю придёт запрос на подтверждение получения. Проверьте, что вещь действительно отправлена или вручена.',
                      op: 'sent',
                      params: { id: d.id },
                      button: 'Да, передан',
                      success: 'Победитель получил уведомление',
                    })
                  }
                >
                  <PackageCheck />Я передал приз
                </button>
              )}
              {winner && !!d.sent && (
                <button
                  className="btn sun"
                  onClick={() =>
                    c.open({
                      kind: 'action',
                      title: 'Вы получили приз?',
                      body: 'Подтверждайте только после проверки вещи. Клуб перечислит монеты организатору и закроет сделку. Отменить выплату будет нельзя.',
                      op: 'received',
                      params: { id: d.id, confirm: true },
                      button: 'Получил приз',
                      success: 'Передача подтверждена, расчёты завершены',
                    })
                  }
                >
                  <Check />
                  Подтвердить получение
                </button>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
function Buy({ d }: { d: Draw }) {
  const c = useClub(),
    [mode, setMode] = useState('random'),
    [qty, setQty] = useState('1'),
    [chosen, choose] = useState<number[]>([]),
    [offset, page] = useState(0)
  const available = d.quantity - d.sold,
    remaining = d.cap - d.mine.length,
    max = Math.min(100, available, remaining)
  const manual = mode === 'manual',
    n = manual ? chosen.length : Number(qty)
  const valid = n >= 1 && n <= max && Number.isInteger(n)
  const used = new Set(d.taken),
    mine = new Set(d.mine)
  const conflict = manual && chosen.some((x) => used.has(x))
  const total = d.price * n * 10,
    short = !!c.me && total > c.me.coins
  const disabled = !c.data.config.purchases || !!c.me?.ban || d.hostBlocked
  const chance = Math.round((10000 * (d.mine.length + (valid ? n : 0))) / d.quantity) / 100
  if (disabled) return <p className="note">Продажа билетов приостановлена.</p>
  if (!max) return <p className="note">Вы купили максимум билетов по условиям организатора.</p>
  function order() {
    if (short) {
      c.open({ kind: 'topup' })
      return
    }
    if (!c.me) {
      c.open({ kind: 'profile' })
      return
    }
    c.open({
      kind: 'action',
      title: 'Подтвердите покупку',
      op: 'buy',
      params: { id: d.id, price: d.price, qty: n, ...(manual ? { numbers: chosen } : {}) },
      button: 'Купить за ' + pretty(n * d.price),
      body: (
        <>
          <h3>{d.title}</h3>
          <p>
            {tickets(n)} по {coins(d.price * 10)}.{' '}
            {manual ? 'Номера · ' + chosen.join(', ') : 'Свободные номера будут выбраны случайно.'}
          </p>
          <div className="spread">
            <b>К списанию</b>
            <Amount n={total} />
          </div>
          <div className="spread">
            Останется <Amount n={c.me.coins - total} />
          </div>
          <small>
            Проверьте город и условия получения. Покупку нельзя отменить отдельно. При отмене розыгрыша все
            монеты вернутся.
          </small>
        </>
      ),
      after: (reply) => c.open({ kind: 'receipt', reply }),
    })
  }
  return (
    <div className="buy stack">
      <Segments value={mode} options={{ random: 'Случайные', manual: 'По номерам' }} change={setMode} />
      {manual ? (
        <>
          <div className="spread">
            <b>
              Выбрано {chosen.length} из {max}
            </b>
            <button className="under" onClick={() => choose([])}>
              Очистить
            </button>
          </div>
          <div className="numbers">
            {Array.from({ length: Math.min(50, d.quantity - offset) }, (_, i) => offset + i + 1).map((x) => {
              const picked = chosen.includes(x)
              return (
                <button
                  type="button"
                  key={x}
                  className={mine.has(x) ? 'mine' : ''}
                  title={mine.has(x) ? 'Ваш билет' : used.has(x) ? 'Продан' : 'Билет №' + x}
                  disabled={!picked && (used.has(x) || n >= max)}
                  aria-pressed={picked}
                  onClick={() =>
                    choose(picked ? chosen.filter((y) => y !== x) : [...chosen, x].sort((a, b) => a - b))
                  }
                >
                  {x}
                </button>
              )
            })}
          </div>
          <small>Серые номера заняты. Ваши отмечены зелёным.</small>
          <Pager offset={offset} limit={50} total={d.quantity} onChange={page} />
          {!!chosen.length && <p className="selection">№ {chosen.join(', ')}</p>}
          {conflict && <Problem text="Один из номеров уже купили. Очистите выбор и укажите другие номера." />}
        </>
      ) : (
        <div className="stack small">
          <div className="spread">
            <b>Количество</b>
            <small>За раз до {max}</small>
          </div>
          <div className="counter">
            <Icon label="На один меньше" onClick={() => setQty(String(Math.max(n - 1, 1)))} disabled={n <= 1}>
              <Minus />
            </Icon>
            <input
              aria-label="Сколько билетов"
              inputMode="numeric"
              value={qty}
              maxLength={3}
              onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))}
            />
            <Icon label="На один больше" disabled={n >= max} onClick={() => setQty(String(n + 1))}>
              <Plus />
            </Icon>
          </div>
          <div className="quick-amounts">
            {[...new Set([1, 3, 5, 10, max])]
              .filter((x) => x <= max)
              .map((x) => (
                <button type="button" key={x} aria-pressed={n === x} onClick={() => setQty(String(x))}>
                  {x}
                </button>
              ))}
          </div>
          <small>
            <Shuffle />
            Система выберет свободные номера.
          </small>
          {!valid && <Problem text={'Укажите от 1 до ' + max + ' билетов.'} />}
        </div>
      )}
      {valid && (
        <>
          <div className="spread">
            <span>Шанс после покупки</span>
            <b>{chance.toLocaleString('ru-RU')}%</b>
          </div>
          <div className="spread">
            <b>Итого</b>
            <Amount n={total} />
          </div>
        </>
      )}
      {valid && short && <p className="note">Не хватает {coins(total - (c.me?.coins || 0))}.</p>}
      <button className="btn sun" onClick={order} disabled={!valid || conflict || c.busy}>
        {short ? (
          <>
            <HandCoins />
            Запрос на пополнение
          </>
        ) : (
          <>
            <Ticket />
            {c.me ? 'Купить билеты' : 'Войти и купить'}
          </>
        )}
      </button>
      <small>При отмене или неполном тираже вернём все игровые монеты.</small>
    </div>
  )
}
function HostTools({ d }: { d: Draw }) {
  const c = useClub()
  const review = d.status === 'review' || d.status === 'rejected'
  function edit() {
    const {
      id,
      rev,
      title,
      city,
      details,
      terms,
      hidden,
      category,
      quantity,
      price,
      condition,
      delivery,
      photos,
      duration,
      cap,
    } = d
    c.create({
      id,
      rev,
      title,
      city,
      details,
      terms,
      hidden: !!hidden,
      category,
      quantity,
      price,
      condition,
      delivery,
      photos,
      duration,
      cap,
    })
  }
  return (
    <div className="stack host-tools">
      <h3>
        <Gift />
        Ваш розыгрыш
      </h3>
      {d.status === 'review' && (
        <p>Заявка на проверке. После одобрения здесь появится ссылка для приглашения участников.</p>
      )}
      {d.reason && d.status !== 'cancelled' && <p className="note">{d.reason}</p>}
      {d.status !== 'cancelled' && <Summary price={d.price} count={d.quantity} />}
      {review && (
        <button className="btn" onClick={edit}>
          <Pencil />
          Изменить заявку
        </button>
      )}
      {!d.sold && (review || ['live', 'frozen'].includes(d.status)) && (
        <button
          className="under red"
          onClick={() =>
            c.open({
              kind: 'action',
              op: 'cancel',
              title: 'Отменить розыгрыш?',
              body: 'Лот будет закрыт. После отмены возобновить его нельзя.',
              params: { id: d.id },
              tone: 'coral',
              button: 'Отменить лот',
              success: 'Розыгрыш отменён',
            })
          }
        >
          Отменить розыгрыш
        </button>
      )}
    </div>
  )
}
export function DrawPage() {
  const c = useClub(),
    d = c.data.draw
  if (!d) return <Empty heading="Розыгрыш недоступен" />
  const ready = !!d.published,
    report = ready && (d.status !== 'cancelled' || d.ownerView || d.won)
  const paused = d.status === 'frozen',
    result = !!d.drawn || d.status === 'cancelled'
  return (
    <>
      <div className="section-head breadcrumb">
        <button
          className="text-button"
          onClick={() => (history.state?.fromClub ? history.back() : c.go(d.ownerView ? 'mine' : 'home'))}
        >
          <ArrowLeft />
          Назад
        </button>
        <div className="row">
          <StatusFlag status={d.status} />
          {!!d.hidden && (
            <Flag>
              <LockKeyhole />
              По ссылке
            </Flag>
          )}
          <Icon label="Обновить" onClick={c.reload}>
            <RefreshCw />
          </Icon>
        </div>
      </div>
      <div className="draw-grid">
        <div className="stack draw-left">
          <article className="panel pad stack">
            <div className="row">
              <span className="crumb">{categories[d.category]}</span>
              <Flag>{conditions[d.condition]}</Flag>
            </div>
            <h1>{d.title}</h1>
            <Gallery d={d} />
            <div className="spread host-line">
              <div className="row">
                <Avatar face={d.hostFace} />
                <div>
                  <small>Организатор</small>
                  <h3>{d.host}</h3>
                </div>
              </div>
              <span className="small-row">
                <MapPin />
                {d.city}
              </span>
            </div>
            <p>{d.details}</p>
            <div className="stack small">
              <h3>Получение приза</h3>
              <p>
                {delivery[d.delivery]} · {d.city}
              </p>
              {d.terms && <p>{d.terms}</p>}
            </div>
          </article>
          {isStaff(c.me) && <StaffControls d={d} />}
          {d.drawn > 0 && <Chat d={d} />}
          {!!d.commitment && d.status !== 'cancelled' && <Proof d={d} />}
        </div>
        <aside className="stack draw-side">
          {result && <Outcome d={d} />}
          <section className="panel pad stack checkout">
            <div className="spread">
              <h3>Цена билета</h3>
              <Amount n={d.price} whole />
            </div>
            <Progress d={d} />
            <div className="spread">
              <span>На один профиль</span>
              <b>до {pretty(d.cap)}</b>
            </div>
            {d.status === 'live' && (
              <div className="stack small">
                <div className="spread">
                  <span className="small-row">
                    <Clock3 />
                    Осталось
                  </span>
                  <b>{countdown(d.until - c.data.now)}</b>
                </div>
                <small>Продажа до {dt(d.until, true)} или пока не выкупят все билеты.</small>
              </div>
            )}
            {paused && <p className="note">Проверка клуба. Срок продажи остановлен.</p>}
            {!!d.mine.length && (
              <div className="receipt">
                <b>Ваши билеты · {d.mine.length}</b>
                <div>
                  {d.mine.map((n) => (
                    <span className={n === d.winning ? 'win' : ''} key={n}>
                      №{n}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {d.ownerView ? <HostTools d={d} /> : d.status === 'live' ? <Buy d={d} /> : null}
          </section>
          {ready && (
            <section className="panel pad stack share-card">
              <h3>
                <Hash />
                Код розыгрыша
              </h3>
              <div className="spread">
                <code>{d.id}</code>
                <Copy value={d.id} compact />
              </div>
              {demoMode ? (
                <small>Демо-лот доступен только в этой вкладке.</small>
              ) : (
                <Copy value={shareUrl(d.id)} label="Скопировать ссылку" />
              )}
              {!!d.hidden && <small>Лот доступен каждому, кто получил код или ссылку.</small>}
            </section>
          )}
          {report && (
            <button
              className="text-button"
              onClick={() =>
                c.need(() =>
                  c.open({
                    kind: 'action',
                    title: 'Помощь администрации',
                    op: 'report',
                    params: { id: d.id },
                    reason: 'note',
                    body:
                      d.status === 'handover' && (d.won || d.ownerView)
                        ? 'Обращение откроет спор и остановит выплату. Ответ появится в кошельке.'
                        : 'Опишите проблему с лотом. Ответ появится в кошельке в разделе «Обращения».',
                    button: 'Отправить',
                    success: 'Обращение отправлено',
                  }),
                )
              }
            >
              <Banner />
              Сообщить о проблеме
            </button>
          )}
        </aside>
      </div>
    </>
  )
}
