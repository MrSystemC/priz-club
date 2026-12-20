import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  LockKeyhole,
  MapPin,
  MoveLeft,
  Save,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react'
import { categories, conditions, delivery, pretty, tickets, totals, coins } from '../lib/prizes.mjs'
import { type Category, type Condition, type Delivery, type Draft, err } from './model'
import { demoMode } from './demo'
import { useClub } from './state'
import { Amount, Empty, Heading, Icon, Problem, Select, Spinner, Switch } from './ui'
import { Photo, upload } from './Photo'
import { PrizeArt, Summary } from './Home'
type Fields = Draft & { id?: string; rev?: number }
const steps = ['О призе', 'Билеты', 'Проверка']
function keyFor(id?: string) {
  return 'priz.draft.' + (id || 'new')
}
function draft(key: string): Partial<Fields> | null {
  if (demoMode) return null
  try {
    const x = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (x && x.until > Date.now() && typeof x.fields?.title === 'string' && Array.isArray(x.fields.photos))
      return x.fields
  } catch {}
  return null
}
function Preview({ v }: { v: Fields }) {
  const amount = !!v.price && v.quantity >= 2
  return (
    <aside className="editor-preview stack">
      <article className="panel preview-card">
        <PrizeArt category={v.category} photo={v.photos[0]} title={v.title} />
        <div className="stack small">
          <small>
            {v.hidden ? 'По ссылке' : 'На витрине'} · {categories[v.category]}
          </small>
          <h3>{v.title || 'Название приза'}</h3>
          <div className="spread">
            <span className="small-row">
              <MapPin />
              {v.city || 'Город'}
            </span>
            <small>{tickets(v.quantity)}</small>
          </div>
          <div className="spread">
            За один билет <Amount n={v.price} whole />
          </div>
        </div>
      </article>
      {amount && (
        <div className="panel pad">
          <Summary price={v.price} count={v.quantity} />
        </div>
      )}
      <small>
        Комиссия клуба составляет 10% от стоимости всех билетов. Монеты поступят после подтверждения передачи
        приза.
      </small>
    </aside>
  )
}
function PhotoEditor({
  v,
  change,
  uploading,
  setUploading,
}: {
  v: Fields
  change: (fields: Partial<Fields>) => void
  uploading: boolean
  setUploading: (value: boolean) => void
}) {
  const [problem, setProblem] = useState('')
  const c = useClub()
  const ref = useRef<HTMLInputElement>(null)
  async function add(files: File[]) {
    if (!files.length) return
    if (files.length + v.photos.length > 3) {
      setProblem('Можно добавить не более трёх фотографий.')
      return
    }
    setProblem('')
    setUploading(true)
    const photos = [...v.photos]
    try {
      for (const file of files) photos.push(await upload(file))
    } catch (e) {
      setProblem(err(e))
    } finally {
      change({ photos })
      setUploading(false)
    }
  }
  return (
    <div className="stack small">
      <div className="spread">
        <b>Фото приза</b>
        <small>{v.photos.length} из 3</small>
      </div>
      <div className="photos">
        {v.photos.map((id, i) => (
          <div className="thumb" key={id}>
            <Photo id={id} title={'Фото ' + (i + 1)} />
            <Icon
              className="remove"
              label={'Удалить фото ' + (i + 1)}
              disabled={uploading}
              onClick={() => change({ photos: v.photos.filter((x) => x !== id) })}
            >
              <X />
            </Icon>
            {i > 0 && (
              <Icon
                label="Сделать обложкой"
                disabled={uploading}
                onClick={() => change({ photos: [id, ...v.photos.filter((x) => x !== id)] })}
              >
                <MoveLeft />
              </Icon>
            )}
          </div>
        ))}
        {v.photos.length < 3 && (
          <button
            className="add-photo"
            type="button"
            disabled={uploading}
            onClick={() => (c.me ? ref.current?.click() : c.open({ kind: 'profile' }))}
          >
            {uploading ? (
              <Spinner text="Загрузка" />
            ) : (
              <>
                <Camera />
                {c.me ? 'Добавить' : 'Войти и добавить'}
              </>
            )}
          </button>
        )}
        <input
          ref={ref}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          hidden
          onChange={(e) => {
            const files = Array.from(e.target.files || [])
            e.target.value = ''
            void add(files)
          }}
        />
      </div>
      <small>
        JPG, PNG или WebP до 12 МБ. Первая фотография станет обложкой. Без фото покажем иллюстрацию категории.
      </small>
      <Problem text={problem} />
    </div>
  )
}
export function Editor() {
  const c = useClub(),
    cfg = c.data.config,
    key = keyFor(c.draft.id)
  const [initial] = useState(() => draft(key))
  const [v, set] = useState<Fields>(() => {
    const base: Fields = {
      category: 'tech',
      title: '',
      city: '',
      details: '',
      terms: '',
      price: Math.min(50, cfg.maxPrice),
      quantity: Math.min(100, cfg.maxCount),
      cap: 0,
      delivery: 'both',
      condition: 'good',
      duration: 7,
      photos: [],
      hidden: false,
    }
    const state = { ...base, ...c.draft }
    if (state.cap === state.quantity) state.cap = 0
    return !Object.keys(c.draft).length && initial ? { ...state, ...initial } : state
  })
  const [limit, limitOn] = useState(!!v.cap),
    [step, stepTo] = useState(0),
    [accepted, accept] = useState(false),
    [uploading, setUploading] = useState(false)
  const [restored, setRestored] = useState(!Object.keys(c.draft).length && !!initial)
  const change = (fields: Partial<Fields>) => {
    set((p) => ({ ...p, ...fields }))
    accept(false)
    c.setIssue('')
  }
  function store() {
    if (demoMode) return false
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ fields: { ...v, cap: limit ? v.cap : 0 }, until: Date.now() + 86400000 }),
      )
      return true
    } catch {
      return false
    }
  }
  useEffect(() => {
    if (!demoMode && (v.title || v.details || v.photos.length || v.city)) store()
  }, [v, limit])
  function select(n: number) {
    stepTo(n)
    window.scrollTo(0, 0)
    c.setIssue('')
  }
  function reset() {
    try {
      sessionStorage.removeItem(key)
    } catch {}
    setRestored(false)
    set((p) => ({ ...p, title: '', city: '', terms: '', details: '', photos: [], hidden: false, cap: 0 }))
    limitOn(false)
    accept(false)
  }
  const { net } = totals(v.price, v.quantity)
  const ok =
    step === 0
      ? v.title.trim().length >= 3 &&
        v.city.trim().length >= 2 &&
        v.details.trim().length >= 15 &&
        !cfg.disabled.includes(v.category)
      : step === 1
        ? v.price >= 1 &&
          v.price <= cfg.maxPrice &&
          v.quantity >= 2 &&
          v.quantity <= cfg.maxCount &&
          (!limit || (v.cap >= 1 && v.cap <= v.quantity))
        : accepted
  async function submit() {
    if (!ok || uploading) return
    if (step < 2) {
      select(step + 1)
      return
    }
    if (!c.me) {
      store()
      c.open({ kind: 'profile' })
      return
    }
    const result = await c.run(
      'submit',
      { ...v, cap: limit ? v.cap : v.quantity, accepted },
      'Лот отправлен на проверку',
    )
    if (result) {
      if (!demoMode)
        try {
          sessionStorage.removeItem(key)
        } catch {}
      c.go('draw', { id: result.id }, true)
    }
  }
  if (!cfg.creation)
    return (
      <div className="panel gated">
        <Empty
          heading="Создание лотов приостановлено"
          action={
            <button className="btn sun" onClick={() => c.go('home')}>
              На витрину
            </button>
          }
        />
      </div>
    )
  return (
    <>
      <Heading
        actions={
          !demoMode && (
            <button
              className="btn small"
              onClick={() =>
                c.notify(
                  store()
                    ? 'Черновик сохранён в этой вкладке на сутки'
                    : 'Браузер запретил сохранение черновика',
                )
              }
            >
              <Save />
              Сохранить черновик
            </button>
          )
        }
      >
        {v.id ? 'Изменить лот' : 'Создать розыгрыш'}
      </Heading>
      <div className="form-grid">
        <form
          className="stack panel pad editor"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <div className="step-tabs">
            {steps.map((s, i) => (
              <button
                type="button"
                key={s}
                onClick={() => select(i)}
                disabled={uploading || i > step}
                aria-current={step === i ? 'step' : undefined}
              >
                <span>{step > i ? <Check /> : i + 1}</span>
                {s}
              </button>
            ))}
          </div>
          {restored && (
            <div className="note spread">
              Открыт черновик из этой вкладки.
              <button type="button" className="under" onClick={reset}>
                Очистить
              </button>
            </div>
          )}
          {step === 0 ? (
            <>
              <label>
                Что вы разыгрываете?
                <input
                  type="text"
                  value={v.title}
                  onChange={(e) => change({ title: e.target.value })}
                  placeholder="Например, горный велосипед"
                  minLength={3}
                  maxLength={70}
                  required
                />
              </label>
              <div className="fields">
                <label>
                  Категория
                  <Select
                    label="Категория"
                    value={v.category}
                    onChange={(category) => change({ category: category as Category })}
                    options={categories}
                  />
                </label>
                <label>
                  Состояние
                  <Select
                    label="Состояние"
                    options={conditions}
                    value={v.condition}
                    onChange={(condition) => change({ condition: condition as Condition })}
                  />
                </label>
              </div>
              {cfg.disabled.includes(v.category) && <Problem text="Эта категория временно недоступна." />}
              <label>
                Описание приза <span className="optional">{v.details.length} / 1800</span>
                <textarea
                  rows={4}
                  placeholder="Модель, характеристики, комплектация, следы использования…"
                  minLength={15}
                  maxLength={1800}
                  value={v.details}
                  onChange={(e) => change({ details: e.target.value })}
                  required
                />
                <small>Не менее 15 символов. Не публикуйте личные данные.</small>
              </label>
              <PhotoEditor v={v} change={change} uploading={uploading} setUploading={setUploading} />
              <div className="fields">
                <label>
                  Город
                  <input
                    type="text"
                    placeholder="Например, Казань"
                    value={v.city}
                    onChange={(e) => change({ city: e.target.value })}
                    minLength={2}
                    maxLength={70}
                    required
                  />
                </label>
                <label>
                  Передача приза
                  <Select
                    label="Передача приза"
                    options={delivery}
                    value={v.delivery}
                    onChange={(delivery) => change({ delivery: delivery as Delivery })}
                  />
                </label>
              </div>
              <label>
                Условия передачи <span className="optional">Необязательно</span>
                <textarea
                  placeholder="Сроки, доступные регионы и кто оплачивает доставку"
                  value={v.terms}
                  onChange={(e) => change({ terms: e.target.value })}
                  maxLength={400}
                />
              </label>
            </>
          ) : step === 1 ? (
            <>
              <div className="fields">
                <label>
                  Цена билета в монетах
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={cfg.maxPrice}
                    required
                    value={v.price || ''}
                    onChange={(e) => change({ price: +e.target.value })}
                  />
                  <small>От 1 до {pretty(cfg.maxPrice)}</small>
                </label>
                <label>
                  Количество билетов
                  <input
                    type="number"
                    inputMode="numeric"
                    min={2}
                    max={cfg.maxCount}
                    required
                    value={v.quantity || ''}
                    onChange={(e) => change({ quantity: +e.target.value })}
                  />
                  <small>От 2 до {pretty(cfg.maxCount)}</small>
                </label>
              </div>
              <label>
                Срок продажи в днях
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={30}
                  value={v.duration || ''}
                  required
                  onChange={(e) => change({ duration: +e.target.value })}
                />
                <small>От 1 до 30 дней с момента публикации</small>
              </label>
              <Switch
                checked={limit}
                change={(x) => {
                  limitOn(x)
                  change({ cap: x ? Math.min(v.cap || 1, v.quantity) : 0 })
                }}
                desc="Ограничение действует на один профиль в клубе."
              >
                Лимит билетов на участника
              </Switch>
              {limit && (
                <label>
                  Максимум на профиль
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={v.quantity}
                    required
                    value={v.cap || ''}
                    onChange={(e) => change({ cap: +e.target.value })}
                  />
                </label>
              )}
              <Switch
                checked={v.hidden}
                change={(hidden) => change({ hidden })}
                desc="Вход по ссылке или коду. В витрине лот не появится."
              >
                Закрытый розыгрыш
              </Switch>
              <p className="note">
                Продажи закончатся раньше срока, если разберут все билеты. При неполном тираже монеты вернутся
                покупателям без комиссии.
              </p>
            </>
          ) : (
            <>
              <div className="spread">
                <h2>{v.title}</h2>
                {v.hidden && <LockKeyhole />}
              </div>
              <p>{v.details}</p>
              <small>
                {categories[v.category]} · {conditions[v.condition]} · {v.city} · {delivery[v.delivery]}
              </small>
              {v.terms && <p>{v.terms}</p>}
              <div className="rule-list">
                <b>
                  {tickets(v.quantity)} по {coins(v.price * 10)}
                </b>
                <span>
                  Срок продажи — {v.duration} дн. {limit ? 'Лимит на профиль — ' + v.cap + '.' : ''}
                </span>
                <span>{v.hidden ? 'Вход только по коду или ссылке' : 'Публичный лот на витрине'}</span>
              </div>
              <div className="note">
                <ShieldCheck />
                После передачи приза вы получите {coins(net)} с учётом комиссии 10%.
              </div>
              <p>
                Проверьте данные. После публикации изменить условия будет нельзя. Решение администрации придёт
                в уведомлениях.
              </p>
              <label className="consent">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => accept(e.target.checked)}
                  required
                />
                Вещь принадлежит мне, её разрешено передавать. Обязуюсь передать её победителю на указанных
                условиях и принимаю правила клуба.
              </label>
              {!c.me && (
                <p className="subtle">Для отправки создайте профиль. После входа подтвердите отправку.</p>
              )}
            </>
          )}
          <div className="editor-actions spread">
            <button
              type="button"
              disabled={c.busy || uploading}
              className="btn light"
              onClick={() => (step ? select(step - 1) : c.go('home'))}
            >
              <ArrowLeft />
              Назад
            </button>
            <button className="btn sun" disabled={!ok || uploading || c.busy} type="submit">
              {step < 2 ? (
                <>
                  Далее
                  <ArrowRight />
                </>
              ) : (
                <>
                  <Send />
                  {c.me ? 'На проверку' : 'Войти в клуб'}
                </>
              )}
            </button>
          </div>
        </form>
        <Preview v={v} />
      </div>
    </>
  )
}
