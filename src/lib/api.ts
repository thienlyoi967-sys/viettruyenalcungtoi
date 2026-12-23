import { supabase } from './supabase'
import type { Doc, Project, Session, Goal, Activity, Conversation, Message, StoryNote } from './types'
import { countWords, htmlToText, dayKey } from './utils'

const uid = async () => { const { data } = await supabase.auth.getUser(); if (!data.user) throw new Error('Chưa đăng nhập'); return data.user.id }
const ok = <T,>(r: { data: T | null; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data as T }

export async function log(kind: string, text: string) { await supabase.from('activity_logs').insert({ user_id: await uid(), kind, text }) }

/* ---------- Tác phẩm ---------- */
export const listDocs = async () => ok(await supabase.from('documents').select('*').order('pinned', { ascending: false }).order('updated_at', { ascending: false })) as Doc[]
export const getDoc = async (id: string) => ok(await supabase.from('documents').select('*').eq('id', id).maybeSingle()) as Doc | null
export async function createDoc(p: Partial<Doc>) {
  const d = ok(await supabase.from('documents').insert({ user_id: await uid(), ...p }).select().single()) as Doc
  await log('doc', `Tạo tác phẩm “${d.title}”`); return d
}
export async function updateDoc(id: string, p: Partial<Doc>) { return ok(await supabase.from('documents').update(p).eq('id', id).select().single()) as Doc }
export async function deleteDoc(id: string, title = '') { ok(await supabase.from('documents').delete().eq('id', id)); await log('doc', `Xóa tác phẩm “${title}”`) }
export async function saveContent(id: string, html: string) {
  const wc = countWords(htmlToText(html)); await updateDoc(id, { content: html, word_count: wc }); return wc
}
export async function snapshot(d: Pick<Doc, 'id' | 'content' | 'word_count'>, label: string) {
  ok(await supabase.from('document_versions').insert({ user_id: await uid(), document_id: d.id, label, content: d.content, word_count: d.word_count }))
}
export const listVersions = async (docId: string) => ok(await supabase.from('document_versions').select('id,label,content,word_count,created_at').eq('document_id', docId).order('created_at', { ascending: false }).limit(30)) as { id: string; label: string; content: string; word_count: number; created_at: string }[]

/* ---------- Dự án ---------- */
export const listProjects = async () => ok(await supabase.from('projects').select('*').order('updated_at', { ascending: false })) as Project[]
export async function createProject(p: Partial<Project>) { const r = ok(await supabase.from('projects').insert({ user_id: await uid(), ...p }).select().single()) as Project; await log('project', `Tạo dự án “${r.title}”`); return r }
export const updateProject = async (id: string, p: Partial<Project>) => ok(await supabase.from('projects').update(p).eq('id', id).select().single()) as Project
export async function deleteProject(id: string, title = '') { ok(await supabase.from('projects').delete().eq('id', id)); await log('project', `Xóa dự án “${title}”`) }

/* ---------- Phiên viết & thống kê ---------- */
export async function recordSession(documentId: string, words: number, seconds: number) {
  if (words <= 0 && seconds < 10) return
  await supabase.from('writing_sessions').insert({ user_id: await uid(), document_id: documentId, day: dayKey(), words_added: Math.max(0, words), seconds })
}
export async function sessionsSince(days: number) {
  const from = new Date(); from.setDate(from.getDate() - days + 1)
  return ok(await supabase.from('writing_sessions').select('id,document_id,day,words_added,seconds').gte('day', dayKey(from))) as Session[]
}
export function wordsByDay(sessions: Session[], days: number) {
  const out: { day: string; words: number }[] = []
  for (let i = days - 1; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); out.push({ day: dayKey(d), words: 0 }) }
  const map = new Map(out.map(o => [o.day, o])); sessions.forEach(s => { const o = map.get(s.day); if (o) o.words += s.words_added })
  return out
}
export function streak(sessions: Session[]) {
  const set = new Set(sessions.filter(s => s.words_added > 0).map(s => s.day)); let n = 0
  for (let i = 0; ; i++) { const d = new Date(); d.setDate(d.getDate() - i); if (set.has(dayKey(d))) n++; else if (i > 0) break; else if (i === 0) continue; else break }
  return n
}

/* ---------- Mục tiêu / hoạt động ---------- */
export const listGoals = async () => ok(await supabase.from('goals').select('id,text,done').order('created_at')) as Goal[]
export async function addGoal(text: string) { return ok(await supabase.from('goals').insert({ user_id: await uid(), text }).select('id,text,done').single()) as Goal }
export const toggleGoal = async (id: string, done: boolean) => { ok(await supabase.from('goals').update({ done }).eq('id', id)) }
export const deleteGoal = async (id: string) => { ok(await supabase.from('goals').delete().eq('id', id)) }
export const listActivity = async (n = 20) => ok(await supabase.from('activity_logs').select('id,kind,text,created_at').order('created_at', { ascending: false }).limit(n)) as Activity[]
export const unlocked = async () => (ok(await supabase.from('user_achievements').select('code')) as { code: string }[]).map(x => x.code)
export async function unlock(code: string, name: string) {
  const r = await supabase.from('user_achievements').insert({ user_id: await uid(), code })
  if (!r.error) { await supabase.from('notifications').insert({ user_id: await uid(), text: `Bạn vừa nhận huy hiệu “${name}”` }); await log('badge', `Nhận huy hiệu “${name}”`) }
}
export const listNotifications = async () => ok(await supabase.from('notifications').select('id,text,read,created_at').order('created_at', { ascending: false }).limit(20)) as { id: string; text: string; read: boolean; created_at: string }[]
export const markNotificationsRead = async () => { await supabase.from('notifications').update({ read: true }).eq('read', false) }

/* ---------- AI ---------- */
export const listConversations = async () => ok(await supabase.from('ai_conversations').select('id,title,updated_at').order('updated_at', { ascending: false }).limit(30)) as Conversation[]
export const listMessages = async (cid: string) => ok(await supabase.from('ai_messages').select('id,role,content,created_at').eq('conversation_id', cid).order('created_at')) as Message[]
export async function newConversation(title: string) { return ok(await supabase.from('ai_conversations').insert({ user_id: await uid(), title: title.slice(0, 60) }).select('id,title,updated_at').single()) as Conversation }
export async function addMessage(cid: string, role: 'user' | 'assistant', content: string) { ok(await supabase.from('ai_messages').insert({ user_id: await uid(), conversation_id: cid, role, content })); await supabase.from('ai_conversations').update({ updated_at: new Date().toISOString() }).eq('id', cid) }
export const deleteConversation = async (id: string) => { ok(await supabase.from('ai_conversations').delete().eq('id', id)) }

export async function askAI(args: { task: string; prompt?: string; context?: string; history?: { role: string; content: string }[]; style?: string; lang?: string; lore?: string; mode?: string }, timeoutMs = 60000) {
  const { data } = await supabase.auth.getSession()
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    const r = await fetch('/.netlify/functions/ai', { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` }, body: JSON.stringify(args) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j.error || 'AI gặp lỗi, thử lại sau.')
    return j as { text: string; remaining: number | null }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('Phản hồi quá lâu, bạn thử lại nhé.')
    if (e instanceof TypeError) throw new Error('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.')
    throw e
  } finally { clearTimeout(timer) }
}

/* ---------- Tệp ---------- */
export async function uploadAvatar(file: File) {
  const id = await uid(); const path = `${id}/avatar-${Date.now()}.${(file.name.split('.').pop() || 'jpg').toLowerCase()}`
  ok(await supabase.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type }))
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
}
export async function uploadInlineImage(file: File) {
  const id = await uid(); const path = `${id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`
  ok(await supabase.storage.from('uploads').upload(path, file, { contentType: file.type }))
  const r = ok(await supabase.storage.from('uploads').createSignedUrl(path, 60 * 60 * 24 * 365)) as { signedUrl: string }
  return r.signedUrl
}
export async function sendFeedback(kind: string, message: string) { ok(await supabase.from('feedback').insert({ user_id: await uid(), kind, message })) }

/* ---------- Ảnh bìa (mặc định c1…c12 hoặc ảnh người dùng "u:<đường dẫn>") ---------- */
const coverCache = new Map<string, { url: string; exp: number }>()
export const isCustomCover = (k: string) => k.startsWith('u:')
export async function coverUrl(key: string): Promise<string> {
  if (!isCustomCover(key)) return `/img/${key}.jpg`
  const hit = coverCache.get(key); if (hit && hit.exp > Date.now()) return hit.url
  const r = ok(await supabase.storage.from('uploads').createSignedUrl(key.slice(2), 3600)) as { signedUrl: string }
  coverCache.set(key, { url: r.signedUrl, exp: Date.now() + 50 * 60 * 1000 }); return r.signedUrl
}
async function resizeToJpeg(file: File, maxW = 1800): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const sc = Math.min(1, maxW / bmp.width); const w = Math.round(bmp.width * sc), h = Math.round(bmp.height * sc)
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d'); if (!g) throw new Error('Trình duyệt không xử lý được ảnh.')
  g.drawImage(bmp, 0, 0, w, h)
  return await new Promise<Blob>((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Không xử lý được ảnh.')), 'image/jpeg', 0.88))
}
export async function uploadCover(file: File) {
  if (!file.type.startsWith('image/')) throw new Error('Vui lòng chọn file ảnh.')
  if (file.size > 10e6) throw new Error('Ảnh tối đa 10MB.')
  const blob = await resizeToJpeg(file)
  const path = `${await uid()}/covers/${Date.now()}.jpg`
  ok(await supabase.storage.from('uploads').upload(path, blob, { contentType: 'image/jpeg' }))
  return `u:${path}`
}
export async function listMyCovers(): Promise<string[]> {
  const id = await uid()
  const r = ok(await supabase.storage.from('uploads').list(`${id}/covers`, { limit: 40, sortBy: { column: 'created_at', order: 'desc' } })) as { name: string }[]
  return r.filter(f => f.name && !f.name.startsWith('.')).map(f => `u:${id}/covers/${f.name}`)
}
export async function deleteCover(key: string) { ok(await supabase.storage.from('uploads').remove([key.slice(2)])) }

/* ---------- Sổ truyện (nhân vật, địa điểm) ---------- */
export const listNotes = async (projectId: string) => ok(await supabase.from('story_notes').select('id,project_id,kind,name,age,appearance,personality,relations,description,updated_at').eq('project_id', projectId).order('name')) as StoryNote[]
export async function saveNote(n: Partial<StoryNote> & { project_id: string; kind: 'character' | 'place'; name: string }) {
  const f = { project_id: n.project_id, kind: n.kind, name: n.name.trim().slice(0, 80), age: (n.age || '').slice(0, 40), appearance: (n.appearance || '').slice(0, 800), personality: (n.personality || '').slice(0, 800), relations: (n.relations || '').slice(0, 800), description: (n.description || '').slice(0, 1200) }
  if (n.id) return ok(await supabase.from('story_notes').update(f).eq('id', n.id).select().single()) as StoryNote
  return ok(await supabase.from('story_notes').insert({ user_id: await uid(), ...f }).select().single()) as StoryNote
}
export const deleteNote = async (id: string) => { ok(await supabase.from('story_notes').delete().eq('id', id)) }
/** Gộp sổ truyện thành văn bản ngắn gọn gửi kèm cho AI */
export function loreText(notes: StoryNote[]) {
  const row = (l: string, v: string) => v ? `  ${l}: ${v}\n` : ''
  const ch = notes.filter(n => n.kind === 'character').map(n => `- ${n.name}\n${row('Tuổi', n.age)}${row('Ngoại hình', n.appearance)}${row('Tính cách', n.personality)}${row('Quan hệ', n.relations)}`).join('')
  const pl = notes.filter(n => n.kind === 'place').map(n => `- ${n.name}\n${row('Mô tả', n.description)}`).join('')
  return `${ch ? 'NHÂN VẬT:\n' + ch : ''}${pl ? '\nĐỊA ĐIỂM:\n' + pl : ''}`.slice(0, 6000)
}

/* ---------- Tí: lịch sử trò chuyện theo tác phẩm ---------- */
export type TiMode = 'gentle' | 'editor' | 'expert'
export interface TiMsg { id: string; role: 'user' | 'assistant'; content: string; ref_text: string; mode: TiMode; created_at: string }
export const listTi = async (docId: string) => (ok(await supabase.from('ti_messages').select('id,role,content,ref_text,mode,created_at').eq('document_id', docId).order('created_at', { ascending: false }).limit(60)) as TiMsg[]).reverse()
export async function addTi(docId: string, m: { role: 'user' | 'assistant'; content: string; ref_text?: string; mode: TiMode }) {
  return ok(await supabase.from('ti_messages').insert({ user_id: await uid(), document_id: docId, role: m.role, content: m.content.slice(0, 12000), ref_text: (m.ref_text || '').slice(0, 6000), mode: m.mode }).select('id,role,content,ref_text,mode,created_at').single()) as TiMsg
}
export const clearTi = async (docId: string) => { ok(await supabase.from('ti_messages').delete().eq('document_id', docId)) }
