import { useState, type ReactNode } from 'react'
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Clock3,
  KeyRound,
  LockKeyhole,
  MapPin,
  Plus,
  Search,
  SlidersHorizontal,
  Ticket,
  Trophy,
  X,
} from 'lucide-react'
import { categories, delivery, demos, pretty, ticks, tickets, totals } from '../lib/prizes.mjs'
import { countdown, type Card, type Category, type Draft } from './model'
import { useClub } from './state'
import { demoMode } from './demo'
import { Photo } from './Photo'
import {
  Amount,
  Art,
  Coin,
  Dialog,
  Empty,
  Flag,
  Heading,
  Icon,
  Pager,
  Segments,
  Select,
  StatusFlag,
} from './ui'
export function Glint({ style = '' }: { style?: string }) {
  return (
    <svg className={'glint ' + style} aria-hidden="true" viewBox="0 0 42 48">
      <path
        d="M21 2 Q24 21 40 24 Q23 28 21 46 Q18 28 2 24 Q18 21 21 2Z"
        fill="#fffdf3"
        stroke="#18181c"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}
function Intro({ onCreate, allowed }: { onCreate: () => void; allowed: boolean }) {
  const c = useClub()
  return (
    <section className="panel hero">
      <div className="hero-illustration" aria-hidden="true">
        <svg className="bang" viewBox="0 0 356 278" fill="none">
          <path
            d="m22 146 42-11-34-28 55 5-23-56 53 24 6-54 42 47L200 5l6 65 78-49-33 59 64-11-29 36 58 22-43 20 34 44-57-10 12 57-47-33-8 60-47-45-28 53-13-61-65 42 26-51-85 25 43-49-53 4 41-22Z"
            fill="#fffcee"
            stroke="#1b191d"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </svg>
        <Art art="ticket" />
        <Glint style="s1" />
        <Glint style="s2" />
        <Glint style="s3" />
        <span className="dinks" />
        <span className="dinks d2" />
      </div>
      <div className="hero-content">
        <h1>
          Разыграйте
          <br />
          свою вещь!
        </h1>
        <p>Задайте цену и количество билетов. Когда купят последний, определим победителя.</p>
        <div className="row hero-actions">
          <button className="btn ink" onClick={onCreate} disabled={!allowed}>
            <Plus />
            Создать розыгрыш
          </button>
          <button className="how" onClick={() => c.open({ kind: 'help' })}>
            <CircleHelp />
            Как это работает
          </button>
        </div>
      </div>
    </section>
  )
}
export function Summary({ price, count, large = false }: { price: number; count: number; large?: boolean }) {
  const { gross, fee, net } = totals(price, count)
  return (
    <div className={'money-summary' + (large ? ' large' : '')}>
      <div>
        <span>Сбор за все билеты</span>
        <b>{ticks(gross)}</b>
      </div>
      <div>
        <span>Комиссия 10%</span>
        <b>−{ticks(fee)}</b>
      </div>
      <div>
        <strong>Вы получите</strong>
        <Amount n={net} />
      </div>
    </div>
  )
}
function Hero() {
  const c = useClub(),
    cfg = c.data.config
  const [price, setPrice] = useState(String(Math.min(50, cfg.maxPrice)))
  const [count, setCount] = useState(String(Math.min(100, cfg.maxCount)))
  const valid = +price >= 1 && +price <= cfg.maxPrice && +count >= 2 && +count <= cfg.maxCount
  return (
    <div className="home-feature">
      <Intro
        onCreate={() => c.create(valid ? { price: +price, quantity: +count } : {})}
        allowed={cfg.creation}
      />
      <aside className="panel calc">
        <h2>
          <Calculator />
          Калькулятор
        </h2>
        <div className="calc-fields">
          <label>
            Цена билета
            <span>
              <input
                aria-label="Цена билета"
                inputMode="numeric"
                min={1}
                max={cfg.maxPrice}
                maxLength={7}
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
              />
              <Coin />
            </span>
          </label>
          <label>
            Билетов
            <span>
              <input
                aria-label="Количество билетов"
                inputMode="numeric"
                min={2}
                max={cfg.maxCount}
                maxLength={4}
                value={count}
                onChange={(e) => setCount(e.target.value.replace(/\D/g, ''))}
              />
              <Ticket />
            </span>
          </label>
        </div>
        {valid ? (
          <Summary price={+price} count={+count} />
        ) : (
          <p className="invalid-calc">
            От 1 до {pretty(cfg.maxPrice)} монет за билет. Количество — от 2 до {pretty(cfg.maxCount)}.
          </p>
        )}
      </aside>
    </div>
  )
}
export function PrizeArt({
  category,
  photo,
  title,
  draw,
  children,
}: {
  category: Category
  photo?: string
  title: string
  draw?: string
  children?: ReactNode
}) {
  return (
    <div className={'prize-art tone-' + category + (photo ? ' with-photo' : '')}>
      {photo ? (
        <Photo id={photo} title={title} draw={draw} />
      ) : (
        <>
          <Art art={category} />
          <Glint style="s1" />
          <Glint style="s2" />
        </>
      )}
      {children}
    </div>
  )
}
export function Progress({ d }: { d: Pick<Card, 'sold' | 'quantity'> }) {
  return (
    <div className="progress">
      <div className="spread">
        <span>Продано</span>
        <b>
          {pretty(d.sold)} из {pretty(d.quantity)}
        </b>
      </div>
      <progress value={d.sold} max={d.quantity} aria-label="Продано билетов" />
    </div>
  )
}
export function PrizeCard({ d, index }: { d?: Card; index?: number }) {
  const c = useClub()
  const v = d || (demos[index!] as Draft)
  const winning = d?.numbers?.includes(d.winning)
  return (
    <button
      className="prize-card panel"
      onClick={() => (d ? c.draw(d.id) : c.open({ kind: 'example', index: index! }))}
    >
      <PrizeArt category={v.category} photo={d?.photos[0]} title={v.title} draw={d?.id}>
        {d ? (
          <div className="card-badge">
            {winning ? (
              <Flag tone="yellow">
                <Trophy />
                Ваш выигрыш
              </Flag>
            ) : (
              <StatusFlag status={d.status} />
            )}
          </div>
        ) : (
          <span className="sample-stamp">Пример</span>
        )}
        {!!d?.hidden && (
          <span className="secret">
            <LockKeyhole />
          </span>
        )}
      </PrizeArt>
      <div className="prize-body">
        <h3>{v.title}</h3>
        <div className="card-meta">
          <span>
            <MapPin />
            {v.city}
          </span>
          <span>
            {d && d.status === 'live' ? (
              <>
                <Clock3 />
                {countdown(d.until - c.data.now)}
              </>
            ) : (
              <>
                <Ticket />
                {tickets(v.quantity)}
              </>
            )}
          </span>
        </div>
        {d && <Progress d={d} />}
        {d?.numbers && (
          <div className="mine-numbers">
            Мои номера · {d.numbers.slice(0, 5).join(', ')}
            {d.numbers.length > 5 ? '…' : ''}
          </div>
        )}
        <div className="spread card-bottom">
          <div>
            <Amount n={v.price} whole />
            <small>за билет</small>
          </div>
          <span className="card-arrow">
            <ArrowRight />
          </span>
        </div>
      </div>
    </button>
  )
}
export function Example({ index }: { index: number }) {
  const c = useClub(),
    v = demos[index] as Draft
  return (
    <Dialog title="Пример розыгрыша" custom="example">
      <PrizeArt category={v.category} title={v.title} />
      <div className="spread">
        <h3>{v.title}</h3>
        <span className="small-row">
          <MapPin />
          {v.city}
        </span>
      </div>
      <p>{v.details}</p>
      <div className="spread">
        <span>{tickets(v.quantity)}</span>
        <Amount n={v.price} whole />
      </div>
      <Summary price={v.price} count={v.quantity} />
      <p className="subtle">
        Это образец. Замените описание данными своей вещи и добавьте фотографии перед публикацией.
      </p>
      <button className="btn sun" disabled={!c.data.config.creation} onClick={() => c.create(v)}>
        <Plus />
        Взять за основу
      </button>
      {!demoMode && (
        <a className="text-button" href="/demo">
          Попробовать покупку в демоверсии →
        </a>
      )}
    </Dialog>
  )
}
function Filters() {
  const c = useClub(),
    q = c.query
  return (
    <div className="list-filters panel">
      <label className="find">
        <Search />
        <input
          placeholder="Приз, город или организатор"
          aria-label="Поиск по витрине"
          maxLength={70}
          value={q.search || ''}
          onChange={(e) => c.filter({ search: e.target.value })}
        />
      </label>
      <Select
        label="Категория"
        value={q.category || ''}
        onChange={(category) => c.filter({ category })}
        options={{ '': 'Все категории', ...categories }}
      />
      <Select
        label="Сортировка"
        value={q.sort || ''}
        onChange={(sort) => c.filter({ sort })}
        options={{
          '': 'Сначала новые',
          ending: 'Скоро финиш',
          popular: 'Популярные',
          price: 'Сначала дешевле',
          expensive: 'Сначала дороже',
        }}
      />
      <Select
        label="Передача приза"
        value={q.delivery || ''}
        onChange={(delivery) => c.filter({ delivery })}
        options={{ '': 'Все способы', meet: delivery.meet, ship: delivery.ship }}
      />
      <input
        aria-label="Цена билета до"
        placeholder="Цена до"
        value={q.maxPrice || ''}
        inputMode="numeric"
        onChange={(e) => c.filter({ maxPrice: Math.min(1000000, Number(e.target.value.replace(/\D/g, ''))) })}
      />
      <Icon
        label="Сбросить фильтры"
        onClick={() => c.filter({ category: '', search: '', maxPrice: 0, delivery: '', sort: '' })}
      >
        <X />
      </Icon>
    </div>
  )
}
function Collection({ examples = false, home = false }: { examples?: boolean; home?: boolean }) {
  const c = useClub(),
    list = c.data.list
  const search = !!(c.query.category || c.query.search || c.query.delivery || c.query.maxPrice)
  if (examples)
    return (
      <div className="prize-grid">
        {demos.slice(0, 4).map((v, i) => (
          <PrizeCard key={v.category} index={i} />
        ))}
      </div>
    )
  if (!list?.rows.length && !list?.offset)
    return (
      <div className="panel">
        <Empty
          heading={
            search
              ? 'Ничего не найдено'
              : home
                ? c.query.status === 'archive'
                  ? 'Итогов пока нет'
                  : 'Сейчас нет открытых розыгрышей'
                : c.query.page === 'mine'
                  ? 'Здесь будут ваши лоты'
                  : 'Здесь будут ваши билеты'
          }
          body={
            search
              ? 'Попробуйте другие условия поиска.'
              : home
                ? 'Лоты появляются на витрине после проверки.'
                : undefined
          }
          action={
            search ? (
              <button
                className="btn"
                onClick={() => c.filter({ category: '', search: '', maxPrice: 0, delivery: '' })}
              >
                Сбросить фильтры
              </button>
            ) : home || c.query.page === 'mine' ? (
              <button className="btn sun" onClick={() => c.create()}>
                <Plus />
                Создать розыгрыш
              </button>
            ) : (
              <button className="btn sun" onClick={() => c.go('home')}>
                На витрину
                <ChevronRight />
              </button>
            )
          }
        />
      </div>
    )
  return (
    <>
      <div className="prize-grid" aria-busy={c.filtering}>
        {list.rows.map((d) => (
          <PrizeCard d={d} key={d.id} />
        ))}
      </div>
      <Pager
        total={list.total}
        limit={list.size}
        offset={list.offset}
        onChange={(offset) => {
          c.filter({ offset })
          window.scrollTo(0, 0)
        }}
      />
    </>
  )
}
export function Home() {
  const c = useClub(),
    q = c.query
  const [filters, setFilters] = useState(!!(q.search || q.category || q.maxPrice || q.sort || q.delivery))
  const auto = !q.status && !c.data.list?.total && !filters
  const status = q.status || (auto ? 'examples' : 'live')
  const examples = status === 'examples'
  return (
    <>
      <Hero />
      {!c.data.config.creation && <p className="note">Создание новых розыгрышей временно приостановлено.</p>}
      <section className="shelf">
        <div className="shelf-head">
          <h2>
            Витрина <span className="mark">призов</span>
          </h2>
          <div className="shelf-right">
            <Segments
              value={status}
              options={{ live: 'Активные', archive: 'Итоги', examples: 'Примеры' }}
              change={(status) => {
                if (status === 'examples') setFilters(false)
                c.filter({ status, category: '', maxPrice: 0, delivery: '', search: '', sort: '' })
              }}
            />
            <div className="row">
              <Icon
                label="Поиск и фильтры"
                className={'outlined' + (filters ? ' selected' : '')}
                onClick={() => {
                  if (examples) c.filter({ status: 'live' })
                  setFilters(!filters)
                }}
              >
                <SlidersHorizontal />
              </Icon>
              <button className="btn small by-code" onClick={() => c.open({ kind: 'code' })}>
                <KeyRound />
                По коду
              </button>
            </div>
          </div>
        </div>
        {filters && !examples && <Filters />}
        <Collection examples={examples} home />
        {examples && (
          <div className="examples-caption">
            <span>
              {auto && !c.loading ? 'Пока нет активных лотов. ' : ''}Любой пример можно взять за основу своего
              розыгрыша.
            </span>
            {!demoMode && (
              <a href="/demo">
                Попробовать в демоверсии <ArrowRight />
              </a>
            )}
          </div>
        )}
      </section>
      <div className="steps">
        {[
          ['Создайте лот', 'Опишите вещь и задайте цену билета. После проверки получите ссылку.'],
          [
            'Дождитесь итогов',
            'После продажи всех билетов система выберет победителя. Результат можно проверить.',
          ],
          ['Передайте приз', 'Когда победитель подтвердит получение, вам поступит 90% сбора в монетах.'],
        ].map(([title, text], i) => (
          <article key={title}>
            <span>{i + 1}</span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
export function Library() {
  const c = useClub(),
    mine = c.query.page === 'mine'
  return (
    <>
      <Heading
        actions={
          mine ? (
            <button className="btn sun" onClick={() => c.create()}>
              <Plus />
              Создать розыгрыш
            </button>
          ) : (
            <button className="btn" onClick={() => c.open({ kind: 'code' })}>
              <KeyRound />
              Найти по коду
            </button>
          )
        }
      >
        {mine ? 'Мои лоты' : 'Мои билеты'}
      </Heading>
      {!c.me ? (
        <Gate />
      ) : (
        <>
          <div className="spread library-head">
            <Segments
              value={c.query.status || ''}
              options={
                mine
                  ? {
                      '': 'Все',
                      review: 'На проверке',
                      live: 'Активные',
                      rejected: 'Доработка',
                      handover: 'Передача',
                      dispute: 'Споры',
                      archive: 'Архив',
                    }
                  : { '': 'Все', active: 'В процессе', win: 'Выигрыши', archive: 'Архив' }
              }
              change={(status) => c.filter({ status })}
            />
          </div>
          <Filters />
          <Collection />
        </>
      )}
    </>
  )
}
export function Gate() {
  const c = useClub()
  return (
    <div className="panel gated">
      <Empty
        heading="Создайте профиль"
        body="Войдите через ChatGPT или начните с гостевым профилем в этом браузере."
        action={
          <button className="btn sun" onClick={() => c.open({ kind: 'profile' })}>
            <CheckCircle2 />
            Войти или создать профиль
          </button>
        }
      />
    </div>
  )
}
