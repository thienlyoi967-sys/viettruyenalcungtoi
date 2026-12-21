import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { configured } from './lib/supabase'
import Layout from './components/Layout'
import { Spinner } from './components/ui'
import Login from './pages/Login'
import HomePage from './pages/Home'
import EditorPage from './pages/Editor'
import AIPage from './pages/AIPage'
import LibraryPage from './pages/Library'
import ProjectsPage from './pages/Projects'
import StatsPage from './pages/Stats'
import SettingsPage from './pages/SettingsPage'
import HelpPage from './pages/Help'

export default function App() {
  const { session, loading } = useAuth()
  if (!configured) return <div className="grid h-full place-items-center p-6 text-center"><div className="card max-w-md"><h1 className="mb-2 text-xl font-bold">Chưa cấu hình Supabase</h1><p className="muted">Tạo file <code>.env</code> từ <code>.env.example</code> và điền VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (xem README).</p></div></div>
  if (loading) return <Spinner />
  if (!session) return <Login />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="soan-thao" element={<EditorPage />} />
        <Route path="soan-thao/:id" element={<EditorPage />} />
        <Route path="tro-ly-ai" element={<AIPage />} />
        <Route path="thu-vien" element={<LibraryPage />} />
        <Route path="du-an" element={<ProjectsPage />} />
        <Route path="thong-ke" element={<StatsPage />} />
        <Route path="cai-dat" element={<SettingsPage />} />
        <Route path="tro-giup" element={<HelpPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
