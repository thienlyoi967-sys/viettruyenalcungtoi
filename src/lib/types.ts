export type DocType = 'novel' | 'short' | 'essay' | 'prose'
export type DocStatus = 'draft' | 'writing' | 'done'
export type ProjStatus = 'writing' | 'done' | 'archived'

export interface Doc {
  id: string; user_id: string; project_id: string | null; title: string; type: DocType; status: DocStatus
  description: string; tags: string[]; content: string; word_count: number; goal_words: number
  cover_key: string; pinned: boolean; created_at: string; updated_at: string
}
export interface Project {
  id: string; user_id: string; title: string; description: string; genre: DocType; status: ProjStatus
  goal_words: number; cover_key: string; created_at: string; updated_at: string
}
export interface StoryNote {
  id: string; project_id: string; kind: 'character' | 'place'; name: string; age: string
  appearance: string; personality: string; relations: string; description: string; updated_at: string
}
export interface Session { id: string; document_id: string | null; day: string; words_added: number; seconds: number }
export interface Goal { id: string; text: string; done: boolean }
export interface Activity { id: string; kind: string; text: string; created_at: string }
export interface Settings {
  theme: 'dark' | 'light' | 'auto'; accent: string; font_size: 'sm' | 'md' | 'lg'; editor_font: string
  autosave: boolean; focus_default: boolean; word_count: boolean; default_view: 'edit' | 'read'
  ai_style: string; ai_lang: string; ai_daily_limit: number
}
export interface Profile { id: string; display_name: string; email: string | null; avatar_url: string | null }
export interface Conversation { id: string; title: string; updated_at: string }
export interface Message { id: string; role: 'user' | 'assistant'; content: string; created_at: string }

export const TYPE_LABEL: Record<DocType, string> = { novel: 'Tiểu thuyết', short: 'Truyện ngắn', essay: 'Bài văn', prose: 'Tùy bút' }
export const STATUS_LABEL: Record<DocStatus, string> = { draft: 'Bản nháp', writing: 'Đang viết', done: 'Hoàn thành' }
export const PROJ_LABEL: Record<ProjStatus, string> = { writing: 'Đang sáng tác', done: 'Đã hoàn thành', archived: 'Lưu trữ' }
export const COVERS = Array.from({ length: 12 }, (_, i) => `c${i + 1}`)
