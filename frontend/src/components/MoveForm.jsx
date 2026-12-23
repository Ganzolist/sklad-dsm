import { useState } from 'react'
import { api } from '../api.js'

/**
 * Форма прихода или выдачи одной запчасти.
 * kind: 'in' | 'out'; onDone(message) вызывается после успешной операции.
 */
export default function MoveForm({ part, kind, onDone, onCancel, compact = false }) {
  const isIn = kind === 'in'
  const [qty, setQty] = useState(1)
  const [comment, setComment] = useState('')
  const [errors, setErrors] = useState([])
  const [busy, setBusy] = useState(false)
  const disabled = !isIn && part.quantity === 0

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api(`/parts/${part.id}/move`, { method: 'POST', body: { kind, qty: Number(qty), comment } })
      setQty(1)
      setComment('')
      setErrors([])
      onDone(`${isIn ? 'Принято' : 'Выдано'}: ${qty} ${part.unit} — ${part.name}.`)
    } catch (err) {
      setErrors(err.errors ?? [err.message])
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className={'form ' + (compact ? '' : isIn ? 'move-in' : 'move-out')} onSubmit={submit}>
      {!compact && <h3>{isIn ? '＋ Приход' : '− Выдача'}</h3>}
      {errors.map((m) => <div key={m} className="flash flash-error">{m}</div>)}
      <label>Количество
        <input type="number" min="1" step="1" max={isIn ? undefined : part.quantity} required autoFocus={compact}
               value={qty} onChange={(e) => setQty(e.target.value)} disabled={disabled} />
      </label>
      <label>{isIn ? 'Основание' : 'Кому / на какую машину'}
        <input maxLength={200} required={!isIn} value={comment} onChange={(e) => setComment(e.target.value)} disabled={disabled}
               placeholder={isIn ? 'Накладная № / поставщик' : 'ДЗ-98 гар. № 12, мех. Петров'} />
      </label>
      <div className="dialog-actions">
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Отмена</button>}
        <button className={`btn ${isIn ? 'btn-ok' : 'btn-out'} ${onCancel ? '' : 'btn-wide'}`} disabled={busy || disabled}>
          {isIn ? 'Принять на склад' : 'Выдать со склада'}
        </button>
      </div>
    </form>
  )
}
