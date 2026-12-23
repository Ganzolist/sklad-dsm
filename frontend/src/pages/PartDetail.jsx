import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, fmtDate, rub, stockState } from '../api.js'
import Flash from '../components/Flash.jsx'
import MoveForm from '../components/MoveForm.jsx'
import MovementsTable from '../components/MovementsTable.jsx'

export default function PartDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [ok, setOk] = useState([])
  const [errors, setErrors] = useState([])

  const reload = () => api(`/parts/${id}`).then(setData).catch((e) => setErrors(e.errors ?? [e.message]))
  useEffect(() => { reload() }, [id])

  async function remove() {
    const { part, history } = data
    if (!confirm(`Удалить «${part.name}» (${part.article})?\nИстория операций (${history.length}) тоже будет удалена.`)) return
    try {
      await api(`/parts/${id}`, { method: 'DELETE' })
      navigate('/parts', { state: { flash: `Запчасть «${part.name}» (${part.article}) удалена вместе с историей операций.` } })
    } catch (e) {
      setErrors(e.errors ?? [e.message])
    }
  }

  if (!data) return errors.length ? <Flash errors={errors} /> : <p className="muted">Загрузка…</p>
  const { part, history } = data
  const st = stockState(part)
  const onDone = (msg) => { setOk([msg]); setErrors([]); reload() }

  return (
    <>
      <Link className="back" to="/parts">← К списку запчастей</Link>
      <header className="page-head">
        <div>
          <h1>{part.name}</h1>
          <p className="muted mono">Артикул {part.article}</p>
        </div>
        <div className="head-actions">
          <Link className="btn btn-ghost" to={`/parts/${id}/edit`}>✎ Изменить</Link>
          <button className="btn btn-danger" onClick={remove}>🗑 Удалить</button>
        </div>
      </header>

      <Flash ok={ok} errors={errors} />

      <div className="grid-2">
        <section className="card">
          <h2>Карточка запчасти</h2>
          <div className={`stock stock-${st}`}>
            <b>{part.quantity}</b> {part.unit}
            <span>
              {st === 'danger' ? 'нет в наличии'
                : st === 'warn' ? `ниже минимального остатка (${part.minQty}) — нужна закупка`
                : `в наличии, минимум ${part.minQty}`}
            </span>
          </div>
          <dl className="props">
            <dt>Категория</dt><dd>{part.category}</dd>
            <dt>Техника</dt><dd>{part.machine || '—'}</dd>
            <dt>Бренд / производитель</dt><dd>{part.brand || '—'}</dd>
            <dt>Ячейка хранения</dt><dd className="mono">{part.location || '—'}</dd>
            <dt>Цена за {part.unit}</dt><dd>{rub(part.price)}</dd>
            <dt>Стоимость остатка</dt><dd><b>{rub(part.price * part.quantity)}</b></dd>
            <dt>Изменено</dt><dd>{fmtDate(part.updatedAt)}</dd>
          </dl>
        </section>

        <section className="card">
          <h2>Провести операцию</h2>
          <div className="move-forms">
            <MoveForm part={part} kind="in" onDone={onDone} />
            <MoveForm part={part} kind="out" onDone={onDone} key={part.quantity} />
          </div>
        </section>
      </div>

      <section className="card">
        <h2>История операций</h2>
        <MovementsTable rows={history} unit={part.unit} showPart={false} />
      </section>
    </>
  )
}
