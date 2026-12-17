// Gera o SQL que carrega no banco os mesmos dados de exemplo do modo sem banco.
//   node scripts/gerar-seed.mjs
// Saídas:
//   supabase/seed.sql              dados de exemplo (vai para o Git)
//   supabase/.seed-usuarios.sql    contas de teste com a senha (fica fora do Git)
// A senha das contas de teste fica em supabase/.demo-senha (fora do Git); é criada se faltar.
//
// Os ids do mock ("ob-ccsm") viram uuids fixos (md5), então rodar de novo dá os mesmos ids.
// As colunas vêm das migrations: campo do mock que não existe no banco fica de fora.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { createHash, randomBytes } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as M from '../src/lib/mockData.js'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const pastaMig = join(raiz, 'supabase', 'migrations')

/** Quebra o corpo do create table em definições (vírgula fora de parênteses). */
function separarDefinicoes(corpo) {
  const sem = corpo.replace(/--.*$/gm, '')
  const out = []
  let prof = 0, atual = ''
  for (const ch of sem) {
    if (ch === '(') prof++
    if (ch === ')') prof--
    if (ch === ',' && prof === 0) { out.push(atual.trim()); atual = '' } else atual += ch
  }
  out.push(atual.trim())
  return out.filter(Boolean).map((d) => d.replace(/\s+/g, ' '))
}

// ── Tabelas e colunas, lidas das migrations ──
const tabelas = new Map() // nome → { colunas: [], geradas: Set, deps: Set }
for (const arq of readdirSync(pastaMig).sort()) {
  const sql = readFileSync(join(pastaMig, arq), 'utf8')
  for (const [, nome, corpo] of sql.matchAll(/create table public\.(\w+) \(([\s\S]*?)\n\);/g)) {
    const t = { colunas: [], geradas: new Set(), deps: new Set() }
    for (const linha of separarDefinicoes(corpo)) {
      for (const [, ref] of linha.matchAll(/references public\.(\w+)/g)) if (ref !== nome) t.deps.add(ref)
      const col = linha.match(/^([a-z_][a-z0-9_]*)\s/)?.[1]
      if (!col || ['check', 'unique', 'primary', 'foreign', 'constraint'].includes(col)) continue
      t.colunas.push(col)
      if (/generated always/.test(linha)) t.geradas.add(col)
    }
    tabelas.set(nome, t)
  }
  for (const [, nome, ref] of sql.matchAll(/alter table public\.(\w+) add constraint \w+ foreign key \(\w+\) references public\.(\w+)/g)) tabelas.get(nome)?.deps.add(ref)
}

// Ordem de carga: quem é referenciado entra antes.
const ordem = []
const visitado = new Set()
const visitar = (n) => {
  if (visitado.has(n)) return
  visitado.add(n)
  for (const d of tabelas.get(n)?.deps ?? []) if (tabelas.has(d)) visitar(d)
  ordem.push(n)
}
for (const n of tabelas.keys()) visitar(n)

// ── Ids: todo id do mock vira um uuid fixo ──
const uuid = (texto) => {
  const h = createHash('md5').update(`abcon-demo:${texto}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}
const ids = new Set()
for (const n of ordem) for (const l of M[n] ?? []) if (typeof l.id === 'string') ids.add(l.id)
const trocar = (v) => {
  if (typeof v === 'string') return ids.has(v) ? uuid(v) : v
  if (Array.isArray(v)) return v.map(trocar)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trocar(x)]))
  return v
}

/** Pai antes do filho nas tabelas que apontam para si mesmas (planilha, plano de contas). */
function paisPrimeiro(linhas) {
  const porId = new Map(linhas.map((l) => [l.id, l]))
  const nivel = (l) => { let n = 0; let p = l; while (p?.pai_id && porId.has(p.pai_id) && n < 50) { p = porId.get(p.pai_id); n++ } return n }
  return [...linhas].sort((a, b) => nivel(a) - nivel(b))
}

const q = (s) => `'${String(s).replace(/'/g, "''")}'`
const partes = [
  '-- Dados de exemplo (gerado por scripts/gerar-seed.mjs; não edite à mão).',
  '-- As contas de teste entram antes, por supabase/.seed-usuarios.sql (fora do Git).',
  'begin;',
]
let total = 0
for (const n of ordem) {
  if (n === 'profiles') continue // nascem do gatilho das contas de teste
  const linhas = M[n]
  if (!linhas?.length) continue
  const t = tabelas.get(n)
  const presentes = t.colunas.filter((c) => !t.geradas.has(c) && linhas.some((l) => l[c] !== undefined))
  const dados = paisPrimeiro(linhas).map((l) => trocar(Object.fromEntries(presentes.filter((c) => l[c] !== undefined).map((c) => [c, l[c]]))))
  const cols = presentes.join(', ')
  partes.push(`insert into public.${n} (${cols})\n  select ${cols} from jsonb_populate_recordset(null::public.${n}, ${q(JSON.stringify(dados))}::jsonb);`)
  total += linhas.length
}
partes.push('commit;', '')
writeFileSync(join(raiz, 'supabase', 'seed.sql'), partes.join('\n\n'))

// ── Contas de teste (com senha: fora do Git) ──
const arqSenha = join(raiz, 'supabase', '.demo-senha')
if (!existsSync(arqSenha)) writeFileSync(arqSenha, `${randomBytes(9).toString('base64url')}\n`)
const senha = readFileSync(arqSenha, 'utf8').trim()
const usu = ['begin;']
for (const p of M.profiles) {
  const id = uuid(p.id)
  usu.push(`insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', '${id}', 'authenticated', 'authenticated', ${q(p.email)}, extensions.crypt(${q(senha)}, extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', ${q(JSON.stringify({ nome: p.nome }))}, now(), now(), '', '', '', '');
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), '${id}', '${id}', ${q(JSON.stringify({ sub: id, email: p.email, email_verified: true }))}, 'email', now(), now(), now());
update public.profiles set role = ${q(p.role)}, telefone = ${p.telefone ? q(p.telefone) : 'null'}, ativo = ${p.ativo} where id = '${id}';`)
}
usu.push('commit;', '')
writeFileSync(join(raiz, 'supabase', '.seed-usuarios.sql'), usu.join('\n'))

console.log(`seed: ${total} linhas em ${ordem.length} tabelas; ${M.profiles.length} contas de teste (senha em supabase/.demo-senha)`)
