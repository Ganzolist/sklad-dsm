import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { api } from './api.js'
import Layout from './components/Layout.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import ForgotPassword from './pages/ForgotPassword.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Parts from './pages/Parts.jsx'
import PartDetail from './pages/PartDetail.jsx'
import PartForm from './pages/PartForm.jsx'
import Movements from './pages/Movements.jsx'

export default function App() {
  const [me, setMe] = useState(undefined) // undefined — ещё проверяем вход, null — не вошёл

  useEffect(() => {
    api('/auth/me').then(setMe).catch(() => setMe(null))
    const onUnauthorized = () => setMe(null) // сессия истекла во время работы
    window.addEventListener('unauthorized', onUnauthorized)
    return () => window.removeEventListener('unauthorized', onUnauthorized)
  }, [])

  if (me === undefined) return null

  if (!me) {
    return (
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="*" element={<Login onLogin={setMe} />} />
      </Routes>
    )
  }

  return (
    <Layout me={me} onLogout={() => setMe(null)}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/parts" element={<Parts />} />
        <Route path="/parts/new" element={<PartForm />} />
        <Route path="/parts/:id" element={<PartDetail />} />
        <Route path="/parts/:id/edit" element={<PartForm />} />
        <Route path="/movements" element={<Movements />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}
