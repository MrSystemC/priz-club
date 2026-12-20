import {
  Bell,
  ChevronDown,
  Gift,
  HandCoins,
  HelpCircle,
  Plus,
  RotateCcw,
  ShieldCheck,
  Store,
  Ticket,
  TicketCheck,
  X,
} from 'lucide-react'
import { ticks, isStaff } from '../lib/prizes.mjs'
import { Mark, Avatar, Icon, Coin } from './ui'
import { useClub } from './state'
import { demoMode } from './demo'
import type { Page } from './model'
export function Header() {
  const c = useClub(),
    { me, query, data } = c
  const nav = [
    ['home', 'Розыгрыши', Store],
    ['entries', 'Мои билеты', Ticket],
    ['mine', 'Мои лоты', Gift],
  ] as const
  const balance = me?.coins || 0
  const pending = Object.values(data.attention || {}).reduce((a, b) => a + b, 0)
  const go = (p: Page) => c.go(p)
  return (
    <>
      {demoMode && (
        <div className="demo-strip">
          <div className="frame spread">
            <div className="row">
              <TicketCheck />
              <b>Демоверсия</b>
              <span>Все изменения остаются в этой вкладке.</span>
            </div>
            <div className="row">
              <button onClick={() => location.reload()}>
                <RotateCcw />
                Сбросить
              </button>
              <a href="/admin">
                <X />
                Выйти
              </a>
            </div>
          </div>
        </div>
      )}
      <header className="top">
        <div className="frame top-inner">
          <button className="brand" onClick={() => go('home')} aria-label="ПризКлуб, главная">
            <Mark />
            <span>ПризКлуб</span>
          </button>
          <nav aria-label="Основное меню">
            {nav.map(([page, name, I]) => (
              <button
                key={page}
                aria-current={
                  page === query.page || (query.page === 'draw' && page === 'home') ? 'page' : undefined
                }
                onClick={() => go(page)}
              >
                <I />
                {name}
              </button>
            ))}
          </nav>
          <div className="tools">
            {isStaff(me) && (
              <Icon label="Панель управления" className="admin-key" onClick={() => go('admin')}>
                <ShieldCheck />
                {pending > 0 && <i>{Math.min(99, pending)}</i>}
              </Icon>
            )}
            <Icon label="Уведомления" className="bell" onClick={c.alerts}>
              <Bell />
              {!!data.unread && <i>{Math.min(99, data.unread)}</i>}
            </Icon>
            <div className="wallet-pill">
              <button onClick={() => go('wallet')} aria-label={'Кошелёк, баланс ' + ticks(balance)}>
                <Coin />
                <span className="balance">{ticks(balance)}</span>
                <span className="short-balance">
                  {(balance / 10).toLocaleString('ru-RU', { notation: 'compact' })}
                </span>
              </button>
              <Icon label="Запрос на пополнение" onClick={() => c.need(() => c.open({ kind: 'topup' }))}>
                <Plus />
              </Icon>
            </div>
            <button className="account" onClick={() => c.open({ kind: 'account' })} aria-label="Профиль">
              <Avatar face={me?.face || 0} />
              <span className="ell">{me?.name || 'Профиль'}</span>
              <ChevronDown />
            </button>
          </div>
        </div>
      </header>
      {!!data.config.banner && <div className="frame notice-line">{data.config.banner}</div>}
      {!!me?.ban && <div className="frame problem">Доступ ограничен. {me.ban}</div>}
    </>
  )
}
export function Footer() {
  const c = useClub()
  return (
    <footer className="frame">
      <div className="row">
        <span>© ПризКлуб</span>
        <span className="small-row">
          <HandCoins />
          Только игровые монеты
        </span>
      </div>
      <div className="row">
        <button onClick={() => c.go('guide')}>
          <HelpCircle />
          Правила
        </button>
        <button onClick={() => c.go('admin')}>
          <ShieldCheck />
          Админ-панель
        </button>
        {!demoMode && <a href="/admin/demo">Демо</a>}
      </div>
    </footer>
  )
}
