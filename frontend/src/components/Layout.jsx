import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { api } from '../api.js'
import { applyTheme, getTheme } from '../theme.js'
import Flash from './Flash.jsx'

export default function Layout({ me, onLogout, children }) {
  const location = useLocation()
  // Сообщение об успехе передаётся при переходе: navigate(url, { state: { flash: '...' } })
  const flash = location.state?.flash
  const [theme, setTheme] = useState(getTheme)

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    applyTheme(next, true)
    setTheme(next)
  }

  async function logout() {
    await api('/auth/logout', { method: 'POST' }).catch(() => {})
    onLogout()
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <NavLink className="logo" to="/">
          <span className="logo-mark">⛟</span>
          <span>Склад<b>ДСМ</b><small>запчасти дорожно-строительных машин</small></span>
        </NavLink>
        <nav>
          <NavLink to="/" end><i>▦</i> Сводка</NavLink>
          <NavLink to="/parts" end={false} className={({ isActive }) => (isActive && location.pathname !== '/parts/new' ? 'active' : '')}><i>☰</i> Запчасти</NavLink>
          <NavLink to="/parts/new"><i>＋</i> Добавить запчасть</NavLink>
          <NavLink to="/movements"><i>⇅</i> Журнал операций</NavLink>
        </nav>
        <button className="theme-btn" onClick={toggleTheme}>
          {theme === 'dark' ? '☀ Светлая тема' : '☾ Тёмная тема'}
        </button>
        <div className="me">
          <div className="avatar">{me.fullName[0]}</div>
          <div className="me-name">{me.fullName}<small>кладовщик</small></div>
          <button className="btn-link" onClick={logout}>Выход</button>
        </div>
      </aside>
      <main className="content">
        {flash && <Flash ok={[flash]} key={location.key} />}
        {children}
      </main>
    </div>
  )
}
