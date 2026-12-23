import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../api.js'
import AuthHero from '../components/AuthHero.jsx'
import Flash from '../components/Flash.jsx'

export default function Login({ onLogin }) {
  const location = useLocation()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState([])
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      onLogin(await api('/auth/login', { method: 'POST', body: { login, password } }))
    } catch (err) {
      setErrors(err.errors ?? [err.message])
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <AuthHero text="Учёт запчастей для автогрейдеров, катков, асфальтоукладчиков и другой дорожно-строительной техники.">
        <ul>
          <li>Приход и выдача запчастей со склада</li>
          <li>Контроль минимальных остатков</li>
          <li>Журнал всех операций с указанием сотрудника</li>
        </ul>
      </AuthHero>
      <section className="auth-card">
        <h2>Вход в систему</h2>
        <p className="muted">Для сотрудников склада</p>
        <Flash ok={location.state?.flash ? [location.state.flash] : []} errors={errors} />
        <form className="form" onSubmit={submit}>
          <label>Логин
            <input value={login} onChange={(e) => setLogin(e.target.value)} required autoFocus autoComplete="username" />
          </label>
          <label>
            <span className="label-row">Пароль <Link to="/forgot-password">Забыли пароль?</Link></span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
          </label>
          <button className="btn btn-primary btn-wide" disabled={busy}>Войти</button>
        </form>
        <p className="switch">Нет учётной записи? <Link to="/register">Зарегистрироваться</Link></p>
      </section>
    </div>
  )
}
