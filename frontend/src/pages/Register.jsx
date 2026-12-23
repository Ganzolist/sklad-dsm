import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import AuthHero from '../components/AuthHero.jsx'
import Flash from '../components/Flash.jsx'

const empty = { fullName: '', login: '', password: '', password2: '', captchaCode: '' }

export default function Register() {
  const navigate = useNavigate()
  const [form, setForm] = useState(empty)
  const [captcha, setCaptcha] = useState(null) // { id, image }
  const [showPass, setShowPass] = useState(false)
  const [errors, setErrors] = useState([])
  const [busy, setBusy] = useState(false)

  const loadCaptcha = () => api('/auth/captcha').then(setCaptcha).catch((e) => setErrors(e.errors ?? [e.message]))
  useEffect(() => { loadCaptcha() }, [])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const match = form.password2 === '' ? null : form.password === form.password2
  // Те же правила проверяет сервер (AuthController.Register)
  const rules = [
    ['не короче 6 символов', form.password.length >= 6],
    ['заглавная буква', /\p{Lu}/u.test(form.password)],
    ['строчная буква', /\p{Ll}/u.test(form.password)],
    ['цифра', /\d/.test(form.password)],
  ]

  async function submit(e) {
    e.preventDefault()
    if (rules.some(([, ok]) => !ok)) return setErrors(['Пароль не соответствует требованиям — см. список под полем «Пароль».'])
    if (match === false) return setErrors(['Пароли не совпадают.'])
    setBusy(true)
    try {
      await api('/auth/register', { method: 'POST', body: { ...form, captchaId: captcha?.id } })
      navigate('/login', { state: { flash: 'Учётная запись создана. Войдите в систему.' } })
    } catch (err) {
      setErrors(err.errors ?? [err.message])
      setForm({ ...form, captchaCode: '' })
      loadCaptcha() // код одноразовый — после любой попытки нужна новая картинка
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <AuthHero text="Регистрация нового сотрудника склада. После регистрации вы сможете вести приход, выдачу и учёт запчастей." />
      <section className="auth-card">
        <h2>Регистрация</h2>
        <p className="muted">Все поля обязательны</p>
        <Flash errors={errors} />
        <form className="form" onSubmit={submit}>
          <label>ФИО
            <input value={form.fullName} onChange={set('fullName')} required minLength={3} maxLength={100} placeholder="Иванов Иван Иванович" />
          </label>
          <label>Логин
            <input value={form.login} onChange={set('login')} required pattern="[A-Za-z0-9_.\-]{3,30}" placeholder="ivanov" autoComplete="username" />
            <small>3–30 символов: латиница, цифры, «_», «.», «-»</small>
          </label>
          <label>Пароль
            <input type={showPass ? 'text' : 'password'} value={form.password} onChange={set('password')} required minLength={6}
                   autoComplete="new-password" aria-describedby="pass-rules" />
          </label>
          {/* Список всегда на месте, меняются только отметки — форма не прыгает */}
          <ul className="pass-rules" id="pass-rules">
            <li className="pass-rules-title">Требования к паролю (буквы — русские или латинские):</li>
            {rules.map(([text, ok]) => <li key={text} className={ok ? 'ok' : ''}>{ok ? '✓' : '○'} {text}</li>)}
          </ul>
          <label>
            <span className="label-row">
              Повторите пароль
              {/* Подсказка в строке заголовка, а не под полем — поэтому ничего не сдвигается */}
              <span className={match === null ? '' : match ? 'match-ok' : 'match-bad'} aria-live="polite">
                {match === null ? '' : match ? '✓ совпадают' : '✗ не совпадают'}
              </span>
            </span>
            <input type={showPass ? 'text' : 'password'} value={form.password2} onChange={set('password2')} required minLength={6} autoComplete="new-password" />
          </label>
          <label className="show-pass">
            <input type="checkbox" checked={showPass} onChange={(e) => setShowPass(e.target.checked)} /> Показать пароли
          </label>

          <div className="captcha">
            {captcha && <img src={captcha.image} alt="Код проверки" width="200" height="64" />}
            <button type="button" className="btn btn-ghost" onClick={loadCaptcha} title="Другая картинка">↻</button>
          </div>
          <label>Код с картинки
            <input value={form.captchaCode} onChange={set('captchaCode')} required maxLength={5} autoComplete="off"
                   style={{ textTransform: 'uppercase' }} placeholder="5 символов" />
          </label>

          <button className="btn btn-primary btn-wide" disabled={busy}>Зарегистрироваться</button>
        </form>
        <p className="switch">Уже есть учётная запись? <Link to="/login">Войти</Link></p>
      </section>
    </div>
  )
}
