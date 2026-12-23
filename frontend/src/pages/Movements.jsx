import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import Flash from '../components/Flash.jsx'
import MovementsTable from '../components/MovementsTable.jsx'

export default function Movements() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)
  const kind = params.get('kind') ?? ''

  useEffect(() => { api('/movements?' + params.toString()).then(setRows).catch((e) => setError(e.message)) }, [params])

  function apply(next) {
    const p = Object.fromEntries(Object.entries({ q: q.trim(), kind, ...next }).filter(([, v]) => v))
    setParams(p, { replace: true })
  }

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Журнал операций</h1>
          <p className="muted">Все приходы и выдачи запчастей (последние 500)</p>
        </div>
      </header>

      <form className="filters card" onSubmit={(e) => { e.preventDefault(); apply({}) }}>
        <input type="search" className="f-wide" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Запчасть, артикул или основание…" aria-label="Поиск" />
        <select value={kind} onChange={(e) => apply({ kind: e.target.value })} aria-label="Тип операции">
          <option value="">Все операции</option>
          <option value="in">Только приход</option>
          <option value="out">Только выдача</option>
        </select>
        <div className="f-actions">
          <button type="button" className="btn btn-ghost" disabled={!(params.get('q') || kind)} onClick={() => { setQ(''); setParams({}) }}>Сбросить</button>
          <button className="btn btn-primary">Найти</button>
        </div>
      </form>

      {error && <Flash errors={[error]} />}
      <section className="card">
        {rows === null ? <p className="muted">Загрузка…</p> : <MovementsTable rows={rows} />}
      </section>
    </>
  )
}
