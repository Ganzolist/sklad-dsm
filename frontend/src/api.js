// Обращение к ASP.NET Core API. Cookie входа браузер отправляет сам (HttpOnly, её не видно из JS).

export class ApiError extends Error {
  constructor(errors) {
    // ASP.NET может вернуть ошибки списком (наши) или объектом поле→список (ProblemDetails)
    const list = Array.isArray(errors) ? errors : Object.values(errors).flat()
    super(list.join(' '))
    this.errors = list
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch('/api' + path, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('unauthorized'))
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { /* не JSON — например, ошибка прокси */ }
  if (!res.ok) {
    throw new ApiError(data?.errors ?? [res.status === 404 ? 'Не найдено.' : `Ошибка сервера (${res.status}). Попробуйте ещё раз.`])
  }
  return data
}

const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2 })
export const rub = (v) => money.format(v ?? 0)
export const fmtDate = (s) => new Date(s).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })

/** Состояние остатка: ok — норма, warn — пора закупать, danger — нет в наличии. */
export const stockState = (p) => (p.quantity === 0 ? 'danger' : p.quantity <= p.minQty ? 'warn' : 'ok')

let metaPromise
/** Справочники (категории, единицы, техника). machines обновляем при каждом вызове с fresh=true. */
export function loadMeta(fresh = false) {
  if (!metaPromise || fresh) metaPromise = api('/meta').catch((e) => { metaPromise = null; throw e })
  return metaPromise
}
