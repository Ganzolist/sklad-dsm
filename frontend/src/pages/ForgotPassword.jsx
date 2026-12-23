import { Link } from 'react-router-dom'

/** Заглушка «Забыли пароль?» — восстановление пароля не реализовано. */
export default function ForgotPassword() {
  return (
    <div className="forgot">
      <section className="card forgot-card">
        <h2>Забыли пароль?</h2>
        <img src="/forgot-password.webp" alt="Горилла показывает средний палец" width="368" height="654" />
        <Link className="btn btn-primary btn-wide" to="/login">← Вернуться ко входу</Link>
      </section>
    </div>
  )
}
