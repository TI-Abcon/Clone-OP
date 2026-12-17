import { createClient } from '@supabase/supabase-js'

// Fora do Vite (testes no Node) não há import.meta.env: fica sem banco, com os dados de exemplo.
const env = import.meta.env ?? {}
const url = env.VITE_SUPABASE_URL
// Chave publicável (sb_publishable_...), no .env.local — nunca a secreta.
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY

// Sem .env.local a conexão fica nula e o app roda com os dados de exemplo.
export const supabase = url && key ? createClient(url, key) : null
