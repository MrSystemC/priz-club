export const categories = {
  tech: 'Электроника',
  bike: 'Транспорт',
  play: 'Игры',
  house: 'Для дома',
  gift: 'Другое',
}
export const conditions = { new: 'Новая вещь', good: 'Отличное', used: 'Была в использовании' }
export const delivery = { meet: 'Самовывоз', ship: 'Доставка', both: 'По договорённости' }
export const statuses = {
  review: 'На проверке',
  rejected: 'На доработке',
  live: 'Идёт набор',
  frozen: 'На паузе',
  handover: 'Передача приза',
  dispute: 'Спор',
  completed: 'Завершён',
  cancelled: 'Отменён',
}
export const roles = { owner: 'Владелец', admin: 'Администратор', mod: 'Модератор', player: 'Участник' }
export const ledgerLabels = {
  topup: 'Пополнение',
  buy: 'Билеты',
  refund: 'Возврат',
  payout: 'Выплата за приз',
  adjust: 'Корректировка',
}
export const requestLabels = {
  pending: 'На рассмотрении',
  approved: 'Одобрено',
  rejected: 'Отклонено',
  cancelled: 'Отменено',
  closed: 'Закрыто',
}
export const actionLabels = {
  owner: 'Владелец',
  approve: 'Пополнение',
  decline: 'Отказ',
  adjust: 'Корректировка',
  publish: 'Публикация',
  reject: 'Доработка',
  cancel: 'Отмена',
  freeze: 'Пауза',
  resume: 'Возобновление',
  payout: 'Решение о выдаче',
  block: 'Блокировка',
  unblock: 'Снятие блокировки',
  role: 'Назначение роли',
  settings: 'Настройки',
  respond: 'Ответ на обращение',
  message: 'Сообщение',
  intervene: 'Разбор спора',
  conceal: 'Скрытие',
  restore: 'Восстановление',
}
export const baseConfig = {
  maxPrice: 10000,
  maxCount: 1000,
  maxRequest: 25000,
  maxOpen: 8,
  banner: '',
  registrations: true,
  creation: true,
  purchases: true,
  disabled: [],
}
export const DAY = 86400000
export const HANDOVER = 7 * DAY
export const pretty = (n) => n.toLocaleString('ru-RU', { maximumFractionDigits: 1 })
export const ticks = (n) => pretty(n / 10)
export const word = (n, one, middle, many) =>
  n % 100 >= 11 && n % 100 <= 14 ? many : n % 10 === 1 ? one : n % 10 >= 2 && n % 10 <= 4 ? middle : many
export const tickets = (n) => pretty(n) + ' ' + word(n, 'билет', 'билета', 'билетов')
export const coins = (n) => ticks(n) + ' ' + (n % 10 ? 'монеты' : word(n / 10, 'монета', 'монеты', 'монет'))
// All wallet amounts are exact integer tenths of a coin. Ticket prices are whole coins.
export function totals(price, quantity) {
  const fee = price * quantity
  return { gross: fee * 10, fee, net: fee * 9 }
}
export const hex = (bytes) => Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('')
export const random = (size = 16) => hex(crypto.getRandomValues(new Uint8Array(size)))
export const hash = async (s) =>
  hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))))
export function sample(limit) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 4294967296) throw Error('Неверный диапазон')
  const x = new Uint32Array(1)
  do {
    crypto.getRandomValues(x)
  } while (x[0] >= Math.floor(4294967296 / limit) * limit)
  return x[0] % limit
}
export function drawCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 10 }, () => chars[sample(chars.length)]).join('')
}
export async function winningTicket(seed, id, count) {
  if (!Number.isInteger(count) || count < 2 || count > 10000) throw Error('Неверное количество билетов')
  for (let n = 0; ; n++) {
    const digest = await hash(['prizclub-v1', id, count, seed, n].join('|'))
    const value = parseInt(digest.slice(0, 8), 16)
    if (value < Math.floor(4294967296 / count) * count) return 1 + (value % count)
  }
}
export const isStaff = (p) =>
  !!p && p.kind === 'member' && !p.ban && ['owner', 'admin', 'mod'].includes(p.role)
export const isAdmin = (p) => isStaff(p) && p.role !== 'mod'
export const isOwner = (p) => isAdmin(p) && p.role === 'owner'
export const demos = [
  {
    category: 'bike',
    title: 'Горный велосипед',
    city: 'Казань',
    price: 50,
    quantity: 100,
    condition: 'good',
    delivery: 'meet',
    details:
      'Лёгкая алюминиевая рама, колёса 27,5 дюйма. В комплекте фонарь и насос. Передача при личной встрече.',
  },
  {
    category: 'tech',
    title: 'Смартфон на 256 ГБ',
    city: 'Москва',
    price: 100,
    quantity: 150,
    condition: 'new',
    delivery: 'ship',
    details:
      'Яркий экран, три камеры, память 256 ГБ. В коробке телефон и кабель. Доставка за счёт организатора.',
  },
  {
    category: 'play',
    title: 'Беспроводной геймпад',
    city: 'Самара',
    price: 20,
    quantity: 60,
    condition: 'new',
    delivery: 'both',
    details:
      'Контроллер с двумя стиками, беспроводным подключением и зарядкой USB-C. Передача по договорённости.',
  },
  {
    category: 'house',
    title: 'Рожковая кофеварка',
    city: 'Санкт-Петербург',
    price: 30,
    quantity: 80,
    condition: 'good',
    delivery: 'meet',
    details: 'Компактная кофеварка с капучинатором. В комплекте корзины для одной и двух порций эспрессо.',
  },
  {
    category: 'gift',
    title: 'Набор для творчества',
    city: 'Омск',
    price: 15,
    quantity: 50,
    condition: 'new',
    delivery: 'both',
    details: 'Скетчбук, маркеры и цветные карандаши в подарочной упаковке. Отправка или встреча в городе.',
  },
]
