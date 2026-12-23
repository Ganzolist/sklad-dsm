import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, loadMeta } from '../api.js'
import Flash from '../components/Flash.jsx'

const blank = { article: '', name: '', category: '', machine: '', brand: '', unit: 'шт', location: '', price: 0, minQty: 0, quantity: 0 }
const OTHER = '__other__' // пункт «Другая техника…» в списке

/** Добавление новой запчасти (/parts/new) и изменение существующей (/parts/:id/edit). */
export default function PartForm() {
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()
  const [form, setForm] = useState(isNew ? blank : null)
  const [meta, setMeta] = useState({ categories: [], units: [], machines: [] })
  const [errors, setErrors] = useState([])
  const [busy, setBusy] = useState(false)
  const [customMachine, setCustomMachine] = useState(false) // true — техника вводится вручную

  useEffect(() => { loadMeta(true).then(setMeta).catch(() => {}) }, [])
  useEffect(() => {
    if (isNew) setForm(blank)
    else api(`/parts/${id}`).then((d) => setForm(d.part)).catch((e) => setErrors(e.errors ?? [e.message]))
  }, [id])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const back = isNew ? '/parts' : `/parts/${id}`

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    const body = { ...form, price: Number(form.price), minQty: Number(form.minQty), quantity: Number(form.quantity) }
    try {
      const part = await api(isNew ? '/parts' : `/parts/${id}`, { method: isNew ? 'POST' : 'PUT', body })
      navigate(`/parts/${part.id}`, { state: { flash: isNew ? `Запчасть «${part.name}» добавлена.` : 'Изменения сохранены.' } })
    } catch (err) {
      setErrors(err.errors ?? [err.message])
      setBusy(false)
    }
  }

  if (!form) return errors.length ? <Flash errors={errors} /> : <p className="muted">Загрузка…</p>

  return (
    <>
      <Link className="back" to={back}>← Назад</Link>
      <header className="page-head">
        <div>
          <h1>{isNew ? 'Новая запчасть' : 'Изменение запчасти'}</h1>
          <p className="muted">
            {isNew ? 'Заполните карточку. Начальный остаток будет записан в журнал как приход.'
              : 'Остаток меняется только операциями прихода и выдачи — так история всегда сходится.'}
          </p>
        </div>
      </header>

      <Flash errors={errors} />

      <form className="card form form-grid" onSubmit={submit}>
        <label>Артикул *
          <input value={form.article} onChange={set('article')} required maxLength={60} className="mono" placeholder="ДЗ-98В.43.03.000" />
        </label>
        <label className="span-2">Наименование *
          <input value={form.name} onChange={set('name')} required maxLength={150} placeholder="Гидроцилиндр подъёма отвала" />
        </label>
        <label>Категория *
          <select value={form.category} onChange={set('category')} required>
            <option value="">— выберите —</option>
            {meta.categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Техника (применяемость)
          {customMachine ? (
            <span className="input-with-btn">
              <input value={form.machine} onChange={set('machine')} maxLength={100} autoFocus placeholder="Например: Каток Hamm HD 12" />
              <button type="button" className="btn btn-ghost" title="Выбрать из списка" aria-label="Выбрать из списка"
                      onClick={() => { setCustomMachine(false); setForm({ ...form, machine: '' }) }}>☰</button>
            </span>
          ) : (
            <select value={form.machine} onChange={(e) => {
              if (e.target.value !== OTHER) return set('machine')(e)
              setCustomMachine(true)
              setForm({ ...form, machine: '' })
            }}>
              <option value="">— не указана —</option>
              {meta.machines.map((m) => <option key={m}>{m}</option>)}
              <option value={OTHER}>Другая техника… (ввести вручную)</option>
            </select>
          )}
        </label>
        <label>Бренд / производитель
          <input value={form.brand} onChange={set('brand')} maxLength={60} placeholder="Bomag, Deutz…" />
        </label>
        <label>Ед. измерения *
          <select value={form.unit} onChange={set('unit')}>
            {meta.units.map((u) => <option key={u}>{u}</option>)}
          </select>
        </label>
        <label>Ячейка хранения
          <input value={form.location} onChange={set('location')} maxLength={20} className="mono" placeholder="A-01-2 (стеллаж-полка-место)" />
        </label>
        <label>Цена за единицу, ₽
          <input type="number" value={form.price} onChange={set('price')} min="0" step="0.01" required />
        </label>
        <label>Минимальный остаток
          <input type="number" value={form.minQty} onChange={set('minQty')} min="0" step="1" required />
          <small>При остатке ниже или равном — позиция попадёт в «Заканчиваются»</small>
        </label>
        {isNew ? (
          <label>Начальный остаток
            <input type="number" value={form.quantity} onChange={set('quantity')} min="0" step="1" required />
          </label>
        ) : (
          <label>Текущий остаток <input value={`${form.quantity} ${form.unit}`} disabled /></label>
        )}
        <div className="form-actions span-3">
          <Link className="btn btn-ghost" to={back}>Отмена</Link>
          <button className="btn btn-primary" disabled={busy}>{isNew ? 'Добавить на склад' : 'Сохранить'}</button>
        </div>
      </form>
    </>
  )
}
