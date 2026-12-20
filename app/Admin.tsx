import { useState } from 'react'
import {
  ArrowRight,
  BadgePercent,
  ChevronRight,
  Download,
  FileClock,
  Gift,
  HandCoins,
  History,
  LayoutDashboard,
  LifeBuoy,
  LockKeyhole,
  Play,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import {
  actionLabels,
  categories,
  DAY,
  isAdmin,
  isStaff,
  ledgerLabels,
  pretty,
  requestLabels,
  roles,
  statuses,
  ticks,
} from '../lib/prizes.mjs'
import {
  dt,
  tabs,
  type AdminItem,
  type Card,
  type Category,
  type Config,
  type Funds,
  type Tab,
  type User,
} from './model'
import { demoMode } from './demo'
import { useClub } from './state'
import { Art, Empty, Flag, Heading, Icon, Pl, Select, Pager, Stat, StatusFlag, Switch } from './ui'
import { LoginButton } from './Dialogs'
import { RequestActions } from './Inspect'
const icons = {
  overview: LayoutDashboard,
  draws: Gift,
  requests: HandCoins,
  players: Users,
  ledger: History,
  commissions: BadgePercent,
  reports: LifeBuoy,
  audit: FileClock,
  settings: Settings2,
}
const filters: Partial<Record<Tab, Record<string, string>>> = {
  draws: { ...statuses, hidden: 'Закрытые и скрытые' },
  players: { ...roles, member: 'С аккаунтом', guest: 'Гости', banned: 'Заблокированы' },
  requests: { pending: 'В очереди', approved: 'Одобрено', rejected: 'Отклонено', cancelled: 'Отозваны' },
  reports: { pending: 'Открытые', closed: 'Закрытые' },
  ledger: ledgerLabels,
  audit: actionLabels,
}
function Public() {
  const c = useClub(),
    v = c.data.overview
  const max = Math.max(1, ...(v?.cats || []).map((x) => x.n))
  return (
    <>
      <Heading
        actions={
          <button className="btn small" onClick={() => c.go('home')}>
            На витрину
            <ArrowRight />
          </button>
        }
      >
        Админ-панель
      </Heading>
      <div className="open-admin">
        <section className="panel open-intro">
          <div>
            <h2>Панель клуба</h2>
            <p>
              Открытая статистика и интерактивная демоверсия. Попробуйте проверить лот, начислить монеты или
              разобрать спор. Изменения в демо останутся в этой вкладке.
            </p>
            <div className="row">
              <a className="btn sun" href="/admin/demo">
                <Play />
                Запустить демо
              </a>
              {!c.data.signed ? (
                <LoginButton name="Вход для сотрудников" />
              ) : !c.me ? (
                <button className="btn" onClick={() => c.open({ kind: 'profile' })}>
                  <ShieldCheck />
                  Завершить вход
                </button>
              ) : (
                <button className="btn" onClick={() => c.open({ kind: 'account' })}>
                  <LockKeyhole />
                  Мой доступ
                </button>
              )}
            </div>
          </div>
          <Art art="gift" />
        </section>
        {c.data.signed && !!c.me && (
          <p className="note">
            Управление рабочими данными доступно сотрудникам. Текущая роль —{' '}
            {roles[c.me.role].toLocaleLowerCase('ru')}. Роли назначает владелец клуба.
          </p>
        )}
        <div className="spread">
          <h2>Открытая статистика</h2>
          <Icon label="Обновить данные" className="outlined" onClick={c.reload}>
            <RefreshCw />
          </Icon>
        </div>
        <div className="open-metrics">
          {[
            ['Опубликовано', v?.total],
            ['Идут сейчас', v?.live],
            ['Продано билетов', v?.sold],
            ['Призов передано', v?.completed],
          ].map(([text, n]) => (
            <div className="panel" key={text}>
              <span>{text}</span>
              <b>{pretty(Number(n) || 0)}</b>
            </div>
          ))}
        </div>
        <div className="panel summary-games">
          <h3>Активные лоты по категориям</h3>
          {Object.entries(categories).map(([k, label]) => {
            const num = v?.cats.find((cat) => cat.category === k)?.n || 0
            return (
              <div key={k} className={'row tone-' + k}>
                <b>{label}</b>
                <div className="bar-rail">
                  <i style={{ width: (num / max) * 100 + '%' }} />
                </div>
                <b>{num}</b>
              </div>
            )
          })}
        </div>
        {!!v?.recent.length && (
          <div className="panel pad">
            <h3>Недавно вручённые призы</h3>
            {v.recent.map((d) => (
              <button key={d.id} className="admin-compact" onClick={() => c.draw(d.id)}>
                <b className="ell">{d.title}</b>
                <span>Билет №{d.winning}</span>
                <ChevronRight />
              </button>
            ))}
          </div>
        )}
        <small>
          Данные на {dt(c.data.now, true)}. Только опубликованные открытые лоты. Отменённые билеты в продажах
          не учитываются.
        </small>
      </div>
    </>
  )
}
function Finance({ funds: f }: { funds: Funds }) {
  const c = useClub()
  const diff = f.issued - f.wallets - f.held - f.fees
  return (
    <section className="panel stack pad finance">
      <div className="spread">
        <h3>Игровые монеты</h3>
        <button className="under" onClick={() => c.go('admin', { tab: 'ledger' })}>
          Операции
        </button>
      </div>
      <div className="finance-metrics">
        <Stat label="На балансах" value={ticks(f.wallets)} />
        <Stat label="В резерве" value={ticks(f.held)} />
        <Stat label="Комиссия 10%" value={ticks(f.fees)} />
        <Stat label="Выплачено" value={ticks(f.payouts)} />
      </div>
      <details className="check-ledger">
        <summary className={diff ? 'red' : 'positive'}>
          <ShieldCheck />
          {diff ? 'Расхождение на ' + ticks(diff) : 'Баланс сходится'}
          <ChevronRight />
        </summary>
        <p className="subtle">
          Сумма на счетах, в резерве и в комиссии должна совпадать с суммой начислений с учётом корректировок.
        </p>
        <div className="spread detail">
          <span>По запросам</span>
          <b>{ticks(f.topups)}</b>
        </div>
        <div className="spread detail">
          <span>Ручные корректировки</span>
          <b>{ticks(f.issued - f.topups)}</b>
        </div>
        <div className="spread detail">
          <span>Всего выпущено</span>
          <b>{ticks(f.issued)}</b>
        </div>
        <div className="spread detail">
          <span>Возвраты покупателям</span>
          <b>{ticks(f.refunds)}</b>
        </div>
        <div className="spread detail">
          <span>Расхождение</span>
          <b>{ticks(diff)}</b>
        </div>
      </details>
    </section>
  )
}
function Dashboard() {
  const c = useClub(),
    v = c.data.admin!,
    a = c.data.attention!,
    s = v.stats
  const days = Array.from({ length: 7 }, (_, i) => Math.floor(c.data.now / DAY) - 6 + i).map((day) => ({
    day,
    n: v.series.find((r) => r.day === day)?.n || 0,
  }))
  const max = Math.max(1, ...days.map((r) => r.n))
  const stats: [string, number, Tab, string][] = [
    ['На проверке', a.review, 'draws', 'review'],
    ['Споры', a.dispute, 'draws', 'dispute'],
    ['Обращения', a.reports, 'reports', 'pending'],
    [
      isAdmin(c.me) ? 'Пополнения' : 'На паузе',
      a.requests ?? s.frozen,
      isAdmin(c.me) ? 'requests' : 'draws',
      isAdmin(c.me) ? 'pending' : 'frozen',
    ],
    ['Участники', s.people, 'players', ''],
    ['Активные лоты', s.live, 'draws', 'live'],
    ['Передача приза', s.handover, 'draws', 'handover'],
    ['Завершено', s.done, 'draws', 'completed'],
  ]
  return (
    <>
      {demoMode && (
        <div className="panel demo-task">
          <div>
            <h3>Проверьте работу клуба</h3>
            <p>
              Откройте запрос на пополнение или рассмотрите спор. На витрине можно купить билеты за тестовые
              монеты.
            </p>
          </div>
          <button className="btn sun small" onClick={() => c.go('home')}>
            На витрину
            <ArrowRight />
          </button>
        </div>
      )}
      <div className="dash-metrics">
        {stats.map(([label, value, tab, status]) => (
          <button key={label} className="panel metric-button" onClick={() => c.go('admin', { tab, status })}>
            <Stat label={label} value={pretty(value)} />
            <ChevronRight />
          </button>
        ))}
      </div>
      <div className="dash-charts">
        <section className="panel">
          <div className="spread">
            <h3>Билеты за неделю</h3>
            <small>UTC</small>
          </div>
          <div className="week-graph">
            {days.map(({ day, n }) => (
              <div key={day}>
                <b>{pretty(n)}</b>
                <i style={{ height: Math.max(3, (110 * n) / max) + 'px' }} />
                <small>
                  {new Date(day * DAY).toLocaleDateString('ru-RU', { weekday: 'short', timeZone: 'UTC' })}
                </small>
              </div>
            ))}
          </div>
          <small>Включая возвращённые билеты</small>
        </section>
        <section className="panel">
          <h3>Очередь проверки</h3>
          {v.queue.length ? (
            v.queue.slice(0, 4).map((d) => (
              <button className="admin-compact" key={d.id} onClick={() => c.draw(d.id)}>
                <b className="ell">{d.title}</b>
                <StatusFlag status={d.status} />
              </button>
            ))
          ) : (
            <p className="subtle">Новых заявок и споров нет.</p>
          )}
        </section>
      </div>
      {v.funds && <Finance funds={v.funds} />}
      <p className="subtle">
        Сейчас в клубе {s.online} · Всего продано билетов с учётом возвратов {pretty(s.sold)}.
      </p>
    </>
  )
}
function Settings() {
  const c = useClub(),
    current = c.data.config
  const [v, set] = useState<Config>(current)
  const stale = v.rev !== current.rev
  const change = (p: Partial<Config>) => set({ ...v, ...p })
  const nums = [
    ['maxPrice', 'Цена билета', 1, 1000000],
    ['maxCount', 'Билетов в лоте', 2, 1000],
    ['maxRequest', 'Сумма запроса', 1, 1000000],
    ['maxOpen', 'Лотов на профиль', 1, 50],
  ] as const
  return (
    <form
      className="admin-settings stack"
      onSubmit={async (e) => {
        e.preventDefault()
        if (await c.run('settings', { config: v }, 'Настройки сохранены')) set({ ...v, rev: v.rev + 1 })
      }}
    >
      <section className="panel stack">
        <h3>Доступ и объявления</h3>
        <Switch
          checked={v.registrations}
          change={(registrations) => change({ registrations })}
          desc="Разрешить гостевые профили и регистрацию через ChatGPT"
        >
          Новые участники
        </Switch>
        <Switch
          checked={v.creation}
          change={(creation) => change({ creation })}
          desc="Разрешить отправку новых заявок и доработок"
        >
          Приём лотов
        </Switch>
        <Switch
          checked={v.purchases}
          change={(purchases) => change({ purchases })}
          desc="Остановка продаж не останавливает таймеры. Для продления поставьте конкретный лот на паузу."
        >
          Продажа билетов
        </Switch>
        <label>
          Объявление для всех <span className="optional">{v.banner.length} / 260</span>
          <textarea
            value={v.banner}
            maxLength={260}
            onChange={(e) => change({ banner: e.target.value })}
            placeholder="Пустое поле скрывает объявление"
          />
        </label>
      </section>
      <section className="panel stack">
        <h3>Максимальные значения</h3>
        <div className="field-grid">
          {nums.map(([key, label, min, max]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                value={v[key] || ''}
                required
                onChange={(e) => change({ [key]: Number(e.target.value) })}
              />
              <small>
                {pretty(min)} — {pretty(max)}
              </small>
            </label>
          ))}
        </div>
        <small>Лимиты действуют на новые заявки. Комиссия фиксирована и составляет 10%.</small>
      </section>
      <section className="panel stack">
        <h3>Разрешённые категории</h3>
        {Object.entries(categories).map(([k, label]) => {
          const key = k as Category
          return (
            <Switch
              key={key}
              checked={!v.disabled.includes(key)}
              change={(x) =>
                change({ disabled: x ? v.disabled.filter((t) => t !== key) : [...v.disabled, key] })
              }
            >
              {label}
            </Switch>
          )
        })}
      </section>
      {stale && <p className="note">Настройки уже изменились. Обновите форму, чтобы увидеть новую версию.</p>}
      <div className="spread">
        <button type="button" className="btn" onClick={() => set(current)}>
          Обновить форму
        </button>
        <button
          type="submit"
          className="btn sun"
          disabled={stale || c.busy || JSON.stringify(v) === JSON.stringify(current)}
        >
          Сохранить
        </button>
      </div>
    </form>
  )
}
function DrawRow({ d }: { d: Card }) {
  const c = useClub()
  return (
    <button className="admin-row" onClick={() => c.draw(d.id)}>
      <div>
        <b>{d.title}</b>
        <small>
          {d.id} · {d.host}
        </small>
      </div>
      <div>
        <span className="small-row">
          {!!d.hidden && <LockKeyhole />}
          {d.sold} / {d.quantity} × {pretty(d.price)}
        </span>
        <small>{d.reason || dt(d.updated)}</small>
      </div>
      <StatusFlag status={d.status} />
      <ChevronRight />
    </button>
  )
}
function PlayerRow({ p }: { p: User }) {
  const c = useClub()
  return (
    <button className="admin-row" onClick={() => c.open({ kind: 'inspect', pid: p.id })}>
      <Pl player={p} small />
      <div>
        <b>
          {roles[p.role]} · {p.kind === 'member' ? 'ChatGPT' : 'Гость'}
        </b>
        <small>{dt(p.seen || 0)}</small>
      </div>
      {p.ban ? (
        <Flag tone="red">Блокировка</Flag>
      ) : isAdmin(c.me) ? (
        <b>{ticks(p.coins)}</b>
      ) : (
        <Flag>Активен</Flag>
      )}
      <ChevronRight />
    </button>
  )
}
const desc = (tab: Tab, r: AdminItem) => {
  switch (tab) {
    case 'requests':
      return [
        pretty(r.amount) + ' мон.',
        r.note || 'Запрос на пополнение',
        requestLabels[r.status as keyof typeof requestLabels],
      ]
    case 'reports':
      return [r.title, r.note, requestLabels[r.status as keyof typeof requestLabels]]
    case 'ledger':
      return [
        ledgerLabels[r.kind as keyof typeof ledgerLabels],
        r.note,
        (r.delta > 0 ? '+' : '') + ticks(r.delta),
      ]
    case 'commissions':
      return [r.title, 'Сбор ' + ticks(r.gross), '+' + ticks(r.fee)]
    case 'audit':
      return [actionLabels[r.kind as keyof typeof actionLabels] || r.kind, r.detail, r.ref]
    default:
      return ['', '', '']
  }
}
function Row({ r, tab }: { r: AdminItem; tab: Tab }) {
  const c = useClub()
  if (tab === 'draws') return <DrawRow d={r as unknown as Card} />
  if (tab === 'players') return <PlayerRow p={r as unknown as User} />
  const [title, subtitle, sum] = desc(tab, r)
  return (
    <article>
      <button className="admin-row" onClick={() => c.open({ kind: 'record', item: r, tab })}>
        <div>
          <Pl player={r} small />
          <small>{dt(r.created)}</small>
        </div>
        <div>
          <b>{title}</b>
          <small>{subtitle}</small>
        </div>
        <b className={'ell' + (sum?.startsWith('+') ? ' positive' : '')}>{sum}</b>
        <ChevronRight />
      </button>
      {tab === 'requests' && r.status === 'pending' && (
        <div className="spread immediate">
          <div className="grow">
            <small>
              Баланс {ticks(r.coins)}
              {r.ban ? ' · заблокирован' : ''}
            </small>
          </div>
          <RequestActions r={r} />
        </div>
      )}
    </article>
  )
}
function Records({ tab }: { tab: Tab }) {
  const c = useClub(),
    q = c.query,
    list = c.data.admin!
  const filter = filters[tab]
  function download() {
    const data = JSON.stringify(
      {
        section: tabs[tab],
        asOf: new Date(c.data.now).toISOString(),
        offset: list.offset,
        total: list.total,
        units:
          'Баланс, проводки, комиссия и выплаты хранятся в десятых долях монеты. Цена и запросы — в целых монетах.',
        rows: list.rows,
      },
      null,
      2,
    )
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
    a.download = 'prizclub-' + tab + '-' + c.data.now + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <>
      <div className="admin-filters">
        <div className="searchbox">
          <Search />
          <input
            placeholder="Поиск по разделу"
            aria-label="Поиск по разделу"
            maxLength={70}
            value={q.search || ''}
            onChange={(e) => c.filter({ search: e.target.value })}
          />
          {q.search && (
            <Icon label="Очистить" onClick={() => c.filter({ search: '' })}>
              <X />
            </Icon>
          )}
        </div>
        {filter && (
          <Select
            label="Фильтр записей"
            value={q.status || ''}
            onChange={(status) => c.filter({ status })}
            options={{ '': 'Все записи', ...filter }}
          />
        )}
        {tab === 'draws' && (
          <Select
            label="Категория"
            value={q.category || ''}
            onChange={(category) => c.filter({ category })}
            options={{ '': 'Все категории', ...categories }}
          />
        )}
      </div>
      {tab === 'commissions' && (
        <p className="note">
          <BadgePercent />В журнал попадают 10% сбора после подтверждения передачи приза. Возвраты не
          облагаются комиссией.
        </p>
      )}
      <div className="result-count">
        <span>{c.filtering ? 'Обновляем…' : 'Записей · ' + pretty(list.total)}</span>
        {isAdmin(c.me) && !!list.rows.length && (
          <button className="text-button" onClick={download} disabled={c.filtering}>
            <Download />
            Страница в JSON
          </button>
        )}
      </div>
      <div className="panel records" aria-busy={c.filtering}>
        {list.rows.length ? (
          list.rows.map((r) => <Row key={r.id} tab={tab} r={r} />)
        ) : (
          <Empty
            heading="Записей нет"
            body={
              q.search || q.status || q.category
                ? 'Измените параметры поиска.'
                : 'Новые записи появятся здесь.'
            }
            action={
              q.status || q.category || q.search ? (
                <button
                  className="btn small"
                  onClick={() => c.filter({ search: '', category: '', status: '' })}
                >
                  Сбросить фильтры
                </button>
              ) : undefined
            }
          />
        )}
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
export function Admin() {
  const c = useClub(),
    v = c.data,
    tab = c.query.tab || 'overview'
  if (!isStaff(c.me) || !v.admin) return <Public />
  const a = v.attention!,
    counts: Partial<Record<Tab, number>> = {
      draws: a.review + a.dispute,
      requests: a.requests,
      reports: a.reports,
    }
  return (
    <>
      <Heading
        actions={
          <>
            <Flag tone="yellow">
              <ShieldCheck />
              {demoMode ? 'Демоверсия' : roles[c.me!.role]}
            </Flag>
            <button className="btn small" onClick={c.reload}>
              <RefreshCw />
              Обновить
            </button>
          </>
        }
      >
        Панель клуба
      </Heading>
      <div className="admin-layout">
        <div role="navigation" aria-label="Панель управления" className="admin-nav">
          {(Object.keys(tabs) as Tab[])
            .filter((key) => isAdmin(c.me) || ['overview', 'draws', 'players', 'reports'].includes(key))
            .map((key) => {
              const I = icons[key]
              return (
                <button
                  className={key === tab ? 'active' : ''}
                  key={key}
                  aria-current={key === tab ? 'page' : undefined}
                  onClick={() =>
                    c.go('admin', {
                      tab: key,
                      status: key === 'requests' || key === 'reports' ? 'pending' : '',
                    })
                  }
                >
                  <I />
                  {tabs[key]}
                  {!!counts[key] && <b>{counts[key]}</b>}
                </button>
              )
            })}
          {demoMode ? (
            <button onClick={() => c.go('home')}>
              <Play />
              Демо витрины
            </button>
          ) : (
            <a href="/admin/demo">
              <Play />
              Демо панели
            </a>
          )}
        </div>
        <section key={tab} className="admin-main">
          <div className="spread">
            <h2>{tabs[tab]}</h2>
            <time>{dt(v.now)}</time>
          </div>
          {tab === 'overview' ? <Dashboard /> : tab === 'settings' ? <Settings /> : <Records tab={tab} />}
        </section>
      </div>
    </>
  )
}
