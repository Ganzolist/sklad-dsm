import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, rub } from '../api.js'
import Flash from '../components/Flash.jsx'
import MovementsTable from '../components/MovementsTable.jsx'

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => { api('/dashboard').then(setData).catch((e) => setError(e.message)) }, [])

  if (error) return <Flash errors={[error]} />
  if (!data) return <p className="muted">Загрузка…</p>
  const { stats, low, byCategory, recent } = data
  const maxValue = Math.max(1, ...byCategory.map((c) => c.value))

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Сводка по складу</h1>
          <p className="muted">Текущее состояние запасов и последние операции</p>
        </div>
        <Link className="btn btn-primary" to="/parts/new">＋ Добавить запчасть</Link>
      </header>

      <section className="stats">
        <div className="stat"><span>Позиций в каталоге</span><b>{stats.positions}</b></div>
        <div className="stat"><span>Единиц на складе</span><b>{stats.units}</b></div>
        <div className="stat stat-accent"><span>Стоимость запасов</span><b>{rub(stats.value)}</b></div>
        <Link className="stat stat-warn" to="/parts?low=1">
          <span>Требуют закупки</span><b>{stats.low}</b><small>из них нет в наличии: {stats.empty}</small>
        </Link>
      </section>

      <div className="grid-2">
        <section className="card">
          <h2>⚠ Заканчиваются</h2>
          {low.length ? (
            <table className="table">
              <thead><tr><th>Запчасть</th><th>Ячейка</th><th className="num">Остаток</th><th className="num">Мин.</th></tr></thead>
              <tbody>
                {low.map((p) => (
                  <tr key={p.id}>
                    <td><Link to={`/parts/${p.id}`}>{p.name}</Link><small className="sub">{p.article} · {p.machine}</small></td>
                    <td>{p.location || '—'}</td>
                    <td className="num"><span className={`badge ${p.quantity === 0 ? 'badge-danger' : 'badge-warn'}`}>{p.quantity} {p.unit}</span></td>
                    <td className="num">{p.minQty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="empty">Все остатки в норме 👍</p>}
        </section>

        <section className="card">
          <h2>Стоимость запасов по категориям</h2>
          <div className="bars">
            {byCategory.map((c) => (
              <Link key={c.category} className="bar-row" to={`/parts?category=${encodeURIComponent(c.category)}`}>
                <span className="bar-label">{c.category} <small>({c.count})</small></span>
                <span className="bar"><span style={{ width: `${(c.value / maxValue) * 100}%` }} /></span>
                <span className="bar-value">{rub(c.value)}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Последние операции</h2>
          <Link to="/movements">Весь журнал →</Link>
        </div>
        <MovementsTable rows={recent} />
      </section>
    </>
  )
}
