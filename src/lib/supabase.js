import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
// Chave publicável (sb_publishable_...). As chaves entram na Etapa 7, no .env.local.
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY

// Enquanto não há .env.local (fase de mock), a conexão fica nula em vez de quebrar o app.
export const supabase = url && key ? createClient(url, key) : null
