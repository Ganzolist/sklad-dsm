import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, loadMeta, rub, stockState } from '../api.js'
import Flash from '../components/Flash.jsx'
import MoveForm from '../components/MoveForm.jsx'

const SORTS = [['name', 'По названию'], ['article', 'По артикулу'], ['qty', 'По остатку'], ['price', 'По цене'], ['location', 'По ячейке']]

export default function Parts() {
  // Фильтры живут в адресе страницы — после возврата из карточки они сохраняются
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [rows, setRows] = useState(null)
  const [meta, setMeta] = useState({ categories: [], machines: [] })
  const [ok, setOk] = useState([])
  const [errors, setErrors] = useState([])
  const [moving, setMoving] = useState(null) // { part, kind } — открыто окно прихода/выдачи
  const dialog = useRef(null)

  const reload = () => api('/parts?' + params.toString()).then(setRows).catch((e) => setErrors([e.message]))
  useEffect(() => { reload() }, [params])
  useEffect(() => { loadMeta(true).then(setMeta).catch(() => {}) }, [])
  useEffect(() => { if (moving) dialog.current.showModal(); else dialog.current?.close() }, [moving])

  function setParam(key, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    setParams(next, { replace: true })
  }

  const filtered = ['q', 'category', 'machine', 'low'].some((k) => params.get(k))

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Запчасти на складе</h1>
          <p className="muted">Найдено позиций: {rows?.length ?? '…'}</p>
        </div>
        <Link className="btn btn-primary" to="/parts/new">＋ Добавить запчасть</Link>
      </header>

      <form className="filters card" onSubmit={(e) => { e.preventDefault(); setParam('q', q.trim()) }}>
        {/* Сетка с фиксированными колонками: поля не сдвигаются при выборе значений */}
        <input type="search" className="f-wide" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Наименование, артикул или бренд…" aria-label="Поиск" />
        <select value={params.get('category') ?? ''} onChange={(e) => setParam('category', e.target.value)} aria-label="Категория">
          <option value="">Все категории</option>
          {meta.categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={params.get('machine') ?? ''} onChange={(e) => setParam('machine', e.target.value)} aria-label="Техника">
          <option value="">Вся техника</option>
          {meta.machines.map((m) => <option key={m}>{m}</option>)}
        </select>
        <select value={params.get('sort') ?? 'name'} onChange={(e) => setParam('sort', e.target.value)} aria-label="Сортировка">
          {SORTS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={params.get('low') === '1'} onChange={(e) => setParam('low', e.target.checked ? '1' : '')} />
          Только заканчивающиеся
        </label>
        <div className="f-actions f-wide">
          <button type="button" className="btn btn-ghost" disabled={!filtered} onClick={() => { setQ(''); setParams({}) }}>Сбросить</button>
          <button className="btn btn-primary">Найти</button>
        </div>
      </form>

      <Flash ok={ok} errors={errors} />

      <section className="card">
        {rows === null ? <p className="muted">Загрузка…</p> : rows.length === 0 ? (
          <p className="empty">Ничего не найдено. Измените условия поиска или <Link to="/parts/new">добавьте запчасть</Link>.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Артикул</th><th>Наименование</th><th>Техника</th><th>Ячейка</th>
                  <th className="num">Цена</th><th className="num">Остаток</th><th className="actions">Действия</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td className="mono">{p.article}</td>
                    <td>
                      <Link to={`/parts/${p.id}`}>{p.name}</Link>
                      <small className="sub">{p.category}{p.brand && ` · ${p.brand}`}</small>
                    </td>
                    <td>{p.machine || '—'}</td>
                    <td className="mono">{p.location || '—'}</td>
                    <td className="num nowrap">{rub(p.price)}</td>
                    <td className="num">
                      <span className={`badge badge-${stockState(p)}`} title={`Минимальный остаток: ${p.minQty}`}>{p.quantity} {p.unit}</span>
                    </td>
                    <td className="actions nowrap">
                      <button className="icon-btn in" title="Приход" aria-label="Приход" onClick={() => setMoving({ part: p, kind: 'in' })}>＋</button>
                      <button className="icon-btn out" title="Выдача" aria-label="Выдача" disabled={p.quantity === 0} onClick={() => setMoving({ part: p, kind: 'out' })}>−</button>
                      <Link className="icon-btn" title="Изменить" aria-label="Изменить" to={`/parts/${p.id}/edit`}>✎</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <dialog ref={dialog} className="dialog" onClose={() => setMoving(null)}>
        {moving && (
          <>
            <h3>{moving.kind === 'in' ? 'Приход на склад' : 'Выдача со склада'}</h3>
            <p className="muted">{moving.part.name} ({moving.part.article}) — в наличии {moving.part.quantity} {moving.part.unit}</p>
            <MoveForm compact part={moving.part} kind={moving.kind} onCancel={() => setMoving(null)}
                      onDone={(msg) => { setMoving(null); setOk([msg]); setErrors([]); reload() }} />
          </>
        )}
      </dialog>
    </>
  )
}
