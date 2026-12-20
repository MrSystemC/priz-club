import { useState } from 'react'
import {
  ArrowRight,
  Bell,
  Check,
  ChevronRight,
  Gift,
  HandCoins,
  HelpCircle,
  KeyRound,
  LogIn,
  LogOut,
  Pencil,
  ShieldCheck,
  Ticket,
  Wallet,
} from 'lucide-react'
import { coins, pretty, roles, ticks } from '../lib/prizes.mjs'
import { dt, save, signIn, signOut, type Confirm, type DialogSpec, type Reply } from './model'
import { useClub } from './state'
import { demoMode } from './demo'
import { Amount, Avatar, Cta, Dialog, Empty, Flag, Select } from './ui'
import { Example } from './Home'
import { Inspect, RecordDialog } from './Inspect'
export function LoginButton({ name = 'Войти через ChatGPT' }: { name?: string }) {
  return (
    <a
      className="btn light"
      href={signIn()}
      target="_top"
      onClick={() => {
        try {
          sessionStorage.setItem('priz.login', '1')
        } catch {}
      }}
    >
      <LogIn />
      {name}
    </a>
  )
}
function Profile({ spec }: { spec: Extract<DialogSpec, { next?: () => void }> }) {
  const c = useClub(),
    { me, data } = c
  const [name, setName] = useState(me?.name || ''),
    [face, setFace] = useState(me?.face || 0)
  const edit = !!me
  return (
    <Dialog title={edit ? 'Изменить профиль' : data.signed ? 'Создайте профиль' : 'Вход в клуб'}>
      {!edit && !data.signed && (
        <>
          <LoginButton />
          <div className="or">или создайте гостевой профиль</div>
        </>
      )}
      {data.signed && !edit && (
        <div className="note">
          {data.isOwner
            ? 'Вы вошли как владелец клуба. Выберите ник для административных действий.'
            : 'Вход выполнен. Выберите имя для участия в клубе.'}
        </div>
      )}
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (
            await c.run(
              edit ? 'profile' : 'register',
              { name, face },
              edit ? 'Профиль обновлён' : 'Профиль создан',
            )
          )
            spec.next?.()
        }}
      >
        <label>
          Ник в клубе
          <input
            placeholder="Например, Лиса"
            name="name"
            autoComplete="nickname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            minLength={2}
            maxLength={20}
            required
          />
        </label>
        <div className="stack small">
          <span className="label">Аватар</span>
          <div className="avatars">
            {Array.from({ length: 6 }, (_, i) => (
              <button
                type="button"
                key={i}
                aria-label={'Аватар ' + (i + 1)}
                aria-pressed={i === face}
                onClick={() => setFace(i)}
              >
                <Avatar face={i} size={53} />
              </button>
            ))}
          </div>
        </div>
        {!data.signed && !edit && (
          <p className="subtle">
            Гостевой доступ хранится в этом браузере. Очистка данных удалит ключ. Для доступа с других
            устройств войдите через ChatGPT.
          </p>
        )}
        {!data.config.registrations && !data.isOwner && !edit ? (
          <p>Создание профилей временно закрыто.</p>
        ) : (
          <Cta submit disabled={name.trim().length < 2}>
            <Check />
            {edit ? 'Сохранить' : data.signed ? 'Создать профиль' : 'Продолжить как гость'}
          </Cta>
        )}
        {!edit && (
          <small>
            Выбирая ник, вы принимаете{' '}
            <button className="under" type="button" onClick={() => c.go('guide')}>
              правила клуба
            </button>
            . Ник виден другим участникам.
          </small>
        )}
      </form>
    </Dialog>
  )
}
function Account() {
  const c = useClub(),
    { me } = c
  return (
    <Dialog title="Профиль">
      {me ? (
        <div className="profile-summary spread">
          <div className="row">
            <Avatar face={me.face} size={50} />
            <div>
              <h3>{me.name}</h3>
              <span>{me.kind === 'guest' ? 'Гостевой профиль' : roles[me.role]}</span>
            </div>
          </div>
          <Amount n={me.coins} />
        </div>
      ) : (
        <Cta onClick={() => c.open({ kind: 'profile' })}>
          <LogIn />
          {c.data.signed ? 'Создать профиль' : 'Войти или создать профиль'}
        </Cta>
      )}
      <div className="profile-actions">
        {me && (
          <button onClick={() => c.open({ kind: 'edit' })}>
            <Pencil />
            Изменить профиль
            <ChevronRight />
          </button>
        )}
        <button onClick={() => c.go('wallet')}>
          <Wallet />
          Кошелёк
          <ChevronRight />
        </button>
        {me && (
          <button onClick={c.alerts}>
            <Bell />
            Уведомления
            <ChevronRight />
          </button>
        )}
        <button onClick={() => c.go('entries')}>
          <Ticket />
          Мои билеты
          <ChevronRight />
        </button>
        <button onClick={() => c.go('mine')}>
          <Gift />
          Мои лоты
          <ChevronRight />
        </button>
        <button onClick={() => c.go('guide')}>
          <HelpCircle />
          Правила
          <ChevronRight />
        </button>
        <button onClick={() => c.go('admin')}>
          <ShieldCheck />
          Админ-панель
          <ChevronRight />
        </button>
      </div>
      {me?.kind === 'guest' && (
        <>
          <p className="subtle">
            Это гостевой профиль. При первом входе с новой учётной записью ChatGPT ваш профиль и баланс
            сохранятся. Если на ней уже есть профиль, откроется он.
          </p>
          <LoginButton />
          {!me.coins && !c.data.pending && (
            <button
              className="under red"
              onClick={() =>
                c.open({
                  kind: 'action',
                  title: 'Удалить гостевой профиль?',
                  body: 'Можно удалить только профиль без операций, билетов и проверенных лотов. Отозванные запросы, отменённые до проверки лоты и загруженные фото исчезнут. Восстановить их будет нельзя.',
                  op: 'forget',
                  params: { confirm: true, pid: me.id },
                  button: 'Удалить',
                  tone: 'coral',
                  success: 'Гостевой профиль удалён',
                  after: () => {
                    save('key')
                    try {
                      sessionStorage.removeItem('priz.draft.new')
                    } catch {}
                    c.go('home', {}, true)
                  },
                })
              }
            >
              Удалить пустой гостевой профиль
            </button>
          )}
        </>
      )}
      {c.data.signed && !demoMode && (
        <a href={signOut} target="_top" className="btn light">
          <LogOut />
          Выйти из аккаунта
        </a>
      )}
      {demoMode && (
        <a href="/admin" className="btn light">
          Выйти из демоверсии
        </a>
      )}
    </Dialog>
  )
}
export function CancelDeposit({ id }: { id: string }) {
  const c = useClub()
  return (
    <button
      className="under red"
      onClick={() =>
        c.open({
          kind: 'action',
          title: 'Отозвать запрос?',
          body: 'После отзыва администрация не сможет начислить монеты по этому запросу.',
          op: 'withdraw',
          params: { id },
          button: 'Отозвать',
          tone: 'coral',
          success: 'Запрос отозван',
        })
      }
    >
      Отозвать запрос
    </button>
  )
}
function Deposit() {
  const c = useClub(),
    { pending, config } = c.data
  const [amount, change] = useState(String(Math.min(config.maxRequest, 500)))
  const [note, setNote] = useState('')
  return (
    <Dialog title="Запрос на пополнение">
      <div className="balance-line spread">
        Ваш баланс <Amount n={c.me?.coins || 0} />
      </div>
      {pending ? (
        <div className="stack">
          <Flag tone="yellow">На рассмотрении</Flag>
          <p>
            Запрос на {coins(pending.amount * 10)} отправлен {dt(pending.created)}. Ответ появится в кошельке
            и уведомлениях.
          </p>
          <CancelDeposit id={pending.id} />
          <button className="btn light" onClick={() => c.go('wallet')}>
            Мои запросы
          </button>
        </div>
      ) : (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault()
            await c.run('request', { amount: Number(amount), note }, 'Запрос отправлен администрации')
          }}
        >
          <label>
            Количество монет
            <input
              type="number"
              value={amount}
              onChange={(e) => change(e.target.value)}
              min={1}
              max={config.maxRequest}
              step={1}
              inputMode="numeric"
              required
            />
            <small>За один запрос до {pretty(config.maxRequest)} монет</small>
          </label>
          <div className="quick-amounts">
            {[100, 500, 1000, 2500]
              .filter((n) => n <= config.maxRequest)
              .map((n) => (
                <button type="button" key={n} aria-pressed={n === +amount} onClick={() => change(String(n))}>
                  {pretty(n)}
                </button>
              ))}
          </div>
          <label>
            Комментарий <span className="optional">Необязательно</span>
            <textarea
              value={note}
              maxLength={200}
              placeholder="Для участия в розыгрыше…"
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <small>
            Администрация может одобрить запрос полностью или частично. Монеты игровые. Оплаты и вывода денег
            нет.
          </small>
          <Cta submit disabled={!amount}>
            <HandCoins />
            Отправить запрос
          </Cta>
        </form>
      )}
    </Dialog>
  )
}
function Alerts() {
  const c = useClub()
  return (
    <Dialog title="Уведомления">
      {!c.data.alerts?.length ? (
        <Empty
          heading="Всё прочитано"
          body="Здесь появятся ответы администрации и события розыгрышей."
          art={null}
        />
      ) : (
        <div className="notices">
          {c.data.alerts.map((a) => (
            <button
              key={a.id}
              className={a.seen ? '' : 'fresh'}
              onClick={() =>
                a.link === 'wallet' ? c.go('wallet') : a.link ? c.draw(a.link) : c.open({ kind: 'account' })
              }
            >
              <Bell />
              <span>
                {a.message}
                <small>{dt(a.created)}</small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </div>
      )}
    </Dialog>
  )
}
function Code() {
  const c = useClub()
  const [code, setCode] = useState('')
  const normalized = code
    .split(/#draw\//i)
    .at(-1)!
    .toUpperCase()
    .replace(/[\s-]/gu, '')
  return (
    <Dialog title="Розыгрыш по коду">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          c.draw(normalized)
        }}
      >
        <label>
          Введите код или вставьте ссылку
          <input
            className="room-input"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="ABCD2EFGH3"
            required
            autoComplete="off"
            maxLength={250}
          />
        </label>
        <small>
          Код из 10 знаков можно получить у организатора. Для закрытого розыгрыша он нужен даже после входа в
          клуб.
        </small>
        <Cta submit disabled={!/^[A-HJ-NP-Z2-9]{10}$/.test(normalized)}>
          <KeyRound />
          Открыть розыгрыш
        </Cta>
      </form>
    </Dialog>
  )
}
function Help() {
  const c = useClub()
  return (
    <Dialog title="Как это работает" big>
      <div className="rule-list">
        <h3>1. Создание розыгрыша</h3>
        <p>
          Укажите приз, город, условия передачи, цену и число билетов. После проверки получите ссылку.
          Закрытый лот виден только по ссылке или коду.
        </p>
        <h3>2. Покупка билетов</h3>
        <p>
          Нажмите «+» у баланса и запросите игровые монеты. После одобрения выберите свободные номера или
          случайный билет.
        </p>
        <h3>3. Итоги и передача</h3>
        <p>
          После продажи всех билетов система выберет победителя. До подтверждения передачи монеты хранятся в
          резерве. Затем организатору поступит 90% сбора, клубу — 10%.
        </p>
        <p className="note">
          Если за отведённый срок раскупят только часть билетов, все монеты вернутся покупателям.
        </p>
      </div>
      <button className="btn" onClick={() => c.go('guide')}>
        Все правила <ArrowRight />
      </button>
    </Dialog>
  )
}
function Action({ spec: s }: { spec: Confirm }) {
  const c = useClub()
  const [reason, setReason] = useState(''),
    [amount, setAmount] = useState(s.amount === undefined ? '' : String(s.amount)),
    [role, setRole] = useState(s.role || 'player')
  const optional = s.op === 'approve'
  const min = s.reason === 'note' ? 5 : s.reason === 'message' ? 2 : 3
  const max =
    s.reason === 'message'
      ? 350
      : s.reason === 'note'
        ? 600
        : s.op === 'respond'
          ? 400
          : s.op === 'adjust' || s.reason === 'reply' || s.role || s.op === 'block' || s.op === 'unblock'
            ? 200
            : 300
  const change = s.op === 'adjust'
  const text =
    s.reason === 'message'
      ? 'Сообщение'
      : s.reason === 'reply'
        ? 'Ответ'
        : s.reason === 'note'
          ? 'Опишите проблему'
          : 'Причина'
  return (
    <Dialog title={s.title}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const r = await c.run(
            s.op,
            {
              ...s.params,
              ...(s.amount !== undefined ? { amount: Number(amount) } : {}),
              ...(s.reason ? { [s.reason]: reason } : {}),
              ...(s.role ? { role } : {}),
            },
            s.success || 'Готово',
          )
          if (r) s.after?.(r)
        }}
      >
        {typeof s.body === 'string' ? <p>{s.body}</p> : s.body}
        {s.role && (
          <label>
            Новая роль
            <Select
              label="Новая роль"
              options={{ player: roles.player, mod: roles.mod, admin: roles.admin }}
              value={role}
              onChange={setRole}
            />
          </label>
        )}
        {s.amount !== undefined && (
          <label>
            {change ? 'Изменение баланса' : 'Монет к начислению'}
            <input
              type="number"
              required
              inputMode={change ? 'text' : 'numeric'}
              min={change ? -1000000 : 1}
              max={s.max || 1000000}
              step={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            {change ? (
              <small>Для списания поставьте минус перед числом. Отрицательный баланс запрещён.</small>
            ) : (
              <small>Можно одобрить часть суммы. Максимум {pretty(s.max || 1000000)}.</small>
            )}
          </label>
        )}
        {s.reason && (
          <label>
            {text}
            {optional && <span className="optional">Необязательно</span>}
            <textarea
              required={!optional}
              minLength={optional ? 0 : min}
              maxLength={max}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <small>
              {reason.length} / {max}
            </small>
          </label>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn light" onClick={c.close} disabled={c.busy}>
            Назад
          </button>
          <button
            type="submit"
            className={'btn ' + (s.tone || 'sun')}
            disabled={
              c.busy ||
              !!(s.reason && !optional && reason.trim().length < min) ||
              !!(s.role && s.role === role) ||
              (change && !Number(amount))
            }
          >
            {c.busy ? 'Сохраняем…' : s.button}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
function Receipt({ reply }: { reply: Reply }) {
  const c = useClub()
  return (
    <Dialog title="Билеты куплены">
      <div className="success-art">
        <Check />
      </div>
      <div className="receipt">
        <b>Ваши номера</b>
        <div>
          {reply.numbers.map((n) => (
            <span key={n}>№{n}</span>
          ))}
        </div>
      </div>
      <div className="spread">
        <b>Списано</b>
        <Amount n={reply.cost} />
      </div>
      <div className="spread">
        <span>Остаток</span>
        <b>{ticks(c.me?.coins || 0)} мон.</b>
      </div>
      <small>Покупка {reply.order}</small>
      <Cta onClick={c.close}>{c.data.draw?.drawn ? 'Посмотреть результат' : 'Продолжить'}</Cta>
    </Dialog>
  )
}
export function Dialogs() {
  const c = useClub(),
    d = c.dialog
  if (!d) return null
  switch (d.kind) {
    case 'profile':
    case 'edit':
      return <Profile spec={d} />
    case 'account':
      return <Account />
    case 'alerts':
      return <Alerts />
    case 'code':
      return <Code />
    case 'help':
      return <Help />
    case 'topup':
      return <Deposit />
    case 'example':
      return <Example index={d.index} />
    case 'action':
      return <Action spec={d} />
    case 'inspect':
      return <Inspect pid={d.pid} />
    case 'record':
      return <RecordDialog tab={d.tab} item={d.item} />
    case 'receipt':
      return <Receipt reply={d.reply} />
  }
}
