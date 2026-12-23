/** Сообщения: ok — зелёные, errors — красные. */
export default function Flash({ ok = [], errors = [] }) {
  if (!ok.length && !errors.length) return null
  return (
    <div className="flashes">
      {ok.map((m, i) => <div key={'o' + i} className="flash flash-ok" role="status">{m}</div>)}
      {errors.map((m, i) => <div key={'e' + i} className="flash flash-error" role="alert">{m}</div>)}
    </div>
  )
}
