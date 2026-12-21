import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const configured = Boolean(url && key)
// Chỉ dùng anon key ở trình duyệt. Dữ liệu được bảo vệ bằng RLS (xem supabase/schema.sql).
export const supabase = createClient(url || 'http://localhost', key || 'missing', { auth: { persistSession: true, autoRefreshToken: true } })
