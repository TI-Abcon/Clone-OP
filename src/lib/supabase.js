import { createClient } from '@supabase/supabase-js'

// Fora do Vite (testes no Node) não há import.meta.env: fica sem banco, com os dados de exemplo.
const env = import.meta.env ?? {}
const url = env.VITE_SUPABASE_URL
// Chave publicável (sb_publishable_...), no .env.local — nunca a secreta.
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY

// O link de "esqueci a senha" volta com #...type=recovery no endereço (fluxo "implicit", o padrão do
// supabase-js; se um dia trocar para flowType 'pkce', ele volta como ?code= e esta leitura deixa de valer).
// Lido antes de criar a conexão, porque ela consome o endereço e apaga a marca.
const hash = typeof window !== 'undefined' ? window.location.hash : ''
export const voltouParaTrocarSenha = /type=recovery/.test(hash)
// Link vencido ou já usado volta como #error=access_denied&error_code=otp_expired.
export const linkDoEmailFalhou = /error_code=|error=access_denied/.test(hash)

// Sem .env.local a conexão fica nula e o app roda com os dados de exemplo.
export const supabase = url && key ? createClient(url, key) : null
