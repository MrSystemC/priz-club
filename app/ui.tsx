import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy as Clipboard,
  LoaderCircle,
  X,
  TriangleAlert,
} from 'lucide-react'
import { useClub } from './state'
import { ticks, pretty as num, statuses } from '../lib/prizes.mjs'
import type { Person, Category, Status } from './model'
export const joinClass = (...x: unknown[]) => x.filter(Boolean).join(' ')
export function Mark() {
  return (
    <svg className="bolt" aria-hidden="true" viewBox="0 0 64 58" fill="none">
      <g transform="rotate(-17 32 29)" stroke="#17161a" strokeLinejoin="round" strokeWidth="3.3">
        <path
          fill="#17161a"
          transform="translate(1 3)"
          d="M5 10H59V22a7 7 0 0 0 0 14V47H5V36a7 7 0 0 0 0-14Z"
        />
        <path fill="#ffdb29" d="M5 10H59V22a7 7 0 0 0 0 14V47H5V36a7 7 0 0 0 0-14Z" />
        <path strokeWidth="2.8" strokeLinecap="round" strokeDasharray="3 5.3" d="M44 11v35" />
        <path
          strokeWidth="1.5"
          fill="#17161a"
          d="m27 17 3.5 7.7 8.2 1-6 5.8 1.4 8.2-7.1-4-7.1 4 1.4-8.2-6-5.8 8.2-1Z"
        />
        <path stroke="white" strokeWidth="2.5" strokeLinecap="round" d="M10 18v-3h12" />
      </g>
    </svg>
  )
}
export function Coin() {
  return (
    <svg className="coin" viewBox="0 0 32 32" fill="none" aria-label="монет">
      <circle cx="16" cy="16.5" r="14" fill="#f3a322" stroke="#171617" strokeWidth="2.4" />
      <circle cx="16" cy="14.8" r="12.6" fill="#ffdc35" stroke="#191619" strokeWidth="1.7" />
      <path d="M6.7 12.5a9.5 9.5 0 0 1 7-6.7" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
      <path d="m16 7 2.4 4.9 5.3.8-3.85 3.8.9 5.4L16 19.3l-4.8 2.6.95-5.4-3.85-3.8 5.3-.8Z" fill="#231c12" />
    </svg>
  )
}
export function Amount({ n, whole = false }: { n: number; whole?: boolean }) {
  return (
    <span className="amount">
      <Coin />
      {whole ? num(n) : ticks(n)}
    </span>
  )
}
export function Art({ art }: { art: Category | 'ticket' }) {
  return <span aria-hidden="true" className={'art art-' + art} />
}
export function StatusFlag({ status }: { status: Status }) {
  return (
    <Flag
      tone={
        ['completed', 'live'].includes(status)
          ? 'green'
          : ['dispute', 'rejected', 'cancelled'].includes(status)
            ? 'red'
            : 'yellow'
      }
    >
      {statuses[status]}
    </Flag>
  )
}
export function Avatar({ face = 0, size = 40 }: { face?: number; size?: number }) {
  return (
    <span className={'avatar face' + face} style={{ width: size, height: size }} aria-hidden="true">
      <i />
    </span>
  )
}
export function Pl({ player, small = false }: { player: Partial<Person>; small?: boolean }) {
  return (
    <span className="person">
      <Avatar face={player.face} size={small ? 30 : 37} />
      <b className="ell">{player.name}</b>
    </span>
  )
}
export function Icon({
  label,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      className={joinClass('icon', className)}
      title={label}
      aria-label={label}
      {...props}
    />
  )
}
export function Copy({
  value,
  label = 'Скопировать',
  compact = false,
}: {
  value: string
  label?: string
  compact?: boolean
}) {
  const [done, set] = useState(false)
  const t = useRef(0)
  const c = useClub()
  useEffect(() => () => clearTimeout(t.current), [])
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      const input = document.createElement('textarea')
      input.value = value
      input.style.position = 'fixed'
      input.style.opacity = '0'
      ;(document.querySelector('dialog[open]') || document.body).appendChild(input)
      input.select()
      let ok = false
      try {
        ok = document.execCommand('copy')
      } finally {
        input.remove()
      }
      if (!ok) {
        c.notify('Выделите текст и скопируйте вручную')
        return
      }
    }
    set(true)
    clearTimeout(t.current)
    t.current = window.setTimeout(() => set(false), 2300)
  }
  return (
    <button
      type="button"
      className={compact ? 'icon' : 'btn light copy'}
      onClick={copy}
      title={label}
      aria-label={label}
    >
      {done ? <Check /> : <Clipboard />}
      {!compact && (done ? 'Скопировано' : label)}
    </button>
  )
}
export function Select({
  value,
  onChange,
  label,
  options,
  disabled = false,
}: {
  value: string
  onChange: (s: string) => void
  label: string
  options: Record<string, string>
  disabled?: boolean
}) {
  return (
    <span className="select">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
        {Object.entries(options).map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
      <ChevronDown />
    </span>
  )
}
export function Segments({
  value,
  change,
  options,
}: {
  value: string
  change: (v: string) => void
  options: Record<string, string>
}) {
  return (
    <div className="segments">
      {Object.entries(options).map(([key, label]) => (
        <button
          type="button"
          key={key}
          aria-pressed={key === value}
          className={key === value ? 'selected' : ''}
          onClick={() => change(key)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
export function Switch({
  checked,
  change,
  children,
  desc,
  disabled = false,
}: {
  checked: boolean
  change: (v: boolean) => void
  children: ReactNode
  desc?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="switch"
      onClick={() => change(!checked)}
      disabled={disabled}
    >
      <span>
        <b>{children}</b>
        {desc && <small>{desc}</small>}
      </span>
      <i />
    </button>
  )
}
export function Heading({
  children,
  actions,
  small = false,
}: {
  children: ReactNode
  actions?: ReactNode
  small?: boolean
}) {
  return (
    <div className={'section-head' + (small ? ' slight' : '')}>
      <div>
        <h1>{children}</h1>
      </div>
      {actions && <div className="row actions">{actions}</div>}
    </div>
  )
}
export function Empty({
  heading,
  body,
  action,
  art = 'ticket',
}: {
  heading: string
  body?: string
  action?: ReactNode
  art?: Category | 'ticket' | null
}) {
  return (
    <div className="empty">
      {art && <Art art={art} />}
      <h3>{heading}</h3>
      {body && <p>{body}</p>}
      {action}
    </div>
  )
}
export function Spinner({ text = 'Загружаем…' }: { text?: string }) {
  return (
    <span className="spinner">
      <LoaderCircle className="rotate" />
      {text}
    </span>
  )
}
export function Problem({ text }: { text: string }) {
  return text ? (
    <div className="problem" role="alert">
      <TriangleAlert />
      {text}
    </div>
  ) : null
}
export function Dialog({
  title,
  children,
  big = false,
  custom = '',
  back,
}: {
  title: string
  children: ReactNode
  big?: boolean
  custom?: string
  back?: () => void
}) {
  const c = useClub()
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const start = useRef(false)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = old
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={joinClass(big && 'big', custom)}
      onCancel={(e) => {
        e.preventDefault()
        c.close()
      }}
      onPointerDown={(e) => {
        start.current = e.target === e.currentTarget
      }}
      onClick={(e) => {
        if (start.current && e.target === e.currentTarget) c.close()
      }}
    >
      <div className="dialog-inside">
        <div className="dialog-head">
          {back && (
            <Icon label="Назад" onClick={back}>
              <ChevronLeft />
            </Icon>
          )}
          <h2 id={id}>{title}</h2>
          <Icon label="Закрыть" onClick={c.close} disabled={c.busy}>
            <X />
          </Icon>
        </div>
        {children}
        <Problem text={c.issue} />
      </div>
    </dialog>
  )
}
export function Pager({
  total,
  offset,
  limit,
  onChange,
}: {
  total: number
  offset: number
  limit: number
  onChange: (n: number) => void
}) {
  if (!offset && total <= limit) return null
  return (
    <div className="pager">
      <span>
        {Math.min(offset + 1, total)}–{Math.min(total, offset + limit)} из {num(total)}
      </span>
      <div className="row">
        <Icon
          label="Предыдущая страница"
          onClick={() => onChange(Math.max(offset - limit, 0))}
          disabled={!offset}
        >
          <ChevronLeft />
        </Icon>
        <Icon
          label="Следующая страница"
          onClick={() => onChange(offset + limit)}
          disabled={offset + limit >= total}
        >
          <ChevronRight />
        </Icon>
      </div>
    </div>
  )
}
export function Cta({
  children,
  disabled = false,
  color = 'sun',
  onClick,
  submit = false,
}: {
  children: ReactNode
  disabled?: boolean
  color?: string
  onClick?: () => void
  submit?: boolean
}) {
  const { busy } = useClub()
  return (
    <button
      className={'btn block ' + color}
      type={submit ? 'submit' : 'button'}
      onClick={onClick}
      disabled={disabled || busy}
    >
      {busy ? <Spinner text="Подождите" /> : children}
    </button>
  )
}
export function Flag({ children, tone = '' }: { children: ReactNode; tone?: string }) {
  return <span className={'flag ' + tone}>{children}</span>
}
export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
