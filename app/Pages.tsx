import { useState } from 'react'
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ClipboardCheck,
  Coins,
  Flag as Banner,
  Gift,
  HandCoins,
  HelpCircle,
  LockKeyhole,
  MessagesSquare,
  Plus,
  SearchCheck,
  ShieldCheck,
  Ticket,
  Wallet as Pouch,
} from 'lucide-react'
import { coins, ledgerLabels, requestLabels, ticks } from '../lib/prizes.mjs'
import { dt, type Entry, type Deposit, type Report } from './model'
import { useClub } from './state'
import { Gate } from './Home'
import { Amount, Empty, Flag, Heading, Pager, Segments, Select } from './ui'
import { CancelDeposit } from './Dialogs'
export function Movement({ e }: { e: Entry }) {
  const c = useClub(),
    plus = e.delta > 0
  return (
    <div className="movement">
      <span className={'m-icon' + (plus ? '' : ' minus')}>{plus ? <ArrowDownLeft /> : <ArrowUpRight />}</span>
      <div className="grow">
        <strong>{ledgerLabels[e.kind]}</strong>
        <p>
          {e.draw ? (
            <button className="under" onClick={() => c.draw(e.draw)}>
              {e.note}
            </button>
          ) : (
            e.note
          )}
        </p>
        <small>{dt(e.created, true)}</small>
      </div>
      <div className="end-text">
        <strong className={plus ? 'positive' : ''}>
          {plus ? '+' : ''}
          {ticks(e.delta)}
        </strong>
        <small>Баланс {ticks(e.balance)}</small>
      </div>
    </div>
  )
}
function Request({ r }: { r: Deposit }) {
  return (
    <div className="ticket">
      <div className="spread">
        <b>{coins(r.amount * 10)}</b>
        <Flag tone={r.status === 'pending' ? 'yellow' : r.status === 'approved' ? 'green' : ''}>
          {requestLabels[r.status as keyof typeof requestLabels]}
        </Flag>
      </div>
      <time>{dt(r.created, true)}</time>
      {r.note && <p>{r.note}</p>}
      {!!r.paid && <b className="positive">Начислено {coins(r.paid * 10)}</b>}
      {r.reply && <p>Ответ клуба · {r.reply}</p>}
      {r.status === 'pending' && <CancelDeposit id={r.id} />}
    </div>
  )
}
export function Feedback({ r }: { r: Report }) {
  const c = useClub()
  return (
    <div className="ticket">
      <div className="spread">
        <button className="under" onClick={() => c.draw(r.draw)}>
          {r.draw}
        </button>
        <Flag tone={r.status === 'pending' ? 'yellow' : 'green'}>
          {r.status === 'pending' ? 'Открыто' : 'Закрыто'}
        </Flag>
      </div>
      <time>{dt(r.created, true)}</time>
      <p>{r.note}</p>
      {r.reply && (
        <p>
          <b>Ответ клуба</b> · {r.reply}
        </p>
      )}
    </div>
  )
}
export function Wallet() {
  const c = useClub(),
    { wallet: w, pending } = c.data
  const [mode, set] = useState('ledger')
  if (!c.me || !w?.ledger)
    return (
      <>
        <Heading>Кошелёк</Heading>
        <Gate />
      </>
    )
  const list = w.ledger
  return (
    <>
      <Heading>Кошелёк</Heading>
      <div className="wallet-grid">
        <div className="wallet-side">
          <div className="panel wallet-card">
            <i className="dots" />
            <span>Игровой баланс</span>
            <Amount n={c.me.coins} />
            {pending && (
              <div className="spread">
                <b>Запрошено</b>
                <Amount n={pending.amount} whole />
              </div>
            )}
            <button className="btn sun block" onClick={() => c.open({ kind: 'topup' })}>
              {pending ? <ClipboardCheck /> : <Plus />}
              {pending ? 'Статус запроса' : 'Запрос на пополнение'}
            </button>
          </div>
          <p className="note">
            <HandCoins />
            Монеты начисляет администрация. Обмена на деньги и вывода средств нет.
          </p>
          <button className="btn light" onClick={() => c.go('entries')}>
            <Ticket />
            Мои билеты
          </button>
        </div>
        <div className="wallet-list">
          <Segments
            value={mode}
            options={{ ledger: 'Операции', requests: 'Запросы', reports: 'Обращения' }}
            change={set}
          />
          {mode === 'ledger' && (
            <div className="spread">
              <h2>История</h2>
              <Select
                label="Вид операции"
                options={{ '': 'Все операции', ...ledgerLabels }}
                value={c.query.status || ''}
                onChange={(status) => c.filter({ status })}
              />
            </div>
          )}
          <div className="panel records">
            {mode === 'ledger' ? (
              list.rows.length ? (
                list.rows.map((e) => <Movement e={e} key={e.id} />)
              ) : (
                <Empty
                  heading="Операций пока нет"
                  body="После первого пополнения или покупки здесь появится история."
                />
              )
            ) : mode === 'requests' ? (
              w.requests.length ? (
                w.requests.map((r) => <Request key={r.id} r={r} />)
              ) : (
                <Empty
                  heading="Запросов пока нет"
                  body="Чтобы получить монеты, отправьте запрос на пополнение."
                />
              )
            ) : w.reports.length ? (
              w.reports.map((r) => <Feedback key={r.id} r={r} />)
            ) : (
              <Empty heading="Обращений пока нет" body="Сообщить о проблеме можно в карточке розыгрыша." />
            )}
          </div>
          {mode === 'ledger' ? (
            <Pager
              total={list.total}
              limit={list.size}
              offset={list.offset}
              onChange={(offset) => c.filter({ offset })}
            />
          ) : (
            <small>Показаны последние 30 записей.</small>
          )}
        </div>
      </div>
    </>
  )
}
const guide = [
  [
    Gift,
    'Что можно выставить',
    'Предлагайте только собственные вещи, которые вы вправе передать. Опишите состояние, дефекты, комплектацию, город, сроки и условия доставки. Запрещены деньги, финансовые услуги, оружие, опасные и незаконные товары, чужие данные и товары с возрастными ограничениями. Организатор отвечает за достоверность описания и соблюдение местных правил.',
  ],
  [
    ShieldCheck,
    'Публикация и проверка',
    'Каждый лот проверяет сотрудник. До публикации можно исправить описание или отозвать заявку в разделе «Мои лоты». После публикации цена и тираж фиксируются. Перед покупкой проверьте условия и город. Модерация не гарантирует доставку или соответствие вещи описанию.',
  ],
  [
    LockKeyhole,
    'Закрытые розыгрыши',
    'Закрытый лот не попадает на витрину. Его можно открыть по коду или ссылке, в том числе без профиля. Любой, кому переслали ссылку или код, сможет посмотреть лот. Для покупки билетов потребуется профиль.',
  ],
  [
    Coins,
    'Запрос на пополнение',
    'Кнопка «+» у баланса открывает форму запроса. Для каждого профиля возможен один открытый запрос. Администратор может подтвердить всю сумму, начислить часть или отказать с объяснением. У клуба нет платёжных реквизитов и кассы. Никому не перечисляйте деньги за монеты или за выдачу выигрыша.',
  ],
  [
    Ticket,
    'Покупка и шансы',
    'Выберите свободные номера вручную или доверьте выбор системе. Все билеты равноправны. Ваш шанс равен числу ваших билетов, делённому на весь тираж. Например, 5 билетов из 100 дают шанс 5%. Организатор не может участвовать в своём лоте. Частичная отмена покупки не предусмотрена.',
  ],
  [
    SearchCheck,
    'Как проверить победителя',
    'При публикации сервер генерирует случайную строку и публикует её SHA-256. После продажи последнего билета открывает строку и выбирает один номер по опубликованному алгоритму. В карточке нажмите «Проверить результат». Браузер сверит исходный хеш и пересчитает номер. Сохраните хеш до окончания продаж для независимой проверки.',
  ],
  [
    MessagesSquare,
    'Как передать приз',
    'Организатор и победитель увидят закрытый чат. Организатор передаёт или отправляет вещь и отмечает передачу. Победитель подтверждает получение только после проверки приза. На каждый из этих этапов отводится семь суток. При задержке или обращении одной из сторон клуб открывает спор и приостанавливает расчёты. Сотрудники могут читать чат во время спора.',
  ],
  [
    Pouch,
    'Комиссия и возвраты',
    'Цена целого билета указана в игровых монетах. Сбор хранится в резерве до подтверждения передачи. Организатор получает 90% суммы всех билетов, клуб получает 10%. Например, при 15 билетах по 3 монеты сбор составит 45, комиссия 4,5, а организатор получит 40,5 монеты. Монеты не обмениваются на деньги.',
  ],
  [
    Banner,
    'Срок продажи и споры',
    'Если весь тираж не продан за отведённый срок, система при ближайшем обновлении отменяет лот и возвращает все монеты. Пауза останавливает отсчёт срока продажи. При споре администрация проверяет обстоятельства и либо подтверждает расчёт за приз, либо отменяет лот и возвращает покупателям монеты без комиссии. Кнопка «Сообщить о проблеме» находится на странице лота.',
  ],
  [
    HelpCircle,
    'Профиль и данные',
    'Ник, аватар и результат розыгрыша могут быть видны другим людям. Не размещайте контакты в описании и на фото. Для связи используйте чат передачи. Сотрудники никогда не просят коды входа или пароли. Гостевой доступ хранится в этом браузере. До очистки данных войдите через ChatGPT, чтобы сохранить профиль. Для двух платформ используются отдельные балансы.',
  ],
] as const
export function Guide() {
  const c = useClub()
  return (
    <>
      <Heading
        actions={
          <button className="btn sun" onClick={() => c.go('home')}>
            На витрину
            <ArrowRight />
          </button>
        }
      >
        Правила клуба
      </Heading>
      <article className="panel pad guide">
        <p className="note">
          <HandCoins />
          Участие возможно только за игровые монеты, которые бесплатно начисляет администрация по запросу.
        </p>
        {guide.map(([I, title, body]) => (
          <details key={title} className="rules" open={title === guide[0][1]}>
            <summary>
              <I />
              {title}
              <ChevronRight />
            </summary>
            <p>{body}</p>
          </details>
        ))}
      </article>
    </>
  )
}
