import { Link } from 'react-router-dom'
import { fmtDate } from '../api.js'

export const KindBadge = ({ kind }) =>
  kind === 'in' ? <span className="badge badge-ok">Приход</span> : <span className="badge badge-out">Выдача</span>

/** Таблица операций. showPart=false — для карточки запчасти, где запчасть и так известна. */
export default function MovementsTable({ rows, unit, showPart = true }) {
  if (!rows.length) return <p className="empty">Операций пока нет.</p>
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Дата</th><th>Операция</th>{showPart && <th>Запчасть</th>}
            <th className="num">Кол-во</th><th>Основание</th><th>Сотрудник</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id}>
              <td className="nowrap">{fmtDate(m.createdAt)}</td>
              <td><KindBadge kind={m.kind} /></td>
              {showPart && (
                <td><Link to={`/parts/${m.partId}`}>{m.name}</Link><small className="sub">{m.article}</small></td>
              )}
              <td className="num nowrap">{m.qty} {m.unit ?? unit}</td>
              <td>{m.comment || '—'}</td>
              <td>{m.userName || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
