// CAMADA DE DADOS — única porta de entrada do banco.
// Nenhuma tela chama o Supabase direto: toda busca e todo salvamento passam
// por aqui, e toda função devolve { data, erro }.
//
// `ctx` = { profile, empresaId } (vem do SessaoContext). A camada aplica sozinha
// o recorte de obras do perfil e da empresa escolhida — as telas não filtram.
//
// Como funciona com o banco: as regras de negócio trabalham sobre `T`, uma
// cópia em memória das tabelas que a pessoa PODE ler (a RLS do Supabase já
// corta o resto). `garantir()` recarrega essa cópia quando ela fica velha;
// `inserir`, `alterar` e `apagar` gravam no banco E na cópia. Sem .env.local
// (e nos testes, no Node) roda com os dados de exemplo de mockData.js.
//
// Quem protege o dado é o banco (RLS), não este arquivo: as checagens aqui
// existem para dar a mensagem certa na tela.
import * as M from './mockData.js'
import { supabase, voltouParaTrocarSenha, linkDoEmailFalhou } from './supabase.js'
import { obrasVisiveis, podeVerValores, perfilPode, veTodasAsObras } from './perfis.js'
import { semValores, completarPrazo } from './obras.js'
import { quantidadeAjustada, montarArvore, curvaABC, mesesEntre, explodirComposicao, quantidadeOrcada } from './planilha.js'
import { acharUnidade, siglaBonita, acharServico, custoEPreco, situacaoAoImportar, resumoPorFonte } from './importar-planilha.js'
import { analisarSolicitacao, jaPedido, ultimoPago, agruparOrdensPorFornecedor, situacaoAposRecebimento, saldoInsumo, OC_RECEBIVEL, SOLICITACAO_CANCELAVEL } from './compras.js'
import { niveisNecessarios, resultadoDocumento, podeResponder, validarResposta, situacaoDoDocumento, trocarAprovadorCriador } from './aprovacoes.js'
import { situacaoParcela, casarNota, liquido, avisosCertificado, calcularRetencoes, parcelaMovimentavel, PARCELA_FECHADA } from './financeiro.js'
import { linhasBoletim, valorBoletim } from './medicoes.js'
import { hojeISO, diasEntre, somarDias, brl } from './formato.js'
import { TIPOS_EMPRESA, TIPOS_ORGAO, TIPOS_FORNECEDOR, TIPOS_INSUMO, TIPOS_PLANO, soDigitos, texto } from './cadastros.js'

/** Sem as chaves do Supabase (.env.local) o app roda com os dados de exemplo. */
export const USAR_MOCK = !supabase

const CHAVE_SESSAO = 'abcon-sessao-demo'
const espera = (ms = 90) => new Promise((r) => setTimeout(r, ms))
const ok = (data) => ({ data, erro: null })
const falha = (erro) => ({ data: null, erro })
const SEM_ACESSO = 'Você não tem acesso a esta informação.'
const novoId = () => crypto.randomUUID()
const agora = () => new Date().toISOString()
const hoje = () => hojeISO()
const r2 = (v) => Math.round(Number(v) * 100) / 100

// ── A cópia das tabelas ──────────────────────────────────────────────────

const TABELAS = ['empresas', 'orgaos', 'profiles', 'obras', 'membros_obra', 'unidades', 'insumos', 'bases_referencia',
  'base_servicos', 'base_composicao_itens', 'base_insumo_precos', 'planilha_itens', 'planilha_item_insumos', 'aditivos',
  'aditivo_itens', 'versoes_planilha', 'referencial_contratual', 'fornecedores', 'solicitacoes', 'solicitacao_itens',
  'cotacoes', 'cotacao_itens', 'cotacao_fornecedores', 'cotacao_precos', 'ordens_compra', 'ordem_compra_itens',
  'recebimentos', 'contratos', 'contrato_itens', 'medicoes_contrato', 'medicao_contrato_itens', 'alcadas_aprovacao',
  'aprovacoes', 'notas_fiscais', 'nota_itens', 'vinculos_fornecedor_insumo', 'contas_bancarias', 'plano_contas',
  'documentos_financeiros', 'parcelas', 'apropriacoes', 'movimentos_bancarios', 'medicoes', 'medicao_itens', 'rdos',
  'rdo_efetivo', 'rdo_apontamentos', 'fotos', 'fvs_modelos', 'fvs_modelo_itens', 'fvs_registros', 'fvs_respostas', 'arquivos']
// Tabelas com preço são lidas pelas visões do banco, que tiram o R$ de quem não pode ver.
const VISAO = { obras: 'v_obras', planilha_itens: 'v_planilha_itens', planilha_item_insumos: 'v_planilha_item_insumos', aditivo_itens: 'v_aditivo_itens', base_servicos: 'v_base_servicos' }
const VALIDADE_MS = 20000

const vazio = () => Object.fromEntries(TABELAS.map((t) => [t, []]))
let T = USAR_MOCK ? M : vazio()
let carregadoEm = 0

async function lerTudo(fonte) {
  const linhas = []
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase.from(fonte).select('*').range(de, de + 999)
    if (error) throw error
    linhas.push(...data)
    if (data.length < 1000) return linhas
  }
}

/** Antes de cada consulta: no banco, recarrega a cópia se ela passou da validade. */
async function garantir() {
  if (USAR_MOCK) return espera()
  if (Date.now() - carregadoEm < VALIDADE_MS) return
  const novo = {}
  await Promise.all(TABELAS.map(async (t) => { novo[t] = await lerTudo(VISAO[t] ?? t) }))
  T = novo
  carregadoEm = Date.now()
}
const esquecer = () => { carregadoEm = 0; if (!USAR_MOCK) T = vazio() }

/** O banco recusa sem erro quando a RLS corta a linha: o update volta vazio. */
// Operação de dinheiro que precisa ser tudo ou nada roda numa função do banco (uma transação).
// O cache é descartado: as linhas novas foram criadas lá, não aqui.
async function noBanco(funcao, args) {
  const { data, error } = await supabase.rpc(funcao, args)
  if (error) throw error
  esquecer()
  return data
}

async function inserir(tabela, linha) {
  if (!USAR_MOCK) {
    const { error } = await supabase.from(tabela).insert(linha)
    if (error) throw error
  }
  T[tabela].push(linha)
  return linha
}

async function inserirVarios(tabela, linhas) {
  if (!USAR_MOCK) {
    const { error } = await supabase.from(tabela).insert(linhas)
    if (error) throw error
  }
  T[tabela].push(...linhas)
  return linhas
}

async function alterar(tabela, linha, campos) {
  if (!USAR_MOCK) {
    const { data, error } = await supabase.from(tabela).update(campos).eq('id', linha.id).select('id')
    if (error) throw error
    if (!data?.length) throw { code: '42501' }
  }
  Object.assign(linha, campos)
  return linha
}

async function apagar(tabela, criterio) {
  const alvo = T[tabela].filter(criterio)
  if (!alvo.length) return
  if (!USAR_MOCK) {
    const { error } = await supabase.from(tabela).delete().in('id', alvo.map((x) => x.id))
    if (error) throw error
  }
  for (const x of alvo) T[tabela].splice(T[tabela].indexOf(x), 1)
}

/** Erro do banco vira frase para a tela. Mensagens dos gatilhos (em português) passam direto. */
function mensagemDoErro(e) {
  if (e?.code === '42501') return e.message && !/row-level security|permission denied/i.test(e.message) ? e.message : SEM_ACESSO
  if (e?.code === '23505') return 'Já existe um registro com estes dados.'
  if (e?.code === '23514' || e?.code === 'P0001') return e.message
  if (e?.code === '23503') return 'Este registro depende de outro que não existe mais.'
  if (e instanceof TypeError || /fetch|network/i.test(e?.message ?? '')) return 'Sem conexão com o banco. Confira a internet e tente de novo.'
  return e?.message || 'Não foi possível concluir. Tente de novo.'
}

/** Toda função exportada passa por aqui: erro do banco vira { erro }, e a cópia é refeita. */
function seguro(fn) {
  return async (...args) => {
    try {
      return await fn(...args)
    } catch (e) {
      if (USAR_MOCK) throw e
      carregadoEm = 0
      console.error(e)
      return falha(mensagemDoErro(e))
    }
  }
}

// ── Consultas de apoio ───────────────────────────────────────────────────

const porId = (lista, id) => lista.find((x) => x.id === id)
const nomePessoa = (id) => porId(T.profiles, id)?.nome ?? '—'
const nomeFornecedor = (id) => { const f = porId(T.fornecedores, id); return f?.nome_fantasia || f?.razao_social || '—' }
const siglaUnidade = (id) => porId(T.unidades, id)?.sigla ?? ''
const insumoDe = (id) => porId(T.insumos, id)
const obraCurta = (id) => { const o = porId(T.obras, id); return o ? `${o.codigo} — ${o.nome_curto}` : '—' }
/** Conta do plano gerencial pelo código ("2.1" Materiais, "2.3" Empreiteiros, "1.1" Medições…). */
const contaDoPlano = (codigo) => T.plano_contas.find((c) => c.codigo === codigo)?.id ?? null
const role = (ctx) => ctx.profile.role
const ehDiretoria = (ctx) => role(ctx) === 'Diretoria'
const pode = (ctx, acao) => perfilPode(role(ctx), acao)

/** Obras que o perfil vê, recortadas pela empresa escolhida no topo. */
function idsNoEscopo(ctx) {
  let lista = obrasVisiveis(T.obras, ctx.profile, T.membros_obra)
  if (ctx.empresaId) lista = lista.filter((o) => o.empresa_id === ctx.empresaId)
  return new Set(lista.map((o) => o.id))
}
const podeVer = (ctx, obraId) => idsNoEscopo({ ...ctx, empresaId: '' }).has(obraId)
const membroDaObra = (ctx, obraId) => T.membros_obra.some((m) => m.obra_id === obraId && m.profile_id === ctx.profile.id)
const editaObra = (ctx, obraId) => pode(ctx, 'editarObra') && (ehDiretoria(ctx) || membroDaObra(ctx, obraId))
/** Registros sem obra (ex.: nota sem OC) entram pelo recorte da empresa. */
const empresaNoEscopo = (ctx, empresaId) => !ctx.empresaId || ctx.empresaId === empresaId

function proximoNumero(lista, empresaId, campoEmpresa = 'empresa_id') {
  const daEmpresa = lista.filter((x) => {
    const emp = x[campoEmpresa] ?? porId(T.obras, x.obra_id)?.empresa_id
    return emp === empresaId
  })
  return Math.max(0, ...daEmpresa.map((x) => Number(x.numero) || 0)) + 1
}

// ── Sessão e login ───────────────────────────────────────────────────────

async function lerMeuPerfil(userId) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data
}

export const obterSessao = seguro(async function obterSessao() {
  if (USAR_MOCK) {
    await garantir()
    const id = sessionStorage.getItem(CHAVE_SESSAO)
    return ok(T.profiles.find((p) => p.id === id) ?? null)
  }
  const { data } = await supabase.auth.getSession()
  if (!data.session) return ok(null)
  return ok(await lerMeuPerfil(data.session.user.id))
})

export const entrarComSenha = seguro(async function entrarComSenha(email, senha) {
  if (!email || !senha) return falha('Informe e-mail e senha.')
  if (!USAR_MOCK) {
    esquecer()
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    if (error) return falha(/confirm/i.test(error.message) ? 'Confirme o e-mail antes de entrar (veja a sua caixa de entrada).' : 'E-mail ou senha incorretos.')
    return ok(await lerMeuPerfil(data.user.id))
  }
  await garantir()
  const p = T.profiles.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
  if (!p) return falha('E-mail ou senha incorretos.')
  sessionStorage.setItem(CHAVE_SESSAO, p.id)
  return ok(p)
})

/** Só no modo demonstração: entra como um dos usuários de exemplo. */
export const entrarComoDemo = seguro(async function entrarComoDemo(profileId) {
  if (!USAR_MOCK) return falha('Entrada de demonstração só existe sem banco.')
  await garantir()
  const p = porId(T.profiles, profileId)
  if (!p) return falha('Usuário de exemplo não encontrado.')
  sessionStorage.setItem(CHAVE_SESSAO, p.id)
  return ok(p)
})

export const SENHA_MINIMA = 8
const SENHA_CURTA = `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`

// Quem chega pelo link de nova senha já está logado. A marca fica na aba até gravar a senha nova,
// para que recarregar a página não pule o passo e entre direto no sistema.
const CHAVE_TROCA = 'abcon-trocar-senha'
const aba = typeof sessionStorage !== 'undefined' ? sessionStorage : null
if (voltouParaTrocarSenha) aba?.setItem(CHAVE_TROCA, '1')
export const precisaTrocarSenha = () => aba?.getItem(CHAVE_TROCA) === '1'
export const avisoDoLinkDoEmail = () => linkDoEmailFalhou ? 'Este link expirou ou já foi usado. Peça outro em "Esqueci a senha".' : ''

export const criarConta = seguro(async function criarConta({ nome, email, senha }) {
  if (!nome || !email || !senha) return falha('Preencha nome, e-mail e senha.')
  if (senha.length < SENHA_MINIMA) return falha(SENHA_CURTA)
  if (!USAR_MOCK) {
    esquecer()
    // O gatilho do banco cria o perfil: Pendente, ou Diretoria se for a primeira conta do sistema.
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: senha, options: { data: { nome: nome.trim() } } })
    if (error) return falha(/registered|exists/i.test(error.message) ? 'Já existe uma conta com este e-mail.' : error.message)
    if (!data.session) return falha('Conta criada. Confirme o e-mail (veja a sua caixa de entrada) e depois entre.')
    return ok(await lerMeuPerfil(data.user.id))
  }
  await garantir()
  if (T.profiles.some((p) => p.email.toLowerCase() === email.trim().toLowerCase())) return falha('Já existe uma conta com este e-mail.')
  // A primeira conta do sistema nasce Diretoria; as demais, Pendente.
  const p = { id: novoId(), nome: nome.trim(), email: email.trim(), role: T.profiles.length === 0 ? 'Diretoria' : 'Pendente', telefone: null, ativo: true }
  T.profiles.push(p)
  sessionStorage.setItem(CHAVE_SESSAO, p.id)
  return ok(p)
})

/** Manda o link de nova senha. O Supabase responde igual exista ou não a conta: ninguém descobre quem tem login. */
export const pedirNovaSenha = seguro(async function pedirNovaSenha(email) {
  if (!email?.trim()) return falha('Informe o e-mail.')
  if (USAR_MOCK) return falha('Sem banco (modo demonstração), nenhum e-mail é enviado.')
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: globalThis.location?.origin })
  if (error) return falha(/rate|limit|seconds/i.test(error.message)
    ? 'Muitos pedidos seguidos. Espere alguns minutos e tente de novo.'
    : 'Não deu para enviar o link agora. Tente de novo em alguns minutos.')
  return ok(true)
})

/** Quem chegou pelo link do e-mail já está logado: só falta gravar a senha nova. */
export const trocarSenha = seguro(async function trocarSenha(senha) {
  if (!senha || senha.length < SENHA_MINIMA) return falha(SENHA_CURTA)
  if (USAR_MOCK) return falha('Troca de senha só existe com banco.')
  const { data, error } = await supabase.auth.updateUser({ password: senha })
  if (error) {
    const m = error.message
    return falha(/different|same/i.test(m) ? 'Use uma senha diferente da anterior.'
      : /weak|password/i.test(m) ? 'Senha fraca: misture letras e números.'
      : /session|expired|jwt|token/i.test(m) ? 'O link expirou. Peça outro em "Esqueci a senha".'
      : 'Não deu para salvar a senha agora. Tente de novo.')
  }
  aba?.removeItem(CHAVE_TROCA)
  esquecer()
  return ok(await lerMeuPerfil(data.user.id))
})

export const sair = seguro(async function sair() {
  if (!USAR_MOCK) { await supabase.auth.signOut(); esquecer() }
  aba?.removeItem(CHAVE_TROCA)
  sessionStorage.removeItem(CHAVE_SESSAO)
  return ok(true)
})

export function usuariosDemo() {
  return USAR_MOCK ? T.profiles : []
}

export const salvarMeuPerfil = seguro(async function salvarMeuPerfil(ctx, { nome, telefone }) {
  await garantir()
  if (!String(nome ?? '').trim()) return falha('Informe o nome.')
  const p = porId(T.profiles, ctx.profile.id)
  await alterar('profiles', p, { nome: nome.trim(), telefone: telefone || null })
  return ok({ ...p })
})

// ── Cadastros do grupo ───────────────────────────────────────────────────

/** Empresas do seletor do topo: quem só vê algumas obras só vê as empresas delas. */
export const listarEmpresas = seguro(async function listarEmpresas(ctx) {
  await garantir()
  const minhas = new Set(obrasVisiveis(T.obras, ctx.profile, T.membros_obra).map((o) => o.empresa_id))
  return ok(T.empresas.filter((e) => e.ativo && (veTodasAsObras(role(ctx)) || minhas.has(e.id))))
})

export const listarOrgaos = seguro(async function listarOrgaos() {
  await garantir()
  return ok([...T.orgaos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')))
})

/** Grava ou cria; devolve a linha salva (com id), para a tela já escolher o que foi criado. */
async function gravar(tabela, id, campos) {
  if (id) {
    const linha = porId(T[tabela], id)
    if (!linha) throw { code: 'P0001', message: 'Este registro não foi encontrado. Feche e abra a tela de novo.' }
    return alterar(tabela, linha, campos)
  }
  return inserir(tabela, { ...campos, id: novoId(), ativo: true })
}

export const salvarOrgao = seguro(async function salvarOrgao(ctx, o) {
  await garantir()
  if (!pode(ctx, 'cadastrarOrgao')) return falha(SEM_ACESSO)
  if (!texto(o.nome)) return falha('Informe o nome do órgão.')
  if (!TIPOS_ORGAO.includes(o.tipo)) return falha('Escolha o tipo do órgão.')
  return ok(await gravar('orgaos', o.id, { nome: texto(o.nome), sigla: texto(o.sigla) || null, tipo: o.tipo }))
})

export const salvarEmpresa = seguro(async function salvarEmpresa(ctx, e) {
  await garantir()
  if (!pode(ctx, 'cadastrarEmpresa')) return falha(SEM_ACESSO)
  if (!texto(e.razao_social) || !texto(e.nome_curto)) return falha('Informe a razão social e o nome curto.')
  const cnpj = soDigitos(e.cnpj)
  if (cnpj.length !== 14) return falha('CNPJ inválido: são 14 números.')
  if (T.empresas.some((x) => x.cnpj === cnpj && x.id !== e.id)) return falha('Já existe empresa com este CNPJ.')
  if (!TIPOS_EMPRESA.includes(e.tipo)) return falha('Escolha o tipo da empresa.')
  const part = e.tipo === 'Consórcio' && e.participacao_abcon !== '' && e.participacao_abcon != null ? Number(e.participacao_abcon) : null
  if (part !== null && !(part > 0 && part <= 100)) return falha('Participação da ABCON: maior que 0 e até 100%.')
  return ok(await gravar('empresas', e.id, {
    razao_social: texto(e.razao_social), nome_curto: texto(e.nome_curto), cnpj, tipo: e.tipo,
    participacao_abcon: part, certificado_validade: e.certificado_validade || null,
  }))
})

export const listarUsuarios = seguro(async function listarUsuarios(ctx) {
  await garantir()
  if (!pode(ctx, 'gerenciarUsuarios')) return falha(SEM_ACESSO)
  const lista = T.profiles.map((p) => ({ ...p, obras: T.membros_obra.filter((m) => m.profile_id === p.id).map((m) => obraCurta(m.obra_id)) }))
  return ok(lista.sort((a, b) => (a.role === 'Pendente' ? -1 : 0) - (b.role === 'Pendente' ? -1 : 0)))
})

/** Diretoria libera a conta: escolhe o perfil e, para campo, as obras. */
export const liberarUsuario = seguro(async function liberarUsuario(ctx, userId, novoRole, obraIds = []) {
  await garantir()
  if (!pode(ctx, 'gerenciarUsuarios')) return falha(SEM_ACESSO)
  const p = porId(T.profiles, userId)
  if (!p) return falha('Usuário não encontrado.')
  if (!novoRole || novoRole === 'Pendente') return falha('Escolha o perfil.')
  const campo = novoRole === 'Engenheiro' || novoRole === 'Assistente técnico'
  if (campo && obraIds.length === 0) return falha('Escolha pelo menos uma obra.')
  await alterar('profiles', p, { role: novoRole })
  await apagar('membros_obra', (m) => m.profile_id === userId)
  if (campo) {
    for (const obra_id of obraIds) {
      await inserir('membros_obra', { id: novoId(), obra_id, profile_id: userId, funcao: novoRole === 'Engenheiro' ? 'Engenheiro' : 'Assistente técnico' })
    }
  }
  return ok(true)
})

export const listarFornecedores = seguro(async function listarFornecedores(_ctx, { tipo } = {}) {
  await garantir()
  let l = [...T.fornecedores]
  if (tipo) l = l.filter((f) => f.tipo === tipo)
  return ok(l.sort((a, b) => (a.nome_fantasia || a.razao_social).localeCompare(b.nome_fantasia || b.razao_social, 'pt-BR')))
})

export const salvarFornecedor = seguro(async function salvarFornecedor(ctx, f) {
  await garantir()
  if (!pode(ctx, 'cadastrarFornecedor')) return falha(SEM_ACESSO)
  if (!texto(f.razao_social)) return falha('Informe a razão social.')
  const doc = soDigitos(f.cnpj_cpf)
  if (doc.length !== 11 && doc.length !== 14) return falha('CNPJ ou CPF inválido.')
  if (T.fornecedores.some((x) => x.cnpj_cpf === doc && x.id !== f.id)) return falha('Já existe fornecedor com este CNPJ/CPF.')
  if (!TIPOS_FORNECEDOR.includes(f.tipo)) return falha('Escolha o tipo.')
  const categorias = Array.isArray(f.categorias) ? f.categorias : String(f.categorias ?? '').split(',').map(texto).filter(Boolean)
  return ok(await gravar('fornecedores', f.id, {
    razao_social: texto(f.razao_social), nome_fantasia: texto(f.nome_fantasia) || null, cnpj_cpf: doc, tipo: f.tipo, categorias,
    contato_nome: texto(f.contato_nome) || null, email: texto(f.email) || null, telefone: texto(f.telefone) || null,
  }))
})

export const listarInsumos = seguro(async function listarInsumos(_ctx, { busca, tipo } = {}) {
  await garantir()
  const t = String(busca ?? '').trim().toLowerCase()
  let l = T.insumos.filter((i) => i.ativo)
  if (tipo) l = l.filter((i) => i.tipo === tipo)
  if (t) l = l.filter((i) => `${i.codigo} ${i.descricao}`.toLowerCase().includes(t))
  return ok(l.map((i) => ({ ...i, unidade: siglaUnidade(i.unidade_id) })))
})

export const listarUnidades = seguro(async function listarUnidades() {
  await garantir()
  return ok(T.unidades)
})

/** Unidade é só criada (o banco não deixa alterar: a sigla aparece em toda planilha). */
export const salvarUnidade = seguro(async function salvarUnidade(ctx, u) {
  await garantir()
  if (!pode(ctx, 'cadastrarUnidade')) return falha(SEM_ACESSO)
  const sigla = texto(u.sigla)
  if (!sigla || !texto(u.descricao)) return falha('Informe a sigla e a descrição.')
  if (T.unidades.some((x) => x.sigla.toLowerCase() === sigla.toLowerCase())) return falha('Já existe unidade com esta sigla.')
  return ok(await inserir('unidades', { id: novoId(), sigla, descricao: texto(u.descricao) }))
})

/** Insumo cadastrado na mão é da fonte "Própria"; os das bases PMSP chegam pela carga. */
export const salvarInsumo = seguro(async function salvarInsumo(ctx, i) {
  await garantir()
  if (!pode(ctx, 'cadastrarInsumo')) return falha(SEM_ACESSO)
  // O insumo das bases oficiais vem da carga: mudar a unidade dele mudaria toda composição que o usa.
  if (i.id && porId(T.insumos, i.id)?.fonte !== 'Própria') return falha('Só o insumo próprio pode ser alterado; os das bases oficiais vêm da carga.')
  if (!texto(i.descricao)) return falha('Informe a descrição do insumo.')
  if (!porId(T.unidades, i.unidade_id)) return falha('Escolha a unidade.')
  if (!TIPOS_INSUMO.includes(i.tipo)) return falha('Escolha o tipo do insumo.')
  const linha = await gravar('insumos', i.id, {
    codigo: texto(i.codigo) || null, fonte: i.fonte ?? 'Própria', descricao: texto(i.descricao),
    unidade_id: i.unidade_id, tipo: i.tipo, categoria: texto(i.categoria) || null,
  })
  return ok({ ...linha, unidade: siglaUnidade(linha.unidade_id) })
})

export const listarBases = seguro(async function listarBases() {
  await garantir()
  return ok(T.bases_referencia.map((b) => ({ ...b, servicos: T.base_servicos.filter((s) => s.base_id === b.id).length })))
})

/** Busca serviço por código novo (1001007), formatado (01-001-007), antigo (10107) ou descrição. */
const CAMPOS_PRECO_SERVICO = ['custo_unitario', 'preco_unitario', 'preco']
const tirarPrecos = (ctx, linha) => {
  if (podeVerValores(role(ctx))) return linha
  const c = { ...linha }
  for (const k of CAMPOS_PRECO_SERVICO) delete c[k]
  return c
}

export const buscarServicos = seguro(async function buscarServicos(ctx, { busca, baseId } = {}) {
  await garantir()
  const t = String(busca ?? '').trim().toLowerCase()
  const soDigitos = t.replace(/\D/g, '')
  let l = T.base_servicos
  if (baseId) l = l.filter((s) => s.base_id === baseId)
  if (t) {
    l = l.filter((s) => s.descricao.toLowerCase().includes(t) ||
      s.codigo.toLowerCase().includes(t) ||
      (soDigitos && (s.codigo.replace(/\D/g, '') === soDigitos || s.codigo_antigo === soDigitos)))
  }
  return ok(l.map((s) => {
    const b = porId(T.bases_referencia, s.base_id)
    return tirarPrecos(ctx, { ...s, unidade: siglaUnidade(s.unidade_id), base: `${b.fonte} ${b.data_base.slice(5, 7)}/${b.data_base.slice(0, 4)} ${b.regime === 'Com desoneração' ? 'c/ deson.' : 's/ deson.'}` })
  }))
})

export const obterServico = seguro(async function obterServico(ctx, servicoId) {
  await garantir()
  const s = porId(T.base_servicos, servicoId)
  if (!s) return falha('Serviço não encontrado.')
  const comp = T.base_composicao_itens.filter((c) => c.servico_id === s.id).map((c) => {
    const i = insumoDe(c.insumo_id)
    return tirarPrecos(ctx, { ...c, descricao: i?.descricao, tipo: i?.tipo, unidade: siglaUnidade(i?.unidade_id), preco: T.base_insumo_precos.find((p) => p.base_id === s.base_id && p.insumo_id === c.insumo_id)?.preco ?? null })
  })
  return ok(tirarPrecos(ctx, { ...s, unidade: siglaUnidade(s.unidade_id), composicao: comp }))
})

export const listarPlanoContas = seguro(async function listarPlanoContas() {
  await garantir()
  return ok([...T.plano_contas].sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true })))
})

export const salvarPlanoConta = seguro(async function salvarPlanoConta(ctx, p) {
  await garantir()
  if (!pode(ctx, 'cadastrarFinanceiro')) return falha(SEM_ACESSO)
  const codigo = texto(p.codigo)
  if (!codigo || !texto(p.descricao)) return falha('Informe o código e a descrição.')
  if (T.plano_contas.some((x) => x.codigo === codigo && x.id !== p.id)) return falha('Já existe conta com este código.')
  const pai = p.pai_id ? porId(T.plano_contas, p.pai_id) : null
  if (p.pai_id && !pai) return falha('Conta-mãe não encontrada.')
  // O plano tem dois níveis: a mãe é uma conta principal, e nunca a própria conta.
  if (pai && (pai.pai_id || pai.id === p.id)) return falha('A conta-mãe precisa ser uma conta principal.')
  const filhas = p.id ? T.plano_contas.filter((x) => x.pai_id === p.id) : []
  if (filhas.length && pai) return falha('Esta conta tem subcontas: ela não pode virar subconta.')
  // A subconta herda o tipo da mãe: despesa embaixo de receita bagunça o DRE.
  const tipo = pai ? pai.tipo : p.tipo
  if (!TIPOS_PLANO.includes(tipo)) return falha('Escolha se é receita ou despesa.')
  if (filhas.some((x) => x.tipo !== tipo)) return falha('Esta conta tem subcontas de outro tipo: o tipo dela não muda.')
  return ok(await gravar('plano_contas', p.id, { codigo, descricao: texto(p.descricao), pai_id: pai?.id ?? null, tipo }))
})

export const listarContasBancarias = seguro(async function listarContasBancarias(ctx) {
  await garantir()
  if (!pode(ctx, 'movimentarFinanceiro')) return falha(SEM_ACESSO)
  return ok(T.contas_bancarias.filter((c) => empresaNoEscopo(ctx, c.empresa_id))
    .map((c) => ({ ...c, empresa: porId(T.empresas, c.empresa_id)?.nome_curto })))
})

export const salvarContaBancaria = seguro(async function salvarContaBancaria(ctx, c) {
  await garantir()
  if (!pode(ctx, 'cadastrarFinanceiro')) return falha(SEM_ACESSO)
  if (!porId(T.empresas, c.empresa_id) || !empresaNoEscopo(ctx, c.empresa_id)) return falha('Escolha a empresa da conta.')
  if (!texto(c.banco) || !texto(c.descricao)) return falha('Informe o banco e um nome para a conta.')
  const saldo = c.saldo_inicial === '' || c.saldo_inicial == null ? 0 : Number(c.saldo_inicial)
  if (!Number.isFinite(saldo)) return falha('Saldo inicial inválido.')
  const linha = await gravar('contas_bancarias', c.id, {
    empresa_id: c.empresa_id, banco: texto(c.banco), agencia: texto(c.agencia) || null, conta: texto(c.conta) || null,
    descricao: texto(c.descricao), saldo_inicial: r2(saldo), data_saldo_inicial: c.data_saldo_inicial || hoje(),
  })
  return ok({ ...linha, empresa: porId(T.empresas, linha.empresa_id)?.nome_curto })
})

export const listarModelosFVS = seguro(async function listarModelosFVS() {
  await garantir()
  return ok(T.fvs_modelos.filter((m) => m.ativo).map((m) => ({ ...m, itens: T.fvs_modelo_itens.filter((i) => i.modelo_id === m.id).sort((a, b) => a.ordem - b.ordem) })))
})

/** Modelo novo com as verificações, na ordem em que foram escritas. */
export const criarModeloFVS = seguro(async function criarModeloFVS(ctx, { nome, itens }) {
  await garantir()
  if (!pode(ctx, 'cadastrarModeloFVS')) return falha(SEM_ACESSO)
  if (!texto(nome)) return falha('Informe o nome do modelo.')
  const validos = (itens ?? []).filter((i) => texto(i.descricao))
  if (!validos.length) return falha('Escreva pelo menos uma verificação.')
  const modelo = await inserir('fvs_modelos', { id: novoId(), nome: texto(nome), ativo: true })
  const linhas = validos.map((i, k) => ({ id: novoId(), modelo_id: modelo.id, ordem: k + 1, descricao: texto(i.descricao), criterio_aceitacao: texto(i.criterio_aceitacao) || null }))
  try {
    await inserirVarios('fvs_modelo_itens', linhas) // um comando só: entram todas ou nenhuma
  } catch (e) {
    await alterar('fvs_modelos', modelo, { ativo: false }) // modelo sem verificação não aparece para escolher
    throw e
  }
  return ok({ ...modelo, itens: linhas })
})

export const listarAlcadas = seguro(async function listarAlcadas(ctx) {
  await garantir()
  if (!pode(ctx, 'gerenciarUsuarios')) return falha(SEM_ACESSO)
  return ok(T.alcadas_aprovacao.filter((a) => empresaNoEscopo(ctx, a.empresa_id))
    .map((a) => ({ ...a, empresa: porId(T.empresas, a.empresa_id)?.nome_curto, aprovador: nomePessoa(a.aprovador_id) }))
    .sort((a, b) => a.empresa.localeCompare(b.empresa) || a.tipo_documento.localeCompare(b.tipo_documento) || a.nivel - b.nivel))
})

// ── Obras ────────────────────────────────────────────────────────────────

function valorAditivosAssinados(obraId) {
  const assinados = T.aditivos.filter((a) => a.obra_id === obraId && a.situacao === 'Assinado').map((a) => a.id)
  return T.aditivo_itens.filter((ai) => assinados.includes(ai.aditivo_id)).reduce((s, ai) => {
    const sinal = ai.tipo === 'Redução' || ai.tipo === 'Supressão' ? -1 : 1
    return s + sinal * Number(ai.quantidade) * Number(ai.preco_unitario || 0)
  }, 0)
}

/** % do valor atualizado já medido ao órgão (boletins enviados em diante). */
function percentualMedido(obraId, valor) {
  if (!valor) return 0
  const boletins = new Set(T.medicoes.filter((m) => m.obra_id === obraId && m.situacao !== 'Em elaboração').map((m) => m.id))
  const medido = T.medicao_itens.filter((mi) => boletins.has(mi.medicao_id))
    .reduce((s, mi) => s + Number(mi.quantidade_medida) * Number(mi.preco_unitario ?? porId(T.planilha_itens, mi.planilha_item_id)?.preco_unitario ?? 0), 0)
  return Math.round((medido / valor) * 1000) / 10
}

/** % do valor atualizado já gasto (apropriado em contas a pagar não canceladas). */
function percentualCusto(obraId, valor) {
  if (!valor) return 0
  const docs = new Set(T.documentos_financeiros.filter((d) => d.natureza === 'A pagar' && d.situacao !== 'Cancelada').map((d) => d.id))
  const custo = T.apropriacoes.filter((a) => a.obra_id === obraId && docs.has(a.documento_id)).reduce((s, a) => s + Number(a.valor || 0), 0)
  return Math.round((custo / valor) * 1000) / 10
}

function enriquecerObra(obra) {
  const org = porId(T.orgaos, obra.orgao_id)
  const emp = porId(T.empresas, obra.empresa_id)
  const comprasPendentes = T.solicitacoes.filter((s) => s.obra_id === obra.id && ['Aberta', 'Em aprovação', 'Em cotação'].includes(s.situacao)).length
  const valorAtualizado = obra.valor_contratado == null ? null : r2(Number(obra.valor_contratado) + valorAditivosAssinados(obra.id))
  return {
    ...obra,
    orgao_sigla: org?.sigla ?? '—', orgao_nome: org?.nome ?? '—', empresa_nome: emp?.nome_curto ?? '—',
    valor_atualizado: valorAtualizado,
    compras_pendentes: comprasPendentes,
    // Os dados de exemplo trazem o percentual pronto; no banco ele é calculado.
    medido_pct: obra.medido_pct ?? percentualMedido(obra.id, valorAtualizado),
    custo_pct: obra.custo_pct ?? percentualCusto(obra.id, valorAtualizado),
  }
}

/** Obras que a pessoa pode ver, já recortadas pela empresa escolhida no topo. */
export const listarObras = seguro(async function listarObras(ctx) {
  await garantir()
  const ids = idsNoEscopo(ctx)
  let lista = T.obras.filter((o) => ids.has(o.id)).map(enriquecerObra)
  if (!podeVerValores(role(ctx))) lista = lista.map(semValores)
  return ok(lista)
})

export const obterObra = seguro(async function obterObra(ctx, id) {
  await garantir()
  if (!podeVer(ctx, id)) return falha(SEM_ACESSO)
  const o = enriquecerObra(porId(T.obras, id))
  return ok(podeVerValores(role(ctx)) ? o : semValores(o))
})

export const salvarObra = seguro(async function salvarObra(ctx, dados) {
  await garantir()
  if (!(ehDiretoria(ctx) || (dados.id && editaObra(ctx, dados.id)))) return falha(SEM_ACESSO)
  const linha = { ...dados, ...completarPrazo(dados) }
  for (const k of ['orgao_sigla', 'orgao_nome', 'empresa_nome', 'valor_atualizado', 'compras_pendentes']) delete linha[k]
  const dup = T.obras.find((o) => o.empresa_id === linha.empresa_id && o.codigo === linha.codigo && o.id !== linha.id)
  if (dup) return falha('Já existe uma obra com este código nesta empresa.')
  if (linha.id) {
    const i = T.obras.findIndex((o) => o.id === linha.id)
    if (i < 0) return falha('Obra não encontrada.')
    if (!ehDiretoria(ctx)) linha.empresa_id = T.obras[i].empresa_id // Engenheiro não troca a empresa.
    const { id: _id, medido_pct: _m, custo_pct: _c, ...campos } = linha
    await alterar('obras', T.obras[i], campos)
    return ok(enriquecerObra(T.obras[i]))
  }
  const { medido_pct: _m, custo_pct: _c, ...resto } = linha
  const nova = { ...resto, id: novoId() }
  await inserir('obras', nova)
  return ok(enriquecerObra(nova))
})

export const listarEquipeDaObra = seguro(async function listarEquipeDaObra(ctx, obraId) {
  await garantir()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  return ok(T.membros_obra.filter((m) => m.obra_id === obraId).map((m) => ({ ...m, nome: nomePessoa(m.profile_id) })))
})

// ── Planilha ─────────────────────────────────────────────────────────────

function itensAjustados(obraId) {
  const itens = T.planilha_itens.filter((i) => i.obra_id === obraId)
  const ads = T.aditivos.filter((a) => a.obra_id === obraId)
  return itens.map((i) => ({ ...i, quantidade_ajustada: i.tipo === 'Item' ? quantidadeAjustada(i, T.aditivo_itens, ads) : null }))
}

/** Quantidade medida acumulada por item, somando todos os boletins da obra. */
function medidoPorItem(obraId) {
  const medicoesObra = new Set(T.medicoes.filter((m) => m.obra_id === obraId).map((m) => m.id))
  const medido = new Map()
  for (const mi of T.medicao_itens) if (medicoesObra.has(mi.medicao_id)) medido.set(mi.planilha_item_id, (medido.get(mi.planilha_item_id) ?? 0) + Number(mi.quantidade_medida))
  return medido
}

const CAMPOS_PRECO_ITEM = ['custo_unitario', 'preco_unitario', 'bdi', 'total', 'total_contratual']

/** Planilha da obra em árvore, com medido acumulado, saldo e classe ABC. */
export const listarPlanilha = seguro(async function listarPlanilha(ctx, obraId) {
  await garantir()
  if (!podeVer(ctx, obraId) || !pode(ctx, 'verPlanilha')) return falha(SEM_ACESSO)
  const itens = itensAjustados(obraId)
  const medido = medidoPorItem(obraId)
  const abc = new Map(curvaABC(itens.filter((i) => i.tipo === 'Item'), (i) => i.quantidade_ajustada * i.preco_unitario).map((l) => [l.id, l.classe]))
  let lista = montarArvore(itens).map((i) => ({
    ...i,
    unidade: siglaUnidade(i.unidade_id),
    total: i.tipo === 'Item' ? r2(i.quantidade_ajustada * Number(i.preco_unitario || 0)) : null,
    total_contratual: i.tipo === 'Item' ? r2(Number(i.quantidade_contratual || 0) * Number(i.preco_unitario || 0)) : null,
    medido: i.tipo === 'Item' ? medido.get(i.id) ?? 0 : null,
    saldo: i.tipo === 'Item' ? i.quantidade_ajustada - (medido.get(i.id) ?? 0) : null,
    classe_abc: abc.get(i.id) ?? (i.tipo === 'Item' ? null : undefined),
  }))
  if (!podeVerValores(role(ctx))) lista = lista.map((i) => { const c = { ...i }; for (const k of CAMPOS_PRECO_ITEM) delete c[k]; return c })
  return ok(lista)
})

/** Gaveta do serviço: composição, critério de medição e o que já foi comprado/contratado. */
export const obterServicoDoItem = seguro(async function obterServicoDoItem(ctx, itemId) {
  await garantir()
  const item = itensAjustados(porId(T.planilha_itens, itemId)?.obra_id).find((i) => i.id === itemId)
  if (!item || !podeVer(ctx, item.obra_id) || !pode(ctx, 'verPlanilha')) return falha(SEM_ACESSO)
  const verR = podeVerValores(role(ctx))
  const composicao = T.planilha_item_insumos.filter((p) => p.planilha_item_id === itemId).map((p) => {
    const i = insumoDe(p.insumo_id)
    const pedido = jaPedido(T.solicitacao_itens, T.solicitacoes, { obraId: item.obra_id, insumoId: p.insumo_id, planilhaItemId: itemId })
    const comprado = T.ordem_compra_itens.filter((o) => o.planilha_item_id === itemId && o.insumo_id === p.insumo_id &&
      !['Cancelada', 'Não aprovada'].includes(porId(T.ordens_compra, o.ordem_compra_id)?.situacao)).reduce((s, o) => s + Number(o.quantidade), 0)
    return { id: p.id, insumo_id: p.insumo_id, descricao: i?.descricao, tipo: i?.tipo, unidade: siglaUnidade(i?.unidade_id), coeficiente: p.coeficiente, quantidade_orcada: p.quantidade_orcada, preco_unitario_orcado: verR ? p.preco_unitario_orcado : undefined, pedido, comprado }
  })
  const contratado = T.contrato_itens.filter((c) => c.planilha_item_id === itemId &&
    !['Cancelado', 'Não aprovado'].includes(porId(T.contratos, c.contrato_id)?.situacao)).reduce((s, c) => s + Number(c.quantidade), 0)
  const servico = item.base_servico_id ? porId(T.base_servicos, item.base_servico_id) : null
  const c = { ...item, unidade: siglaUnidade(item.unidade_id) }
  if (!verR) for (const k of CAMPOS_PRECO_ITEM) delete c[k]
  return ok({ item: c, composicao, contratado, servico: servico && tirarPrecos(ctx, servico) })
})

/** Liga um item "Não encontrada" a um serviço da base, ou marca como Própria. */
export const vincularComposicao = seguro(async function vincularComposicao(ctx, itemId, { servicoId, propria }) {
  await garantir()
  const item = porId(T.planilha_itens, itemId)
  if (!item || !editaObra(ctx, item.obra_id)) return falha(SEM_ACESSO)
  const ajust = itensAjustados(item.obra_id).find((i) => i.id === itemId).quantidade_ajustada
  const s = propria ? null : porId(T.base_servicos, servicoId)
  if (!propria && !s) return falha('Escolha um serviço da base.')
  await apagar('planilha_item_insumos', (p) => p.planilha_item_id === itemId)
  if (propria) {
    await alterar('planilha_itens', item, { situacao_composicao: 'Própria', base_servico_id: null })
    return ok(true)
  }
  await alterar('planilha_itens', item, { base_servico_id: s.id, situacao_composicao: 'Encontrada na base' })
  await inserirVarios('planilha_item_insumos', composicaoCongelada(s, item.obra_id, itemId, ajust))
  return ok(true)
})

/** A composição do serviço "congelada" no item da obra: é dela que sai o saldo das compras. */
function composicaoCongelada(servico, obraId, itemId, quantidade) {
  return [...explodirComposicao(servico.id, T.base_composicao_itens)].map(([insumoId, coeficiente]) => ({
    id: novoId(), obra_id: obraId, planilha_item_id: itemId, insumo_id: insumoId, coeficiente,
    quantidade_orcada: quantidadeOrcada(coeficiente, quantidade),
    preco_unitario_orcado: T.base_insumo_precos.find((p) => p.base_id === servico.base_id && p.insumo_id === insumoId)?.preco ?? null,
  }))
}

// ── Importar a planilha do Excel ──
// `interpretado` vem de lib/importar-planilha.js (interpretarPlanilha). A prévia e a importação
// montam as mesmas linhas: o que a pessoa vê na prévia é o que entra.

function montarImportacao(obraId, interpretado, { bdi, precosComBdi }) {
  const obra = porId(T.obras, obraId)
  const unidades = [...T.unidades]
  const novas = []
  const unidadeDe = (sigla) => {
    let u = acharUnidade(sigla, unidades)
    if (!u) { u = { id: novoId(), sigla: siglaBonita(sigla), descricao: siglaBonita(sigla) }; unidades.push(u); novas.push(u) }
    return u.id
  }
  const ids = interpretado.linhas.map(() => novoId())
  const itens = [], insumos = []
  let total = 0
  interpretado.linhas.forEach((l, k) => {
    const comum = { id: ids[k], obra_id: obraId, pai_id: l.pai === null ? null : ids[l.pai], tipo: l.tipo, numero: l.numero, ordem: k + 1, codigo: l.codigo, descricao: l.descricao, origem: 'Contrato', aditivo_id: null, classe_abc: null }
    if (l.tipo !== 'Item') {
      itens.push({ ...comum, fonte: null, unidade_id: null, quantidade_contratual: null, custo_unitario: null, preco_unitario: null, bdi: null, base_servico_id: null, situacao_composicao: 'Própria' })
      return
    }
    const s = acharServico(l, T.base_servicos, T.bases_referencia, obra?.regime_desoneracao)
    const valores = custoEPreco(l.unitario, bdi, precosComBdi)
    total += r2(l.quantidade * Number(valores.preco_unitario ?? 0))
    itens.push({ ...comum, fonte: l.fonte, unidade_id: unidadeDe(l.unidade), quantidade_contratual: l.quantidade, ...valores, bdi: Number(bdi), base_servico_id: s?.id ?? null, situacao_composicao: situacaoAoImportar(l, s) })
    if (s) insumos.push(...composicaoCongelada(s, obraId, ids[k], l.quantidade))
  })
  const so = itens.filter((i) => i.tipo === 'Item')
  const conta = (sit) => so.filter((i) => i.situacao_composicao === sit).length
  const avisos = [...interpretado.avisos]
  const contratado = Number(obra?.valor_contratado || 0)
  if (contratado && Math.abs(contratado - total) > 1) avisos.push(`O total da planilha (${brl(total)}) é diferente do valor contratado da obra (${brl(contratado)}). Confira se o BDI e a opção "preços com BDI" estão certos.`)
  return {
    itens, insumos, novas, siglas: new Map(unidades.map((u) => [u.id, u.sigla])),
    resumo: { etapas: itens.length - so.length, itens: so.length, encontrados: conta('Encontrada na base'), proprios: conta('Própria'), naoEncontrados: conta('Não encontrada'),
      porFonte: resumoPorFonte(so), unidadesNovas: novas.map((u) => u.sigla), total: r2(total), avisos },
  }
}

const UNIDADE_SO_DIRETORIA = (siglas) => `Unidades que ainda não existem no cadastro: ${siglas.join(', ')}. Só a Diretoria cria unidade: peça para ela importar, ou cadastre essas unidades antes.`

function conferirImportacao(ctx, obraId, interpretado, { bdi }) {
  const obra = porId(T.obras, obraId)
  if (!obra || !editaObra(ctx, obraId)) return SEM_ACESSO
  if (T.planilha_itens.some((i) => i.obra_id === obraId)) return 'Esta obra já tem planilha. Mudanças agora entram por aditivo.'
  if (!interpretado?.linhas?.length) return 'A planilha não tem itens.'
  const b = Number(bdi)
  if (bdi === '' || bdi === null || bdi === undefined || !Number.isFinite(b) || b < 0 || b > 100) return 'Informe o BDI da obra (de 0 a 100%).'
  return null
}

export const previaImportacao = seguro(async function previaImportacao(ctx, obraId, interpretado, opcoes) {
  await garantir()
  const recusa = conferirImportacao(ctx, obraId, interpretado, opcoes)
  if (recusa) return falha(recusa)
  const { itens, resumo, siglas } = montarImportacao(obraId, interpretado, opcoes)
  const travaUnidade = resumo.unidadesNovas.length > 0 && !pode(ctx, 'cadastrarUnidade')
  if (travaUnidade) resumo.avisos.push(UNIDADE_SO_DIRETORIA(resumo.unidadesNovas))
  return ok({ ...resumo, podeImportar: !travaUnidade,
    amostra: itens.map((i) => ({ id: i.id, tipo: i.tipo, numero: i.numero, codigo: i.codigo, fonte: i.fonte, descricao: i.descricao, unidade: siglas.get(i.unidade_id) ?? null, quantidade: i.quantidade_contratual, preco: i.preco_unitario, situacao: i.situacao_composicao })) })
})

export const importarPlanilha = seguro(async function importarPlanilha(ctx, obraId, interpretado, opcoes) {
  await garantir()
  const recusa = conferirImportacao(ctx, obraId, interpretado, opcoes)
  if (recusa) return falha(recusa)
  const { itens, insumos, novas, resumo } = montarImportacao(obraId, interpretado, opcoes)
  if (novas.length && !pode(ctx, 'cadastrarUnidade')) return falha(UNIDADE_SO_DIRETORIA(resumo.unidadesNovas))
  // Obra cadastrada sem valor ou sem BDI: a planilha completa o que faltou (nunca sobrescreve).
  // No banco, isso vai dentro da mesma função (tudo ou nada).
  if (USAR_MOCK) {
    await inserirVarios('unidades', novas)
    await inserirVarios('planilha_itens', itens)
    await inserirVarios('planilha_item_insumos', insumos)
    const obra = porId(T.obras, obraId)
    const faltou = {}
    if (!Number(obra.valor_contratado)) faltou.valor_contratado = resumo.total
    if (obra.bdi_obra === null || obra.bdi_obra === undefined || obra.bdi_obra === '') faltou.bdi_obra = Number(opcoes.bdi)
    if (Object.keys(faltou).length) await alterar('obras', obra, faltou)
  } else {
    // Tudo ou nada, no banco (supabase/migrations/…-importar-planilha.sql).
    const soCampos = (linhas, campos) => linhas.map((l) => Object.fromEntries(campos.map((c) => [c, l[c]])))
    await noBanco('importar_planilha', {
      p_obra: obraId,
      p_bdi: Number(opcoes.bdi),
      p_itens: soCampos(itens, ['id', 'pai_id', 'tipo', 'numero', 'ordem', 'codigo', 'fonte', 'descricao', 'unidade_id', 'quantidade_contratual', 'custo_unitario', 'preco_unitario', 'bdi', 'base_servico_id', 'situacao_composicao']),
      p_insumos: soCampos(insumos, ['id', 'planilha_item_id', 'insumo_id', 'coeficiente', 'quantidade_orcada', 'preco_unitario_orcado']),
      p_unidades: novas,
    })
  }
  return ok(resumo)
})

/** Curva ABC de insumos da obra (valor orçado). */
export const listarInsumosOrcadosDaObra = seguro(async function listarInsumosOrcadosDaObra(ctx, obraId) {
  await garantir()
  if (!podeVer(ctx, obraId) || !podeVerValores(role(ctx))) return falha(SEM_ACESSO)
  const por = new Map()
  for (const p of T.planilha_item_insumos.filter((x) => x.obra_id === obraId)) {
    const cur = por.get(p.insumo_id) ?? { id: p.insumo_id, quantidade: 0, valor: 0 }
    cur.quantidade += Number(p.quantidade_orcada); cur.valor += Number(p.quantidade_orcada) * Number(p.preco_unitario_orcado || 0)
    por.set(p.insumo_id, cur)
  }
  return ok([...por.values()].map((l) => { const i = insumoDe(l.id); return { ...l, descricao: i?.descricao, tipo: i?.tipo, unidade: siglaUnidade(i?.unidade_id) } }))
})

// ── Aditivos ─────────────────────────────────────────────────────────────

export const listarAditivos = seguro(async function listarAditivos(ctx, obraId) {
  await garantir()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  const verR = podeVerValores(role(ctx))
  return ok(T.aditivos.filter((a) => a.obra_id === obraId).sort((a, b) => a.numero - b.numero).map((a) => {
    const itens = T.aditivo_itens.filter((ai) => ai.aditivo_id === a.id).map((ai) => {
      const it = porId(T.planilha_itens, ai.planilha_item_id)
      const sinal = ai.tipo === 'Redução' || ai.tipo === 'Supressão' ? -1 : 1
      return { ...ai, numero: it?.numero, descricao: it?.descricao, unidade: siglaUnidade(it?.unidade_id), valor: verR ? r2(sinal * ai.quantidade * Number(ai.preco_unitario || 0)) : undefined, preco_unitario: verR ? ai.preco_unitario : undefined }
    })
    return { ...a, itens, valor: verR ? r2(itens.reduce((s, i) => s + i.valor, 0)) : undefined }
  }))
})

/**
 * Cria um aditivo "Em elaboração". itens: [{ planilha_item_id, tipo, quantidade }]
 * e, para Adição, { tipo: 'Adição', novo: { descricao, unidade_id, preco_unitario, pai_id }, quantidade }.
 */
export const salvarAditivo = seguro(async function salvarAditivo(ctx, obraId, { objeto, prazo_dias_acrescido, itens }) {
  await garantir()
  if (!editaObra(ctx, obraId)) return falha(SEM_ACESSO)
  if (!itens?.length) return falha('Inclua pelo menos um item.')
  const ajust = new Map(itensAjustados(obraId).map((i) => [i.id, i.quantidade_ajustada]))
  // Supressão tira o item inteiro: a quantidade é a ajustada de hoje.
  itens = itens.map((i) => (i.tipo === 'Supressão' ? { ...i, quantidade: ajust.get(i.planilha_item_id) ?? 0 } : i))
  for (const i of itens) {
    if (i.tipo !== 'Supressão' && !(Number(i.quantidade) > 0)) return falha('Toda quantidade precisa ser maior que zero.')
    if (i.tipo === 'Adição' && !i.novo?.descricao?.trim()) return falha('Descreva o item novo da Adição.')
    if (i.tipo !== 'Adição' && !i.planilha_item_id) return falha('Escolha o item da planilha.')
  }
  const numero = Math.max(0, ...T.aditivos.filter((a) => a.obra_id === obraId).map((a) => a.numero)) + 1
  const ad = { id: novoId(), obra_id: obraId, numero, data_assinatura: null, situacao: 'Em elaboração', prazo_dias_acrescido: Number(prazo_dias_acrescido) || 0, objeto: objeto || null, arquivo_path: null, created_at: agora() }
  await inserir('aditivos', ad)
  for (const i of itens) {
    let itemId = i.planilha_item_id
    let preco = porId(T.planilha_itens, itemId)?.preco_unitario ?? null
    if (i.tipo === 'Adição') {
      const pai = porId(T.planilha_itens, i.novo.pai_id)
      const irmaos = T.planilha_itens.filter((x) => x.pai_id === i.novo.pai_id)
      const novo = { id: novoId(), obra_id: obraId, pai_id: i.novo.pai_id || null, tipo: 'Item', numero: `${pai?.numero ?? ''}.${irmaos.length + 1}`.replace(/^\./, ''), ordem: (Math.max(0, ...irmaos.map((x) => x.ordem), pai?.ordem ?? 0)) + 0.1, codigo: null, fonte: 'CPU', descricao: i.novo.descricao.trim(), unidade_id: i.novo.unidade_id, quantidade_contratual: 0, custo_unitario: null, preco_unitario: Number(i.novo.preco_unitario) || 0, bdi: null, base_servico_id: null, situacao_composicao: 'Própria', origem: 'Aditivo', aditivo_id: ad.id }
      await inserir('planilha_itens', novo)
      itemId = novo.id; preco = novo.preco_unitario
    }
    await inserir('aditivo_itens', { id: novoId(), aditivo_id: ad.id, planilha_item_id: itemId, tipo: i.tipo, quantidade: Number(i.quantidade), preco_unitario: preco })
  }
  return ok(ad)
})

/** Assinar: o aditivo passa a valer; recalcula a quantidade orçada dos insumos e grava a versão. */
export const assinarAditivo = seguro(async function assinarAditivo(ctx, aditivoId) {
  await garantir()
  const ad = porId(T.aditivos, aditivoId)
  if (!ad || !pode(ctx, 'assinarAditivo') || !podeVer(ctx, ad.obra_id)) return falha(SEM_ACESSO)
  if (ad.situacao !== 'Em elaboração') return falha('Só aditivo em elaboração pode ser assinado.')
  // Calcula como se já estivesse assinado, sem mexer em nada antes de conferir.
  const ads = T.aditivos.filter((a) => a.obra_id === ad.obra_id).map((a) => (a.id === ad.id ? { ...a, situacao: 'Assinado' } : a))
  const ajust = new Map(T.planilha_itens.filter((i) => i.obra_id === ad.obra_id)
    .map((i) => [i.id, i.tipo === 'Item' ? quantidadeAjustada(i, T.aditivo_itens, ads) : null]))
  const medido = medidoPorItem(ad.obra_id)
  const abaixo = [...ajust].filter(([id, q]) => q !== null && (medido.get(id) ?? 0) > q + 1e-9).map(([id]) => porId(T.planilha_itens, id)?.numero)
  if (abaixo.length) return falha(`O aditivo deixa a quantidade abaixo do que já foi medido no item ${abaixo.join(', ')}.`)
  await alterar('aditivos', ad, { situacao: 'Assinado', data_assinatura: hoje() })
  for (const p of T.planilha_item_insumos.filter((x) => x.obra_id === ad.obra_id)) {
    const q = r2(p.coeficiente * (ajust.get(p.planilha_item_id) ?? 0))
    if (q !== Number(p.quantidade_orcada)) await alterar('planilha_item_insumos', p, { quantidade_orcada: q })
  }
  const obra = porId(T.obras, ad.obra_id)
  if (ad.prazo_dias_acrescido && obra.data_fim_contratual) {
    await alterar('obras', obra, { data_fim_contratual: somarDias(obra.data_fim_contratual, ad.prazo_dias_acrescido), prazo_dias: (obra.prazo_dias ?? 0) + ad.prazo_dias_acrescido })
  }
  await inserir('versoes_planilha', { id: novoId(), obra_id: ad.obra_id, aditivo_id: ad.id, dados: { itens: [...ajust.entries()] }, created_at: agora() })
  return ok(ad)
})

export const cancelarAditivo = seguro(async function cancelarAditivo(ctx, aditivoId) {
  await garantir()
  const ad = porId(T.aditivos, aditivoId)
  if (!ad || !editaObra(ctx, ad.obra_id)) return falha(SEM_ACESSO)
  if (ad.situacao !== 'Em elaboração') return falha('Aditivo assinado não pode ser cancelado.')
  await alterar('aditivos', ad, { situacao: 'Cancelado' })
  return ok(true)
})

// ── Referencial contratual ───────────────────────────────────────────────

export const obterReferencial = seguro(async function obterReferencial(ctx, obraId) {
  await garantir()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  const obra = porId(T.obras, obraId)
  const itens = itensAjustados(obraId)
  const etapas = montarArvore(itens).filter((i) => i.tipo === 'Etapa' && !i.pai_id)
  const linhas = T.referencial_contratual.filter((r) => r.obra_id === obraId)
  const meses = mesesEntre(obra.data_inicio || linhas.map((l) => l.mes).sort()[0], obra.data_fim_contratual || linhas.map((l) => l.mes).sort().at(-1))
  const valorEtapa = new Map(etapas.map((e) => [e.id, 0]))
  const porIdItem = new Map(itens.map((i) => [i.id, i]))
  for (const i of itens.filter((x) => x.tipo === 'Item')) {
    let raiz = i; while (raiz.pai_id) raiz = porIdItem.get(raiz.pai_id)
    valorEtapa.set(raiz.id, (valorEtapa.get(raiz.id) ?? 0) + i.quantidade_ajustada * Number(i.preco_unitario || 0))
  }
  // Sem R$: o peso das etapas vira só proporção (soma 1), que é o que o gráfico precisa.
  if (!podeVerValores(role(ctx))) {
    const total = [...valorEtapa.values()].reduce((a, b) => a + b, 0) || 1
    for (const [k, v] of valorEtapa) valorEtapa.set(k, v / total)
  }
  return ok({ etapas, meses, linhas, valorEtapa })
})

export const salvarReferencial = seguro(async function salvarReferencial(ctx, obraId, linhas) {
  await garantir()
  if (!editaObra(ctx, obraId)) return falha(SEM_ACESSO)
  await apagar('referencial_contratual', (r) => r.obra_id === obraId)
  for (const l of linhas.filter((x) => Number(x.percentual) > 0)) {
    await inserir('referencial_contratual', { id: novoId(), obra_id: obraId, planilha_item_id: l.planilha_item_id, mes: l.mes, percentual: Number(l.percentual), aditivo_id: null })
  }
  return ok(true)
})

// ── Arquivos ─────────────────────────────────────────────────────────────

export const listarArquivos = seguro(async function listarArquivos(ctx, obraId) {
  await garantir()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  return ok(T.arquivos.filter((a) => a.obra_id === obraId).sort((a, b) => b.created_at.localeCompare(a.created_at)))
})

export const enviarArquivo = seguro(async function enviarArquivo(ctx, obraId, pasta, arquivo) {
  await garantir()
  if (!podeVer(ctx, obraId) || !pode(ctx, 'enviarArquivo')) return falha(SEM_ACESSO)
  await inserir('arquivos', { id: novoId(), obra_id: obraId, pasta, nome: arquivo.name, tamanho: arquivo.size, created_at: agora() })
  return ok(true)
})

// ── Compras: solicitações ────────────────────────────────────────────────

function linhaSolicitacao(s) {
  const itens = T.solicitacao_itens.filter((i) => i.solicitacao_id === s.id)
  return {
    ...s, obra: obraCurta(s.obra_id), solicitante: nomePessoa(s.solicitante_id), itens: itens.length,
    fora_do_orcado: itens.some((i) => !i.orcado || Number(i.saldo_no_pedido) < 0),
    empresa_id: porId(T.obras, s.obra_id)?.empresa_id,
  }
}

export const listarSolicitacoes = seguro(async function listarSolicitacoes(ctx, { obraId, situacao } = {}) {
  await garantir()
  const ids = idsNoEscopo(ctx)
  let l = T.solicitacoes.filter((s) => ids.has(s.obra_id))
  if (obraId) l = l.filter((s) => s.obra_id === obraId)
  if (situacao) l = l.filter((s) => s.situacao === situacao)
  return ok(l.sort((a, b) => b.numero - a.numero).map(linhaSolicitacao))
})

/** Saldo de cada linha (por item e na obra inteira) como a tela mostra. */
/**
 * Preço para dar valor a uma linha de solicitação: o orçado do próprio item;
 * senão o orçado do insumo em outro item da obra; senão o último preço pago.
 */
function precoDeReferencia(obraId, insumoId, planilhaItemId) {
  const orc = T.planilha_item_insumos.filter((p) => p.obra_id === obraId && p.insumo_id === insumoId)
  const doItem = orc.find((p) => p.planilha_item_id === planilhaItemId)?.preco_unitario_orcado
  const daObra = orc.find((p) => p.preco_unitario_orcado)?.preco_unitario_orcado
  return Number(doItem ?? daObra ?? ultimoPago(T.ordem_compra_itens, T.ordens_compra, insumoId)?.preco_unitario ?? 0)
}

function saldoDaLinha(obraId, insumoId, planilhaItemId, excluirSolicitacaoId) {
  const orcadoItem = T.planilha_item_insumos.filter((p) => p.obra_id === obraId && p.insumo_id === insumoId && p.planilha_item_id === planilhaItemId).reduce((s, p) => s + Number(p.quantidade_orcada), 0)
  const orcadoObra = T.planilha_item_insumos.filter((p) => p.obra_id === obraId && p.insumo_id === insumoId).reduce((s, p) => s + Number(p.quantidade_orcada), 0)
  return {
    orcado: orcadoItem,
    jaPedido: jaPedido(T.solicitacao_itens, T.solicitacoes, { obraId, insumoId, planilhaItemId, excluirSolicitacaoId }),
    orcadoObra,
    jaPedidoObra: jaPedido(T.solicitacao_itens, T.solicitacoes, { obraId, insumoId, excluirSolicitacaoId }),
  }
}

export const obterSolicitacao = seguro(async function obterSolicitacao(ctx, id) {
  await garantir()
  const s = porId(T.solicitacoes, id)
  if (!s || !podeVer(ctx, s.obra_id)) return falha(SEM_ACESSO)
  const itens = T.solicitacao_itens.filter((i) => i.solicitacao_id === id).map((i) => {
    const ins = insumoDe(i.insumo_id)
    const sd = i.orcado ? saldoDaLinha(s.obra_id, i.insumo_id, i.planilha_item_id, id) : null
    return { ...i, descricao: ins?.descricao, unidade: siglaUnidade(ins?.unidade_id), item_numero: porId(T.planilha_itens, i.planilha_item_id)?.numero ?? '—', ...(sd ?? {}), saldo: sd ? saldoInsumo({ orcado: sd.orcado, jaPedido: sd.jaPedido, estePedido: i.quantidade }) : null }
  })
  const verR = podeVerValores(role(ctx))
  const aprov = T.aprovacoes.filter((a) => a.documento_id === id).map((a) => ({ ...a, valor: verR ? a.valor : undefined, aprovador: nomePessoa(a.aprovador_id) }))
  return ok({ ...linhaSolicitacao(s), lista: itens, aprovacoes: aprov })
})

/** Itens e etapas da planilha para escolher na Nova solicitação. */
export const itensParaSolicitar = seguro(async function itensParaSolicitar(ctx, obraId) {
  await garantir()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  return ok(montarArvore(T.planilha_itens.filter((i) => i.obra_id === obraId)).map((i) => ({ id: i.id, numero: i.numero, descricao: i.descricao, tipo: i.tipo, pai_id: i.pai_id, tem_composicao: T.planilha_item_insumos.some((p) => p.planilha_item_id === i.id) })))
})

/** Insumos da composição dos itens escolhidos (uma etapa traz os itens dela), com orçado e já pedido. */
export const insumosParaSolicitar = seguro(async function insumosParaSolicitar(ctx, obraId, itemIds, { excluirSolicitacaoId } = {}) {
  await garantir()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  const todos = T.planilha_itens.filter((i) => i.obra_id === obraId)
  const expandir = (id) => { const f = todos.filter((x) => x.pai_id === id); return f.length ? f.flatMap((x) => expandir(x.id)) : [id] }
  const ids = [...new Set(itemIds.flatMap(expandir))]
  const linhas = T.planilha_item_insumos.filter((p) => ids.includes(p.planilha_item_id)).map((p) => {
    const ins = insumoDe(p.insumo_id)
    const it = porId(T.planilha_itens, p.planilha_item_id)
    return { chave: `${p.planilha_item_id}|${p.insumo_id}`, planilha_item_id: p.planilha_item_id, item_numero: it.numero, insumo_id: p.insumo_id, descricao: ins?.descricao, tipo: ins?.tipo, unidade: siglaUnidade(ins?.unidade_id), naoOrcado: false, ...saldoDaLinha(obraId, p.insumo_id, p.planilha_item_id, excluirSolicitacaoId) }
  })
  return ok(linhas)
})

/** Linha de insumo não orçado (sem saldo). */
export const linhaNaoOrcada = seguro(async function linhaNaoOrcada(ctx, obraId, insumoId) {
  await garantir()
  const ins = insumoDe(insumoId)
  if (!ins) return falha('Insumo não encontrado.')
  return ok({ chave: `avulso|${insumoId}`, planilha_item_id: null, item_numero: '—', insumo_id: insumoId, descricao: ins.descricao, tipo: ins.tipo, unidade: siglaUnidade(ins.unidade_id), naoOrcado: true, orcado: 0, jaPedido: 0, ...saldoDaLinha(obraId, insumoId, null) })
})

/**
 * Salva a solicitação. `enviar` = true decide a situação pela regra
 * (Aberta ou Em aprovação, com as aprovações criadas); senão fica Rascunho.
 * linhas: [{ planilha_item_id, insumo_id, naoOrcado, orcado, jaPedido, estePedido }].
 */
export const salvarSolicitacao = seguro(async function salvarSolicitacao(ctx, { id, obra_id, descricao, data_necessidade, linhas, enviar, origem = 'Tela' }) {
  await garantir()
  if (!pode(ctx, 'solicitarCompra')) return falha(SEM_ACESSO)
  if (!obra_id) return falha('Escolha a obra.')
  if (!podeVer(ctx, obra_id)) return falha(SEM_ACESSO)
  if (role(ctx) === 'Engenheiro' && !membroDaObra(ctx, obra_id)) return falha(SEM_ACESSO)
  if (!data_necessidade) return falha('Informe a data de necessidade.')
  // Orçado e já pedido vêm da base, nunca da tela (uma tela velha deixaria passar sem aprovação).
  const comQtd = linhas.filter((l) => Number(l.estePedido) > 0).map((l) => {
    const orcadoNoItem = T.planilha_item_insumos.some((p) => p.obra_id === obra_id && p.insumo_id === l.insumo_id && p.planilha_item_id === l.planilha_item_id)
    const naoOrcado = Boolean(l.naoOrcado) || !orcadoNoItem
    const sd = naoOrcado ? { orcado: 0, jaPedido: 0 } : saldoDaLinha(obra_id, l.insumo_id, l.planilha_item_id, id)
    return { planilha_item_id: naoOrcado ? null : l.planilha_item_id, insumo_id: l.insumo_id, naoOrcado, orcado: sd.orcado, jaPedido: sd.jaPedido, estePedido: Number(l.estePedido) }
  })
  if (!comQtd.length) return falha('Marque pelo menos um insumo com quantidade.')
  const analise = analisarSolicitacao(comQtd)
  const situacao = enviar ? analise.situacaoAoEnviar : 'Rascunho'
  const empresaId = porId(T.obras, obra_id).empresa_id
  let s = id ? porId(T.solicitacoes, id) : null
  if (s && s.situacao !== 'Rascunho') return falha('Só rascunho pode ser alterado.')
  const campos = { descricao: descricao || null, data_necessidade, situacao, updated_at: agora() }
  if (!s) {
    s = { id: novoId(), obra_id, numero: proximoNumero(T.solicitacoes, empresaId), solicitante_id: ctx.profile.id, origem, created_at: agora(), ...campos }
    await inserir('solicitacoes', s)
  } else {
    await apagar('solicitacao_itens', (i) => i.solicitacao_id === s.id)
    await alterar('solicitacoes', s, campos)
  }
  for (const l of comQtd) {
    await inserir('solicitacao_itens', { id: novoId(), solicitacao_id: s.id, obra_id, planilha_item_id: l.planilha_item_id, insumo_id: l.insumo_id, quantidade: Number(l.estePedido), orcado: !l.naoOrcado, saldo_no_pedido: l.naoOrcado ? 0 : saldoInsumo(l), observacao: null, situacao: 'Pendente' })
  }
  if (situacao === 'Em aprovação') {
    const valor = r2(comQtd.reduce((t, l) => t + l.estePedido * precoDeReferencia(obra_id, l.insumo_id, l.planilha_item_id), 0))
    await criarAprovacoes({ empresa_id: empresaId, obra_id, tipo_documento: 'Solicitação fora do orçado', documento_id: s.id, valor, motivo: analise.acimaDoOrcado ? 'Acima do orçado' : 'Insumo não orçado', criador_id: s.solicitante_id })
  }
  return ok(linhaSolicitacao(s))
})

export const cancelarSolicitacao = seguro(async function cancelarSolicitacao(ctx, id) {
  await garantir()
  const s = porId(T.solicitacoes, id)
  if (!s || !podeVer(ctx, s.obra_id)) return falha(SEM_ACESSO)
  if (s.solicitante_id !== ctx.profile.id && !pode(ctx, 'comprar')) return falha('Só quem pediu, o Comprador ou a Diretoria cancelam a solicitação.')
  if (!SOLICITACAO_CANCELAVEL.includes(s.situacao)) return falha('Esta solicitação já está em compra.')
  await alterar('solicitacoes', s, { situacao: 'Cancelada' })
  for (const a of T.aprovacoes.filter((x) => x.documento_id === id && x.situacao === 'Pendente')) await alterar('aprovacoes', a, { situacao: 'Reprovado', justificativa: 'Solicitação cancelada.', respondido_em: agora() })
  return ok(true)
})

/** Apagar de verdade: só Diretoria, só rascunho. */
export const excluirRascunho = seguro(async function excluirRascunho(ctx, id) {
  await garantir()
  const s = porId(T.solicitacoes, id)
  if (!s || !pode(ctx, 'excluirRascunho')) return falha(SEM_ACESSO)
  if (s.situacao !== 'Rascunho') return falha('Só rascunho pode ser excluído.')
  await apagar('solicitacao_itens', (i) => i.solicitacao_id === id)
  await apagar('solicitacoes', (x) => x.id === id)
  return ok(true)
})

// ── Compras: cotações e mapa ─────────────────────────────────────────────

export const listarCotacoes = seguro(async function listarCotacoes(ctx) {
  await garantir()
  if (!pode(ctx, 'verCotacoes')) return falha(SEM_ACESSO)
  const ids = idsNoEscopo(ctx)
  return ok(T.cotacoes.filter((c) => ids.has(c.obra_id)).sort((a, b) => b.numero - a.numero).map((c) => ({
    ...c, obra: obraCurta(c.obra_id),
    itens: T.cotacao_itens.filter((i) => i.cotacao_id === c.id).length,
    fornecedores: T.cotacao_fornecedores.filter((f) => f.cotacao_id === c.id).length,
  })))
})

/** Cria uma cotação a partir de solicitações abertas da mesma obra. */
export const criarCotacao = seguro(async function criarCotacao(ctx, solicitacaoIds) {
  await garantir()
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  const sols = solicitacaoIds.map((id) => porId(T.solicitacoes, id)).filter(Boolean)
  if (!sols.length) return falha('Selecione solicitações.')
  if (sols.some((s) => s.situacao !== 'Aberta')) return falha('Só solicitações Abertas podem ser cotadas.')
  if (new Set(sols.map((s) => s.obra_id)).size > 1) return falha('Selecione solicitações da mesma obra.')
  const obra = porId(T.obras, sols[0].obra_id)
  const c = { id: novoId(), empresa_id: obra.empresa_id, obra_id: obra.id, numero: proximoNumero(T.cotacoes, obra.empresa_id), descricao: sols.map((s) => s.descricao).filter(Boolean).join('; '), data_limite: somarDias(hoje(), 3), situacao: 'Nova', comprador_id: ctx.profile.id, created_at: agora() }
  await inserir('cotacoes', c)
  for (const s of sols) {
    await alterar('solicitacoes', s, { situacao: 'Em cotação' })
    for (const i of T.solicitacao_itens.filter((x) => x.solicitacao_id === s.id && x.situacao === 'Pendente')) {
      await alterar('solicitacao_itens', i, { situacao: 'Em cotação' })
      await inserir('cotacao_itens', { id: novoId(), cotacao_id: c.id, solicitacao_item_id: i.id, quantidade: i.quantidade })
    }
  }
  return ok(c)
})

export const obterMapa = seguro(async function obterMapa(ctx, cotacaoId) {
  await garantir()
  const c = porId(T.cotacoes, cotacaoId)
  if (!c || !podeVer(ctx, c.obra_id) || !pode(ctx, 'verCotacoes')) return falha(SEM_ACESSO)
  const obra = porId(T.obras, c.obra_id)
  const forn = T.cotacao_fornecedores.filter((f) => f.cotacao_id === c.id).map((f) => ({ ...f, nome: nomeFornecedor(f.fornecedor_id) }))
  const linhas = T.cotacao_itens.filter((i) => i.cotacao_id === c.id).map((ci) => {
    const si = porId(T.solicitacao_itens, ci.solicitacao_item_id)
    const ins = insumoDe(si.insumo_id)
    const orc = T.planilha_item_insumos.find((p) => p.obra_id === c.obra_id && p.insumo_id === si.insumo_id && (!si.planilha_item_id || p.planilha_item_id === si.planilha_item_id))
    const ult = ultimoPago(T.ordem_compra_itens, T.ordens_compra, si.insumo_id)
    const base = T.bases_referencia.find((b) => b.vigente && b.regime === obra.regime_desoneracao && T.base_insumo_precos.some((p) => p.base_id === b.id && p.insumo_id === si.insumo_id))
    const oficial = base ? { preco: T.base_insumo_precos.find((p) => p.base_id === base.id && p.insumo_id === si.insumo_id).preco, fonte: `${base.fonte} ${base.data_base.slice(5, 7)}/${base.data_base.slice(2, 4)}` } : null
    const precos = forn.map((f) => T.cotacao_precos.find((p) => p.cotacao_fornecedor_id === f.id && p.cotacao_item_id === ci.id) ?? null)
    return {
      cotacao_item_id: ci.id, insumo_id: si.insumo_id, planilha_item_id: si.planilha_item_id, solicitacao_item_id: si.id,
      descricao: ins?.descricao, unidade: siglaUnidade(ins?.unidade_id), quantidade: ci.quantidade,
      orcado: orc?.preco_unitario_orcado ?? null,
      ultimo: ult ? { ...ult, fornecedor: nomeFornecedor(ult.fornecedor_id) } : null,
      oficial, precos,
    }
  })
  const sols = [...new Set(T.cotacao_itens.filter((i) => i.cotacao_id === c.id).map((i) => porId(T.solicitacao_itens, i.solicitacao_item_id)?.solicitacao_id))]
    .map((id) => porId(T.solicitacoes, id)?.numero)
  return ok({ cotacao: { ...c, obra: obraCurta(c.obra_id) }, fornecedores: forn, linhas, solicitacoes: sols, editavel: pode(ctx, 'comprar') && cotacaoAberta(c.id) })
})

export const adicionarFornecedorCotacao = seguro(async function adicionarFornecedorCotacao(ctx, cotacaoId, fornecedorId) {
  await garantir()
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  if (!cotacaoAberta(cotacaoId)) return falha('Esta cotação já virou pedido.')
  if (T.cotacao_fornecedores.some((f) => f.cotacao_id === cotacaoId && f.fornecedor_id === fornecedorId)) return falha('Este fornecedor já está na cotação.')
  await inserir('cotacao_fornecedores', { id: novoId(), cotacao_id: cotacaoId, fornecedor_id: fornecedorId, condicao_pagamento: null, prazo_entrega_dias: null, frete: 0, situacao: 'Aguardando' })
  const c = porId(T.cotacoes, cotacaoId); if (c.situacao === 'Nova') await alterar('cotacoes', c, { situacao: 'Enviada' })
  return ok(true)
})

/** Grava um preço digitado no mapa (vazio = não cotou). */
const COTACAO_FECHADA = ['Pedido gerado', 'Cancelada']
const cotacaoAberta = (cotacaoId) => { const c = porId(T.cotacoes, cotacaoId); return Boolean(c) && !COTACAO_FECHADA.includes(c.situacao) }

export const salvarPrecoCotacao = seguro(async function salvarPrecoCotacao(ctx, cotacaoFornecedorId, cotacaoItemId, preco) {
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  if (!cotacaoAberta(porId(T.cotacao_fornecedores, cotacaoFornecedorId)?.cotacao_id)) return falha('Esta cotação já virou pedido.')
  const v = preco === '' || preco === null ? null : Number(String(preco).replace(',', '.'))
  if (v !== null && (Number.isNaN(v) || v < 0)) return falha('Preço inválido.')
  let p = T.cotacao_precos.find((x) => x.cotacao_fornecedor_id === cotacaoFornecedorId && x.cotacao_item_id === cotacaoItemId)
  if (!p) { p = { id: novoId(), cotacao_fornecedor_id: cotacaoFornecedorId, cotacao_item_id: cotacaoItemId, preco_unitario: v, selecionado: false }; await inserir('cotacao_precos', p) }
  else await alterar('cotacao_precos', p, v === null ? { preco_unitario: null, selecionado: false } : { preco_unitario: v })
  const cf = porId(T.cotacao_fornecedores, cotacaoFornecedorId)
  if (v !== null && cf.situacao !== 'Respondida') await alterar('cotacao_fornecedores', cf, { situacao: 'Respondida' })
  const c = porId(T.cotacoes, cf.cotacao_id)
  const todos = T.cotacao_fornecedores.filter((f) => f.cotacao_id === c.id)
  const nova = todos.every((f) => f.situacao !== 'Aguardando') ? 'Respondida' : 'Respondida parcialmente'
  if (c.situacao !== nova) await alterar('cotacoes', c, { situacao: nova })
  return ok(p)
})

export const salvarCondicoesFornecedor = seguro(async function salvarCondicoesFornecedor(ctx, cotacaoFornecedorId, campos) {
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  const cf = porId(T.cotacao_fornecedores, cotacaoFornecedorId)
  if (!cotacaoAberta(cf?.cotacao_id)) return falha('Esta cotação já virou pedido.')
  const { condicao_pagamento, prazo_entrega_dias, frete } = campos
  await alterar('cotacao_fornecedores', cf, Object.fromEntries(Object.entries({ condicao_pagamento, prazo_entrega_dias, frete }).filter(([, v]) => v !== undefined)))
  return ok(true)
})

/** Marca qual fornecedor leva cada linha. `escolhas`: Map cotacao_item_id → cotacao_fornecedor_id. */
export const salvarEscolhasMapa = seguro(async function salvarEscolhasMapa(ctx, cotacaoId, escolhas) {
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  if (!cotacaoAberta(cotacaoId)) return falha('Esta cotação já virou pedido.')
  const itens = new Set(T.cotacao_itens.filter((i) => i.cotacao_id === cotacaoId).map((i) => i.id))
  for (const p of T.cotacao_precos.filter((x) => itens.has(x.cotacao_item_id))) {
    const sel = escolhas.get(p.cotacao_item_id) === p.cotacao_fornecedor_id
    if (sel !== p.selecionado) await alterar('cotacao_precos', p, { selecionado: sel })
  }
  return ok(true)
})

/** Gera uma OC por fornecedor com os itens marcados; todas nascem "Em aprovação". */
export const gerarOrdensDaCotacao = seguro(async function gerarOrdensDaCotacao(ctx, cotacaoId) {
  await garantir()
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  const c = porId(T.cotacoes, cotacaoId)
  if (!c || !podeVer(ctx, c.obra_id)) return falha(SEM_ACESSO)
  if (!cotacaoAberta(cotacaoId)) return falha('Esta cotação já virou pedido.')
  const itens = T.cotacao_itens.filter((i) => i.cotacao_id === cotacaoId)
  // Linha que já virou OC (e a OC não foi reprovada nem cancelada) não entra de novo.
  const pendentes = itens.filter((ci) => porId(T.solicitacao_itens, ci.solicitacao_item_id)?.situacao === 'Em cotação')
  const selecoes = []
  for (const ci of pendentes) {
    const p = T.cotacao_precos.find((x) => x.cotacao_item_id === ci.id && x.selecionado && x.preco_unitario !== null)
    if (!p) continue
    const si = porId(T.solicitacao_itens, ci.solicitacao_item_id)
    selecoes.push({ fornecedor_id: porId(T.cotacao_fornecedores, p.cotacao_fornecedor_id).fornecedor_id, cf: p.cotacao_fornecedor_id, insumo_id: si.insumo_id, planilha_item_id: si.planilha_item_id, solicitacao_item_id: si.id, quantidade: ci.quantidade, preco_unitario: p.preco_unitario })
  }
  if (!selecoes.length) return falha(pendentes.length ? 'Marque o fornecedor de pelo menos uma linha (ou use Compra ideal).' : 'Todas as linhas desta cotação já viraram ordem de compra.')
  const geradas = []
  for (const g of agruparOrdensPorFornecedor(selecoes)) {
    const cf = porId(T.cotacao_fornecedores, g.itens[0].cf)
    const total = r2(g.valor_total + Number(cf.frete || 0))
    const oc = { id: novoId(), empresa_id: c.empresa_id, obra_id: c.obra_id, numero: proximoNumero(T.ordens_compra, c.empresa_id), fornecedor_id: g.fornecedor_id, cotacao_id: c.id, valor_total: total, frete: cf.frete || 0, condicao_pagamento: cf.condicao_pagamento, data_entrega_prevista: cf.prazo_entrega_dias ? somarDias(hoje(), cf.prazo_entrega_dias) : null, situacao: 'Em aprovação', created_by: ctx.profile.id, created_at: agora() }
    await inserir('ordens_compra', oc)
    for (const i of g.itens) {
      await inserir('ordem_compra_itens', { id: novoId(), ordem_compra_id: oc.id, obra_id: c.obra_id, solicitacao_item_id: i.solicitacao_item_id, planilha_item_id: i.planilha_item_id, insumo_id: i.insumo_id, quantidade: i.quantidade, preco_unitario: i.preco_unitario, quantidade_recebida: 0 })
      await alterar('solicitacao_itens', porId(T.solicitacao_itens, i.solicitacao_item_id), { situacao: 'Comprado' })
    }
    await criarAprovacoes({ empresa_id: c.empresa_id, obra_id: c.obra_id, tipo_documento: 'Ordem de compra', documento_id: oc.id, valor: total, motivo: 'Alçada', criador_id: ctx.profile.id })
    geradas.push(oc)
  }
  await alterar('cotacoes', c, { situacao: situacaoDaCotacao(c.id) })
  for (const sid of new Set(itens.map((i) => porId(T.solicitacao_itens, i.solicitacao_item_id).solicitacao_id))) {
    const s = porId(T.solicitacoes, sid)
    if (T.solicitacao_itens.filter((i) => i.solicitacao_id === sid).every((i) => ['Comprado', 'Rejeitado'].includes(i.situacao))) await alterar('solicitacoes', s, { situacao: 'Pedido emitido' })
  }
  return ok(geradas)
})

// ── Compras: ordens ──────────────────────────────────────────────────────

export const listarOrdens = seguro(async function listarOrdens(ctx, { situacao, obraId } = {}) {
  await garantir()
  if (!pode(ctx, 'verOrdens')) return falha(SEM_ACESSO)
  const ids = idsNoEscopo(ctx)
  let l = T.ordens_compra.filter((o) => ids.has(o.obra_id))
  if (situacao) l = l.filter((o) => o.situacao === situacao)
  if (obraId) l = l.filter((o) => o.obra_id === obraId)
  return ok(l.sort((a, b) => b.numero - a.numero).map((o) => ({ ...o, obra: obraCurta(o.obra_id), fornecedor: nomeFornecedor(o.fornecedor_id) })))
})

export const obterOrdem = seguro(async function obterOrdem(ctx, id) {
  await garantir()
  const o = porId(T.ordens_compra, id)
  if (!o || !podeVer(ctx, o.obra_id) || !pode(ctx, 'verOrdens')) return falha(SEM_ACESSO)
  return ok({
    ...o, obra: obraCurta(o.obra_id), fornecedor: nomeFornecedor(o.fornecedor_id), criador: nomePessoa(o.created_by),
    itens: T.ordem_compra_itens.filter((i) => i.ordem_compra_id === id).map((i) => { const ins = insumoDe(i.insumo_id); return { ...i, descricao: ins?.descricao, unidade: siglaUnidade(ins?.unidade_id), item_numero: porId(T.planilha_itens, i.planilha_item_id)?.numero ?? '—' } }),
    aprovacoes: T.aprovacoes.filter((a) => a.documento_id === id).sort((a, b) => a.nivel - b.nivel).map((a) => ({ ...a, aprovador: nomePessoa(a.aprovador_id) })),
    recebimentos: T.recebimentos.filter((r) => r.ordem_compra_id === id).map((r) => ({ ...r, recebedor: nomePessoa(r.recebido_por) })),
  })
})

/** Recebimento total ou parcial. quantidades: { ordem_compra_item_id: qtd }. */
export const registrarRecebimento = seguro(async function registrarRecebimento(ctx, ordemId, quantidades, { notaFiscalId = null, data = hoje() } = {}) {
  await garantir()
  const o = porId(T.ordens_compra, ordemId)
  if (!o) return falha('Ordem não encontrada.')
  const autorizado = pode(ctx, 'receberMaterial') && (role(ctx) !== 'Engenheiro' || membroDaObra(ctx, o.obra_id))
  if (!autorizado) return falha(SEM_ACESSO)
  if (!OC_RECEBIVEL.includes(o.situacao)) return falha('Só ordem aprovada pode ser recebida.')
  const itens = T.ordem_compra_itens.filter((i) => i.ordem_compra_id === ordemId)
  const lanc = []
  for (const i of itens) {
    const q = Number(quantidades[i.id] || 0)
    if (q < 0) return falha('Quantidade inválida.')
    if (i.quantidade_recebida + q > i.quantidade + 1e-9) return falha('A quantidade recebida passa do pedido.')
    if (q > 0) lanc.push({ ordem_compra_item_id: i.id, quantidade: q })
  }
  if (!lanc.length) return falha('Informe a quantidade recebida.')
  await inserir('recebimentos', { id: novoId(), ordem_compra_id: ordemId, nota_fiscal_id: notaFiscalId, data, recebido_por: ctx.profile.id, itens: lanc })
  for (const l of lanc) {
    const oi = porId(T.ordem_compra_itens, l.ordem_compra_item_id)
    await alterar('ordem_compra_itens', oi, { quantidade_recebida: Number(oi.quantidade_recebida) + l.quantidade })
  }
  const nova = situacaoAposRecebimento(itens) ?? o.situacao
  if (nova !== o.situacao) await alterar('ordens_compra', o, { situacao: nova })
  if (o.situacao === 'Recebida') {
    for (const sid of new Set(itens.map((i) => porId(T.solicitacao_itens, i.solicitacao_item_id)?.solicitacao_id).filter(Boolean))) {
      const s = porId(T.solicitacoes, sid)
      if (s) await alterar('solicitacoes', s, { situacao: 'Recebida' })
    }
  }
  return ok(o)
})

/** Pela tela só se envia ou cancela; Aprovada e Não aprovada vêm da aprovação, Recebida do recebimento. */
export const mudarSituacaoOrdem = seguro(async function mudarSituacaoOrdem(ctx, ordemId, situacao) {
  await garantir()
  const o = porId(T.ordens_compra, ordemId)
  if (!o || !pode(ctx, 'comprar') || !podeVer(ctx, o.obra_id)) return falha(SEM_ACESSO)
  if (situacao === 'Enviada') {
    if (o.situacao !== 'Aprovada') return falha('Só ordem aprovada pode ser enviada ao fornecedor.')
  } else if (situacao === 'Cancelada') {
    if (!['Em aprovação', 'Aprovada', 'Enviada'].includes(o.situacao)) return falha('Ordem com recebimento, já cancelada ou não aprovada não pode ser cancelada.')
  } else return falha('Esta mudança de situação não é feita por aqui.')
  await alterar('ordens_compra', o, { situacao })
  if (situacao === 'Cancelada') {
    for (const a of T.aprovacoes.filter((x) => x.documento_id === ordemId && x.situacao === 'Pendente')) await alterar('aprovacoes', a, { situacao: 'Reprovado', justificativa: 'Ordem cancelada.', respondido_em: agora() })
    await devolverItensDaOrdem(o)
  }
  return ok(o)
})

/** OC reprovada ou cancelada: as linhas da solicitação voltam a ser cotáveis. */
async function devolverItensDaOrdem(o) {
  for (const oi of T.ordem_compra_itens.filter((i) => i.ordem_compra_id === o.id)) {
    const si = porId(T.solicitacao_itens, oi.solicitacao_item_id)
    if (si?.situacao !== 'Comprado') continue
    await alterar('solicitacao_itens', si, { situacao: 'Em cotação' })
    const s = porId(T.solicitacoes, si.solicitacao_id)
    if (s && s.situacao === 'Pedido emitido') await alterar('solicitacoes', s, { situacao: 'Em cotação' })
  }
  const c = o.cotacao_id && porId(T.cotacoes, o.cotacao_id)
  if (c) await alterar('cotacoes', c, { situacao: situacaoDaCotacao(o.cotacao_id) })
}

/** Pedido gerado quando toda linha virou OC viva; parcial quando só parte; senão volta a Respondida. */
function situacaoDaCotacao(cotacaoId) {
  const sits = T.cotacao_itens.filter((i) => i.cotacao_id === cotacaoId).map((i) => porId(T.solicitacao_itens, i.solicitacao_item_id)?.situacao)
  const compradas = sits.filter((x) => x === 'Comprado').length
  if (compradas === 0) return 'Respondida'
  return sits.every((x) => x === 'Comprado' || x === 'Rejeitado') ? 'Pedido gerado' : 'Pedido parcial'
}

// ── Contratos de empreiteiro ─────────────────────────────────────────────

export const listarContratos = seguro(async function listarContratos(ctx, { obraId } = {}) {
  await garantir()
  if (!pode(ctx, 'verOrdens')) return falha(SEM_ACESSO)
  const ids = idsNoEscopo(ctx)
  let l = T.contratos.filter((c) => ids.has(c.obra_id))
  if (obraId) l = l.filter((c) => c.obra_id === obraId)
  return ok(l.sort((a, b) => b.numero - a.numero).map((c) => {
    const medido = T.medicoes_contrato.filter((m) => m.contrato_id === c.id && m.situacao !== 'Em elaboração').reduce((s, m) => s + Number(m.valor), 0)
    return { ...c, obra: obraCurta(c.obra_id), fornecedor: nomeFornecedor(c.fornecedor_id), medido_pct: c.valor_total ? (medido / c.valor_total) * 100 : 0 }
  }))
})

export const obterContrato = seguro(async function obterContrato(ctx, id) {
  await garantir()
  const c = porId(T.contratos, id)
  if (!c || !podeVer(ctx, c.obra_id) || !pode(ctx, 'verOrdens')) return falha(SEM_ACESSO)
  const itens = T.contrato_itens.filter((i) => i.contrato_id === id).map((i) => { const it = porId(T.planilha_itens, i.planilha_item_id); return { ...i, numero: it?.numero, descricao: it?.descricao, unidade: siglaUnidade(it?.unidade_id), valor: r2(i.quantidade * i.preco_unitario) } })
  const meds = T.medicoes_contrato.filter((m) => m.contrato_id === id).sort((a, b) => a.numero - b.numero).map((m) => ({ ...m, itens: T.medicao_contrato_itens.filter((x) => x.medicao_contrato_id === m.id) }))
  return ok({ ...c, obra: obraCurta(c.obra_id), fornecedor: nomeFornecedor(c.fornecedor_id), itens, medicoes: meds, aprovacoes: T.aprovacoes.filter((a) => a.documento_id === id).map((a) => ({ ...a, aprovador: nomePessoa(a.aprovador_id) })) })
})

export const salvarContrato = seguro(async function salvarContrato(ctx, { obra_id, fornecedor_id, objeto, retencao_percentual, data_inicio, data_fim, itens }) {
  await garantir()
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  if (!obra_id) return falha('Escolha a obra.')
  if (!podeVer(ctx, obra_id)) return falha(SEM_ACESSO)
  if (!fornecedor_id) return falha('Escolha o empreiteiro.')
  if (!objeto?.trim()) return falha('Descreva o objeto do contrato.')
  const validos = (itens ?? []).filter((i) => i.planilha_item_id && Number(i.quantidade) > 0 && Number(i.preco_unitario) > 0)
  if (!validos.length) return falha('Inclua pelo menos um item da planilha com quantidade e preço.')
  const obra = porId(T.obras, obra_id)
  const valor = r2(validos.reduce((s, i) => s + Number(i.quantidade) * Number(i.preco_unitario), 0))
  const c = { id: novoId(), empresa_id: obra.empresa_id, obra_id, numero: proximoNumero(T.contratos, obra.empresa_id), fornecedor_id, objeto: objeto.trim(), valor_total: valor, retencao_percentual: Number(retencao_percentual) || null, data_inicio: data_inicio || null, data_fim: data_fim || null, situacao: 'Em aprovação', arquivo_path: null, created_by: ctx.profile.id, created_at: agora() }
  await inserir('contratos', c)
  for (const i of validos) await inserir('contrato_itens', { id: novoId(), contrato_id: c.id, obra_id, planilha_item_id: i.planilha_item_id, quantidade: Number(i.quantidade), preco_unitario: Number(i.preco_unitario) })
  await criarAprovacoes({ empresa_id: obra.empresa_id, obra_id, tipo_documento: 'Contrato', documento_id: c.id, valor, motivo: 'Alçada', criador_id: ctx.profile.id })
  return ok(c)
})

/** Medição de empreiteiro: Aprovada gera o documento a pagar. */
export const salvarMedicaoContrato = seguro(async function salvarMedicaoContrato(ctx, contratoId, { periodo_inicio, periodo_fim, quantidades }) {
  await garantir()
  const c = porId(T.contratos, contratoId)
  if (!c || !editaObra(ctx, c.obra_id)) return falha(SEM_ACESSO)
  if (c.situacao !== 'Ativo') return falha('Só contrato ativo pode ser medido.')
  const itens = T.contrato_itens.filter((i) => i.contrato_id === contratoId)
  const linhas = itens.map((i) => ({ i, q: Number(quantidades[i.id] || 0) })).filter((x) => x.q > 0)
  if (!linhas.length) return falha('Informe a quantidade medida.')
  for (const { i, q } of linhas) {
    const ja = T.medicao_contrato_itens.filter((x) => x.contrato_item_id === i.id).reduce((s, x) => s + Number(x.quantidade_medida), 0)
    if (ja + q > i.quantidade + 1e-9) return falha('A medição passa da quantidade contratada.')
  }
  const valor = r2(linhas.reduce((s, x) => s + x.q * x.i.preco_unitario, 0))
  const m = { id: novoId(), contrato_id: contratoId, obra_id: c.obra_id, numero: Math.max(0, ...T.medicoes_contrato.filter((x) => x.contrato_id === contratoId).map((x) => x.numero)) + 1, periodo_inicio, periodo_fim, situacao: 'Em elaboração', valor, retencao: r2(valor * (Number(c.retencao_percentual) || 0) / 100) }
  await inserir('medicoes_contrato', m)
  for (const { i, q } of linhas) await inserir('medicao_contrato_itens', { id: novoId(), medicao_contrato_id: m.id, contrato_item_id: i.id, quantidade_medida: q, valor: r2(q * i.preco_unitario) })
  return ok(m)
})

export const aprovarMedicaoContrato = seguro(async function aprovarMedicaoContrato(ctx, medicaoContratoId) {
  await garantir()
  const m = porId(T.medicoes_contrato, medicaoContratoId)
  if (!m || !pode(ctx, 'aprovarMedicaoContrato') || !podeVer(ctx, m.obra_id)) return falha(SEM_ACESSO)
  if (m.situacao !== 'Em elaboração') return falha('Esta medição já foi aprovada.')
  if (!USAR_MOCK) { await noBanco('aprovar_medicao_contrato', { p_medicao: m.id }); return ok({ ...m, situacao: 'Aprovada' }) }
  const c = porId(T.contratos, m.contrato_id)
  await alterar('medicoes_contrato', m, { situacao: 'Aprovada' })
  // Igual à conta a receber: valor_total é o bruto, a caução fica em retenções e a parcela é o líquido.
  const retencoes = m.retencao ? { Caução: m.retencao } : null
  const d = { id: novoId(), empresa_id: c.empresa_id, obra_id: c.obra_id, natureza: 'A pagar', tipo: 'Recibo', numero: `MC${m.numero}`, fornecedor_id: c.fornecedor_id, orgao_id: null, ordem_compra_id: null, contrato_id: c.id, nota_fiscal_id: null, medicao_id: null, descricao: `Medição ${m.numero} — contrato ${c.numero}`, valor_total: m.valor, retencoes, plano_conta_id: contaDoPlano('2.3'), situacao: 'A pagar', created_at: agora() }
  await inserir('documentos_financeiros', d)
  await inserir('parcelas', novaParcela(d.id, 1, somarDias(hoje(), 10), liquido(m.valor, retencoes)))
  // O custo vai para cada item da planilha medido, pelo valor medido dele.
  for (const mi of T.medicao_contrato_itens.filter((x) => x.medicao_contrato_id === m.id)) {
    await inserir('apropriacoes', { id: novoId(), documento_id: d.id, obra_id: c.obra_id, planilha_item_id: porId(T.contrato_itens, mi.contrato_item_id)?.planilha_item_id ?? null, insumo_id: null, valor: mi.valor })
  }
  return ok(m)
})

// ── Aprovações ───────────────────────────────────────────────────────────

async function criarAprovacoes({ empresa_id, obra_id, tipo_documento, documento_id, valor, motivo, criador_id }) {
  const diretoria = T.profiles.filter((p) => p.role === 'Diretoria' && p.ativo).map((p) => p.id)
  let niveis = niveisNecessarios(T.alcadas_aprovacao, { empresa_id, tipo_documento, valor })
  // Sem alçada configurada para o caso: um nível, com alguém da Diretoria que não seja quem criou.
  if (!niveis.length) niveis = [{ nivel: 1, aprovador_id: diretoria.find((id) => id !== criador_id) ?? diretoria[0], obrigatorio: true }]
  niveis = trocarAprovadorCriador(niveis, criador_id, diretoria)
  for (const n of niveis) await inserir('aprovacoes', { id: novoId(), empresa_id, obra_id, tipo_documento, documento_id, valor, motivo, nivel: n.nivel, aprovador_id: n.aprovador_id, obrigatorio: n.obrigatorio !== false, criador_id: criador_id ?? null, situacao: 'Pendente', justificativa: null, respondido_em: null, created_at: agora() })
}

function documentoDaAprovacao(a) {
  if (a.tipo_documento === 'Ordem de compra') { const o = porId(T.ordens_compra, a.documento_id); return o && { numero: o.numero, fornecedor: nomeFornecedor(o.fornecedor_id), criador_id: o.created_by, situacao: o.situacao } }
  if (a.tipo_documento === 'Contrato') { const c = porId(T.contratos, a.documento_id); return c && { numero: c.numero, fornecedor: nomeFornecedor(c.fornecedor_id), criador_id: c.created_by, situacao: c.situacao } }
  if (a.tipo_documento === 'Solicitação fora do orçado') { const s = porId(T.solicitacoes, a.documento_id); return s && { numero: s.numero, fornecedor: '—', criador_id: s.solicitante_id, situacao: s.situacao } }
  return { numero: '—', fornecedor: '—', criador_id: null, situacao: '—' }
}

/** Saldo do orçamento (R$) dos insumos do documento depois da compra. */
function saldoDepois(a) {
  const itens = a.tipo_documento === 'Ordem de compra'
    ? T.ordem_compra_itens.filter((i) => i.ordem_compra_id === a.documento_id)
    : a.tipo_documento === 'Solicitação fora do orçado' ? T.solicitacao_itens.filter((i) => i.solicitacao_id === a.documento_id) : []
  if (!itens.length) return null
  let saldo = 0
  for (const insumo of new Set(itens.map((i) => i.insumo_id))) {
    const orc = T.planilha_item_insumos.filter((p) => p.obra_id === a.obra_id && p.insumo_id === insumo)
    const orcR = orc.reduce((s, p) => s + p.quantidade_orcada * Number(p.preco_unitario_orcado || 0), 0)
    const comprado = T.ordem_compra_itens.filter((i) => i.obra_id === a.obra_id && i.insumo_id === insumo &&
      !['Cancelada', 'Não aprovada'].includes(porId(T.ordens_compra, i.ordem_compra_id)?.situacao)).reduce((s, i) => s + i.quantidade * i.preco_unitario, 0)
    const deste = a.tipo_documento === 'Solicitação fora do orçado'
      ? itens.filter((i) => i.insumo_id === insumo).reduce((s, i) => s + i.quantidade * precoDeReferencia(a.obra_id, insumo, i.planilha_item_id), 0) : 0
    saldo += orcR - comprado - deste
  }
  return r2(saldo)
}

/** aba: 'pendentes' (as minhas, para responder) | 'aprovadas' | 'reprovadas'. */
export const listarAprovacoes = seguro(async function listarAprovacoes(ctx, aba = 'pendentes') {
  await garantir()
  if (!pode(ctx, 'aprovar')) return falha(SEM_ACESSO)
  const ids = idsNoEscopo(ctx)
  const daEscopo = T.aprovacoes.filter((a) => ids.has(a.obra_id))
  const filtro = { pendentes: (a) => a.situacao === 'Pendente' && a.aprovador_id === ctx.profile.id, aprovadas: (a) => a.situacao === 'Aprovado', reprovadas: (a) => a.situacao === 'Reprovado' }[aba]
  const h = hoje()
  return ok(daEscopo.filter(filtro).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((a) => {
    const doc = documentoDaAprovacao(a) ?? {}
    const outros = daEscopo.filter((x) => x.documento_id === a.documento_id && x.id !== a.id).sort((x, y) => x.nivel - y.nivel).map((x) => `${nomePessoa(x.aprovador_id)}: ${x.situacao.toLowerCase()}`)
    const resp = podeResponder(a, ctx.profile.id, doc.criador_id)
    return { ...a, obra: obraCurta(a.obra_id), aprovador: nomePessoa(a.aprovador_id), numero: doc.numero, fornecedor: doc.fornecedor, solicitante: nomePessoa(doc.criador_id), dias: diasEntre(a.created_at.slice(0, 10), h), outros, saldo_depois: saldoDepois(a), pode: resp.pode, motivo_bloqueio: resp.motivo }
  }))
})

/** Aprovar ou reprovar uma ou várias linhas. Reprovar exige justificativa. */
export const responderAprovacoes = seguro(async function responderAprovacoes(ctx, ids, decisao, justificativa) {
  await garantir()
  if (!pode(ctx, 'aprovar')) return falha(SEM_ACESSO)
  const erro = validarResposta(decisao, justificativa)
  if (erro) return falha(erro)
  const recusadas = []
  for (const id of ids) {
    const a = porId(T.aprovacoes, id)
    if (!a || !podeVer(ctx, a.obra_id)) { recusadas.push('Aprovação fora do seu acesso.'); continue }
    const doc = documentoDaAprovacao(a) ?? {}
    const r = podeResponder(a, ctx.profile.id, doc.criador_id)
    if (!r.pode) { recusadas.push(`${a.tipo_documento} ${doc.numero}: ${r.motivo}`); continue }
    await alterar('aprovacoes', a, { situacao: decisao, justificativa: justificativa?.trim() || null, respondido_em: agora() })
    const linhas = T.aprovacoes.filter((x) => x.documento_id === a.documento_id)
    const resultado = resultadoDocumento(linhas)
    const nova = situacaoDoDocumento(a.tipo_documento, resultado)
    if (!nova) continue
    const tabela = { 'Ordem de compra': 'ordens_compra', Contrato: 'contratos', 'Solicitação fora do orçado': 'solicitacoes' }[a.tipo_documento]
    const d = tabela && porId(T[tabela], a.documento_id)
    if (d) await alterar(tabela, d, { situacao: nova })
    if (d && a.tipo_documento === 'Ordem de compra' && resultado === 'Reprovado') await devolverItensDaOrdem(d)
    if (resultado === 'Reprovado') for (const x of linhas.filter((l) => l.situacao === 'Pendente')) await alterar('aprovacoes', x, { situacao: 'Reprovado', justificativa: 'Reprovado em outro nível.', respondido_em: agora() })
    if (a.tipo_documento === 'Solicitação fora do orçado' && resultado === 'Reprovado') {
      for (const i of T.solicitacao_itens.filter((x) => x.solicitacao_id === a.documento_id)) await alterar('solicitacao_itens', i, { situacao: 'Rejeitado' })
    }
  }
  if (recusadas.length === ids.length) return falha(recusadas.join(' · '))
  return ok({ recusadas })
})

// ── Notas fiscais e conciliação ──────────────────────────────────────────

export const listarNotas = seguro(async function listarNotas(ctx, { situacoes } = {}) {
  await garantir()
  if (!pode(ctx, 'verNotas')) return falha(SEM_ACESSO)
  const ids = idsNoEscopo(ctx)
  let l = T.notas_fiscais.filter((n) => (n.obra_id ? ids.has(n.obra_id) : empresaNoEscopo(ctx, n.empresa_id)))
  if (situacoes?.length) l = l.filter((n) => situacoes.includes(n.situacao))
  return ok(l.sort((a, b) => b.data_emissao.localeCompare(a.data_emissao)).map((n) => ({
    ...n, empresa: porId(T.empresas, n.empresa_id)?.nome_curto, emitente: nomeFornecedor(n.fornecedor_id),
    oc_numero: porId(T.ordens_compra, n.ordem_compra_id)?.numero ?? null,
  })))
})

export const obterConciliacao = seguro(async function obterConciliacao(ctx, notaId) {
  await garantir()
  const n = porId(T.notas_fiscais, notaId)
  if (!n || !pode(ctx, 'verNotas')) return falha(SEM_ACESSO)
  if (n.obra_id ? !podeVer(ctx, n.obra_id) : !empresaNoEscopo(ctx, n.empresa_id)) return falha(SEM_ACESSO)
  const ocItens = n.ordem_compra_id ? T.ordem_compra_itens.filter((i) => i.ordem_compra_id === n.ordem_compra_id) : []
  const casado = casarNota(T.nota_itens.filter((i) => i.nota_fiscal_id === notaId).sort((a, b) => a.numero_item - b.numero_item), ocItens, jaConciliado(n))
  const usados = new Set(casado.itens.map((i) => i.ordem_compra_item_id).filter(Boolean))
  const ocsAbertas = T.ordens_compra.filter((o) => o.empresa_id === n.empresa_id && o.fornecedor_id === n.fornecedor_id && OC_RECEBIVEL.includes(o.situacao) && podeVer(ctx, o.obra_id))
  return ok({
    nota: { ...n, emitente: nomeFornecedor(n.fornecedor_id), empresa: porId(T.empresas, n.empresa_id)?.nome_curto, oc_numero: porId(T.ordens_compra, n.ordem_compra_id)?.numero ?? null },
    itens: casado.itens.map((i) => {
      const o = ocItens.find((x) => x.id === i.ordem_compra_item_id)
      return { ...i, oc: o ? { ...o, descricao: insumoDe(o.insumo_id)?.descricao, unidade: siglaUnidade(insumoDe(o.insumo_id)?.unidade_id) } : null }
    }),
    podeConfirmar: casado.podeConfirmar && n.situacao !== 'Conciliada',
    situacaoCalculada: casado.situacao,
    ocItensLivres: ocItens.filter((i) => !usados.has(i.id)).map((i) => ({ ...i, descricao: insumoDe(i.insumo_id)?.descricao })),
    ocsAbertas: ocsAbertas.map((o) => ({ id: o.id, numero: o.numero, valor_total: o.valor_total })),
  })
})

/** Liga a nota a uma OC (quando chegou sem) ou um item "Sem par" a um item da OC. */
export const vincularNota = seguro(async function vincularNota(ctx, notaId, { ordemId, notaItemId, ordemItemId }) {
  await garantir()
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  const n = porId(T.notas_fiscais, notaId)
  if (!n || !empresaNoEscopo(ctx, n.empresa_id)) return falha(SEM_ACESSO)
  if (n.situacao === 'Conciliada') return falha('Nota já conciliada.')
  if (ordemId) {
    const o = porId(T.ordens_compra, ordemId)
    // Só OC da mesma empresa e do mesmo fornecedor da nota.
    if (!o || o.empresa_id !== n.empresa_id || o.fornecedor_id !== n.fornecedor_id || !podeVer(ctx, o.obra_id)) return falha('Esta OC não é do fornecedor nem da empresa da nota.')
    await alterar('notas_fiscais', n, { ordem_compra_id: ordemId, obra_id: o.obra_id })
  }
  if (notaItemId) {
    const ni = porId(T.nota_itens, notaItemId)
    const oi = porId(T.ordem_compra_itens, ordemItemId)
    if (!ni || ni.nota_fiscal_id !== notaId || !oi || oi.ordem_compra_id !== n.ordem_compra_id) return falha('Este item não é da OC ligada à nota.')
    await alterar('nota_itens', ni, { ordem_compra_item_id: ordemItemId, insumo_id: oi.insumo_id })
  }
  const ocItens = n.ordem_compra_id ? T.ordem_compra_itens.filter((i) => i.ordem_compra_id === n.ordem_compra_id) : []
  const c = casarNota(T.nota_itens.filter((i) => i.nota_fiscal_id === notaId), ocItens, jaConciliado(n))
  for (const i of c.itens) {
    const ni = porId(T.nota_itens, i.id)
    if (ni.situacao_casamento !== i.situacao_casamento) await alterar('nota_itens', ni, { situacao_casamento: i.situacao_casamento })
  }
  if (n.situacao !== c.situacao) await alterar('notas_fiscais', n, { situacao: c.situacao })
  return ok(true)
})

/** Confirmar: grava o recebimento, cria o documento a pagar com as parcelas e guarda os vínculos. */
export const confirmarConciliacao = seguro(async function confirmarConciliacao(ctx, notaId) {
  await garantir()
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  const n = porId(T.notas_fiscais, notaId)
  if (!n || !empresaNoEscopo(ctx, n.empresa_id)) return falha(SEM_ACESSO)
  if (n.situacao === 'Conciliada') return falha('Nota já conciliada.')
  if (!n.ordem_compra_id) return falha('Ligue a nota a uma OC antes de confirmar.')
  const ocItens = T.ordem_compra_itens.filter((i) => i.ordem_compra_id === n.ordem_compra_id)
  const c = casarNota(T.nota_itens.filter((i) => i.nota_fiscal_id === notaId), ocItens, jaConciliado(n))
  if (!c.podeConfirmar) return falha('Só dá para confirmar com todos os itens casados e as quantidades iguais.')
  // Recebe o que a nota traz e ainda não foi recebido na obra (o engenheiro pode ter recebido antes).
  const quantidades = {}
  for (const i of c.itens) {
    const oi = porId(T.ordem_compra_itens, i.ordem_compra_item_id)
    const falta = Math.min(Number(i.quantidade), oi.quantidade - oi.quantidade_recebida)
    if (falta > 0) quantidades[oi.id] = falta
  }
  if (Object.keys(quantidades).length) {
    const rec = await registrarRecebimento(ctx, n.ordem_compra_id, quantidades, { notaFiscalId: n.id, data: hoje() })
    if (rec.erro) return rec
  }
  const oc = porId(T.ordens_compra, n.ordem_compra_id)
  // A conta a pagar que nasceu prevista da OC vira a da nota; senão, nasce agora.
  const daNota = { numero: n.numero, nota_fiscal_id: n.id, descricao: `NF ${n.numero} — OC ${oc.numero}`, valor_total: n.valor_total, situacao: 'A pagar' }
  let d = T.documentos_financeiros.find((x) => x.ordem_compra_id === oc.id && x.situacao === 'Prevista')
  if (d) {
    await alterar('documentos_financeiros', d, daNota)
    await apagar('parcelas', (p) => p.documento_id === d.id && p.situacao === 'Aberta')
  } else {
    d = { id: novoId(), empresa_id: n.empresa_id, obra_id: oc.obra_id, natureza: 'A pagar', tipo: 'Nota fiscal', fornecedor_id: n.fornecedor_id, orgao_id: null, ordem_compra_id: oc.id, contrato_id: null, medicao_id: null, retencoes: null, plano_conta_id: contaDoPlano('2.1'), created_at: agora(), ...daNota }
    await inserir('documentos_financeiros', d)
    // Apropria o que esta nota cobra, item a item.
    for (const i of c.itens) {
      const oi = porId(T.ordem_compra_itens, i.ordem_compra_item_id)
      await inserir('apropriacoes', { id: novoId(), documento_id: d.id, obra_id: oc.obra_id, planilha_item_id: oi.planilha_item_id, insumo_id: oi.insumo_id, valor: r2(Number(i.quantidade) * Number(i.preco_unitario)) })
    }
  }
  const dups = n.duplicatas?.length ? n.duplicatas : [{ numero: '1', vencimento: somarDias(hoje(), 28), valor: n.valor_total }]
  for (const [k, dp] of dups.entries()) await inserir('parcelas', novaParcela(d.id, k + 1, dp.vencimento, dp.valor))
  for (const i of T.nota_itens.filter((x) => x.nota_fiscal_id === notaId && x.codigo_fornecedor && x.insumo_id)) {
    if (!T.vinculos_fornecedor_insumo.some((v) => v.fornecedor_id === n.fornecedor_id && v.codigo_fornecedor === i.codigo_fornecedor)) {
      await inserir('vinculos_fornecedor_insumo', { id: novoId(), fornecedor_id: n.fornecedor_id, codigo_fornecedor: i.codigo_fornecedor, descricao_fornecedor: i.descricao, insumo_id: i.insumo_id, fator_conversao: 1, confirmado_por: ctx.profile.id, created_at: agora() })
    }
  }
  await alterar('notas_fiscais', n, { situacao: 'Conciliada' })
  return ok(true)
})

/** Quanto de cada item da OC outras notas já conciliaram. */
function jaConciliado(nota) {
  const outras = new Set(T.notas_fiscais.filter((x) => x.id !== nota.id && x.situacao === 'Conciliada' && x.ordem_compra_id === nota.ordem_compra_id).map((x) => x.id))
  const m = new Map()
  for (const i of T.nota_itens) if (outras.has(i.nota_fiscal_id) && i.ordem_compra_item_id) m.set(i.ordem_compra_item_id, (m.get(i.ordem_compra_item_id) ?? 0) + Number(i.quantidade))
  return m
}

// ── Financeiro ───────────────────────────────────────────────────────────

function novaParcela(documentoId, numero, vencimento, valor) {
  return { id: novoId(), documento_id: documentoId, numero, vencimento, valor: r2(valor), situacao: 'Aberta', conta_bancaria_id: null, data_programada: null, data_pagamento: null, valor_pago: null, comprovante_path: null, baixado_por: null }
}

/** Confere a seleção antes de programar ou baixar: parcela aberta, documento liberado, empresa no escopo. */
function conferirParcelas(ctx, ids) {
  if (!ids?.length) return 'Selecione as parcelas.'
  for (const id of ids) {
    const p = porId(T.parcelas, id)
    const d = p && porId(T.documentos_financeiros, p.documento_id)
    if (!d || !empresaNoEscopo(ctx, d.empresa_id)) return SEM_ACESSO
    if (PARCELA_FECHADA.includes(p.situacao)) return 'Há parcelas já pagas ou canceladas na seleção.'
    if (!parcelaMovimentavel(p, d)) return `${d.descricao} está ${d.situacao.toLowerCase()}: só documento liberado é programado ou baixado.`
  }
  return null
}

function linhasParcelas(ctx, natureza) {
  const ids = idsNoEscopo(ctx)
  const h = hoje()
  return T.parcelas.map((p) => ({ p, d: porId(T.documentos_financeiros, p.documento_id) }))
    .filter(({ d }) => d && d.natureza === natureza && (d.obra_id ? ids.has(d.obra_id) : empresaNoEscopo(ctx, d.empresa_id)))
    .map(({ p, d }) => {
      const sit = situacaoParcela(p, d, h)
      return {
        ...p, ...sit, documento: d, empresa: porId(T.empresas, d.empresa_id)?.nome_curto, obra: d.obra_id ? obraCurta(d.obra_id) : '—',
        fornecedor: d.fornecedor_id ? nomeFornecedor(d.fornecedor_id) : d.orgao_id ? porId(T.orgaos, d.orgao_id)?.sigla : '—',
        descricao: d.descricao, documento_rotulo: [d.tipo, d.numero].filter(Boolean).join(' '),
        conta: porId(T.contas_bancarias, p.conta_bancaria_id)?.descricao ?? null,
        parcela_rotulo: T.parcelas.filter((x) => x.documento_id === d.id).length > 1 ? `${p.numero}/${T.parcelas.filter((x) => x.documento_id === d.id).length}` : '',
      }
    })
}

/** Contas a pagar (parcelas). Comprador vê só as nascidas de OC, sem editar. */
export const listarContasPagar = seguro(async function listarContasPagar(ctx, { de, ate, situacao, obraId, fornecedorId } = {}) {
  await garantir()
  if (!pode(ctx, 'verContasPagar')) return falha(SEM_ACESSO)
  let l = linhasParcelas(ctx, 'A pagar')
  if (role(ctx) === 'Comprador') l = l.filter((x) => x.documento.ordem_compra_id)
  if (de) l = l.filter((x) => x.vencimento >= de || x.vencida)
  if (ate) l = l.filter((x) => x.vencimento <= ate)
  if (situacao === 'Vencida') l = l.filter((x) => x.vencida)
  else if (situacao) l = l.filter((x) => x.situacao === situacao)
  if (obraId) l = l.filter((x) => x.documento.obra_id === obraId)
  if (fornecedorId) l = l.filter((x) => x.documento.fornecedor_id === fornecedorId)
  return ok(l.sort((a, b) => a.vencimento.localeCompare(b.vencimento)))
})

export const listarContasReceber = seguro(async function listarContasReceber(ctx, { situacao } = {}) {
  await garantir()
  if (!pode(ctx, 'verContasReceber')) return falha(SEM_ACESSO)
  let l = linhasParcelas(ctx, 'A receber').map((x) => ({ ...x, bruto: x.documento.valor_total, retencoes: x.documento.retencoes, liquido: liquido(x.documento.valor_total, x.documento.retencoes), medicao: porId(T.medicoes, x.documento.medicao_id)?.numero ?? null }))
  if (situacao) l = l.filter((x) => x.situacao === situacao)
  return ok(l.sort((a, b) => a.vencimento.localeCompare(b.vencimento)))
})

const podeBaixar = (ctx) => pode(ctx, 'movimentarFinanceiro')

export const programarParcelas = seguro(async function programarParcelas(ctx, ids, { contaBancariaId, data }) {
  await garantir()
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  if (!contaBancariaId || !data) return falha('Escolha a conta e a data.')
  const conta = porId(T.contas_bancarias, contaBancariaId)
  if (!conta || !empresaNoEscopo(ctx, conta.empresa_id)) return falha(SEM_ACESSO)
  const erro = conferirParcelas(ctx, ids)
  if (erro) return falha(erro)
  for (const id of ids) {
    const d = porId(T.documentos_financeiros, porId(T.parcelas, id).documento_id)
    if (d.empresa_id !== conta.empresa_id) return falha(`A parcela de ${d.descricao} é de outra empresa: escolha uma conta da mesma empresa.`)
  }
  for (const id of ids) await alterar('parcelas', porId(T.parcelas, id), { situacao: 'Programada', conta_bancaria_id: contaBancariaId, data_programada: data })
  return ok(true)
})

export const baixarParcelas = seguro(async function baixarParcelas(ctx, ids, { data, valorPago, comprovante }) {
  await garantir()
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  if (!data) return falha('Informe a data de pagamento.')
  if (ids?.length > 1 && valorPago) return falha('Em lote, cada parcela é baixada pelo próprio valor.')
  const erro = conferirParcelas(ctx, ids)
  if (erro) return falha(erro)
  for (const id of ids) {
    const p = porId(T.parcelas, id)
    const d = porId(T.documentos_financeiros, p.documento_id)
    const receber = d.natureza === 'A receber'
    await alterar('parcelas', p, { situacao: receber ? 'Recebida' : 'Paga', data_pagamento: data, valor_pago: Number(valorPago) || p.valor, comprovante_path: comprovante?.name ?? null, baixado_por: ctx.profile.id, conta_bancaria_id: p.conta_bancaria_id ?? T.contas_bancarias.find((c) => c.empresa_id === d.empresa_id)?.id })
    if (T.parcelas.filter((x) => x.documento_id === d.id).every((x) => PARCELA_FECHADA.includes(x.situacao))) await alterar('documentos_financeiros', d, { situacao: receber ? 'Recebida' : 'Paga' })
  }
  return ok(true)
})

export const cancelarDocumentoFinanceiro = seguro(async function cancelarDocumentoFinanceiro(ctx, documentoId) {
  await garantir()
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  const d = porId(T.documentos_financeiros, documentoId)
  if (!d || !empresaNoEscopo(ctx, d.empresa_id)) return falha(SEM_ACESSO)
  if (T.parcelas.some((p) => p.documento_id === documentoId && ['Paga', 'Recebida'].includes(p.situacao))) return falha('Documento com parcela paga não pode ser cancelado.')
  await alterar('documentos_financeiros', d, { situacao: 'Cancelada' })
  for (const p of T.parcelas.filter((x) => x.documento_id === documentoId)) await alterar('parcelas', p, { situacao: 'Cancelada' })
  return ok(true)
})

/** Novo documento a pagar (avulso: VT, aluguel, folha…), sempre apropriado a obra + item/etapa. */
export const salvarDocumentoPagar = seguro(async function salvarDocumentoPagar(ctx, d) {
  await garantir()
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  const obra = porId(T.obras, d.obra_id)
  if (!obra) return falha('Escolha a obra.')
  if (!podeVer(ctx, obra.id)) return falha(SEM_ACESSO)
  if (!d.descricao?.trim()) return falha('Descreva o documento.')
  const valor = Number(d.valor_total)
  if (!(valor > 0)) return falha('Informe o valor.')
  const n = Math.max(1, Number(d.parcelas) || 1)
  if (!d.vencimento) return falha('Informe o primeiro vencimento.')
  if (!d.plano_conta_id) return falha('Escolha a conta do plano de contas.')
  if (!d.planilha_item_id) return falha('Escolha o item ou a etapa da planilha (apropriação).')
  const doc = { id: novoId(), empresa_id: obra.empresa_id, obra_id: obra.id, natureza: 'A pagar', tipo: d.tipo || 'Outro', numero: d.numero || null, fornecedor_id: d.fornecedor_id || null, orgao_id: null, ordem_compra_id: null, contrato_id: null, nota_fiscal_id: null, medicao_id: null, descricao: d.descricao.trim(), valor_total: valor, retencoes: null, plano_conta_id: d.plano_conta_id, situacao: 'A pagar', created_at: agora() }
  await inserir('documentos_financeiros', doc)
  const base = Math.floor((valor / n) * 100) / 100
  for (let k = 0; k < n; k++) {
    const v = k === n - 1 ? r2(valor - base * (n - 1)) : base
    await inserir('parcelas', novaParcela(doc.id, k + 1, somarDias(d.vencimento, 30 * k), v))
  }
  await inserir('apropriacoes', { id: novoId(), documento_id: doc.id, obra_id: obra.id, planilha_item_id: d.planilha_item_id, insumo_id: null, valor })
  return ok(doc)
})

/** Movimentos para o fluxo: pagos/recebidos pela data real; abertos e programados pela data prevista. */
export const movimentosDoFluxo = seguro(async function movimentosDoFluxo(ctx, { contaBancariaId } = {}) {
  await garantir()
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  if (contaBancariaId && !empresaNoEscopo(ctx, porId(T.contas_bancarias, contaBancariaId)?.empresa_id)) return falha(SEM_ACESSO)
  const emp = ctx.empresaId
  const l = T.parcelas.map((p) => ({ p, d: porId(T.documentos_financeiros, p.documento_id) }))
    .filter(({ p, d }) => d && p.situacao !== 'Cancelada' && d.situacao !== 'Prevista' && (!emp || d.empresa_id === emp) &&
      (!contaBancariaId || p.conta_bancaria_id === contaBancariaId || (!p.conta_bancaria_id && porId(T.contas_bancarias, contaBancariaId).empresa_id === d.empresa_id)))
    .map(({ p, d }) => {
      const realizado = ['Paga', 'Recebida'].includes(p.situacao)
      const sinal = d.natureza === 'A receber' ? 1 : -1
      return { data: realizado ? p.data_pagamento : p.data_programada ?? p.vencimento, valor: sinal * Number(realizado ? p.valor_pago : p.valor), realizado, descricao: d.descricao }
    })
  const contas = T.contas_bancarias.filter((c) => (!emp || c.empresa_id === emp) && (!contaBancariaId || c.id === contaBancariaId))
  const saldoInicial = contas.reduce((s, c) => s + Number(c.saldo_inicial), 0)
  const dataInicial = contas.map((c) => c.data_saldo_inicial).sort()[0] ?? hoje()
  return ok({ movimentos: l.filter((m) => m.data >= dataInicial), saldoInicial, dataInicial })
})

export const listarMovimentosBancarios = seguro(async function listarMovimentosBancarios(ctx, contaBancariaId) {
  await garantir()
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  return ok(T.movimentos_bancarios.filter((m) => !contaBancariaId || m.conta_bancaria_id === contaBancariaId)
    .filter((m) => empresaNoEscopo(ctx, porId(T.contas_bancarias, m.conta_bancaria_id)?.empresa_id))
    .sort((a, b) => b.data.localeCompare(a.data))
    .map((m) => ({ ...m, conta: porId(T.contas_bancarias, m.conta_bancaria_id)?.descricao, parcela: m.parcela_id ? porId(T.documentos_financeiros, porId(T.parcelas, m.parcela_id)?.documento_id)?.descricao : null })))
})

/** Movimento do extrato sem par vira documento já pago. */
export const criarDocumentoDoMovimento = seguro(async function criarDocumentoDoMovimento(ctx, movimentoId) {
  await garantir()
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  const m = porId(T.movimentos_bancarios, movimentoId)
  const conta = m && porId(T.contas_bancarias, m.conta_bancaria_id)
  if (!conta || !empresaNoEscopo(ctx, conta.empresa_id)) return falha(SEM_ACESSO)
  if (m.conciliado) return falha('Este movimento já tem documento.')
  const d = { id: novoId(), empresa_id: conta.empresa_id, obra_id: null, natureza: m.valor < 0 ? 'A pagar' : 'A receber', tipo: 'Outro', numero: null, fornecedor_id: null, orgao_id: null, ordem_compra_id: null, contrato_id: null, nota_fiscal_id: null, medicao_id: null, descricao: m.descricao, valor_total: Math.abs(m.valor), retencoes: null, plano_conta_id: m.valor < 0 ? contaDoPlano('2.5') : contaDoPlano('1.1'), situacao: m.valor < 0 ? 'Paga' : 'Recebida', created_at: agora() }
  await inserir('documentos_financeiros', d)
  const p = { id: novoId(), documento_id: d.id, numero: 1, vencimento: m.data, valor: Math.abs(m.valor), situacao: d.situacao, conta_bancaria_id: conta.id, data_programada: null, data_pagamento: m.data, valor_pago: Math.abs(m.valor), comprovante_path: null, baixado_por: ctx.profile.id }
  await inserir('parcelas', p)
  await alterar('movimentos_bancarios', m, { parcela_id: p.id, conciliado: true })
  return ok(true)
})

// ── Medições (boletim ao órgão) ──────────────────────────────────────────

export const listarMedicoes = seguro(async function listarMedicoes(ctx, obraId) {
  await garantir()
  if (!podeVer(ctx, obraId) || !podeVerValores(role(ctx))) return falha(SEM_ACESSO)
  return ok(T.medicoes.filter((m) => m.obra_id === obraId).sort((a, b) => a.numero - b.numero).map((m) => ({ ...m, valor_total: r2(valorBoletim(T.medicao_itens, m.id)), fotos: T.fotos.filter((f) => f.medicao_id === m.id).length })))
})

export const obterBoletim = seguro(async function obterBoletim(ctx, medicaoId) {
  await garantir()
  const m = porId(T.medicoes, medicaoId)
  if (!m || !podeVer(ctx, m.obra_id) || !podeVerValores(role(ctx))) return falha(SEM_ACESSO)
  const itens = montarArvore(itensAjustados(m.obra_id)).map((i) => ({ ...i, unidade: siglaUnidade(i.unidade_id) }))
  const daObra = T.medicoes.filter((x) => x.obra_id === m.obra_id)
  return ok({ medicao: m, linhas: linhasBoletim(itens, daObra, T.medicao_itens, m), editavel: m.situacao === 'Em elaboração' && editaObra(ctx, m.obra_id) })
})

export const salvarQuantidadeMedida = seguro(async function salvarQuantidadeMedida(ctx, medicaoId, planilhaItemId, quantidade) {
  const m = porId(T.medicoes, medicaoId)
  if (!m || !editaObra(ctx, m.obra_id)) return falha(SEM_ACESSO)
  if (m.situacao !== 'Em elaboração') return falha('Boletim enviado não pode ser alterado.')
  const q = Number(String(quantidade).replace(',', '.')) || 0
  if (q < 0) return falha('Quantidade inválida.')
  const item = itensAjustados(m.obra_id).find((i) => i.id === planilhaItemId)
  const numeros = new Map(T.medicoes.filter((x) => x.obra_id === m.obra_id).map((x) => [x.id, x.numero]))
  const outros = T.medicao_itens.filter((mi) => mi.planilha_item_id === planilhaItemId && numeros.has(mi.medicao_id) && mi.medicao_id !== medicaoId).reduce((s, mi) => s + Number(mi.quantidade_medida), 0)
  if (outros + q > item.quantidade_ajustada + 1e-9) return falha(`Passa do saldo do item ${item.numero}: o acumulado não pode passar de ${item.quantidade_ajustada}.`)
  const ex = T.medicao_itens.find((mi) => mi.medicao_id === medicaoId && mi.planilha_item_id === planilhaItemId)
  if (q === 0 && ex) await apagar('medicao_itens', (mi) => mi.id === ex.id)
  else if (ex) await alterar('medicao_itens', ex, { quantidade_medida: q })
  else if (q > 0) await inserir('medicao_itens', { id: novoId(), medicao_id: medicaoId, obra_id: m.obra_id, planilha_item_id: planilhaItemId, quantidade_medida: q, preco_unitario: item.preco_unitario })
  return ok(true)
})

export const novaMedicao = seguro(async function novaMedicao(ctx, obraId) {
  await garantir()
  if (!editaObra(ctx, obraId)) return falha(SEM_ACESSO)
  const daObra = T.medicoes.filter((m) => m.obra_id === obraId)
  if (daObra.some((m) => m.situacao === 'Em elaboração')) return falha('Já existe um boletim em elaboração nesta obra.')
  const ultimo = daObra.sort((a, b) => b.numero - a.numero)[0]
  const inicio = ultimo ? somarDias(ultimo.periodo_fim, 1) : porId(T.obras, obraId).data_inicio ?? hoje()
  const m = { id: novoId(), obra_id: obraId, numero: (ultimo?.numero ?? 0) + 1, periodo_inicio: inicio, periodo_fim: somarDias(inicio, 29), situacao: 'Em elaboração', created_at: agora() }
  await inserir('medicoes', m)
  return ok(m)
})

const PROXIMA_MEDICAO = { 'Em elaboração': 'Enviada', Enviada: 'Aprovada' }
export const avancarMedicao = seguro(async function avancarMedicao(ctx, medicaoId) {
  await garantir()
  const m = porId(T.medicoes, medicaoId)
  if (!m || !editaObra(ctx, m.obra_id)) return falha(SEM_ACESSO)
  const prox = PROXIMA_MEDICAO[m.situacao]
  if (!prox) return falha('Este boletim não avança mais por aqui.')
  if (prox === 'Enviada' && valorBoletim(T.medicao_itens, m.id) <= 0) return falha('Meça pelo menos um item antes de enviar.')
  await alterar('medicoes', m, { situacao: prox })
  return ok(m)
})

/**
 * Boletim Aprovado vira conta a receber e fica Faturado. `percentuais` são as
 * retenções do contrato digitadas na hora ({ ISS, INSS, Caução } em %).
 */
export const gerarContaReceber = seguro(async function gerarContaReceber(ctx, medicaoId, percentuais = {}) {
  await garantir()
  const m = porId(T.medicoes, medicaoId)
  if (!m || !pode(ctx, 'faturarMedicao') || (role(ctx) === 'Engenheiro' && !membroDaObra(ctx, m.obra_id))) return falha(SEM_ACESSO)
  if (m.situacao !== 'Aprovada') return falha('Só boletim Aprovado gera conta a receber.')
  const obra = porId(T.obras, m.obra_id)
  const bruto = r2(valorBoletim(T.medicao_itens, m.id))
  let ret
  try { ret = calcularRetencoes(bruto, percentuais) } catch (e) { return falha(e.message) }
  if (!USAR_MOCK) return ok({ id: await noBanco('faturar_medicao', { p_medicao: m.id, p_retencoes: ret }) })
  const d = { id: novoId(), empresa_id: obra.empresa_id, obra_id: obra.id, natureza: 'A receber', tipo: 'Medição', numero: String(m.numero), fornecedor_id: null, orgao_id: obra.orgao_id, ordem_compra_id: null, contrato_id: null, nota_fiscal_id: null, medicao_id: m.id, descricao: `Medição nº ${m.numero} — ${obra.nome_curto}`, valor_total: bruto, retencoes: ret, plano_conta_id: contaDoPlano('1.1'), situacao: 'A receber', created_at: agora() }
  await inserir('documentos_financeiros', d)
  await inserir('parcelas', novaParcela(d.id, 1, somarDias(hoje(), 30), liquido(bruto, ret)))
  await alterar('medicoes', m, { situacao: 'Faturada' })
  return ok(d)
})

// ── RDO, fotos e FVS ─────────────────────────────────────────────────────

const podeCampo = (ctx, obraId) => pode(ctx, 'registrarCampo') && (ehDiretoria(ctx) || membroDaObra(ctx, obraId))

export const listarRDOsDoMes = seguro(async function listarRDOsDoMes(ctx, obraId, mes) {
  await garantir()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  return ok(T.rdos.filter((r) => r.obra_id === obraId && r.data.slice(0, 7) === mes.slice(0, 7)).map((r) => ({ id: r.id, data: r.data, situacao: r.situacao })))
})

export const obterRDO = seguro(async function obterRDO(ctx, obraId, data) {
  await garantir()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  const r = T.rdos.find((x) => x.obra_id === obraId && x.data === data)
  if (!r) return ok(null)
  return ok({
    ...r, autor: nomePessoa(r.autor_id),
    efetivo: T.rdo_efetivo.filter((e) => e.rdo_id === r.id).map((e) => ({ ...e })),
    apontamentos: T.rdo_apontamentos.filter((a) => a.rdo_id === r.id).map((a) => ({ ...a })),
    fotos: T.fotos.filter((f) => f.rdo_id === r.id),
  })
})

/** Funções de mão de obra (das composições) para o efetivo, e itens da obra para apontar. */
export const opcoesDeCampo = seguro(async function opcoesDeCampo(ctx, obraId) {
  await garantir()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  return ok({
    funcoes: T.insumos.filter((i) => i.tipo === 'Mão de obra').map((i) => ({ id: i.id, descricao: i.descricao })),
    itens: montarArvore(itensAjustados(obraId)).filter((i) => i.tipo === 'Item').map((i) => ({ id: i.id, numero: i.numero, descricao: i.descricao, unidade: siglaUnidade(i.unidade_id) })),
    contratos: T.contratos.filter((c) => c.obra_id === obraId && c.situacao === 'Ativo').map((c) => ({ id: c.id, rotulo: `${c.numero} — ${nomeFornecedor(c.fornecedor_id)}` })),
  })
})

/** Salva o RDO do dia inteiro (cabeçalho, efetivo, apontamentos). */
export const salvarRDO = seguro(async function salvarRDO(ctx, obraId, rdo) {
  await garantir()
  if (!podeCampo(ctx, obraId)) return falha(SEM_ACESSO)
  let r = T.rdos.find((x) => x.obra_id === obraId && x.data === rdo.data)
  if (r && r.situacao === 'Fechado' && !pode(ctx, 'reabrirRDO')) return falha('RDO fechado: só a Diretoria reabre.')
  if (rdo.situacao === 'Fechado' && !pode(ctx, 'fecharRDO')) return falha('Só a Diretoria ou o Engenheiro fecham o RDO.')
  for (const e of rdo.efetivo ?? []) {
    if (!e.insumo_id) return falha('Escolha a função de cada linha do efetivo.')
    if (!(Number(e.quantidade_pessoas) > 0) || !(Number(e.horas) > 0)) return falha('Informe pessoas e horas de cada linha do efetivo.')
  }
  const campos = { clima_manha: rdo.clima_manha || null, clima_tarde: rdo.clima_tarde || null, ocorrencias: rdo.ocorrencias || '', situacao: rdo.situacao || 'Rascunho' }
  // O cabeçalho só fecha no fim: com o RDO fechado o banco não aceita mais efetivo nem apontamento.
  if (!r) { r = { id: novoId(), obra_id: obraId, data: rdo.data, autor_id: ctx.profile.id, created_at: agora(), ...campos, situacao: 'Rascunho' }; await inserir('rdos', r) }
  await apagar('rdo_efetivo', (e) => e.rdo_id === r.id)
  await apagar('rdo_apontamentos', (a) => a.rdo_id === r.id)
  for (const e of rdo.efetivo ?? []) await inserir('rdo_efetivo', { id: novoId(), rdo_id: r.id, obra_id: obraId, insumo_id: e.insumo_id, vinculo: e.vinculo || 'Próprio', contrato_id: e.vinculo === 'Empreiteiro' ? e.contrato_id || null : null, quantidade_pessoas: Number(e.quantidade_pessoas), horas: Number(e.horas), planilha_item_id: e.planilha_item_id || null })
  for (const a of (rdo.apontamentos ?? []).filter((x) => x.planilha_item_id && Number(x.quantidade_executada) > 0)) await inserir('rdo_apontamentos', { id: novoId(), rdo_id: r.id, obra_id: obraId, planilha_item_id: a.planilha_item_id, quantidade_executada: Number(a.quantidade_executada), observacao: a.observacao || null })
  await alterar('rdos', r, campos)
  return ok(r)
})

/** Efetivo do último RDO antes da data ("Copiar efetivo de ontem"). */
export const efetivoAnterior = seguro(async function efetivoAnterior(ctx, obraId, data) {
  await garantir()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  const ant = T.rdos.filter((r) => r.obra_id === obraId && r.data < data).sort((a, b) => b.data.localeCompare(a.data))[0]
  if (!ant) return falha('Não há RDO anterior nesta obra.')
  return ok(T.rdo_efetivo.filter((e) => e.rdo_id === ant.id).map(({ insumo_id, vinculo, contrato_id, quantidade_pessoas, horas, planilha_item_id }) => ({ insumo_id, vinculo, contrato_id, quantidade_pessoas, horas, planilha_item_id })))
})

export const listarFotos = seguro(async function listarFotos(ctx, obraId, { planilhaItemId, medicaoId } = {}) {
  await garantir()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  let l = T.fotos.filter((f) => f.obra_id === obraId)
  if (planilhaItemId) l = l.filter((f) => f.planilha_item_id === planilhaItemId)
  if (medicaoId) l = l.filter((f) => f.medicao_id === medicaoId)
  return ok(l.sort((a, b) => b.data_foto.localeCompare(a.data_foto)).map((f) => ({
    ...f, item: porId(T.planilha_itens, f.planilha_item_id), autor: nomePessoa(f.autor_id),
    medicao_numero: porId(T.medicoes, f.medicao_id)?.numero ?? null,
  })))
})

/** Foto nova: no mock fica só na memória do navegador (URL local). Compressão entra com o Storage. */
export const adicionarFoto = seguro(async function adicionarFoto(ctx, obraId, { arquivo, planilha_item_id, legenda, local, rdo_id, fvs_registro_id }) {
  await garantir()
  if (!podeCampo(ctx, obraId)) return falha(SEM_ACESSO)
  if (!planilha_item_id) return falha('Escolha o item da planilha da foto.')
  const f = { id: novoId(), obra_id: obraId, path: arquivo ? URL.createObjectURL(arquivo) : null, data_foto: agora(), planilha_item_id, rdo_id: rdo_id ?? null, medicao_id: null, fvs_registro_id: fvs_registro_id ?? null, local: local || null, legenda: legenda || null, autor_id: ctx.profile.id }
  await inserir('fotos', f)
  return ok(f)
})

export const usarFotosNaMedicao = seguro(async function usarFotosNaMedicao(ctx, fotoIds, medicaoId) {
  await garantir()
  const m = porId(T.medicoes, medicaoId)
  if (!m || !editaObra(ctx, m.obra_id)) return falha(SEM_ACESSO)
  for (const id of fotoIds) {
    const f = porId(T.fotos, id)
    if (!f || f.obra_id !== m.obra_id) return falha('Foto de outra obra.')
    await alterar('fotos', f, { medicao_id: medicaoId })
  }
  return ok(true)
})

export const listarFVS = seguro(async function listarFVS(ctx, obraId) {
  await garantir()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  return ok(T.fvs_registros.filter((r) => r.obra_id === obraId).sort((a, b) => b.data.localeCompare(a.data)).map((r) => ({
    ...r, item: porId(T.planilha_itens, r.planilha_item_id), modelo: porId(T.fvs_modelos, r.modelo_id)?.nome, inspetor: nomePessoa(r.inspetor_id),
    respostas: T.fvs_respostas.filter((x) => x.registro_id === r.id).map((x) => ({ ...x, descricao: porId(T.fvs_modelo_itens, x.modelo_item_id)?.descricao })),
    fotos: T.fotos.filter((f) => f.fvs_registro_id === r.id).length,
  })))
})

export const salvarFVS = seguro(async function salvarFVS(ctx, obraId, { planilha_item_id, modelo_id, local, data, situacao, respostas }) {
  await garantir()
  if (!podeCampo(ctx, obraId)) return falha(SEM_ACESSO)
  if (!planilha_item_id || !modelo_id) return falha('Escolha o item e o modelo.')
  const itensModelo = T.fvs_modelo_itens.filter((i) => i.modelo_id === modelo_id)
  if (itensModelo.some((i) => !respostas[i.id])) return falha('Responda todas as verificações.')
  if (!situacao) return falha('Escolha o resultado final.')
  const r = { id: novoId(), obra_id: obraId, planilha_item_id, modelo_id, local: local || null, data: data || hoje(), inspetor_id: ctx.profile.id, situacao }
  await inserir('fvs_registros', r)
  for (const i of itensModelo) await inserir('fvs_respostas', { id: novoId(), registro_id: r.id, modelo_item_id: i.id, resultado: respostas[i.id].resultado ?? respostas[i.id], observacao: respostas[i.id].observacao ?? null })
  return ok(r)
})

// ── Painel, avisos e relatórios ──────────────────────────────────────────

export const resumoPainel = seguro(async function resumoPainel(ctx) {
  await garantir()
  if (!ehDiretoria(ctx)) return falha(SEM_ACESSO)
  const ids = idsNoEscopo(ctx)
  const obras = T.obras.filter((o) => ids.has(o.id) && o.situacao === 'Em andamento').map(enriquecerObra)
  const contratado = obras.reduce((s, o) => s + Number(o.valor_atualizado || 0), 0)
  const medido = obras.reduce((s, o) => s + Number(o.valor_atualizado || 0) * Number(o.medido_pct || 0) / 100, 0)
  const custo = obras.reduce((s, o) => s + Number(o.valor_atualizado || 0) * Number(o.custo_pct || 0) / 100, 0)
  const h = hoje()
  const paradas = T.aprovacoes.filter((a) => ids.has(a.obra_id) && a.situacao === 'Pendente' && diasEntre(a.created_at.slice(0, 10), h) > 2)
    .map((a) => ({ ...a, numero: documentoDaAprovacao(a)?.numero, obra: obraCurta(a.obra_id), aprovador: nomePessoa(a.aprovador_id), dias: diasEntre(a.created_at.slice(0, 10), h) }))
  const notas = T.notas_fiscais.filter((n) => n.situacao === 'Com diferença' && (n.obra_id ? ids.has(n.obra_id) : empresaNoEscopo(ctx, n.empresa_id)))
    .map((n) => ({ ...n, emitente: nomeFornecedor(n.fornecedor_id) }))
  // Caixa: próximos 30 dias por semana, a pagar programado/aberto × a receber previsto.
  const fim = somarDias(h, 30)
  const futuras = T.parcelas.map((p) => ({ p, d: porId(T.documentos_financeiros, p.documento_id) }))
    .filter(({ p, d }) => d && !['Paga', 'Recebida', 'Cancelada'].includes(p.situacao) && d.situacao !== 'Prevista' && (!ctx.empresaId || d.empresa_id === ctx.empresaId))
    .map(({ p, d }) => ({ data: p.data_programada ?? p.vencimento, valor: Number(p.valor), natureza: d.natureza, empresa_id: d.empresa_id }))
    .filter((x) => x.data <= fim)
  const semanas = []
  for (let s = h; s <= fim; s = somarDias(s, 7)) {
    const ate = somarDias(s, 6)
    const doPeriodo = futuras.filter((x) => (s === h ? x.data <= ate : x.data >= s && x.data <= ate))
    semanas.push({ inicio: s, pagar: doPeriodo.filter((x) => x.natureza === 'A pagar').reduce((t, x) => t + x.valor, 0), receber: doPeriodo.filter((x) => x.natureza === 'A receber').reduce((t, x) => t + x.valor, 0) })
  }
  return ok({
    numeros: { contratado, medido, custo, margem: medido - custo, margemPct: medido ? ((medido - custo) / medido) * 100 : 0 },
    obras, paradas, notas, semanas,
    avisos: avisosCertificado(T.empresas.filter((e) => !ctx.empresaId || e.id === ctx.empresaId), h),
  })
})

/** Avisos do sino: certificado e aprovações esperando por mim. */
export const listarAvisos = seguro(async function listarAvisos(ctx) {
  await garantir()
  const avisos = []
  if (ehDiretoria(ctx)) {
    avisos.push(...avisosCertificado(T.empresas.filter((e) => empresaNoEscopo(ctx, e.id)), hoje()).map((t) => ({ tom: 'danger', texto: t })))
    const ids = idsNoEscopo(ctx)
    const minhas = T.aprovacoes.filter((a) => a.situacao === 'Pendente' && a.aprovador_id === ctx.profile.id && ids.has(a.obra_id)).length
    if (minhas) avisos.push({ tom: 'warn', texto: `Você tem ${minhas} ${minhas === 1 ? 'aprovação pendente' : 'aprovações pendentes'}.`, tela: 'aprovacoes' })
  }
  if (pode(ctx, 'comprar')) {
    const ids = idsNoEscopo(ctx)
    const n = T.notas_fiscais.filter((x) => ['Conciliável', 'Com diferença'].includes(x.situacao) && (x.obra_id ? ids.has(x.obra_id) : empresaNoEscopo(ctx, x.empresa_id))).length
    if (n) avisos.push({ tom: 'info', texto: `${n} ${n === 1 ? 'nota aguarda' : 'notas aguardam'} conciliação.`, tela: 'notas' })
  }
  return ok(avisos)
})

/** Relatórios: devolve linhas prontas; a tela escolhe as colunas. */
export const gerarRelatorio = seguro(async function gerarRelatorio(ctx, tipo, { obraId } = {}) {
  await garantir()
  const ids = idsNoEscopo(ctx)
  const naObra = (x) => ids.has(x.obra_id) && (!obraId || x.obra_id === obraId)
  // Quem não vê R$ só tem o resumo, e sem as colunas de valor.
  if (!podeVerValores(role(ctx))) {
    if (tipo !== 'resumo') return falha(SEM_ACESSO)
    return ok(T.obras.filter((o) => ids.has(o.id) && (!obraId || o.id === obraId)).map((o) => ({ id: o.id, obra: `${o.codigo} — ${o.nome_curto}`, orgao: porId(T.orgaos, o.orgao_id)?.sigla, situacao: o.situacao, medido_pct: o.medido_pct, fim: o.data_fim_contratual, aditivos: T.aditivos.filter((a) => a.obra_id === o.id && a.situacao === 'Assinado').length })))
  }
  switch (tipo) {
    case 'ordens': if (!pode(ctx, 'verOrdens')) return falha(SEM_ACESSO)
      return ok(T.ordens_compra.filter(naObra).sort((a, b) => b.numero - a.numero).map((o) => ({ id: o.id, numero: o.numero, data: o.created_at.slice(0, 10), obra: obraCurta(o.obra_id), fornecedor: nomeFornecedor(o.fornecedor_id), situacao: o.situacao, valor: o.valor_total })))
    case 'precos': if (!pode(ctx, 'verOrdens')) return falha(SEM_ACESSO)
      return ok(T.ordem_compra_itens.filter((i) => ids.has(i.obra_id) && !['Cancelada', 'Não aprovada'].includes(porId(T.ordens_compra, i.ordem_compra_id)?.situacao))
      .map((i) => { const o = porId(T.ordens_compra, i.ordem_compra_id); const ins = insumoDe(i.insumo_id); return { id: i.id, insumo: ins?.descricao, unidade: siglaUnidade(ins?.unidade_id), data: o.created_at.slice(0, 10), obra: obraCurta(i.obra_id), fornecedor: nomeFornecedor(o.fornecedor_id), oc: o.numero, preco: i.preco_unitario } })
      .sort((a, b) => a.insumo.localeCompare(b.insumo, 'pt-BR') || b.data.localeCompare(a.data)))
    case 'apropriacao': {
      const linhas = []
      for (const o of T.obras.filter((x) => ids.has(x.id) && (!obraId || x.id === obraId))) {
        for (const i of itensAjustados(o.id).filter((x) => x.tipo === 'Item')) {
          const orcado = T.planilha_item_insumos.filter((p) => p.planilha_item_id === i.id).reduce((s, p) => s + p.quantidade_orcada * Number(p.preco_unitario_orcado || 0), 0)
          const comprado = T.ordem_compra_itens.filter((x) => x.planilha_item_id === i.id && !['Cancelada', 'Não aprovada'].includes(porId(T.ordens_compra, x.ordem_compra_id)?.situacao)).reduce((s, x) => s + x.quantidade * x.preco_unitario, 0)
            + T.contrato_itens.filter((x) => x.planilha_item_id === i.id && porId(T.contratos, x.contrato_id)?.situacao === 'Ativo').reduce((s, x) => s + x.quantidade * x.preco_unitario, 0)
          const pago = T.apropriacoes.filter((a) => a.planilha_item_id === i.id).reduce((s, a) => {
            const pagas = T.parcelas.filter((p) => p.documento_id === a.documento_id && p.situacao === 'Paga').reduce((t, p) => t + Number(p.valor_pago), 0)
            const doc = porId(T.documentos_financeiros, a.documento_id)
            return s + (doc?.valor_total ? pagas * (a.valor / doc.valor_total) : 0)
          }, 0)
          if (orcado || comprado || pago) linhas.push({ id: i.id, obra: obraCurta(o.id), item: `${i.numero} ${i.descricao}`, orcado: r2(orcado), comprado: r2(comprado), pago: r2(pago), saldo: r2(orcado - comprado) })
        }
      }
      return ok(linhas)
    }
    case 'contas': {
      // Mesmo recorte das telas: a pagar (Comprador só o que nasceu de OC) e a receber só para quem vê.
      if (!pode(ctx, 'verContasPagar') && !pode(ctx, 'verContasReceber')) return falha(SEM_ACESSO)
      const pagar = pode(ctx, 'verContasPagar') ? linhasParcelas(ctx, 'A pagar').filter((x) => role(ctx) !== 'Comprador' || x.documento.ordem_compra_id) : []
      const receber = pode(ctx, 'verContasReceber') ? linhasParcelas(ctx, 'A receber') : []
      const l = [...pagar, ...receber].filter((x) => !obraId || x.documento.obra_id === obraId)
      return ok(l.sort((a, b) => a.vencimento.localeCompare(b.vencimento)).map((x) => ({ id: x.id, natureza: x.documento.natureza, vencimento: x.vencimento, empresa: x.empresa, obra: x.obra, quem: x.fornecedor, descricao: x.descricao, situacao: x.vencida ? 'Vencida' : x.situacao, valor: x.valor })))
    }
    case 'resumo': return ok(T.obras.filter((o) => ids.has(o.id) && (!obraId || o.id === obraId)).map(enriquecerObra).map((o) => ({ id: o.id, obra: `${o.codigo} — ${o.nome_curto}`, orgao: o.orgao_sigla, situacao: o.situacao, valor: o.valor_atualizado, medido_pct: o.medido_pct, custo_pct: o.custo_pct, fim: o.data_fim_contratual, aditivos: T.aditivos.filter((a) => a.obra_id === o.id && a.situacao === 'Assinado').length })))
    default: return falha('Relatório desconhecido.')
  }
})

// ── Assistente (modo demonstração: respostas montadas a partir dos dados) ─

export const perguntarAssistente = seguro(async function perguntarAssistente(ctx, texto) {
  await garantir()
  const t = String(texto ?? '').toLowerCase()
  const verR = podeVerValores(role(ctx))
  const ids = idsNoEscopo(ctx)
  const obras = T.obras.filter((o) => ids.has(o.id) && o.situacao === 'Em andamento').map(enriquecerObra)
  if (t.includes('atras') || t.includes('prazo')) {
    const vencidas = obras.filter((o) => o.data_fim_contratual && diasEntre(hoje(), o.data_fim_contratual) < 0)
    return ok(vencidas.length ? `Obras com prazo vencido: ${vencidas.map((o) => `${o.codigo} ${o.nome_curto} (fim em ${o.data_fim_contratual.split('-').reverse().join('/')})`).join('; ')}.` : 'Nenhuma obra em andamento com prazo vencido.')
  }
  if (t.includes('aprova')) {
    const n = T.aprovacoes.filter((a) => ids.has(a.obra_id) && a.situacao === 'Pendente').length
    return ok(`Há ${n} ${n === 1 ? 'aprovação pendente' : 'aprovações pendentes'} nas obras que você vê.`)
  }
  return ok(`Obras em andamento que você vê: ${obras.map((o) => `${o.codigo} ${o.nome_curto} — ${o.medido_pct}% medido${verR ? `, custo em ${o.custo_pct}% do orçado` : ''}`).join('; ') || 'nenhuma'}.`)
})

/**
 * Monta a prévia de uma solicitação a partir de texto livre ("20 m de tubo 1 na CCSM").
 * Nunca envia: a pessoa abre a prévia na Nova solicitação e confere.
 */
export const montarSolicitacaoPorTexto = seguro(async function montarSolicitacaoPorTexto(ctx, texto) {
  await garantir()
  if (!pode(ctx, 'solicitarCompra')) return falha('Seu perfil não cria solicitações.')
  const t = String(texto ?? '').toLowerCase()
  const ids = idsNoEscopo(ctx)
  const obra = T.obras.filter((o) => ids.has(o.id)).find((o) => t.includes(o.codigo.toLowerCase()) || t.includes(o.nome_curto.toLowerCase()))
  if (!obra) return falha('Diga a obra (pelo código ou nome curto), por exemplo: "20 m de tubo 1 na CCSM".')
  // Quantidade = primeiro número; os outros números contam como bitola ("tubo 1" = tubo 1").
  const tokens = t.replace(obra.codigo.toLowerCase(), ' ').split(/[^a-zà-ú0-9]+/).filter(Boolean)
  const iQtd = tokens.findIndex((w) => /^\d/.test(w))
  const IGNORAR = ['aço', 'para', 'com', 'de', 'da', 'do', 'na', 'no', 'em', 'm', 'un', 'kg', 'sc', 'm2', 'm3']
  const chaves = tokens.filter((w, k) => k !== iQtd && !IGNORAR.includes(w) && (w.length > 2 || /^\d+$/.test(w)))
  const pontos = (desc) => {
    const d = desc.toLowerCase()
    return chaves.reduce((n, w) => n + (/^\d+$/.test(w) ? (new RegExp(`(^|[^\\d,.])${w}("|\\b)`).test(d) ? 1 : 0) : d.includes(w) ? 1 : 0), 0)
  }
  const orcados = T.planilha_item_insumos.filter((p) => p.obra_id === obra.id)
  const achado = orcados.map((p) => ({ p, i: insumoDe(p.insumo_id) })).map((x) => ({ ...x, n: pontos(x.i.descricao) }))
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n)[0]
  if (!achado) return falha(`Não achei o insumo na planilha da obra ${obra.codigo}.`)
  const qtd = Number((t.match(/(\d+[.,]?\d*)/) ?? [])[1]?.replace(',', '.')) || 1
  const sd = saldoDaLinha(obra.id, achado.p.insumo_id, achado.p.planilha_item_id)
  return ok({ obra_id: obra.id, obra: obraCurta(obra.id), planilha_item_id: achado.p.planilha_item_id, item_numero: porId(T.planilha_itens, achado.p.planilha_item_id).numero, insumo_id: achado.p.insumo_id, descricao: achado.i.descricao, unidade: siglaUnidade(achado.i.unidade_id), quantidade: qtd, saldo: saldoInsumo({ orcado: sd.orcado, jaPedido: sd.jaPedido, estePedido: qtd }) })
})

