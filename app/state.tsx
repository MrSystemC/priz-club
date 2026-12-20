import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  call,
  err,
  initial,
  tabs,
  type Data,
  type Query,
  type Params,
  type Reply,
  type DialogSpec,
  type Draft,
  type Tab,
  type Page,
} from './model'
import { demoMode } from './demo'
import { isStaff } from '../lib/prizes.mjs'
const names: Record<Page, string> = {
  home: 'Розыгрыши вещей',
  entries: 'Мои билеты',
  mine: 'Мои лоты',
  create: 'Создать розыгрыш',
  admin: 'Панель управления',
  guide: 'Правила клуба',
  draw: 'Розыгрыш',
  wallet: 'Кошелёк',
}
export function route(): Query {
  const [page, segment] = location.hash.slice(1).split('/')
  if (page === 'draw' && segment) return { page: 'draw', id: segment.toUpperCase() }
  if (page === 'admin' || (!page && location.pathname.startsWith('/admin')))
    return { page: 'admin', tab: Object.hasOwn(tabs, segment) ? (segment as Tab) : 'overview' }
  return { page: (page !== 'draw' && Object.hasOwn(names, page) ? page : 'home') as Page }
}
export function address(q: Query) {
  const base = demoMode ? (q.page === 'admin' ? '/admin/demo' : '/demo') : q.page === 'admin' ? '/admin' : '/'
  if (q.page === 'home' || (q.page === 'admin' && (!q.tab || q.tab === 'overview'))) return base
  return base + '#' + q.page + (q.page === 'admin' ? '/' + q.tab : q.page === 'draw' ? '/' + q.id : '')
}
const emptyDraft: Partial<Draft> = {}
const modelKey = (q: Query) => [q.page, q.tab, q.id].join('.')
export function useController() {
  const [query, setQuery] = useState<Query>(route)
  const [data, setData] = useState<Data>(initial)
  const [draft, setDraft] = useState<Partial<Draft> & { id?: string; rev?: number }>(emptyDraft)
  const [dialog, setDialog] = useState<DialogSpec | null>(null)
  const [busy, setBusy] = useState(false),
    [issue, setIssue] = useState(''),
    [offline, setOffline] = useState(''),
    [toast, setToast] = useState('')
  const [loading, setLoading] = useState(true),
    [filtering, setFiltering] = useState(false)
  const cur = useRef(query),
    modal = useRef(dialog),
    lock = useRef(false),
    last = useRef(data),
    token = useRef(0),
    to = useRef(0),
    lastRead = useRef(0),
    mounted = useRef(true)
  const notify = useCallback((text: string) => {
    clearTimeout(to.current)
    setToast(text)
    to.current = window.setTimeout(() => setToast(''), 3800)
  }, [])
  const open = useCallback((d: DialogSpec | null) => {
    modal.current = d
    setIssue('')
    setDialog(d)
  }, [])
  const close = useCallback(() => {
    if (!lock.current) open(null)
  }, [open])
  const load = useCallback(
    async (q: Query = cur.current) => {
      if (q !== cur.current) return
      const n = ++token.current
      lastRead.current = Date.now()
      try {
        const d = await call<Data>('sync', q)
        if (n !== token.current || !mounted.current) return
        last.current = d
        setOffline('')
        setData(d)
        if (!demoMode) {
          let login = false
          try {
            login = !!sessionStorage.getItem('priz.login')
            if (login && d.signed) sessionStorage.removeItem('priz.login')
          } catch {}
          if (d.signed && !d.me && !modal.current && (login || (q.page === 'admin' && d.isOwner)))
            open({ kind: 'profile' })
        }
        document.title = (d.draw?.title || names[q.page]) + ' · ПризКлуб' + (demoMode ? ' · Демо' : '')
        return d
      } catch (e) {
        if (n === token.current && mounted.current) setOffline(err(e))
      } finally {
        if (n === token.current && mounted.current) {
          setLoading(false)
          setFiltering(false)
        }
      }
    },
    [open],
  )
  const transition = useCallback(
    (q: Query, filter = false) => {
      token.current++
      if (!filter) {
        open(null)
        setLoading(modelKey(cur.current) !== modelKey(q))
        setOffline('')
        setIssue('')
        window.scrollTo({ top: 0, behavior: 'instant' })
      } else setFiltering(true)
      cur.current = q
      setQuery(q)
    },
    [open],
  )
  const go = useCallback(
    (page: Page, opts: Partial<Query> = {}, replace = false) => {
      const q: Query = { ...opts, page }
      if (page === 'admin') q.tab ??= 'overview'
      if (!replace && address(q) !== location.pathname + location.hash)
        history.pushState({ ...q, fromClub: true }, '', address(q))
      else history.replaceState({ ...q, fromClub: history.state?.fromClub }, '', address(q))
      transition(q)
    },
    [transition],
  )
  const filter = useCallback(
    (opts: Partial<Query>) => {
      const q = { ...cur.current, offset: 0, ...opts }
      history.replaceState({ ...q, fromClub: history.state?.fromClub }, '', address(q))
      transition(q, true)
    },
    [transition],
  )
  useEffect(() => {
    mounted.current = true
    function back() {
      const q = route(),
        h = history.state
      transition(h && modelKey(q) === modelKey(h) ? h : q)
    }
    function refresh() {
      if (document.visibilityState !== 'hidden' && Date.now() - lastRead.current > 1500 && !lock.current)
        void load()
    }
    window.addEventListener('popstate', back)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    return () => {
      mounted.current = false
      token.current++
      clearTimeout(to.current)
      window.removeEventListener('popstate', back)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [load, transition])
  useEffect(() => {
    let active = true
    let timer = 0
    async function tick(first = false) {
      if (!active) return
      if (first || (!lock.current && document.visibilityState !== 'hidden')) await load(query)
      if (!active) return
      const t =
        query.page === 'draw'
          ? 4500
          : query.page === 'admin' && isStaff(last.current.me)
            ? 12000
            : last.current.me
              ? 18000
              : 35000
      timer = window.setTimeout(() => tick(), t)
    }
    if (query.search) timer = window.setTimeout(() => tick(true), 230)
    else void tick(true)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [query, load])
  const need = useCallback(
    (after: () => void) => {
      const m = last.current.me
      if (m?.ban) {
        notify('Доступ ограничен. ' + m.ban)
        return
      }
      if (!m) open({ kind: 'profile', next: after })
      else after()
    },
    [open, notify],
  )
  const create = useCallback(
    (v: Partial<Draft> & { id?: string; rev?: number } = {}) => {
      setDraft(v)
      go('create')
    },
    [go],
  )
  const draw = useCallback((id: string) => go('draw', { id }), [go])
  const run = useCallback(
    async (op: string, body: Params = {}, success = '', auto = true) => {
      if (lock.current) return
      lock.current = true
      setBusy(true)
      setIssue('')
      const target = cur.current
      const origin = modal.current
      try {
        const result = await call<Reply>(op, body)
        if (!mounted.current) return
        if (auto && origin === modal.current) open(null)
        if (success) notify(success)
        await load(cur.current)
        if (target === cur.current) return result
      } catch (e) {
        if (origin === modal.current && cur.current === target) setIssue(err(e))
        else notify(err(e))
        void load()
      } finally {
        lock.current = false
        setBusy(false)
      }
    },
    [notify, open, load],
  )
  const alerts = useCallback(() => {
    need(() => {
      open({ kind: 'alerts' })
      if (last.current.unread)
        void call('seen', { before: last.current.now })
          .then(() => load())
          .catch(() => {})
    })
  }, [open, load, need])
  return {
    query,
    data,
    me: data.me,
    draft,
    go,
    filter,
    dialog,
    create,
    draw,
    loading,
    filtering,
    offline,
    issue,
    busy,
    toast,
    notify,
    open,
    close,
    run,
    need,
    alerts,
    reload: () => load(),
    setIssue,
  }
}
type Club = ReturnType<typeof useController>
export const Context = createContext<Club | null>(null)
export function ClubProvider({ children }: { children: ReactNode }) {
  const value = useController()
  return <Context.Provider value={value}>{children}</Context.Provider>
}
export function useClub() {
  const c = useContext(Context)
  if (!c) throw Error('Нужен контекст клуба')
  return c
}
