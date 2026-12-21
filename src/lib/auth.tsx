import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Profile, Settings } from './types'

const DEFAULT_SETTINGS: Settings = {
  theme: 'dark', accent: '#7c4dff', font_size: 'md', editor_font: 'Inter', autosave: true, focus_default: false,
  word_count: true, default_view: 'edit', ai_style: 'friendly', ai_lang: 'vi', ai_daily_limit: 0
}
interface Ctx {
  session: Session | null; loading: boolean; profile: Profile | null; settings: Settings
  refresh: () => Promise<void>; saveSettings: (p: Partial<Settings>) => Promise<void>
  saveProfile: (p: Partial<Profile>) => Promise<void>; signOut: () => Promise<void>
}
const C = createContext<Ctx>(null as unknown as Ctx)
export const useAuth = () => useContext(C)

export function applyTheme(s: Settings) {
  const dark = s.theme === 'dark' || (s.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)
  const r = document.documentElement
  r.dataset.theme = dark ? 'dark' : 'light'
  r.style.setProperty('--accent', s.accent)
  r.style.setProperty('--fs', { sm: '13px', md: '14px', lg: '16px' }[s.font_size])
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const refresh = async () => {
    const uid = session?.user.id; if (!uid) { setProfile(null); return }
    const [p, s] = await Promise.all([
      supabase.from('profiles').select('id,display_name,email,avatar_url').eq('id', uid).maybeSingle(),
      supabase.from('user_settings').select('*').eq('user_id', uid).maybeSingle()
    ])
    if (p.data) setProfile(p.data as Profile)
    if (s.data) { const v = { ...DEFAULT_SETTINGS, ...(s.data as Settings) }; setSettings(v); applyTheme(v) }
  }
  useEffect(() => { refresh() }, [session?.user.id]) // eslint-disable-line

  const saveSettings = async (p: Partial<Settings>) => {
    const v = { ...settings, ...p }; setSettings(v); applyTheme(v)
    if (session) await supabase.from('user_settings').upsert({ user_id: session.user.id, ...v })
  }
  const saveProfile = async (p: Partial<Profile>) => {
    if (!session) return
    const { data } = await supabase.from('profiles').update(p).eq('id', session.user.id).select().maybeSingle()
    if (data) setProfile(data as Profile)
  }
  const signOut = async () => { await supabase.auth.signOut(); setProfile(null) }
  return <C.Provider value={{ session, loading, profile, settings, refresh, saveSettings, saveProfile, signOut }}>{children}</C.Provider>
}
