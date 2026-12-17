// CAMADA DE DADOS — única porta de entrada do banco.
// Nenhuma tela chama o Supabase direto: toda busca e todo salvamento passam
// por aqui, e toda função devolve { data, erro }.
//
// `ctx` = { profile, empresaId } (vem do SessaoContext). A camada aplica sozinha
// o recorte de obras do perfil e da empresa escolhida — as telas não filtram.
//
// Fase atual: USAR_MOCK = true (dados de mentira em memória). Na Etapa 7 o
// miolo destas funções passa a chamar o Supabase, e nenhuma tela muda.
import * as M from './mockData.js'
import { obrasVisiveis, podeVerValores, perfilPode, veTodasAsObras } from './perfis.js'
import { semValores, completarPrazo } from './obras.js'
import { quantidadeAjustada, montarArvore, curvaABC, mesesEntre } from './planilha.js'
import { analisarSolicitacao, jaPedido, ultimoPago, agruparOrdensPorFornecedor, situacaoAposRecebimento, saldoInsumo, OC_RECEBIVEL, SOLICITACAO_CANCELAVEL } from './compras.js'
import { niveisNecessarios, resultadoDocumento, podeResponder, validarResposta, situacaoDoDocumento, trocarAprovadorCriador } from './aprovacoes.js'
import { situacaoParcela, casarNota, liquido, avisosCertificado, calcularRetencoes, parcelaMovimentavel, PARCELA_FECHADA } from './financeiro.js'
import { linhasBoletim, valorBoletim } from './medicoes.js'
import { hojeISO, diasEntre, somarDias } from './formato.js'

export const USAR_MOCK = true

const CHAVE_SESSAO = 'abcon-sessao-demo'
const espera = (ms = 90) => new Promise((r) => setTimeout(r, ms))
const ok = (data) => ({ data, erro: null })
const falha = (erro) => ({ data: null, erro })
const SEM_ACESSO = 'Você não tem acesso a esta informação.'
const novoId = (prefixo) => `${prefixo}-${Math.random().toString(36).slice(2, 10)}`
const agora = () => new Date().toISOString()
const hoje = () => hojeISO()
const r2 = (v) => Math.round(Number(v) * 100) / 100

// ── Consultas de apoio ───────────────────────────────────────────────────

const porId = (lista, id) => lista.find((x) => x.id === id)
const nomePessoa = (id) => porId(M.profiles, id)?.nome ?? '—'
const nomeFornecedor = (id) => { const f = porId(M.fornecedores, id); return f?.nome_fantasia || f?.razao_social || '—' }
const siglaUnidade = (id) => porId(M.unidades, id)?.sigla ?? ''
const insumoDe = (id) => porId(M.insumos, id)
const obraCurta = (id) => { const o = porId(M.obras, id); return o ? `${o.codigo} — ${o.nome_curto}` : '—' }
const role = (ctx) => ctx.profile.role
const ehDiretoria = (ctx) => role(ctx) === 'Diretoria'
const pode = (ctx, acao) => perfilPode(role(ctx), acao)

/** Obras que o perfil vê, recortadas pela empresa escolhida no topo. */
function idsNoEscopo(ctx) {
  let lista = obrasVisiveis(M.obras, ctx.profile, M.membros_obra)
  if (ctx.empresaId) lista = lista.filter((o) => o.empresa_id === ctx.empresaId)
  return new Set(lista.map((o) => o.id))
}
const podeVer = (ctx, obraId) => idsNoEscopo({ ...ctx, empresaId: '' }).has(obraId)
const membroDaObra = (ctx, obraId) => M.membros_obra.some((m) => m.obra_id === obraId && m.profile_id === ctx.profile.id)
const editaObra = (ctx, obraId) => pode(ctx, 'editarObra') && (ehDiretoria(ctx) || membroDaObra(ctx, obraId))
/** Registros sem obra (ex.: nota sem OC) entram pelo recorte da empresa. */
const empresaNoEscopo = (ctx, empresaId) => !ctx.empresaId || ctx.empresaId === empresaId

function proximoNumero(lista, empresaId, campoEmpresa = 'empresa_id') {
  const daEmpresa = lista.filter((x) => {
    const emp = x[campoEmpresa] ?? porId(M.obras, x.obra_id)?.empresa_id
    return emp === empresaId
  })
  return Math.max(0, ...daEmpresa.map((x) => Number(x.numero) || 0)) + 1
}

// ── Sessão e login ───────────────────────────────────────────────────────

export async function obterSessao() {
  await espera(40)
  const id = sessionStorage.getItem(CHAVE_SESSAO)
  return ok(M.profiles.find((p) => p.id === id) ?? null)
}

export async function entrarComSenha(email, senha) {
  await espera()
  if (!email || !senha) return falha('Informe e-mail e senha.')
  const p = M.profiles.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
  if (!p) return falha('E-mail ou senha incorretos.')
  sessionStorage.setItem(CHAVE_SESSAO, p.id)
  return ok(p)
}

/** Só no modo demonstração: entra como um dos usuários de exemplo. */
export async function entrarComoDemo(profileId) {
  await espera(40)
  const p = porId(M.profiles, profileId)
  if (!p) return falha('Usuário de exemplo não encontrado.')
  sessionStorage.setItem(CHAVE_SESSAO, p.id)
  return ok(p)
}

export async function criarConta({ nome, email, senha }) {
  await espera()
  if (!nome || !email || !senha) return falha('Preencha nome, e-mail e senha.')
  if (senha.length < 8) return falha('A senha precisa ter pelo menos 8 caracteres.')
  if (M.profiles.some((p) => p.email.toLowerCase() === email.trim().toLowerCase())) return falha('Já existe uma conta com este e-mail.')
  // A primeira conta do sistema nasce Diretoria; as demais, Pendente.
  const p = { id: novoId('u'), nome: nome.trim(), email: email.trim(), role: M.profiles.length === 0 ? 'Diretoria' : 'Pendente', telefone: null, ativo: true }
  M.profiles.push(p)
  sessionStorage.setItem(CHAVE_SESSAO, p.id)
  return ok(p)
}

export async function sair() {
  sessionStorage.removeItem(CHAVE_SESSAO)
  return ok(true)
}

export function usuariosDemo() {
  return M.profiles
}

export async function salvarMeuPerfil(ctx, { nome, telefone }) {
  await espera()
  if (!String(nome ?? '').trim()) return falha('Informe o nome.')
  const p = porId(M.profiles, ctx.profile.id)
  p.nome = nome.trim(); p.telefone = telefone || null
  return ok({ ...p })
}

// ── Cadastros do grupo ───────────────────────────────────────────────────

/** Empresas do seletor do topo: quem só vê algumas obras só vê as empresas delas. */
export async function listarEmpresas(ctx) {
  await espera(30)
  const minhas = new Set(obrasVisiveis(M.obras, ctx.profile, M.membros_obra).map((o) => o.empresa_id))
  return ok(M.empresas.filter((e) => e.ativo && (veTodasAsObras(role(ctx)) || minhas.has(e.id))))
}

export async function listarOrgaos() {
  await espera(30)
  return ok([...M.orgaos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')))
}

export async function salvarOrgao(ctx, o) {
  await espera()
  if (!pode(ctx, 'cadastrarOrgao')) return falha(SEM_ACESSO)
  if (!o.nome?.trim()) return falha('Informe o nome do órgão.')
  if (o.id) Object.assign(porId(M.orgaos, o.id), o)
  else M.orgaos.push({ ...o, id: novoId('org'), ativo: true })
  return ok(true)
}

export async function listarUsuarios(ctx) {
  await espera()
  if (!pode(ctx, 'gerenciarUsuarios')) return falha(SEM_ACESSO)
  const lista = M.profiles.map((p) => ({ ...p, obras: M.membros_obra.filter((m) => m.profile_id === p.id).map((m) => obraCurta(m.obra_id)) }))
  return ok(lista.sort((a, b) => (a.role === 'Pendente' ? -1 : 0) - (b.role === 'Pendente' ? -1 : 0)))
}

/** Diretoria libera a conta: escolhe o perfil e, para campo, as obras. */
export async function liberarUsuario(ctx, userId, novoRole, obraIds = []) {
  await espera()
  if (!pode(ctx, 'gerenciarUsuarios')) return falha(SEM_ACESSO)
  const p = porId(M.profiles, userId)
  if (!p) return falha('Usuário não encontrado.')
  if (!novoRole || novoRole === 'Pendente') return falha('Escolha o perfil.')
  const campo = novoRole === 'Engenheiro' || novoRole === 'Assistente técnico'
  if (campo && obraIds.length === 0) return falha('Escolha pelo menos uma obra.')
  p.role = novoRole
  for (let i = M.membros_obra.length - 1; i >= 0; i--) if (M.membros_obra[i].profile_id === userId) M.membros_obra.splice(i, 1)
  if (campo) {
    for (const obra_id of obraIds) {
      M.membros_obra.push({ id: novoId('m'), obra_id, profile_id: userId, funcao: novoRole === 'Engenheiro' ? 'Engenheiro' : 'Assistente técnico' })
    }
  }
  return ok(true)
}

export async function listarFornecedores(_ctx, { tipo } = {}) {
  await espera(40)
  let l = [...M.fornecedores]
  if (tipo) l = l.filter((f) => f.tipo === tipo)
  return ok(l.sort((a, b) => (a.nome_fantasia || a.razao_social).localeCompare(b.nome_fantasia || b.razao_social, 'pt-BR')))
}

export async function salvarFornecedor(ctx, f) {
  await espera()
  if (!pode(ctx, 'cadastrarFornecedor')) return falha(SEM_ACESSO)
  if (!f.razao_social?.trim()) return falha('Informe a razão social.')
  const doc = String(f.cnpj_cpf ?? '').replace(/\D/g, '')
  if (doc.length !== 11 && doc.length !== 14) return falha('CNPJ ou CPF inválido.')
  if (M.fornecedores.some((x) => x.cnpj_cpf === doc && x.id !== f.id)) return falha('Já existe fornecedor com este CNPJ/CPF.')
  if (f.id) Object.assign(porId(M.fornecedores, f.id), { ...f, cnpj_cpf: doc })
  else M.fornecedores.push({ ...f, cnpj_cpf: doc, id: novoId('f'), ativo: true })
  return ok(true)
}

export async function listarInsumos(_ctx, { busca, tipo } = {}) {
  await espera(40)
  const t = String(busca ?? '').trim().toLowerCase()
  let l = M.insumos.filter((i) => i.ativo)
  if (tipo) l = l.filter((i) => i.tipo === tipo)
  if (t) l = l.filter((i) => `${i.codigo} ${i.descricao}`.toLowerCase().includes(t))
  return ok(l.map((i) => ({ ...i, unidade: siglaUnidade(i.unidade_id) })))
}

export async function listarUnidades() {
  await espera(20)
  return ok(M.unidades)
}

export async function listarBases() {
  await espera(30)
  return ok(M.bases_referencia.map((b) => ({ ...b, servicos: M.base_servicos.filter((s) => s.base_id === b.id).length })))
}

/** Busca serviço por código novo (1001007), formatado (01-001-007), antigo (10107) ou descrição. */
const CAMPOS_PRECO_SERVICO = ['custo_unitario', 'preco_unitario', 'preco']
const tirarPrecos = (ctx, linha) => {
  if (podeVerValores(role(ctx))) return linha
  const c = { ...linha }
  for (const k of CAMPOS_PRECO_SERVICO) delete c[k]
  return c
}

export async function buscarServicos(ctx, { busca, baseId } = {}) {
  await espera(60)
  const t = String(busca ?? '').trim().toLowerCase()
  const soDigitos = t.replace(/\D/g, '')
  let l = M.base_servicos
  if (baseId) l = l.filter((s) => s.base_id === baseId)
  if (t) {
    l = l.filter((s) => s.descricao.toLowerCase().includes(t) ||
      s.codigo.toLowerCase().includes(t) ||
      (soDigitos && (s.codigo.replace(/\D/g, '') === soDigitos || s.codigo_antigo === soDigitos)))
  }
  return ok(l.map((s) => {
    const b = porId(M.bases_referencia, s.base_id)
    return tirarPrecos(ctx, { ...s, unidade: siglaUnidade(s.unidade_id), base: `${b.fonte} ${b.data_base.slice(5, 7)}/${b.data_base.slice(0, 4)} ${b.regime === 'Com desoneração' ? 'c/ deson.' : 's/ deson.'}` })
  }))
}

export async function obterServico(ctx, servicoId) {
  await espera(40)
  const s = porId(M.base_servicos, servicoId)
  if (!s) return falha('Serviço não encontrado.')
  const comp = M.base_composicao_itens.filter((c) => c.servico_id === s.id).map((c) => {
    const i = insumoDe(c.insumo_id)
    return tirarPrecos(ctx, { ...c, descricao: i?.descricao, tipo: i?.tipo, unidade: siglaUnidade(i?.unidade_id), preco: M.base_insumo_precos.find((p) => p.base_id === s.base_id && p.insumo_id === c.insumo_id)?.preco ?? null })
  })
  return ok(tirarPrecos(ctx, { ...s, unidade: siglaUnidade(s.unidade_id), composicao: comp }))
}

export async function listarPlanoContas() {
  await espera(30)
  return ok([...M.plano_contas].sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true })))
}

export async function listarContasBancarias(ctx) {
  await espera(30)
  if (!pode(ctx, 'movimentarFinanceiro')) return falha(SEM_ACESSO)
  return ok(M.contas_bancarias.filter((c) => empresaNoEscopo(ctx, c.empresa_id))
    .map((c) => ({ ...c, empresa: porId(M.empresas, c.empresa_id)?.nome_curto })))
}

export async function listarModelosFVS() {
  await espera(30)
  return ok(M.fvs_modelos.map((m) => ({ ...m, itens: M.fvs_modelo_itens.filter((i) => i.modelo_id === m.id).sort((a, b) => a.ordem - b.ordem) })))
}

export async function listarAlcadas(ctx) {
  await espera(30)
  if (!pode(ctx, 'gerenciarUsuarios')) return falha(SEM_ACESSO)
  return ok(M.alcadas_aprovacao.filter((a) => empresaNoEscopo(ctx, a.empresa_id))
    .map((a) => ({ ...a, empresa: porId(M.empresas, a.empresa_id)?.nome_curto, aprovador: nomePessoa(a.aprovador_id) }))
    .sort((a, b) => a.empresa.localeCompare(b.empresa) || a.tipo_documento.localeCompare(b.tipo_documento) || a.nivel - b.nivel))
}

// ── Obras ────────────────────────────────────────────────────────────────

function valorAditivosAssinados(obraId) {
  const assinados = M.aditivos.filter((a) => a.obra_id === obraId && a.situacao === 'Assinado').map((a) => a.id)
  return M.aditivo_itens.filter((ai) => assinados.includes(ai.aditivo_id)).reduce((s, ai) => {
    const sinal = ai.tipo === 'Redução' || ai.tipo === 'Supressão' ? -1 : 1
    return s + sinal * Number(ai.quantidade) * Number(ai.preco_unitario || 0)
  }, 0)
}

function enriquecerObra(obra) {
  const org = porId(M.orgaos, obra.orgao_id)
  const emp = porId(M.empresas, obra.empresa_id)
  const comprasPendentes = M.solicitacoes.filter((s) => s.obra_id === obra.id && ['Aberta', 'Em aprovação', 'Em cotação'].includes(s.situacao)).length
  return {
    ...obra,
    orgao_sigla: org?.sigla ?? '—', orgao_nome: org?.nome ?? '—', empresa_nome: emp?.nome_curto ?? '—',
    valor_atualizado: obra.valor_contratado === null ? null : r2(Number(obra.valor_contratado) + valorAditivosAssinados(obra.id)),
    compras_pendentes: comprasPendentes,
  }
}

/** Obras que a pessoa pode ver, já recortadas pela empresa escolhida no topo. */
export async function listarObras(ctx) {
  await espera()
  const ids = idsNoEscopo(ctx)
  let lista = M.obras.filter((o) => ids.has(o.id)).map(enriquecerObra)
  if (!podeVerValores(role(ctx))) lista = lista.map(semValores)
  return ok(lista)
}

export async function obterObra(ctx, id) {
  await espera()
  if (!podeVer(ctx, id)) return falha(SEM_ACESSO)
  const o = enriquecerObra(porId(M.obras, id))
  return ok(podeVerValores(role(ctx)) ? o : semValores(o))
}

export async function salvarObra(ctx, dados) {
  await espera(150)
  if (!(ehDiretoria(ctx) || (dados.id && editaObra(ctx, dados.id)))) return falha(SEM_ACESSO)
  const linha = { ...dados, ...completarPrazo(dados) }
  for (const k of ['orgao_sigla', 'orgao_nome', 'empresa_nome', 'valor_atualizado', 'compras_pendentes']) delete linha[k]
  const dup = M.obras.find((o) => o.empresa_id === linha.empresa_id && o.codigo === linha.codigo && o.id !== linha.id)
  if (dup) return falha('Já existe uma obra com este código nesta empresa.')
  if (linha.id) {
    const i = M.obras.findIndex((o) => o.id === linha.id)
    if (i < 0) return falha('Obra não encontrada.')
    if (!ehDiretoria(ctx)) linha.empresa_id = M.obras[i].empresa_id // Engenheiro não troca a empresa.
    M.obras[i] = { ...M.obras[i], ...linha }
    return ok(enriquecerObra(M.obras[i]))
  }
  const nova = { medido_pct: 0, custo_pct: 0, ...linha, id: novoId('ob') }
  M.obras.push(nova)
  return ok(enriquecerObra(nova))
}

export async function listarEquipeDaObra(ctx, obraId) {
  await espera(40)
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  return ok(M.membros_obra.filter((m) => m.obra_id === obraId).map((m) => ({ ...m, nome: nomePessoa(m.profile_id) })))
}

// ── Planilha ─────────────────────────────────────────────────────────────

function itensAjustados(obraId) {
  const itens = M.planilha_itens.filter((i) => i.obra_id === obraId)
  const ads = M.aditivos.filter((a) => a.obra_id === obraId)
  return itens.map((i) => ({ ...i, quantidade_ajustada: i.tipo === 'Item' ? quantidadeAjustada(i, M.aditivo_itens, ads) : null }))
}

/** Quantidade medida acumulada por item, somando todos os boletins da obra. */
function medidoPorItem(obraId) {
  const medicoesObra = new Set(M.medicoes.filter((m) => m.obra_id === obraId).map((m) => m.id))
  const medido = new Map()
  for (const mi of M.medicao_itens) if (medicoesObra.has(mi.medicao_id)) medido.set(mi.planilha_item_id, (medido.get(mi.planilha_item_id) ?? 0) + Number(mi.quantidade_medida))
  return medido
}

const CAMPOS_PRECO_ITEM = ['custo_unitario', 'preco_unitario', 'bdi', 'total', 'total_contratual']

/** Planilha da obra em árvore, com medido acumulado, saldo e classe ABC. */
export async function listarPlanilha(ctx, obraId) {
  await espera()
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
}

/** Gaveta do serviço: composição, critério de medição e o que já foi comprado/contratado. */
export async function obterServicoDoItem(ctx, itemId) {
  await espera(60)
  const item = itensAjustados(porId(M.planilha_itens, itemId)?.obra_id).find((i) => i.id === itemId)
  if (!item || !podeVer(ctx, item.obra_id) || !pode(ctx, 'verPlanilha')) return falha(SEM_ACESSO)
  const verR = podeVerValores(role(ctx))
  const composicao = M.planilha_item_insumos.filter((p) => p.planilha_item_id === itemId).map((p) => {
    const i = insumoDe(p.insumo_id)
    const pedido = jaPedido(M.solicitacao_itens, M.solicitacoes, { obraId: item.obra_id, insumoId: p.insumo_id, planilhaItemId: itemId })
    const comprado = M.ordem_compra_itens.filter((o) => o.planilha_item_id === itemId && o.insumo_id === p.insumo_id &&
      !['Cancelada', 'Não aprovada'].includes(porId(M.ordens_compra, o.ordem_compra_id)?.situacao)).reduce((s, o) => s + Number(o.quantidade), 0)
    return { id: p.id, insumo_id: p.insumo_id, descricao: i?.descricao, tipo: i?.tipo, unidade: siglaUnidade(i?.unidade_id), coeficiente: p.coeficiente, quantidade_orcada: p.quantidade_orcada, preco_unitario_orcado: verR ? p.preco_unitario_orcado : undefined, pedido, comprado }
  })
  const contratado = M.contrato_itens.filter((c) => c.planilha_item_id === itemId &&
    !['Cancelado', 'Não aprovado'].includes(porId(M.contratos, c.contrato_id)?.situacao)).reduce((s, c) => s + Number(c.quantidade), 0)
  const servico = item.base_servico_id ? porId(M.base_servicos, item.base_servico_id) : null
  const c = { ...item, unidade: siglaUnidade(item.unidade_id) }
  if (!verR) for (const k of CAMPOS_PRECO_ITEM) delete c[k]
  return ok({ item: c, composicao, contratado, servico: servico && tirarPrecos(ctx, servico) })
}

/** Liga um item "Não encontrada" a um serviço da base, ou marca como Própria. */
export async function vincularComposicao(ctx, itemId, { servicoId, propria }) {
  await espera()
  const item = porId(M.planilha_itens, itemId)
  if (!item || !editaObra(ctx, item.obra_id)) return falha(SEM_ACESSO)
  const ajust = itensAjustados(item.obra_id).find((i) => i.id === itemId).quantidade_ajustada
  for (let i = M.planilha_item_insumos.length - 1; i >= 0; i--) if (M.planilha_item_insumos[i].planilha_item_id === itemId) M.planilha_item_insumos.splice(i, 1)
  if (propria) {
    item.situacao_composicao = 'Própria'; item.base_servico_id = null
    return ok(true)
  }
  const s = porId(M.base_servicos, servicoId)
  if (!s) return falha('Escolha um serviço da base.')
  item.base_servico_id = s.id; item.situacao_composicao = 'Encontrada na base'
  for (const c of M.base_composicao_itens.filter((x) => x.servico_id === s.id && x.insumo_id)) {
    const preco = M.base_insumo_precos.find((p) => p.base_id === s.base_id && p.insumo_id === c.insumo_id)?.preco ?? null
    M.planilha_item_insumos.push({ id: novoId('pi'), obra_id: item.obra_id, planilha_item_id: itemId, insumo_id: c.insumo_id, coeficiente: c.coeficiente, quantidade_orcada: r2(c.coeficiente * ajust), preco_unitario_orcado: preco })
  }
  return ok(true)
}

/** Curva ABC de insumos da obra (valor orçado). */
export async function listarInsumosOrcadosDaObra(ctx, obraId) {
  await espera(60)
  if (!podeVer(ctx, obraId) || !podeVerValores(role(ctx))) return falha(SEM_ACESSO)
  const por = new Map()
  for (const p of M.planilha_item_insumos.filter((x) => x.obra_id === obraId)) {
    const cur = por.get(p.insumo_id) ?? { id: p.insumo_id, quantidade: 0, valor: 0 }
    cur.quantidade += Number(p.quantidade_orcada); cur.valor += Number(p.quantidade_orcada) * Number(p.preco_unitario_orcado || 0)
    por.set(p.insumo_id, cur)
  }
  return ok([...por.values()].map((l) => { const i = insumoDe(l.id); return { ...l, descricao: i?.descricao, tipo: i?.tipo, unidade: siglaUnidade(i?.unidade_id) } }))
}

// ── Aditivos ─────────────────────────────────────────────────────────────

export async function listarAditivos(ctx, obraId) {
  await espera()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  const verR = podeVerValores(role(ctx))
  return ok(M.aditivos.filter((a) => a.obra_id === obraId).sort((a, b) => a.numero - b.numero).map((a) => {
    const itens = M.aditivo_itens.filter((ai) => ai.aditivo_id === a.id).map((ai) => {
      const it = porId(M.planilha_itens, ai.planilha_item_id)
      const sinal = ai.tipo === 'Redução' || ai.tipo === 'Supressão' ? -1 : 1
      return { ...ai, numero: it?.numero, descricao: it?.descricao, unidade: siglaUnidade(it?.unidade_id), valor: verR ? r2(sinal * ai.quantidade * Number(ai.preco_unitario || 0)) : undefined, preco_unitario: verR ? ai.preco_unitario : undefined }
    })
    return { ...a, itens, valor: verR ? r2(itens.reduce((s, i) => s + i.valor, 0)) : undefined }
  }))
}

/**
 * Cria um aditivo "Em elaboração". itens: [{ planilha_item_id, tipo, quantidade }]
 * e, para Adição, { tipo: 'Adição', novo: { descricao, unidade_id, preco_unitario, pai_id }, quantidade }.
 */
export async function salvarAditivo(ctx, obraId, { objeto, prazo_dias_acrescido, itens }) {
  await espera(150)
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
  const numero = Math.max(0, ...M.aditivos.filter((a) => a.obra_id === obraId).map((a) => a.numero)) + 1
  const ad = { id: novoId('ad'), obra_id: obraId, numero, data_assinatura: null, situacao: 'Em elaboração', prazo_dias_acrescido: Number(prazo_dias_acrescido) || 0, objeto: objeto || null, arquivo_path: null, created_at: agora() }
  M.aditivos.push(ad)
  for (const i of itens) {
    let itemId = i.planilha_item_id
    let preco = porId(M.planilha_itens, itemId)?.preco_unitario ?? null
    if (i.tipo === 'Adição') {
      const pai = porId(M.planilha_itens, i.novo.pai_id)
      const irmaos = M.planilha_itens.filter((x) => x.pai_id === i.novo.pai_id)
      const novo = { id: novoId('p'), obra_id: obraId, pai_id: i.novo.pai_id || null, tipo: 'Item', numero: `${pai?.numero ?? ''}.${irmaos.length + 1}`.replace(/^\./, ''), ordem: (Math.max(0, ...irmaos.map((x) => x.ordem), pai?.ordem ?? 0)) + 0.1, codigo: null, fonte: 'CPU', descricao: i.novo.descricao.trim(), unidade_id: i.novo.unidade_id, quantidade_contratual: 0, custo_unitario: null, preco_unitario: Number(i.novo.preco_unitario) || 0, bdi: null, base_servico_id: null, situacao_composicao: 'Própria', origem: 'Aditivo', aditivo_id: ad.id }
      M.planilha_itens.push(novo)
      itemId = novo.id; preco = novo.preco_unitario
    }
    M.aditivo_itens.push({ id: novoId('ai'), aditivo_id: ad.id, planilha_item_id: itemId, tipo: i.tipo, quantidade: Number(i.quantidade), preco_unitario: preco })
  }
  return ok(ad)
}

/** Assinar: o aditivo passa a valer; recalcula a quantidade orçada dos insumos e grava a versão. */
export async function assinarAditivo(ctx, aditivoId) {
  await espera(150)
  const ad = porId(M.aditivos, aditivoId)
  if (!ad || !pode(ctx, 'assinarAditivo') || !podeVer(ctx, ad.obra_id)) return falha(SEM_ACESSO)
  if (ad.situacao !== 'Em elaboração') return falha('Só aditivo em elaboração pode ser assinado.')
  ad.situacao = 'Assinado'
  const ajust = new Map(itensAjustados(ad.obra_id).map((i) => [i.id, i.quantidade_ajustada]))
  const medido = medidoPorItem(ad.obra_id)
  const abaixo = [...ajust].filter(([id, q]) => q !== null && (medido.get(id) ?? 0) > q + 1e-9).map(([id]) => porId(M.planilha_itens, id)?.numero)
  if (abaixo.length) {
    ad.situacao = 'Em elaboração'
    return falha(`O aditivo deixa a quantidade abaixo do que já foi medido no item ${abaixo.join(', ')}.`)
  }
  ad.data_assinatura = hoje()
  for (const p of M.planilha_item_insumos.filter((x) => x.obra_id === ad.obra_id)) p.quantidade_orcada = r2(p.coeficiente * (ajust.get(p.planilha_item_id) ?? 0))
  const obra = porId(M.obras, ad.obra_id)
  if (ad.prazo_dias_acrescido && obra.data_fim_contratual) {
    obra.data_fim_contratual = somarDias(obra.data_fim_contratual, ad.prazo_dias_acrescido)
    obra.prazo_dias = (obra.prazo_dias ?? 0) + ad.prazo_dias_acrescido
  }
  M.versoes_planilha.push({ id: novoId('vp'), obra_id: ad.obra_id, aditivo_id: ad.id, dados: { itens: [...ajust.entries()] }, created_at: agora() })
  return ok(ad)
}

export async function cancelarAditivo(ctx, aditivoId) {
  await espera()
  const ad = porId(M.aditivos, aditivoId)
  if (!ad || !editaObra(ctx, ad.obra_id)) return falha(SEM_ACESSO)
  if (ad.situacao !== 'Em elaboração') return falha('Aditivo assinado não pode ser cancelado.')
  ad.situacao = 'Cancelado'
  return ok(true)
}

// ── Referencial contratual ───────────────────────────────────────────────

export async function obterReferencial(ctx, obraId) {
  await espera()
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  const obra = porId(M.obras, obraId)
  const itens = itensAjustados(obraId)
  const etapas = montarArvore(itens).filter((i) => i.tipo === 'Etapa' && !i.pai_id)
  const linhas = M.referencial_contratual.filter((r) => r.obra_id === obraId)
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
}

export async function salvarReferencial(ctx, obraId, linhas) {
  await espera(150)
  if (!editaObra(ctx, obraId)) return falha(SEM_ACESSO)
  for (let i = M.referencial_contratual.length - 1; i >= 0; i--) if (M.referencial_contratual[i].obra_id === obraId) M.referencial_contratual.splice(i, 1)
  for (const l of linhas.filter((x) => Number(x.percentual) > 0)) {
    M.referencial_contratual.push({ id: novoId('r'), obra_id: obraId, planilha_item_id: l.planilha_item_id, mes: l.mes, percentual: Number(l.percentual), aditivo_id: null })
  }
  return ok(true)
}

// ── Arquivos ─────────────────────────────────────────────────────────────

export async function listarArquivos(ctx, obraId) {
  await espera(50)
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  return ok(M.arquivos.filter((a) => a.obra_id === obraId).sort((a, b) => b.created_at.localeCompare(a.created_at)))
}

export async function enviarArquivo(ctx, obraId, pasta, arquivo) {
  await espera(200)
  if (!podeVer(ctx, obraId) || !pode(ctx, 'enviarArquivo')) return falha(SEM_ACESSO)
  M.arquivos.push({ id: novoId('ar'), obra_id: obraId, pasta, nome: arquivo.name, tamanho: arquivo.size, created_at: agora() })
  return ok(true)
}

// ── Compras: solicitações ────────────────────────────────────────────────

function linhaSolicitacao(s) {
  const itens = M.solicitacao_itens.filter((i) => i.solicitacao_id === s.id)
  return {
    ...s, obra: obraCurta(s.obra_id), solicitante: nomePessoa(s.solicitante_id), itens: itens.length,
    fora_do_orcado: itens.some((i) => !i.orcado || Number(i.saldo_no_pedido) < 0),
    empresa_id: porId(M.obras, s.obra_id)?.empresa_id,
  }
}

export async function listarSolicitacoes(ctx, { obraId, situacao } = {}) {
  await espera()
  const ids = idsNoEscopo(ctx)
  let l = M.solicitacoes.filter((s) => ids.has(s.obra_id))
  if (obraId) l = l.filter((s) => s.obra_id === obraId)
  if (situacao) l = l.filter((s) => s.situacao === situacao)
  return ok(l.sort((a, b) => b.numero - a.numero).map(linhaSolicitacao))
}

/** Saldo de cada linha (por item e na obra inteira) como a tela mostra. */
/**
 * Preço para dar valor a uma linha de solicitação: o orçado do próprio item;
 * senão o orçado do insumo em outro item da obra; senão o último preço pago.
 */
function precoDeReferencia(obraId, insumoId, planilhaItemId) {
  const orc = M.planilha_item_insumos.filter((p) => p.obra_id === obraId && p.insumo_id === insumoId)
  const doItem = orc.find((p) => p.planilha_item_id === planilhaItemId)?.preco_unitario_orcado
  const daObra = orc.find((p) => p.preco_unitario_orcado)?.preco_unitario_orcado
  return Number(doItem ?? daObra ?? ultimoPago(M.ordem_compra_itens, M.ordens_compra, insumoId)?.preco_unitario ?? 0)
}

function saldoDaLinha(obraId, insumoId, planilhaItemId, excluirSolicitacaoId) {
  const orcadoItem = M.planilha_item_insumos.filter((p) => p.obra_id === obraId && p.insumo_id === insumoId && p.planilha_item_id === planilhaItemId).reduce((s, p) => s + Number(p.quantidade_orcada), 0)
  const orcadoObra = M.planilha_item_insumos.filter((p) => p.obra_id === obraId && p.insumo_id === insumoId).reduce((s, p) => s + Number(p.quantidade_orcada), 0)
  return {
    orcado: orcadoItem,
    jaPedido: jaPedido(M.solicitacao_itens, M.solicitacoes, { obraId, insumoId, planilhaItemId, excluirSolicitacaoId }),
    orcadoObra,
    jaPedidoObra: jaPedido(M.solicitacao_itens, M.solicitacoes, { obraId, insumoId, excluirSolicitacaoId }),
  }
}

export async function obterSolicitacao(ctx, id) {
  await espera()
  const s = porId(M.solicitacoes, id)
  if (!s || !podeVer(ctx, s.obra_id)) return falha(SEM_ACESSO)
  const itens = M.solicitacao_itens.filter((i) => i.solicitacao_id === id).map((i) => {
    const ins = insumoDe(i.insumo_id)
    const sd = i.orcado ? saldoDaLinha(s.obra_id, i.insumo_id, i.planilha_item_id, id) : null
    return { ...i, descricao: ins?.descricao, unidade: siglaUnidade(ins?.unidade_id), item_numero: porId(M.planilha_itens, i.planilha_item_id)?.numero ?? '—', ...(sd ?? {}), saldo: sd ? saldoInsumo({ orcado: sd.orcado, jaPedido: sd.jaPedido, estePedido: i.quantidade }) : null }
  })
  const verR = podeVerValores(role(ctx))
  const aprov = M.aprovacoes.filter((a) => a.documento_id === id).map((a) => ({ ...a, valor: verR ? a.valor : undefined, aprovador: nomePessoa(a.aprovador_id) }))
  return ok({ ...linhaSolicitacao(s), lista: itens, aprovacoes: aprov })
}

/** Itens e etapas da planilha para escolher na Nova solicitação. */
export async function itensParaSolicitar(ctx, obraId) {
  await espera(50)
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  return ok(montarArvore(M.planilha_itens.filter((i) => i.obra_id === obraId)).map((i) => ({ id: i.id, numero: i.numero, descricao: i.descricao, tipo: i.tipo, pai_id: i.pai_id, tem_composicao: M.planilha_item_insumos.some((p) => p.planilha_item_id === i.id) })))
}

/** Insumos da composição dos itens escolhidos (uma etapa traz os itens dela), com orçado e já pedido. */
export async function insumosParaSolicitar(ctx, obraId, itemIds, { excluirSolicitacaoId } = {}) {
  await espera(60)
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  const todos = M.planilha_itens.filter((i) => i.obra_id === obraId)
  const expandir = (id) => { const f = todos.filter((x) => x.pai_id === id); return f.length ? f.flatMap((x) => expandir(x.id)) : [id] }
  const ids = [...new Set(itemIds.flatMap(expandir))]
  const linhas = M.planilha_item_insumos.filter((p) => ids.includes(p.planilha_item_id)).map((p) => {
    const ins = insumoDe(p.insumo_id)
    const it = porId(M.planilha_itens, p.planilha_item_id)
    return { chave: `${p.planilha_item_id}|${p.insumo_id}`, planilha_item_id: p.planilha_item_id, item_numero: it.numero, insumo_id: p.insumo_id, descricao: ins?.descricao, tipo: ins?.tipo, unidade: siglaUnidade(ins?.unidade_id), naoOrcado: false, ...saldoDaLinha(obraId, p.insumo_id, p.planilha_item_id, excluirSolicitacaoId) }
  })
  return ok(linhas)
}

/** Linha de insumo não orçado (sem saldo). */
export async function linhaNaoOrcada(ctx, obraId, insumoId) {
  await espera(30)
  const ins = insumoDe(insumoId)
  if (!ins) return falha('Insumo não encontrado.')
  return ok({ chave: `avulso|${insumoId}`, planilha_item_id: null, item_numero: '—', insumo_id: insumoId, descricao: ins.descricao, tipo: ins.tipo, unidade: siglaUnidade(ins.unidade_id), naoOrcado: true, orcado: 0, jaPedido: 0, ...saldoDaLinha(obraId, insumoId, null) })
}

/**
 * Salva a solicitação. `enviar` = true decide a situação pela regra
 * (Aberta ou Em aprovação, com as aprovações criadas); senão fica Rascunho.
 * linhas: [{ planilha_item_id, insumo_id, naoOrcado, orcado, jaPedido, estePedido }].
 */
export async function salvarSolicitacao(ctx, { id, obra_id, descricao, data_necessidade, linhas, enviar, origem = 'Tela' }) {
  await espera(200)
  if (!pode(ctx, 'solicitarCompra')) return falha(SEM_ACESSO)
  if (!obra_id) return falha('Escolha a obra.')
  if (!podeVer(ctx, obra_id)) return falha(SEM_ACESSO)
  if (role(ctx) === 'Engenheiro' && !membroDaObra(ctx, obra_id)) return falha(SEM_ACESSO)
  if (!data_necessidade) return falha('Informe a data de necessidade.')
  // Orçado e já pedido vêm da base, nunca da tela (uma tela velha deixaria passar sem aprovação).
  const comQtd = linhas.filter((l) => Number(l.estePedido) > 0).map((l) => {
    const orcadoNoItem = M.planilha_item_insumos.some((p) => p.obra_id === obra_id && p.insumo_id === l.insumo_id && p.planilha_item_id === l.planilha_item_id)
    const naoOrcado = Boolean(l.naoOrcado) || !orcadoNoItem
    const sd = naoOrcado ? { orcado: 0, jaPedido: 0 } : saldoDaLinha(obra_id, l.insumo_id, l.planilha_item_id, id)
    return { planilha_item_id: naoOrcado ? null : l.planilha_item_id, insumo_id: l.insumo_id, naoOrcado, orcado: sd.orcado, jaPedido: sd.jaPedido, estePedido: Number(l.estePedido) }
  })
  if (!comQtd.length) return falha('Marque pelo menos um insumo com quantidade.')
  const analise = analisarSolicitacao(comQtd)
  const situacao = enviar ? analise.situacaoAoEnviar : 'Rascunho'
  const empresaId = porId(M.obras, obra_id).empresa_id
  let s = id ? porId(M.solicitacoes, id) : null
  if (s && s.situacao !== 'Rascunho') return falha('Só rascunho pode ser alterado.')
  if (!s) {
    s = { id: novoId('sol'), obra_id, numero: proximoNumero(M.solicitacoes, empresaId), solicitante_id: ctx.profile.id, origem, created_at: agora() }
    M.solicitacoes.push(s)
  }
  Object.assign(s, { descricao: descricao || null, data_necessidade, situacao, updated_at: agora() })
  for (let i = M.solicitacao_itens.length - 1; i >= 0; i--) if (M.solicitacao_itens[i].solicitacao_id === s.id) M.solicitacao_itens.splice(i, 1)
  for (const l of comQtd) {
    M.solicitacao_itens.push({ id: novoId('si'), solicitacao_id: s.id, obra_id, planilha_item_id: l.planilha_item_id, insumo_id: l.insumo_id, quantidade: Number(l.estePedido), orcado: !l.naoOrcado, saldo_no_pedido: l.naoOrcado ? 0 : saldoInsumo(l), observacao: null, situacao: 'Pendente' })
  }
  if (situacao === 'Em aprovação') {
    const valor = r2(comQtd.reduce((t, l) => t + l.estePedido * precoDeReferencia(obra_id, l.insumo_id, l.planilha_item_id), 0))
    criarAprovacoes({ empresa_id: empresaId, obra_id, tipo_documento: 'Solicitação fora do orçado', documento_id: s.id, valor, motivo: analise.acimaDoOrcado ? 'Acima do orçado' : 'Insumo não orçado', criador_id: s.solicitante_id })
  }
  return ok(linhaSolicitacao(s))
}

export async function cancelarSolicitacao(ctx, id) {
  await espera()
  const s = porId(M.solicitacoes, id)
  if (!s || !podeVer(ctx, s.obra_id)) return falha(SEM_ACESSO)
  if (s.solicitante_id !== ctx.profile.id && !pode(ctx, 'comprar')) return falha('Só quem pediu, o Comprador ou a Diretoria cancelam a solicitação.')
  if (!SOLICITACAO_CANCELAVEL.includes(s.situacao)) return falha('Esta solicitação já está em compra.')
  s.situacao = 'Cancelada'
  for (const a of M.aprovacoes.filter((x) => x.documento_id === id && x.situacao === 'Pendente')) a.situacao = 'Reprovado', a.justificativa = 'Solicitação cancelada.', a.respondido_em = agora()
  return ok(true)
}

/** Apagar de verdade: só Diretoria, só rascunho. */
export async function excluirRascunho(ctx, id) {
  await espera()
  const s = porId(M.solicitacoes, id)
  if (!s || !pode(ctx, 'excluirRascunho')) return falha(SEM_ACESSO)
  if (s.situacao !== 'Rascunho') return falha('Só rascunho pode ser excluído.')
  M.solicitacoes.splice(M.solicitacoes.indexOf(s), 1)
  for (let i = M.solicitacao_itens.length - 1; i >= 0; i--) if (M.solicitacao_itens[i].solicitacao_id === id) M.solicitacao_itens.splice(i, 1)
  return ok(true)
}

// ── Compras: cotações e mapa ─────────────────────────────────────────────

export async function listarCotacoes(ctx) {
  await espera()
  if (!pode(ctx, 'verCotacoes')) return falha(SEM_ACESSO)
  const ids = idsNoEscopo(ctx)
  return ok(M.cotacoes.filter((c) => ids.has(c.obra_id)).sort((a, b) => b.numero - a.numero).map((c) => ({
    ...c, obra: obraCurta(c.obra_id),
    itens: M.cotacao_itens.filter((i) => i.cotacao_id === c.id).length,
    fornecedores: M.cotacao_fornecedores.filter((f) => f.cotacao_id === c.id).length,
  })))
}

/** Cria uma cotação a partir de solicitações abertas da mesma obra. */
export async function criarCotacao(ctx, solicitacaoIds) {
  await espera(150)
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  const sols = solicitacaoIds.map((id) => porId(M.solicitacoes, id)).filter(Boolean)
  if (!sols.length) return falha('Selecione solicitações.')
  if (sols.some((s) => s.situacao !== 'Aberta')) return falha('Só solicitações Abertas podem ser cotadas.')
  if (new Set(sols.map((s) => s.obra_id)).size > 1) return falha('Selecione solicitações da mesma obra.')
  const obra = porId(M.obras, sols[0].obra_id)
  const c = { id: novoId('cot'), empresa_id: obra.empresa_id, obra_id: obra.id, numero: proximoNumero(M.cotacoes, obra.empresa_id), descricao: sols.map((s) => s.descricao).filter(Boolean).join('; '), data_limite: somarDias(hoje(), 3), situacao: 'Nova', comprador_id: ctx.profile.id, created_at: agora() }
  M.cotacoes.push(c)
  for (const s of sols) {
    s.situacao = 'Em cotação'
    for (const i of M.solicitacao_itens.filter((x) => x.solicitacao_id === s.id && x.situacao === 'Pendente')) {
      i.situacao = 'Em cotação'
      M.cotacao_itens.push({ id: novoId('ci'), cotacao_id: c.id, solicitacao_item_id: i.id, quantidade: i.quantidade })
    }
  }
  return ok(c)
}

export async function obterMapa(ctx, cotacaoId) {
  await espera()
  const c = porId(M.cotacoes, cotacaoId)
  if (!c || !podeVer(ctx, c.obra_id) || !pode(ctx, 'verCotacoes')) return falha(SEM_ACESSO)
  const obra = porId(M.obras, c.obra_id)
  const forn = M.cotacao_fornecedores.filter((f) => f.cotacao_id === c.id).map((f) => ({ ...f, nome: nomeFornecedor(f.fornecedor_id) }))
  const linhas = M.cotacao_itens.filter((i) => i.cotacao_id === c.id).map((ci) => {
    const si = porId(M.solicitacao_itens, ci.solicitacao_item_id)
    const ins = insumoDe(si.insumo_id)
    const orc = M.planilha_item_insumos.find((p) => p.obra_id === c.obra_id && p.insumo_id === si.insumo_id && (!si.planilha_item_id || p.planilha_item_id === si.planilha_item_id))
    const ult = ultimoPago(M.ordem_compra_itens, M.ordens_compra, si.insumo_id)
    const base = M.bases_referencia.find((b) => b.vigente && b.regime === obra.regime_desoneracao && M.base_insumo_precos.some((p) => p.base_id === b.id && p.insumo_id === si.insumo_id))
    const oficial = base ? { preco: M.base_insumo_precos.find((p) => p.base_id === base.id && p.insumo_id === si.insumo_id).preco, fonte: `${base.fonte} ${base.data_base.slice(5, 7)}/${base.data_base.slice(2, 4)}` } : null
    const precos = forn.map((f) => M.cotacao_precos.find((p) => p.cotacao_fornecedor_id === f.id && p.cotacao_item_id === ci.id) ?? null)
    return {
      cotacao_item_id: ci.id, insumo_id: si.insumo_id, planilha_item_id: si.planilha_item_id, solicitacao_item_id: si.id,
      descricao: ins?.descricao, unidade: siglaUnidade(ins?.unidade_id), quantidade: ci.quantidade,
      orcado: orc?.preco_unitario_orcado ?? null,
      ultimo: ult ? { ...ult, fornecedor: nomeFornecedor(ult.fornecedor_id) } : null,
      oficial, precos,
    }
  })
  const sols = [...new Set(M.cotacao_itens.filter((i) => i.cotacao_id === c.id).map((i) => porId(M.solicitacao_itens, i.solicitacao_item_id)?.solicitacao_id))]
    .map((id) => porId(M.solicitacoes, id)?.numero)
  return ok({ cotacao: { ...c, obra: obraCurta(c.obra_id) }, fornecedores: forn, linhas, solicitacoes: sols, editavel: pode(ctx, 'comprar') && cotacaoAberta(c.id) })
}

export async function adicionarFornecedorCotacao(ctx, cotacaoId, fornecedorId) {
  await espera()
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  if (!cotacaoAberta(cotacaoId)) return falha('Esta cotação já virou pedido.')
  if (M.cotacao_fornecedores.some((f) => f.cotacao_id === cotacaoId && f.fornecedor_id === fornecedorId)) return falha('Este fornecedor já está na cotação.')
  M.cotacao_fornecedores.push({ id: novoId('cf'), cotacao_id: cotacaoId, fornecedor_id: fornecedorId, condicao_pagamento: null, prazo_entrega_dias: null, frete: 0, situacao: 'Aguardando' })
  const c = porId(M.cotacoes, cotacaoId); if (c.situacao === 'Nova') c.situacao = 'Enviada'
  return ok(true)
}

/** Grava um preço digitado no mapa (vazio = não cotou). */
const COTACAO_FECHADA = ['Pedido gerado', 'Cancelada']
const cotacaoAberta = (cotacaoId) => { const c = porId(M.cotacoes, cotacaoId); return Boolean(c) && !COTACAO_FECHADA.includes(c.situacao) }

export async function salvarPrecoCotacao(ctx, cotacaoFornecedorId, cotacaoItemId, preco) {
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  if (!cotacaoAberta(porId(M.cotacao_fornecedores, cotacaoFornecedorId)?.cotacao_id)) return falha('Esta cotação já virou pedido.')
  const v = preco === '' || preco === null ? null : Number(String(preco).replace(',', '.'))
  if (v !== null && (Number.isNaN(v) || v < 0)) return falha('Preço inválido.')
  let p = M.cotacao_precos.find((x) => x.cotacao_fornecedor_id === cotacaoFornecedorId && x.cotacao_item_id === cotacaoItemId)
  if (!p) { p = { id: novoId('cp'), cotacao_fornecedor_id: cotacaoFornecedorId, cotacao_item_id: cotacaoItemId, preco_unitario: null, selecionado: false }; M.cotacao_precos.push(p) }
  p.preco_unitario = v
  if (v === null) p.selecionado = false
  const cf = porId(M.cotacao_fornecedores, cotacaoFornecedorId)
  if (v !== null) cf.situacao = 'Respondida'
  const c = porId(M.cotacoes, cf.cotacao_id)
  const todos = M.cotacao_fornecedores.filter((f) => f.cotacao_id === c.id)
  c.situacao = todos.every((f) => f.situacao !== 'Aguardando') ? 'Respondida' : 'Respondida parcialmente'
  return ok(p)
}

export async function salvarCondicoesFornecedor(ctx, cotacaoFornecedorId, campos) {
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  const cf = porId(M.cotacao_fornecedores, cotacaoFornecedorId)
  if (!cotacaoAberta(cf?.cotacao_id)) return falha('Esta cotação já virou pedido.')
  const { condicao_pagamento, prazo_entrega_dias, frete } = campos
  Object.assign(cf, Object.fromEntries(Object.entries({ condicao_pagamento, prazo_entrega_dias, frete }).filter(([, v]) => v !== undefined)))
  return ok(true)
}

/** Marca qual fornecedor leva cada linha. `escolhas`: Map cotacao_item_id → cotacao_fornecedor_id. */
export async function salvarEscolhasMapa(ctx, cotacaoId, escolhas) {
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  if (!cotacaoAberta(cotacaoId)) return falha('Esta cotação já virou pedido.')
  const itens = new Set(M.cotacao_itens.filter((i) => i.cotacao_id === cotacaoId).map((i) => i.id))
  for (const p of M.cotacao_precos.filter((x) => itens.has(x.cotacao_item_id))) p.selecionado = escolhas.get(p.cotacao_item_id) === p.cotacao_fornecedor_id
  return ok(true)
}

/** Gera uma OC por fornecedor com os itens marcados; todas nascem "Em aprovação". */
export async function gerarOrdensDaCotacao(ctx, cotacaoId) {
  await espera(200)
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  const c = porId(M.cotacoes, cotacaoId)
  if (!c || !podeVer(ctx, c.obra_id)) return falha(SEM_ACESSO)
  if (!cotacaoAberta(cotacaoId)) return falha('Esta cotação já virou pedido.')
  const itens = M.cotacao_itens.filter((i) => i.cotacao_id === cotacaoId)
  // Linha que já virou OC (e a OC não foi reprovada nem cancelada) não entra de novo.
  const pendentes = itens.filter((ci) => porId(M.solicitacao_itens, ci.solicitacao_item_id)?.situacao === 'Em cotação')
  const selecoes = []
  for (const ci of pendentes) {
    const p = M.cotacao_precos.find((x) => x.cotacao_item_id === ci.id && x.selecionado && x.preco_unitario !== null)
    if (!p) continue
    const si = porId(M.solicitacao_itens, ci.solicitacao_item_id)
    selecoes.push({ fornecedor_id: porId(M.cotacao_fornecedores, p.cotacao_fornecedor_id).fornecedor_id, cf: p.cotacao_fornecedor_id, insumo_id: si.insumo_id, planilha_item_id: si.planilha_item_id, solicitacao_item_id: si.id, quantidade: ci.quantidade, preco_unitario: p.preco_unitario })
  }
  if (!selecoes.length) return falha(pendentes.length ? 'Marque o fornecedor de pelo menos uma linha (ou use Compra ideal).' : 'Todas as linhas desta cotação já viraram ordem de compra.')
  const geradas = []
  for (const g of agruparOrdensPorFornecedor(selecoes)) {
    const cf = porId(M.cotacao_fornecedores, g.itens[0].cf)
    const total = r2(g.valor_total + Number(cf.frete || 0))
    const oc = { id: novoId('oc'), empresa_id: c.empresa_id, obra_id: c.obra_id, numero: proximoNumero(M.ordens_compra, c.empresa_id), fornecedor_id: g.fornecedor_id, cotacao_id: c.id, valor_total: total, frete: cf.frete || 0, condicao_pagamento: cf.condicao_pagamento, data_entrega_prevista: cf.prazo_entrega_dias ? somarDias(hoje(), cf.prazo_entrega_dias) : null, situacao: 'Em aprovação', created_by: ctx.profile.id, created_at: agora() }
    M.ordens_compra.push(oc)
    for (const i of g.itens) {
      M.ordem_compra_itens.push({ id: novoId('oi'), ordem_compra_id: oc.id, obra_id: c.obra_id, solicitacao_item_id: i.solicitacao_item_id, planilha_item_id: i.planilha_item_id, insumo_id: i.insumo_id, quantidade: i.quantidade, preco_unitario: i.preco_unitario, quantidade_recebida: 0 })
      porId(M.solicitacao_itens, i.solicitacao_item_id).situacao = 'Comprado'
    }
    criarAprovacoes({ empresa_id: c.empresa_id, obra_id: c.obra_id, tipo_documento: 'Ordem de compra', documento_id: oc.id, valor: total, motivo: 'Alçada', criador_id: ctx.profile.id })
    geradas.push(oc)
  }
  c.situacao = situacaoDaCotacao(c.id)
  for (const sid of new Set(itens.map((i) => porId(M.solicitacao_itens, i.solicitacao_item_id).solicitacao_id))) {
    const s = porId(M.solicitacoes, sid)
    if (M.solicitacao_itens.filter((i) => i.solicitacao_id === sid).every((i) => ['Comprado', 'Rejeitado'].includes(i.situacao))) s.situacao = 'Pedido emitido'
  }
  return ok(geradas)
}

// ── Compras: ordens ──────────────────────────────────────────────────────

export async function listarOrdens(ctx, { situacao, obraId } = {}) {
  await espera()
  if (!pode(ctx, 'verOrdens')) return falha(SEM_ACESSO)
  const ids = idsNoEscopo(ctx)
  let l = M.ordens_compra.filter((o) => ids.has(o.obra_id))
  if (situacao) l = l.filter((o) => o.situacao === situacao)
  if (obraId) l = l.filter((o) => o.obra_id === obraId)
  return ok(l.sort((a, b) => b.numero - a.numero).map((o) => ({ ...o, obra: obraCurta(o.obra_id), fornecedor: nomeFornecedor(o.fornecedor_id) })))
}

export async function obterOrdem(ctx, id) {
  await espera()
  const o = porId(M.ordens_compra, id)
  if (!o || !podeVer(ctx, o.obra_id) || !pode(ctx, 'verOrdens')) return falha(SEM_ACESSO)
  return ok({
    ...o, obra: obraCurta(o.obra_id), fornecedor: nomeFornecedor(o.fornecedor_id), criador: nomePessoa(o.created_by),
    itens: M.ordem_compra_itens.filter((i) => i.ordem_compra_id === id).map((i) => { const ins = insumoDe(i.insumo_id); return { ...i, descricao: ins?.descricao, unidade: siglaUnidade(ins?.unidade_id), item_numero: porId(M.planilha_itens, i.planilha_item_id)?.numero ?? '—' } }),
    aprovacoes: M.aprovacoes.filter((a) => a.documento_id === id).sort((a, b) => a.nivel - b.nivel).map((a) => ({ ...a, aprovador: nomePessoa(a.aprovador_id) })),
    recebimentos: M.recebimentos.filter((r) => r.ordem_compra_id === id).map((r) => ({ ...r, recebedor: nomePessoa(r.recebido_por) })),
  })
}

/** Recebimento total ou parcial. quantidades: { ordem_compra_item_id: qtd }. */
export async function registrarRecebimento(ctx, ordemId, quantidades, { notaFiscalId = null, data = hoje() } = {}) {
  await espera(150)
  const o = porId(M.ordens_compra, ordemId)
  if (!o) return falha('Ordem não encontrada.')
  const autorizado = pode(ctx, 'receberMaterial') && (role(ctx) !== 'Engenheiro' || membroDaObra(ctx, o.obra_id))
  if (!autorizado) return falha(SEM_ACESSO)
  if (!OC_RECEBIVEL.includes(o.situacao)) return falha('Só ordem aprovada pode ser recebida.')
  const itens = M.ordem_compra_itens.filter((i) => i.ordem_compra_id === ordemId)
  const lanc = []
  for (const i of itens) {
    const q = Number(quantidades[i.id] || 0)
    if (q < 0) return falha('Quantidade inválida.')
    if (i.quantidade_recebida + q > i.quantidade + 1e-9) return falha('A quantidade recebida passa do pedido.')
    if (q > 0) lanc.push({ ordem_compra_item_id: i.id, quantidade: q })
  }
  if (!lanc.length) return falha('Informe a quantidade recebida.')
  for (const l of lanc) porId(M.ordem_compra_itens, l.ordem_compra_item_id).quantidade_recebida += l.quantidade
  M.recebimentos.push({ id: novoId('rc'), ordem_compra_id: ordemId, nota_fiscal_id: notaFiscalId, data, recebido_por: ctx.profile.id, itens: lanc })
  o.situacao = situacaoAposRecebimento(itens) ?? o.situacao
  if (o.situacao === 'Recebida') {
    for (const sid of new Set(itens.map((i) => porId(M.solicitacao_itens, i.solicitacao_item_id)?.solicitacao_id).filter(Boolean))) porId(M.solicitacoes, sid).situacao = 'Recebida'
  }
  return ok(o)
}

/** Pela tela só se envia ou cancela; Aprovada e Não aprovada vêm da aprovação, Recebida do recebimento. */
export async function mudarSituacaoOrdem(ctx, ordemId, situacao) {
  await espera()
  const o = porId(M.ordens_compra, ordemId)
  if (!o || !pode(ctx, 'comprar') || !podeVer(ctx, o.obra_id)) return falha(SEM_ACESSO)
  if (situacao === 'Enviada') {
    if (o.situacao !== 'Aprovada') return falha('Só ordem aprovada pode ser enviada ao fornecedor.')
  } else if (situacao === 'Cancelada') {
    if (!['Em aprovação', 'Aprovada', 'Enviada'].includes(o.situacao)) return falha('Ordem com recebimento, já cancelada ou não aprovada não pode ser cancelada.')
  } else return falha('Esta mudança de situação não é feita por aqui.')
  o.situacao = situacao
  if (situacao === 'Cancelada') {
    for (const a of M.aprovacoes.filter((x) => x.documento_id === ordemId && x.situacao === 'Pendente')) Object.assign(a, { situacao: 'Reprovado', justificativa: 'Ordem cancelada.', respondido_em: agora() })
    devolverItensDaOrdem(o)
  }
  return ok(o)
}

/** OC reprovada ou cancelada: as linhas da solicitação voltam a ser cotáveis. */
function devolverItensDaOrdem(o) {
  for (const oi of M.ordem_compra_itens.filter((i) => i.ordem_compra_id === o.id)) {
    const si = porId(M.solicitacao_itens, oi.solicitacao_item_id)
    if (si?.situacao !== 'Comprado') continue
    si.situacao = 'Em cotação'
    const s = porId(M.solicitacoes, si.solicitacao_id)
    if (s && s.situacao === 'Pedido emitido') s.situacao = 'Em cotação'
  }
  if (o.cotacao_id && porId(M.cotacoes, o.cotacao_id)) porId(M.cotacoes, o.cotacao_id).situacao = situacaoDaCotacao(o.cotacao_id)
}

/** Pedido gerado quando toda linha virou OC viva; parcial quando só parte; senão volta a Respondida. */
function situacaoDaCotacao(cotacaoId) {
  const sits = M.cotacao_itens.filter((i) => i.cotacao_id === cotacaoId).map((i) => porId(M.solicitacao_itens, i.solicitacao_item_id)?.situacao)
  const compradas = sits.filter((x) => x === 'Comprado').length
  if (compradas === 0) return 'Respondida'
  return sits.every((x) => x === 'Comprado' || x === 'Rejeitado') ? 'Pedido gerado' : 'Pedido parcial'
}

// ── Contratos de empreiteiro ─────────────────────────────────────────────

export async function listarContratos(ctx, { obraId } = {}) {
  await espera()
  if (!pode(ctx, 'verOrdens')) return falha(SEM_ACESSO)
  const ids = idsNoEscopo(ctx)
  let l = M.contratos.filter((c) => ids.has(c.obra_id))
  if (obraId) l = l.filter((c) => c.obra_id === obraId)
  return ok(l.sort((a, b) => b.numero - a.numero).map((c) => {
    const medido = M.medicoes_contrato.filter((m) => m.contrato_id === c.id && m.situacao !== 'Em elaboração').reduce((s, m) => s + Number(m.valor), 0)
    return { ...c, obra: obraCurta(c.obra_id), fornecedor: nomeFornecedor(c.fornecedor_id), medido_pct: c.valor_total ? (medido / c.valor_total) * 100 : 0 }
  }))
}

export async function obterContrato(ctx, id) {
  await espera()
  const c = porId(M.contratos, id)
  if (!c || !podeVer(ctx, c.obra_id) || !pode(ctx, 'verOrdens')) return falha(SEM_ACESSO)
  const itens = M.contrato_itens.filter((i) => i.contrato_id === id).map((i) => { const it = porId(M.planilha_itens, i.planilha_item_id); return { ...i, numero: it?.numero, descricao: it?.descricao, unidade: siglaUnidade(it?.unidade_id), valor: r2(i.quantidade * i.preco_unitario) } })
  const meds = M.medicoes_contrato.filter((m) => m.contrato_id === id).sort((a, b) => a.numero - b.numero).map((m) => ({ ...m, itens: M.medicao_contrato_itens.filter((x) => x.medicao_contrato_id === m.id) }))
  return ok({ ...c, obra: obraCurta(c.obra_id), fornecedor: nomeFornecedor(c.fornecedor_id), itens, medicoes: meds, aprovacoes: M.aprovacoes.filter((a) => a.documento_id === id).map((a) => ({ ...a, aprovador: nomePessoa(a.aprovador_id) })) })
}

export async function salvarContrato(ctx, { obra_id, fornecedor_id, objeto, retencao_percentual, data_inicio, data_fim, itens }) {
  await espera(200)
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  if (!obra_id) return falha('Escolha a obra.')
  if (!podeVer(ctx, obra_id)) return falha(SEM_ACESSO)
  if (!fornecedor_id) return falha('Escolha o empreiteiro.')
  if (!objeto?.trim()) return falha('Descreva o objeto do contrato.')
  const validos = (itens ?? []).filter((i) => i.planilha_item_id && Number(i.quantidade) > 0 && Number(i.preco_unitario) > 0)
  if (!validos.length) return falha('Inclua pelo menos um item da planilha com quantidade e preço.')
  const obra = porId(M.obras, obra_id)
  const valor = r2(validos.reduce((s, i) => s + Number(i.quantidade) * Number(i.preco_unitario), 0))
  const c = { id: novoId('ct'), empresa_id: obra.empresa_id, obra_id, numero: proximoNumero(M.contratos, obra.empresa_id), fornecedor_id, objeto: objeto.trim(), valor_total: valor, retencao_percentual: Number(retencao_percentual) || null, data_inicio: data_inicio || null, data_fim: data_fim || null, situacao: 'Em aprovação', arquivo_path: null, created_by: ctx.profile.id, created_at: agora() }
  M.contratos.push(c)
  for (const i of validos) M.contrato_itens.push({ id: novoId('cti'), contrato_id: c.id, obra_id, planilha_item_id: i.planilha_item_id, quantidade: Number(i.quantidade), preco_unitario: Number(i.preco_unitario) })
  criarAprovacoes({ empresa_id: obra.empresa_id, obra_id, tipo_documento: 'Contrato', documento_id: c.id, valor, motivo: 'Alçada', criador_id: ctx.profile.id })
  return ok(c)
}

/** Medição de empreiteiro: Aprovada gera o documento a pagar. */
export async function salvarMedicaoContrato(ctx, contratoId, { periodo_inicio, periodo_fim, quantidades }) {
  await espera(150)
  const c = porId(M.contratos, contratoId)
  if (!c || !editaObra(ctx, c.obra_id)) return falha(SEM_ACESSO)
  if (c.situacao !== 'Ativo') return falha('Só contrato ativo pode ser medido.')
  const itens = M.contrato_itens.filter((i) => i.contrato_id === contratoId)
  const linhas = itens.map((i) => ({ i, q: Number(quantidades[i.id] || 0) })).filter((x) => x.q > 0)
  if (!linhas.length) return falha('Informe a quantidade medida.')
  for (const { i, q } of linhas) {
    const ja = M.medicao_contrato_itens.filter((x) => x.contrato_item_id === i.id).reduce((s, x) => s + Number(x.quantidade_medida), 0)
    if (ja + q > i.quantidade + 1e-9) return falha('A medição passa da quantidade contratada.')
  }
  const valor = r2(linhas.reduce((s, x) => s + x.q * x.i.preco_unitario, 0))
  const m = { id: novoId('mc'), contrato_id: contratoId, obra_id: c.obra_id, numero: Math.max(0, ...M.medicoes_contrato.filter((x) => x.contrato_id === contratoId).map((x) => x.numero)) + 1, periodo_inicio, periodo_fim, situacao: 'Em elaboração', valor, retencao: r2(valor * (Number(c.retencao_percentual) || 0) / 100) }
  M.medicoes_contrato.push(m)
  for (const { i, q } of linhas) M.medicao_contrato_itens.push({ id: novoId('mci'), medicao_contrato_id: m.id, contrato_item_id: i.id, quantidade_medida: q, valor: r2(q * i.preco_unitario) })
  return ok(m)
}

export async function aprovarMedicaoContrato(ctx, medicaoContratoId) {
  await espera(150)
  const m = porId(M.medicoes_contrato, medicaoContratoId)
  if (!m || !pode(ctx, 'aprovarMedicaoContrato') || !podeVer(ctx, m.obra_id)) return falha(SEM_ACESSO)
  if (m.situacao !== 'Em elaboração') return falha('Esta medição já foi aprovada.')
  const c = porId(M.contratos, m.contrato_id)
  m.situacao = 'Aprovada'
  // Igual à conta a receber: valor_total é o bruto, a caução fica em retenções e a parcela é o líquido.
  const retencoes = m.retencao ? { Caução: m.retencao } : null
  const d = { id: novoId('df'), empresa_id: c.empresa_id, obra_id: c.obra_id, natureza: 'A pagar', tipo: 'Recibo', numero: `MC${m.numero}`, fornecedor_id: c.fornecedor_id, orgao_id: null, ordem_compra_id: null, contrato_id: c.id, nota_fiscal_id: null, medicao_id: null, descricao: `Medição ${m.numero} — contrato ${c.numero}`, valor_total: m.valor, retencoes, plano_conta_id: 'pc-23', situacao: 'A pagar', created_at: agora() }
  M.documentos_financeiros.push(d)
  M.parcelas.push(novaParcela(d.id, 1, somarDias(hoje(), 10), liquido(m.valor, retencoes)))
  // O custo vai para cada item da planilha medido, pelo valor medido dele.
  for (const mi of M.medicao_contrato_itens.filter((x) => x.medicao_contrato_id === m.id)) {
    M.apropriacoes.push({ id: novoId('apr'), documento_id: d.id, obra_id: c.obra_id, planilha_item_id: porId(M.contrato_itens, mi.contrato_item_id)?.planilha_item_id ?? null, insumo_id: null, valor: mi.valor })
  }
  return ok(m)
}

// ── Aprovações ───────────────────────────────────────────────────────────

function criarAprovacoes({ empresa_id, obra_id, tipo_documento, documento_id, valor, motivo, criador_id }) {
  const diretoria = M.profiles.filter((p) => p.role === 'Diretoria' && p.ativo).map((p) => p.id)
  let niveis = niveisNecessarios(M.alcadas_aprovacao, { empresa_id, tipo_documento, valor })
  // Sem alçada configurada para o caso: um nível, com alguém da Diretoria que não seja quem criou.
  if (!niveis.length) niveis = [{ nivel: 1, aprovador_id: diretoria.find((id) => id !== criador_id) ?? diretoria[0], obrigatorio: true }]
  niveis = trocarAprovadorCriador(niveis, criador_id, diretoria)
  for (const n of niveis) M.aprovacoes.push({ id: novoId('ap'), empresa_id, obra_id, tipo_documento, documento_id, valor, motivo, nivel: n.nivel, aprovador_id: n.aprovador_id, obrigatorio: n.obrigatorio !== false, situacao: 'Pendente', justificativa: null, respondido_em: null, created_at: agora() })
}

function documentoDaAprovacao(a) {
  if (a.tipo_documento === 'Ordem de compra') { const o = porId(M.ordens_compra, a.documento_id); return o && { numero: o.numero, fornecedor: nomeFornecedor(o.fornecedor_id), criador_id: o.created_by, situacao: o.situacao } }
  if (a.tipo_documento === 'Contrato') { const c = porId(M.contratos, a.documento_id); return c && { numero: c.numero, fornecedor: nomeFornecedor(c.fornecedor_id), criador_id: c.created_by, situacao: c.situacao } }
  if (a.tipo_documento === 'Solicitação fora do orçado') { const s = porId(M.solicitacoes, a.documento_id); return s && { numero: s.numero, fornecedor: '—', criador_id: s.solicitante_id, situacao: s.situacao } }
  return { numero: '—', fornecedor: '—', criador_id: null, situacao: '—' }
}

/** Saldo do orçamento (R$) dos insumos do documento depois da compra. */
function saldoDepois(a) {
  const itens = a.tipo_documento === 'Ordem de compra'
    ? M.ordem_compra_itens.filter((i) => i.ordem_compra_id === a.documento_id)
    : a.tipo_documento === 'Solicitação fora do orçado' ? M.solicitacao_itens.filter((i) => i.solicitacao_id === a.documento_id) : []
  if (!itens.length) return null
  let saldo = 0
  for (const insumo of new Set(itens.map((i) => i.insumo_id))) {
    const orc = M.planilha_item_insumos.filter((p) => p.obra_id === a.obra_id && p.insumo_id === insumo)
    const orcR = orc.reduce((s, p) => s + p.quantidade_orcada * Number(p.preco_unitario_orcado || 0), 0)
    const comprado = M.ordem_compra_itens.filter((i) => i.obra_id === a.obra_id && i.insumo_id === insumo &&
      !['Cancelada', 'Não aprovada'].includes(porId(M.ordens_compra, i.ordem_compra_id)?.situacao)).reduce((s, i) => s + i.quantidade * i.preco_unitario, 0)
    const deste = a.tipo_documento === 'Solicitação fora do orçado'
      ? itens.filter((i) => i.insumo_id === insumo).reduce((s, i) => s + i.quantidade * precoDeReferencia(a.obra_id, insumo, i.planilha_item_id), 0) : 0
    saldo += orcR - comprado - deste
  }
  return r2(saldo)
}

/** aba: 'pendentes' (as minhas, para responder) | 'aprovadas' | 'reprovadas'. */
export async function listarAprovacoes(ctx, aba = 'pendentes') {
  await espera()
  if (!pode(ctx, 'aprovar')) return falha(SEM_ACESSO)
  const ids = idsNoEscopo(ctx)
  const daEscopo = M.aprovacoes.filter((a) => ids.has(a.obra_id))
  const filtro = { pendentes: (a) => a.situacao === 'Pendente' && a.aprovador_id === ctx.profile.id, aprovadas: (a) => a.situacao === 'Aprovado', reprovadas: (a) => a.situacao === 'Reprovado' }[aba]
  const h = hoje()
  return ok(daEscopo.filter(filtro).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((a) => {
    const doc = documentoDaAprovacao(a) ?? {}
    const outros = daEscopo.filter((x) => x.documento_id === a.documento_id && x.id !== a.id).sort((x, y) => x.nivel - y.nivel).map((x) => `${nomePessoa(x.aprovador_id)}: ${x.situacao.toLowerCase()}`)
    const resp = podeResponder(a, ctx.profile.id, doc.criador_id)
    return { ...a, obra: obraCurta(a.obra_id), aprovador: nomePessoa(a.aprovador_id), numero: doc.numero, fornecedor: doc.fornecedor, solicitante: nomePessoa(doc.criador_id), dias: diasEntre(a.created_at.slice(0, 10), h), outros, saldo_depois: saldoDepois(a), pode: resp.pode, motivo_bloqueio: resp.motivo }
  }))
}

/** Aprovar ou reprovar uma ou várias linhas. Reprovar exige justificativa. */
export async function responderAprovacoes(ctx, ids, decisao, justificativa) {
  await espera(200)
  if (!pode(ctx, 'aprovar')) return falha(SEM_ACESSO)
  const erro = validarResposta(decisao, justificativa)
  if (erro) return falha(erro)
  const recusadas = []
  for (const id of ids) {
    const a = porId(M.aprovacoes, id)
    if (!a || !podeVer(ctx, a.obra_id)) { recusadas.push('Aprovação fora do seu acesso.'); continue }
    const doc = documentoDaAprovacao(a) ?? {}
    const r = podeResponder(a, ctx.profile.id, doc.criador_id)
    if (!r.pode) { recusadas.push(`${a.tipo_documento} ${doc.numero}: ${r.motivo}`); continue }
    Object.assign(a, { situacao: decisao, justificativa: justificativa?.trim() || null, respondido_em: agora() })
    const linhas = M.aprovacoes.filter((x) => x.documento_id === a.documento_id)
    const resultado = resultadoDocumento(linhas)
    const nova = situacaoDoDocumento(a.tipo_documento, resultado)
    if (!nova) continue
    const lista = { 'Ordem de compra': M.ordens_compra, Contrato: M.contratos, 'Solicitação fora do orçado': M.solicitacoes }[a.tipo_documento]
    const d = lista && porId(lista, a.documento_id)
    if (d) d.situacao = nova
    if (d && a.tipo_documento === 'Ordem de compra' && resultado === 'Reprovado') devolverItensDaOrdem(d)
    if (resultado === 'Reprovado') for (const x of linhas.filter((l) => l.situacao === 'Pendente')) Object.assign(x, { situacao: 'Reprovado', justificativa: 'Reprovado em outro nível.', respondido_em: agora() })
    if (a.tipo_documento === 'Solicitação fora do orçado' && resultado === 'Reprovado') {
      for (const i of M.solicitacao_itens.filter((x) => x.solicitacao_id === a.documento_id)) i.situacao = 'Rejeitado'
    }
  }
  if (recusadas.length === ids.length) return falha(recusadas.join(' · '))
  return ok({ recusadas })
}

// ── Notas fiscais e conciliação ──────────────────────────────────────────

export async function listarNotas(ctx, { situacoes } = {}) {
  await espera()
  if (!pode(ctx, 'verNotas')) return falha(SEM_ACESSO)
  const ids = idsNoEscopo(ctx)
  let l = M.notas_fiscais.filter((n) => (n.obra_id ? ids.has(n.obra_id) : empresaNoEscopo(ctx, n.empresa_id)))
  if (situacoes?.length) l = l.filter((n) => situacoes.includes(n.situacao))
  return ok(l.sort((a, b) => b.data_emissao.localeCompare(a.data_emissao)).map((n) => ({
    ...n, empresa: porId(M.empresas, n.empresa_id)?.nome_curto, emitente: nomeFornecedor(n.fornecedor_id),
    oc_numero: porId(M.ordens_compra, n.ordem_compra_id)?.numero ?? null,
  })))
}

export async function obterConciliacao(ctx, notaId) {
  await espera()
  const n = porId(M.notas_fiscais, notaId)
  if (!n || !pode(ctx, 'verNotas')) return falha(SEM_ACESSO)
  if (n.obra_id ? !podeVer(ctx, n.obra_id) : !empresaNoEscopo(ctx, n.empresa_id)) return falha(SEM_ACESSO)
  const ocItens = n.ordem_compra_id ? M.ordem_compra_itens.filter((i) => i.ordem_compra_id === n.ordem_compra_id) : []
  const casado = casarNota(M.nota_itens.filter((i) => i.nota_fiscal_id === notaId).sort((a, b) => a.numero_item - b.numero_item), ocItens, jaConciliado(n))
  const usados = new Set(casado.itens.map((i) => i.ordem_compra_item_id).filter(Boolean))
  const ocsAbertas = M.ordens_compra.filter((o) => o.empresa_id === n.empresa_id && o.fornecedor_id === n.fornecedor_id && OC_RECEBIVEL.includes(o.situacao) && podeVer(ctx, o.obra_id))
  return ok({
    nota: { ...n, emitente: nomeFornecedor(n.fornecedor_id), empresa: porId(M.empresas, n.empresa_id)?.nome_curto, oc_numero: porId(M.ordens_compra, n.ordem_compra_id)?.numero ?? null },
    itens: casado.itens.map((i) => {
      const o = ocItens.find((x) => x.id === i.ordem_compra_item_id)
      return { ...i, oc: o ? { ...o, descricao: insumoDe(o.insumo_id)?.descricao, unidade: siglaUnidade(insumoDe(o.insumo_id)?.unidade_id) } : null }
    }),
    podeConfirmar: casado.podeConfirmar && n.situacao !== 'Conciliada',
    situacaoCalculada: casado.situacao,
    ocItensLivres: ocItens.filter((i) => !usados.has(i.id)).map((i) => ({ ...i, descricao: insumoDe(i.insumo_id)?.descricao })),
    ocsAbertas: ocsAbertas.map((o) => ({ id: o.id, numero: o.numero, valor_total: o.valor_total })),
  })
}

/** Liga a nota a uma OC (quando chegou sem) ou um item "Sem par" a um item da OC. */
export async function vincularNota(ctx, notaId, { ordemId, notaItemId, ordemItemId }) {
  await espera()
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  const n = porId(M.notas_fiscais, notaId)
  if (!n || !empresaNoEscopo(ctx, n.empresa_id)) return falha(SEM_ACESSO)
  if (n.situacao === 'Conciliada') return falha('Nota já conciliada.')
  if (ordemId) {
    const o = porId(M.ordens_compra, ordemId)
    // Só OC da mesma empresa e do mesmo fornecedor da nota.
    if (!o || o.empresa_id !== n.empresa_id || o.fornecedor_id !== n.fornecedor_id || !podeVer(ctx, o.obra_id)) return falha('Esta OC não é do fornecedor nem da empresa da nota.')
    n.ordem_compra_id = ordemId; n.obra_id = o.obra_id
  }
  if (notaItemId) {
    const ni = porId(M.nota_itens, notaItemId)
    const oi = porId(M.ordem_compra_itens, ordemItemId)
    if (!ni || ni.nota_fiscal_id !== notaId || !oi || oi.ordem_compra_id !== n.ordem_compra_id) return falha('Este item não é da OC ligada à nota.')
    ni.ordem_compra_item_id = ordemItemId; ni.insumo_id = oi.insumo_id
  }
  const ocItens = n.ordem_compra_id ? M.ordem_compra_itens.filter((i) => i.ordem_compra_id === n.ordem_compra_id) : []
  const c = casarNota(M.nota_itens.filter((i) => i.nota_fiscal_id === notaId), ocItens, jaConciliado(n))
  for (const i of c.itens) porId(M.nota_itens, i.id).situacao_casamento = i.situacao_casamento
  if (n.situacao !== 'Conciliada') n.situacao = c.situacao
  return ok(true)
}

/** Confirmar: grava o recebimento, cria o documento a pagar com as parcelas e guarda os vínculos. */
export async function confirmarConciliacao(ctx, notaId) {
  await espera(200)
  if (!pode(ctx, 'comprar')) return falha(SEM_ACESSO)
  const n = porId(M.notas_fiscais, notaId)
  if (!n || !empresaNoEscopo(ctx, n.empresa_id)) return falha(SEM_ACESSO)
  if (n.situacao === 'Conciliada') return falha('Nota já conciliada.')
  if (!n.ordem_compra_id) return falha('Ligue a nota a uma OC antes de confirmar.')
  const ocItens = M.ordem_compra_itens.filter((i) => i.ordem_compra_id === n.ordem_compra_id)
  const c = casarNota(M.nota_itens.filter((i) => i.nota_fiscal_id === notaId), ocItens, jaConciliado(n))
  if (!c.podeConfirmar) return falha('Só dá para confirmar com todos os itens casados e as quantidades iguais.')
  // Recebe o que a nota traz e ainda não foi recebido na obra (o engenheiro pode ter recebido antes).
  const quantidades = {}
  for (const i of c.itens) {
    const oi = porId(M.ordem_compra_itens, i.ordem_compra_item_id)
    const falta = Math.min(Number(i.quantidade), oi.quantidade - oi.quantidade_recebida)
    if (falta > 0) quantidades[oi.id] = falta
  }
  if (Object.keys(quantidades).length) {
    const rec = await registrarRecebimento(ctx, n.ordem_compra_id, quantidades, { notaFiscalId: n.id, data: hoje() })
    if (rec.erro) return rec
  }
  const oc = porId(M.ordens_compra, n.ordem_compra_id)
  // A conta a pagar que nasceu prevista da OC vira a da nota; senão, nasce agora.
  let d = M.documentos_financeiros.find((x) => x.ordem_compra_id === oc.id && x.situacao === 'Prevista')
  if (!d) {
    d = { id: novoId('df'), empresa_id: n.empresa_id, obra_id: oc.obra_id, natureza: 'A pagar', tipo: 'Nota fiscal', fornecedor_id: n.fornecedor_id, orgao_id: null, ordem_compra_id: oc.id, contrato_id: null, medicao_id: null, retencoes: null, plano_conta_id: 'pc-21', created_at: agora() }
    M.documentos_financeiros.push(d)
    // Apropria o que esta nota cobra, item a item.
    for (const i of c.itens) {
      const oi = porId(M.ordem_compra_itens, i.ordem_compra_item_id)
      M.apropriacoes.push({ id: novoId('apr'), documento_id: d.id, obra_id: oc.obra_id, planilha_item_id: oi.planilha_item_id, insumo_id: oi.insumo_id, valor: r2(Number(i.quantidade) * Number(i.preco_unitario)) })
    }
  }
  Object.assign(d, { numero: n.numero, nota_fiscal_id: n.id, descricao: `NF ${n.numero} — OC ${oc.numero}`, valor_total: n.valor_total, situacao: 'A pagar' })
  for (let i = M.parcelas.length - 1; i >= 0; i--) if (M.parcelas[i].documento_id === d.id && M.parcelas[i].situacao === 'Aberta') M.parcelas.splice(i, 1)
  const dups = n.duplicatas?.length ? n.duplicatas : [{ numero: '1', vencimento: somarDias(hoje(), 28), valor: n.valor_total }]
  dups.forEach((dp, k) => M.parcelas.push(novaParcela(d.id, k + 1, dp.vencimento, dp.valor)))
  for (const i of M.nota_itens.filter((x) => x.nota_fiscal_id === notaId && x.codigo_fornecedor && x.insumo_id)) {
    if (!M.vinculos_fornecedor_insumo.some((v) => v.fornecedor_id === n.fornecedor_id && v.codigo_fornecedor === i.codigo_fornecedor)) {
      M.vinculos_fornecedor_insumo.push({ id: novoId('vf'), fornecedor_id: n.fornecedor_id, codigo_fornecedor: i.codigo_fornecedor, descricao_fornecedor: i.descricao, insumo_id: i.insumo_id, fator_conversao: 1, confirmado_por: ctx.profile.id, created_at: agora() })
    }
  }
  n.situacao = 'Conciliada'
  return ok(true)
}

/** Quanto de cada item da OC outras notas já conciliaram. */
function jaConciliado(nota) {
  const outras = new Set(M.notas_fiscais.filter((x) => x.id !== nota.id && x.situacao === 'Conciliada' && x.ordem_compra_id === nota.ordem_compra_id).map((x) => x.id))
  const m = new Map()
  for (const i of M.nota_itens) if (outras.has(i.nota_fiscal_id) && i.ordem_compra_item_id) m.set(i.ordem_compra_item_id, (m.get(i.ordem_compra_item_id) ?? 0) + Number(i.quantidade))
  return m
}

// ── Financeiro ───────────────────────────────────────────────────────────

function novaParcela(documentoId, numero, vencimento, valor) {
  return { id: novoId('pa'), documento_id: documentoId, numero, vencimento, valor: r2(valor), situacao: 'Aberta', conta_bancaria_id: null, data_programada: null, data_pagamento: null, valor_pago: null, comprovante_path: null, baixado_por: null }
}

/** Confere a seleção antes de programar ou baixar: parcela aberta, documento liberado, empresa no escopo. */
function conferirParcelas(ctx, ids) {
  if (!ids?.length) return 'Selecione as parcelas.'
  for (const id of ids) {
    const p = porId(M.parcelas, id)
    const d = p && porId(M.documentos_financeiros, p.documento_id)
    if (!d || !empresaNoEscopo(ctx, d.empresa_id)) return SEM_ACESSO
    if (PARCELA_FECHADA.includes(p.situacao)) return 'Há parcelas já pagas ou canceladas na seleção.'
    if (!parcelaMovimentavel(p, d)) return `${d.descricao} está ${d.situacao.toLowerCase()}: só documento liberado é programado ou baixado.`
  }
  return null
}

function linhasParcelas(ctx, natureza) {
  const ids = idsNoEscopo(ctx)
  const h = hoje()
  return M.parcelas.map((p) => ({ p, d: porId(M.documentos_financeiros, p.documento_id) }))
    .filter(({ d }) => d && d.natureza === natureza && (d.obra_id ? ids.has(d.obra_id) : empresaNoEscopo(ctx, d.empresa_id)))
    .map(({ p, d }) => {
      const sit = situacaoParcela(p, d, h)
      return {
        ...p, ...sit, documento: d, empresa: porId(M.empresas, d.empresa_id)?.nome_curto, obra: d.obra_id ? obraCurta(d.obra_id) : '—',
        fornecedor: d.fornecedor_id ? nomeFornecedor(d.fornecedor_id) : d.orgao_id ? porId(M.orgaos, d.orgao_id)?.sigla : '—',
        descricao: d.descricao, documento_rotulo: [d.tipo, d.numero].filter(Boolean).join(' '),
        conta: porId(M.contas_bancarias, p.conta_bancaria_id)?.descricao ?? null,
        parcela_rotulo: M.parcelas.filter((x) => x.documento_id === d.id).length > 1 ? `${p.numero}/${M.parcelas.filter((x) => x.documento_id === d.id).length}` : '',
      }
    })
}

/** Contas a pagar (parcelas). Comprador vê só as nascidas de OC, sem editar. */
export async function listarContasPagar(ctx, { de, ate, situacao, obraId, fornecedorId } = {}) {
  await espera()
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
}

export async function listarContasReceber(ctx, { situacao } = {}) {
  await espera()
  if (!pode(ctx, 'verContasReceber')) return falha(SEM_ACESSO)
  let l = linhasParcelas(ctx, 'A receber').map((x) => ({ ...x, bruto: x.documento.valor_total, retencoes: x.documento.retencoes, liquido: liquido(x.documento.valor_total, x.documento.retencoes), medicao: porId(M.medicoes, x.documento.medicao_id)?.numero ?? null }))
  if (situacao) l = l.filter((x) => x.situacao === situacao)
  return ok(l.sort((a, b) => a.vencimento.localeCompare(b.vencimento)))
}

const podeBaixar = (ctx) => pode(ctx, 'movimentarFinanceiro')

export async function programarParcelas(ctx, ids, { contaBancariaId, data }) {
  await espera(150)
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  if (!contaBancariaId || !data) return falha('Escolha a conta e a data.')
  const conta = porId(M.contas_bancarias, contaBancariaId)
  if (!conta || !empresaNoEscopo(ctx, conta.empresa_id)) return falha(SEM_ACESSO)
  const erro = conferirParcelas(ctx, ids)
  if (erro) return falha(erro)
  for (const id of ids) {
    const d = porId(M.documentos_financeiros, porId(M.parcelas, id).documento_id)
    if (d.empresa_id !== conta.empresa_id) return falha(`A parcela de ${d.descricao} é de outra empresa: escolha uma conta da mesma empresa.`)
  }
  for (const id of ids) Object.assign(porId(M.parcelas, id), { situacao: 'Programada', conta_bancaria_id: contaBancariaId, data_programada: data })
  return ok(true)
}

export async function baixarParcelas(ctx, ids, { data, valorPago, comprovante }) {
  await espera(150)
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  if (!data) return falha('Informe a data de pagamento.')
  if (ids?.length > 1 && valorPago) return falha('Em lote, cada parcela é baixada pelo próprio valor.')
  const erro = conferirParcelas(ctx, ids)
  if (erro) return falha(erro)
  for (const id of ids) {
    const p = porId(M.parcelas, id)
    const d = porId(M.documentos_financeiros, p.documento_id)
    const receber = d.natureza === 'A receber'
    Object.assign(p, { situacao: receber ? 'Recebida' : 'Paga', data_pagamento: data, valor_pago: Number(valorPago) || p.valor, comprovante_path: comprovante?.name ?? null, baixado_por: ctx.profile.id, conta_bancaria_id: p.conta_bancaria_id ?? M.contas_bancarias.find((c) => c.empresa_id === d.empresa_id)?.id })
    if (M.parcelas.filter((x) => x.documento_id === d.id).every((x) => PARCELA_FECHADA.includes(x.situacao))) d.situacao = receber ? 'Recebida' : 'Paga'
  }
  return ok(true)
}

export async function cancelarDocumentoFinanceiro(ctx, documentoId) {
  await espera()
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  const d = porId(M.documentos_financeiros, documentoId)
  if (!d || !empresaNoEscopo(ctx, d.empresa_id)) return falha(SEM_ACESSO)
  if (M.parcelas.some((p) => p.documento_id === documentoId && ['Paga', 'Recebida'].includes(p.situacao))) return falha('Documento com parcela paga não pode ser cancelado.')
  d.situacao = 'Cancelada'
  for (const p of M.parcelas.filter((x) => x.documento_id === documentoId)) p.situacao = 'Cancelada'
  return ok(true)
}

/** Novo documento a pagar (avulso: VT, aluguel, folha…), sempre apropriado a obra + item/etapa. */
export async function salvarDocumentoPagar(ctx, d) {
  await espera(200)
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  const obra = porId(M.obras, d.obra_id)
  if (!obra) return falha('Escolha a obra.')
  if (!podeVer(ctx, obra.id)) return falha(SEM_ACESSO)
  if (!d.descricao?.trim()) return falha('Descreva o documento.')
  const valor = Number(d.valor_total)
  if (!(valor > 0)) return falha('Informe o valor.')
  const n = Math.max(1, Number(d.parcelas) || 1)
  if (!d.vencimento) return falha('Informe o primeiro vencimento.')
  if (!d.plano_conta_id) return falha('Escolha a conta do plano de contas.')
  if (!d.planilha_item_id) return falha('Escolha o item ou a etapa da planilha (apropriação).')
  const doc = { id: novoId('df'), empresa_id: obra.empresa_id, obra_id: obra.id, natureza: 'A pagar', tipo: d.tipo || 'Outro', numero: d.numero || null, fornecedor_id: d.fornecedor_id || null, orgao_id: null, ordem_compra_id: null, contrato_id: null, nota_fiscal_id: null, medicao_id: null, descricao: d.descricao.trim(), valor_total: valor, retencoes: null, plano_conta_id: d.plano_conta_id, situacao: 'A pagar', created_at: agora() }
  M.documentos_financeiros.push(doc)
  const base = Math.floor((valor / n) * 100) / 100
  for (let k = 0; k < n; k++) {
    const v = k === n - 1 ? r2(valor - base * (n - 1)) : base
    M.parcelas.push(novaParcela(doc.id, k + 1, somarDias(d.vencimento, 30 * k), v))
  }
  M.apropriacoes.push({ id: novoId('apr'), documento_id: doc.id, obra_id: obra.id, planilha_item_id: d.planilha_item_id, insumo_id: null, valor })
  return ok(doc)
}

/** Movimentos para o fluxo: pagos/recebidos pela data real; abertos e programados pela data prevista. */
export async function movimentosDoFluxo(ctx, { contaBancariaId } = {}) {
  await espera()
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  if (contaBancariaId && !empresaNoEscopo(ctx, porId(M.contas_bancarias, contaBancariaId)?.empresa_id)) return falha(SEM_ACESSO)
  const emp = ctx.empresaId
  const l = M.parcelas.map((p) => ({ p, d: porId(M.documentos_financeiros, p.documento_id) }))
    .filter(({ p, d }) => d && p.situacao !== 'Cancelada' && d.situacao !== 'Prevista' && (!emp || d.empresa_id === emp) &&
      (!contaBancariaId || p.conta_bancaria_id === contaBancariaId || (!p.conta_bancaria_id && porId(M.contas_bancarias, contaBancariaId).empresa_id === d.empresa_id)))
    .map(({ p, d }) => {
      const realizado = ['Paga', 'Recebida'].includes(p.situacao)
      const sinal = d.natureza === 'A receber' ? 1 : -1
      return { data: realizado ? p.data_pagamento : p.data_programada ?? p.vencimento, valor: sinal * Number(realizado ? p.valor_pago : p.valor), realizado, descricao: d.descricao }
    })
  const contas = M.contas_bancarias.filter((c) => (!emp || c.empresa_id === emp) && (!contaBancariaId || c.id === contaBancariaId))
  const saldoInicial = contas.reduce((s, c) => s + Number(c.saldo_inicial), 0)
  const dataInicial = contas.map((c) => c.data_saldo_inicial).sort()[0] ?? hoje()
  return ok({ movimentos: l.filter((m) => m.data >= dataInicial), saldoInicial, dataInicial })
}

export async function listarMovimentosBancarios(ctx, contaBancariaId) {
  await espera()
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  return ok(M.movimentos_bancarios.filter((m) => !contaBancariaId || m.conta_bancaria_id === contaBancariaId)
    .filter((m) => empresaNoEscopo(ctx, porId(M.contas_bancarias, m.conta_bancaria_id)?.empresa_id))
    .sort((a, b) => b.data.localeCompare(a.data))
    .map((m) => ({ ...m, conta: porId(M.contas_bancarias, m.conta_bancaria_id)?.descricao, parcela: m.parcela_id ? porId(M.documentos_financeiros, porId(M.parcelas, m.parcela_id)?.documento_id)?.descricao : null })))
}

/** Movimento do extrato sem par vira documento já pago. */
export async function criarDocumentoDoMovimento(ctx, movimentoId) {
  await espera(150)
  if (!podeBaixar(ctx)) return falha(SEM_ACESSO)
  const m = porId(M.movimentos_bancarios, movimentoId)
  const conta = m && porId(M.contas_bancarias, m.conta_bancaria_id)
  if (!conta || !empresaNoEscopo(ctx, conta.empresa_id)) return falha(SEM_ACESSO)
  if (m.conciliado) return falha('Este movimento já tem documento.')
  const d = { id: novoId('df'), empresa_id: conta.empresa_id, obra_id: null, natureza: m.valor < 0 ? 'A pagar' : 'A receber', tipo: 'Outro', numero: null, fornecedor_id: null, orgao_id: null, ordem_compra_id: null, contrato_id: null, nota_fiscal_id: null, medicao_id: null, descricao: m.descricao, valor_total: Math.abs(m.valor), retencoes: null, plano_conta_id: m.valor < 0 ? 'pc-25' : 'pc-11', situacao: m.valor < 0 ? 'Paga' : 'Recebida', created_at: agora() }
  M.documentos_financeiros.push(d)
  const p = { id: novoId('pa'), documento_id: d.id, numero: 1, vencimento: m.data, valor: Math.abs(m.valor), situacao: d.situacao, conta_bancaria_id: conta.id, data_programada: null, data_pagamento: m.data, valor_pago: Math.abs(m.valor), comprovante_path: null, baixado_por: ctx.profile.id }
  M.parcelas.push(p)
  Object.assign(m, { parcela_id: p.id, conciliado: true })
  return ok(true)
}

// ── Medições (boletim ao órgão) ──────────────────────────────────────────

export async function listarMedicoes(ctx, obraId) {
  await espera()
  if (!podeVer(ctx, obraId) || !podeVerValores(role(ctx))) return falha(SEM_ACESSO)
  return ok(M.medicoes.filter((m) => m.obra_id === obraId).sort((a, b) => a.numero - b.numero).map((m) => ({ ...m, valor_total: r2(valorBoletim(M.medicao_itens, m.id)), fotos: M.fotos.filter((f) => f.medicao_id === m.id).length })))
}

export async function obterBoletim(ctx, medicaoId) {
  await espera()
  const m = porId(M.medicoes, medicaoId)
  if (!m || !podeVer(ctx, m.obra_id) || !podeVerValores(role(ctx))) return falha(SEM_ACESSO)
  const itens = montarArvore(itensAjustados(m.obra_id)).map((i) => ({ ...i, unidade: siglaUnidade(i.unidade_id) }))
  const daObra = M.medicoes.filter((x) => x.obra_id === m.obra_id)
  return ok({ medicao: m, linhas: linhasBoletim(itens, daObra, M.medicao_itens, m), editavel: m.situacao === 'Em elaboração' && editaObra(ctx, m.obra_id) })
}

export async function salvarQuantidadeMedida(ctx, medicaoId, planilhaItemId, quantidade) {
  const m = porId(M.medicoes, medicaoId)
  if (!m || !editaObra(ctx, m.obra_id)) return falha(SEM_ACESSO)
  if (m.situacao !== 'Em elaboração') return falha('Boletim enviado não pode ser alterado.')
  const q = Number(String(quantidade).replace(',', '.')) || 0
  if (q < 0) return falha('Quantidade inválida.')
  const item = itensAjustados(m.obra_id).find((i) => i.id === planilhaItemId)
  const numeros = new Map(M.medicoes.filter((x) => x.obra_id === m.obra_id).map((x) => [x.id, x.numero]))
  const outros = M.medicao_itens.filter((mi) => mi.planilha_item_id === planilhaItemId && numeros.has(mi.medicao_id) && mi.medicao_id !== medicaoId).reduce((s, mi) => s + Number(mi.quantidade_medida), 0)
  if (outros + q > item.quantidade_ajustada + 1e-9) return falha(`Passa do saldo do item ${item.numero}: o acumulado não pode passar de ${item.quantidade_ajustada}.`)
  const ex = M.medicao_itens.find((mi) => mi.medicao_id === medicaoId && mi.planilha_item_id === planilhaItemId)
  if (q === 0 && ex) M.medicao_itens.splice(M.medicao_itens.indexOf(ex), 1)
  else if (ex) ex.quantidade_medida = q
  else if (q > 0) M.medicao_itens.push({ id: novoId('mi'), medicao_id: medicaoId, obra_id: m.obra_id, planilha_item_id: planilhaItemId, quantidade_medida: q, preco_unitario: item.preco_unitario })
  return ok(true)
}

export async function novaMedicao(ctx, obraId) {
  await espera(120)
  if (!editaObra(ctx, obraId)) return falha(SEM_ACESSO)
  const daObra = M.medicoes.filter((m) => m.obra_id === obraId)
  if (daObra.some((m) => m.situacao === 'Em elaboração')) return falha('Já existe um boletim em elaboração nesta obra.')
  const ultimo = daObra.sort((a, b) => b.numero - a.numero)[0]
  const inicio = ultimo ? somarDias(ultimo.periodo_fim, 1) : porId(M.obras, obraId).data_inicio ?? hoje()
  const m = { id: novoId('med'), obra_id: obraId, numero: (ultimo?.numero ?? 0) + 1, periodo_inicio: inicio, periodo_fim: somarDias(inicio, 29), situacao: 'Em elaboração', created_at: agora() }
  M.medicoes.push(m)
  return ok(m)
}

const PROXIMA_MEDICAO = { 'Em elaboração': 'Enviada', Enviada: 'Aprovada' }
export async function avancarMedicao(ctx, medicaoId) {
  await espera(120)
  const m = porId(M.medicoes, medicaoId)
  if (!m || !editaObra(ctx, m.obra_id)) return falha(SEM_ACESSO)
  const prox = PROXIMA_MEDICAO[m.situacao]
  if (!prox) return falha('Este boletim não avança mais por aqui.')
  if (prox === 'Enviada' && valorBoletim(M.medicao_itens, m.id) <= 0) return falha('Meça pelo menos um item antes de enviar.')
  m.situacao = prox
  return ok(m)
}

/**
 * Boletim Aprovado vira conta a receber e fica Faturado. `percentuais` são as
 * retenções do contrato digitadas na hora ({ ISS, INSS, Caução } em %).
 */
export async function gerarContaReceber(ctx, medicaoId, percentuais = {}) {
  await espera(150)
  const m = porId(M.medicoes, medicaoId)
  if (!m || !pode(ctx, 'faturarMedicao') || (role(ctx) === 'Engenheiro' && !membroDaObra(ctx, m.obra_id))) return falha(SEM_ACESSO)
  if (m.situacao !== 'Aprovada') return falha('Só boletim Aprovado gera conta a receber.')
  const obra = porId(M.obras, m.obra_id)
  const bruto = r2(valorBoletim(M.medicao_itens, m.id))
  let ret
  try { ret = calcularRetencoes(bruto, percentuais) } catch (e) { return falha(e.message) }
  const d = { id: novoId('dr'), empresa_id: obra.empresa_id, obra_id: obra.id, natureza: 'A receber', tipo: 'Medição', numero: String(m.numero), fornecedor_id: null, orgao_id: obra.orgao_id, ordem_compra_id: null, contrato_id: null, nota_fiscal_id: null, medicao_id: m.id, descricao: `Medição nº ${m.numero} — ${obra.nome_curto}`, valor_total: bruto, retencoes: ret, plano_conta_id: 'pc-11', situacao: 'A receber', created_at: agora() }
  M.documentos_financeiros.push(d)
  M.parcelas.push(novaParcela(d.id, 1, somarDias(hoje(), 30), liquido(bruto, ret)))
  m.situacao = 'Faturada'
  return ok(d)
}

// ── RDO, fotos e FVS ─────────────────────────────────────────────────────

const podeCampo = (ctx, obraId) => pode(ctx, 'registrarCampo') && (ehDiretoria(ctx) || membroDaObra(ctx, obraId))

export async function listarRDOsDoMes(ctx, obraId, mes) {
  await espera(60)
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  return ok(M.rdos.filter((r) => r.obra_id === obraId && r.data.slice(0, 7) === mes.slice(0, 7)).map((r) => ({ id: r.id, data: r.data, situacao: r.situacao })))
}

export async function obterRDO(ctx, obraId, data) {
  await espera(60)
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  const r = M.rdos.find((x) => x.obra_id === obraId && x.data === data)
  if (!r) return ok(null)
  return ok({
    ...r, autor: nomePessoa(r.autor_id),
    efetivo: M.rdo_efetivo.filter((e) => e.rdo_id === r.id).map((e) => ({ ...e })),
    apontamentos: M.rdo_apontamentos.filter((a) => a.rdo_id === r.id).map((a) => ({ ...a })),
    fotos: M.fotos.filter((f) => f.rdo_id === r.id),
  })
}

/** Funções de mão de obra (das composições) para o efetivo, e itens da obra para apontar. */
export async function opcoesDeCampo(ctx, obraId) {
  await espera(40)
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  return ok({
    funcoes: M.insumos.filter((i) => i.tipo === 'Mão de obra').map((i) => ({ id: i.id, descricao: i.descricao })),
    itens: montarArvore(itensAjustados(obraId)).filter((i) => i.tipo === 'Item').map((i) => ({ id: i.id, numero: i.numero, descricao: i.descricao, unidade: siglaUnidade(i.unidade_id) })),
    contratos: M.contratos.filter((c) => c.obra_id === obraId && c.situacao === 'Ativo').map((c) => ({ id: c.id, rotulo: `${c.numero} — ${nomeFornecedor(c.fornecedor_id)}` })),
  })
}

/** Salva o RDO do dia inteiro (cabeçalho, efetivo, apontamentos). */
export async function salvarRDO(ctx, obraId, rdo) {
  await espera(150)
  if (!podeCampo(ctx, obraId)) return falha(SEM_ACESSO)
  let r = M.rdos.find((x) => x.obra_id === obraId && x.data === rdo.data)
  if (r && r.situacao === 'Fechado' && !pode(ctx, 'reabrirRDO')) return falha('RDO fechado: só a Diretoria reabre.')
  if (rdo.situacao === 'Fechado' && !pode(ctx, 'fecharRDO')) return falha('Só a Diretoria ou o Engenheiro fecham o RDO.')
  for (const e of rdo.efetivo ?? []) {
    if (!e.insumo_id) return falha('Escolha a função de cada linha do efetivo.')
    if (!(Number(e.quantidade_pessoas) > 0) || !(Number(e.horas) > 0)) return falha('Informe pessoas e horas de cada linha do efetivo.')
  }
  if (!r) { r = { id: novoId('rdo'), obra_id: obraId, data: rdo.data, autor_id: ctx.profile.id, created_at: agora() }; M.rdos.push(r) }
  Object.assign(r, { clima_manha: rdo.clima_manha || null, clima_tarde: rdo.clima_tarde || null, ocorrencias: rdo.ocorrencias || '', situacao: rdo.situacao || 'Rascunho' })
  for (const lista of [M.rdo_efetivo, M.rdo_apontamentos]) for (let i = lista.length - 1; i >= 0; i--) if (lista[i].rdo_id === r.id) lista.splice(i, 1)
  for (const e of rdo.efetivo ?? []) M.rdo_efetivo.push({ id: novoId('re'), rdo_id: r.id, obra_id: obraId, insumo_id: e.insumo_id, vinculo: e.vinculo || 'Próprio', contrato_id: e.vinculo === 'Empreiteiro' ? e.contrato_id || null : null, quantidade_pessoas: Number(e.quantidade_pessoas), horas: Number(e.horas), planilha_item_id: e.planilha_item_id || null })
  for (const a of (rdo.apontamentos ?? []).filter((x) => x.planilha_item_id && Number(x.quantidade_executada) > 0)) M.rdo_apontamentos.push({ id: novoId('ra'), rdo_id: r.id, obra_id: obraId, planilha_item_id: a.planilha_item_id, quantidade_executada: Number(a.quantidade_executada), observacao: a.observacao || null })
  return ok(r)
}

/** Efetivo do último RDO antes da data ("Copiar efetivo de ontem"). */
export async function efetivoAnterior(ctx, obraId, data) {
  await espera(40)
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  const ant = M.rdos.filter((r) => r.obra_id === obraId && r.data < data).sort((a, b) => b.data.localeCompare(a.data))[0]
  if (!ant) return falha('Não há RDO anterior nesta obra.')
  return ok(M.rdo_efetivo.filter((e) => e.rdo_id === ant.id).map(({ insumo_id, vinculo, contrato_id, quantidade_pessoas, horas, planilha_item_id }) => ({ insumo_id, vinculo, contrato_id, quantidade_pessoas, horas, planilha_item_id })))
}

export async function listarFotos(ctx, obraId, { planilhaItemId, medicaoId } = {}) {
  await espera(60)
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  let l = M.fotos.filter((f) => f.obra_id === obraId)
  if (planilhaItemId) l = l.filter((f) => f.planilha_item_id === planilhaItemId)
  if (medicaoId) l = l.filter((f) => f.medicao_id === medicaoId)
  return ok(l.sort((a, b) => b.data_foto.localeCompare(a.data_foto)).map((f) => ({
    ...f, item: porId(M.planilha_itens, f.planilha_item_id), autor: nomePessoa(f.autor_id),
    medicao_numero: porId(M.medicoes, f.medicao_id)?.numero ?? null,
  })))
}

/** Foto nova: no mock fica só na memória do navegador (URL local). Compressão entra com o Storage. */
export async function adicionarFoto(ctx, obraId, { arquivo, planilha_item_id, legenda, local, rdo_id, fvs_registro_id }) {
  await espera(120)
  if (!podeCampo(ctx, obraId)) return falha(SEM_ACESSO)
  if (!planilha_item_id) return falha('Escolha o item da planilha da foto.')
  const f = { id: novoId('fo'), obra_id: obraId, path: arquivo ? URL.createObjectURL(arquivo) : null, data_foto: agora(), planilha_item_id, rdo_id: rdo_id ?? null, medicao_id: null, fvs_registro_id: fvs_registro_id ?? null, local: local || null, legenda: legenda || null, autor_id: ctx.profile.id }
  M.fotos.push(f)
  return ok(f)
}

export async function usarFotosNaMedicao(ctx, fotoIds, medicaoId) {
  await espera(100)
  const m = porId(M.medicoes, medicaoId)
  if (!m || !editaObra(ctx, m.obra_id)) return falha(SEM_ACESSO)
  for (const id of fotoIds) porId(M.fotos, id).medicao_id = medicaoId
  return ok(true)
}

export async function listarFVS(ctx, obraId) {
  await espera(60)
  if (!podeVer(ctx, obraId)) return falha(SEM_ACESSO)
  return ok(M.fvs_registros.filter((r) => r.obra_id === obraId).sort((a, b) => b.data.localeCompare(a.data)).map((r) => ({
    ...r, item: porId(M.planilha_itens, r.planilha_item_id), modelo: porId(M.fvs_modelos, r.modelo_id)?.nome, inspetor: nomePessoa(r.inspetor_id),
    respostas: M.fvs_respostas.filter((x) => x.registro_id === r.id).map((x) => ({ ...x, descricao: porId(M.fvs_modelo_itens, x.modelo_item_id)?.descricao })),
    fotos: M.fotos.filter((f) => f.fvs_registro_id === r.id).length,
  })))
}

export async function salvarFVS(ctx, obraId, { planilha_item_id, modelo_id, local, data, situacao, respostas }) {
  await espera(150)
  if (!podeCampo(ctx, obraId)) return falha(SEM_ACESSO)
  if (!planilha_item_id || !modelo_id) return falha('Escolha o item e o modelo.')
  const itensModelo = M.fvs_modelo_itens.filter((i) => i.modelo_id === modelo_id)
  if (itensModelo.some((i) => !respostas[i.id])) return falha('Responda todas as verificações.')
  if (!situacao) return falha('Escolha o resultado final.')
  const r = { id: novoId('fvs'), obra_id: obraId, planilha_item_id, modelo_id, local: local || null, data: data || hoje(), inspetor_id: ctx.profile.id, situacao }
  M.fvs_registros.push(r)
  for (const i of itensModelo) M.fvs_respostas.push({ id: novoId('fr'), registro_id: r.id, modelo_item_id: i.id, resultado: respostas[i.id].resultado ?? respostas[i.id], observacao: respostas[i.id].observacao ?? null })
  return ok(r)
}

// ── Painel, avisos e relatórios ──────────────────────────────────────────

export async function resumoPainel(ctx) {
  await espera()
  if (!ehDiretoria(ctx)) return falha(SEM_ACESSO)
  const ids = idsNoEscopo(ctx)
  const obras = M.obras.filter((o) => ids.has(o.id) && o.situacao === 'Em andamento').map(enriquecerObra)
  const contratado = obras.reduce((s, o) => s + Number(o.valor_atualizado || 0), 0)
  const medido = obras.reduce((s, o) => s + Number(o.valor_atualizado || 0) * Number(o.medido_pct || 0) / 100, 0)
  const custo = obras.reduce((s, o) => s + Number(o.valor_atualizado || 0) * Number(o.custo_pct || 0) / 100, 0)
  const h = hoje()
  const paradas = M.aprovacoes.filter((a) => ids.has(a.obra_id) && a.situacao === 'Pendente' && diasEntre(a.created_at.slice(0, 10), h) > 2)
    .map((a) => ({ ...a, numero: documentoDaAprovacao(a)?.numero, obra: obraCurta(a.obra_id), aprovador: nomePessoa(a.aprovador_id), dias: diasEntre(a.created_at.slice(0, 10), h) }))
  const notas = M.notas_fiscais.filter((n) => n.situacao === 'Com diferença' && (n.obra_id ? ids.has(n.obra_id) : empresaNoEscopo(ctx, n.empresa_id)))
    .map((n) => ({ ...n, emitente: nomeFornecedor(n.fornecedor_id) }))
  // Caixa: próximos 30 dias por semana, a pagar programado/aberto × a receber previsto.
  const fim = somarDias(h, 30)
  const futuras = M.parcelas.map((p) => ({ p, d: porId(M.documentos_financeiros, p.documento_id) }))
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
    avisos: avisosCertificado(M.empresas.filter((e) => !ctx.empresaId || e.id === ctx.empresaId), h),
  })
}

/** Avisos do sino: certificado e aprovações esperando por mim. */
export async function listarAvisos(ctx) {
  await espera(40)
  const avisos = []
  if (ehDiretoria(ctx)) {
    avisos.push(...avisosCertificado(M.empresas.filter((e) => empresaNoEscopo(ctx, e.id)), hoje()).map((t) => ({ tom: 'danger', texto: t })))
    const ids = idsNoEscopo(ctx)
    const minhas = M.aprovacoes.filter((a) => a.situacao === 'Pendente' && a.aprovador_id === ctx.profile.id && ids.has(a.obra_id)).length
    if (minhas) avisos.push({ tom: 'warn', texto: `Você tem ${minhas} ${minhas === 1 ? 'aprovação pendente' : 'aprovações pendentes'}.`, tela: 'aprovacoes' })
  }
  if (pode(ctx, 'comprar')) {
    const ids = idsNoEscopo(ctx)
    const n = M.notas_fiscais.filter((x) => ['Conciliável', 'Com diferença'].includes(x.situacao) && (x.obra_id ? ids.has(x.obra_id) : empresaNoEscopo(ctx, x.empresa_id))).length
    if (n) avisos.push({ tom: 'info', texto: `${n} ${n === 1 ? 'nota aguarda' : 'notas aguardam'} conciliação.`, tela: 'notas' })
  }
  return ok(avisos)
}

/** Relatórios: devolve linhas prontas; a tela escolhe as colunas. */
export async function gerarRelatorio(ctx, tipo, { obraId } = {}) {
  await espera(120)
  const ids = idsNoEscopo(ctx)
  const naObra = (x) => ids.has(x.obra_id) && (!obraId || x.obra_id === obraId)
  // Quem não vê R$ só tem o resumo, e sem as colunas de valor.
  if (!podeVerValores(role(ctx))) {
    if (tipo !== 'resumo') return falha(SEM_ACESSO)
    return ok(M.obras.filter((o) => ids.has(o.id) && (!obraId || o.id === obraId)).map((o) => ({ id: o.id, obra: `${o.codigo} — ${o.nome_curto}`, orgao: porId(M.orgaos, o.orgao_id)?.sigla, situacao: o.situacao, medido_pct: o.medido_pct, fim: o.data_fim_contratual, aditivos: M.aditivos.filter((a) => a.obra_id === o.id && a.situacao === 'Assinado').length })))
  }
  switch (tipo) {
    case 'ordens': if (!pode(ctx, 'verOrdens')) return falha(SEM_ACESSO)
      return ok(M.ordens_compra.filter(naObra).sort((a, b) => b.numero - a.numero).map((o) => ({ id: o.id, numero: o.numero, data: o.created_at.slice(0, 10), obra: obraCurta(o.obra_id), fornecedor: nomeFornecedor(o.fornecedor_id), situacao: o.situacao, valor: o.valor_total })))
    case 'precos': if (!pode(ctx, 'verOrdens')) return falha(SEM_ACESSO)
      return ok(M.ordem_compra_itens.filter((i) => ids.has(i.obra_id) && !['Cancelada', 'Não aprovada'].includes(porId(M.ordens_compra, i.ordem_compra_id)?.situacao))
      .map((i) => { const o = porId(M.ordens_compra, i.ordem_compra_id); const ins = insumoDe(i.insumo_id); return { id: i.id, insumo: ins?.descricao, unidade: siglaUnidade(ins?.unidade_id), data: o.created_at.slice(0, 10), obra: obraCurta(i.obra_id), fornecedor: nomeFornecedor(o.fornecedor_id), oc: o.numero, preco: i.preco_unitario } })
      .sort((a, b) => a.insumo.localeCompare(b.insumo, 'pt-BR') || b.data.localeCompare(a.data)))
    case 'apropriacao': {
      const linhas = []
      for (const o of M.obras.filter((x) => ids.has(x.id) && (!obraId || x.id === obraId))) {
        for (const i of itensAjustados(o.id).filter((x) => x.tipo === 'Item')) {
          const orcado = M.planilha_item_insumos.filter((p) => p.planilha_item_id === i.id).reduce((s, p) => s + p.quantidade_orcada * Number(p.preco_unitario_orcado || 0), 0)
          const comprado = M.ordem_compra_itens.filter((x) => x.planilha_item_id === i.id && !['Cancelada', 'Não aprovada'].includes(porId(M.ordens_compra, x.ordem_compra_id)?.situacao)).reduce((s, x) => s + x.quantidade * x.preco_unitario, 0)
            + M.contrato_itens.filter((x) => x.planilha_item_id === i.id && porId(M.contratos, x.contrato_id)?.situacao === 'Ativo').reduce((s, x) => s + x.quantidade * x.preco_unitario, 0)
          const pago = M.apropriacoes.filter((a) => a.planilha_item_id === i.id).reduce((s, a) => {
            const pagas = M.parcelas.filter((p) => p.documento_id === a.documento_id && p.situacao === 'Paga').reduce((t, p) => t + Number(p.valor_pago), 0)
            const doc = porId(M.documentos_financeiros, a.documento_id)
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
    case 'resumo': return ok(M.obras.filter((o) => ids.has(o.id) && (!obraId || o.id === obraId)).map(enriquecerObra).map((o) => ({ id: o.id, obra: `${o.codigo} — ${o.nome_curto}`, orgao: o.orgao_sigla, situacao: o.situacao, valor: o.valor_atualizado, medido_pct: o.medido_pct, custo_pct: o.custo_pct, fim: o.data_fim_contratual, aditivos: M.aditivos.filter((a) => a.obra_id === o.id && a.situacao === 'Assinado').length })))
    default: return falha('Relatório desconhecido.')
  }
}

// ── Assistente (modo demonstração: respostas montadas a partir dos dados) ─

export async function perguntarAssistente(ctx, texto) {
  await espera(250)
  const t = String(texto ?? '').toLowerCase()
  const verR = podeVerValores(role(ctx))
  const ids = idsNoEscopo(ctx)
  const obras = M.obras.filter((o) => ids.has(o.id) && o.situacao === 'Em andamento').map(enriquecerObra)
  if (t.includes('atras') || t.includes('prazo')) {
    const vencidas = obras.filter((o) => o.data_fim_contratual && diasEntre(hoje(), o.data_fim_contratual) < 0)
    return ok(vencidas.length ? `Obras com prazo vencido: ${vencidas.map((o) => `${o.codigo} ${o.nome_curto} (fim em ${o.data_fim_contratual.split('-').reverse().join('/')})`).join('; ')}.` : 'Nenhuma obra em andamento com prazo vencido.')
  }
  if (t.includes('aprova')) {
    const n = M.aprovacoes.filter((a) => ids.has(a.obra_id) && a.situacao === 'Pendente').length
    return ok(`Há ${n} ${n === 1 ? 'aprovação pendente' : 'aprovações pendentes'} nas obras que você vê.`)
  }
  return ok(`Obras em andamento que você vê: ${obras.map((o) => `${o.codigo} ${o.nome_curto} — ${o.medido_pct}% medido${verR ? `, custo em ${o.custo_pct}% do orçado` : ''}`).join('; ') || 'nenhuma'}.`)
}

/**
 * Monta a prévia de uma solicitação a partir de texto livre ("20 m de tubo 1 na CCSM").
 * Nunca envia: a pessoa abre a prévia na Nova solicitação e confere.
 */
export async function montarSolicitacaoPorTexto(ctx, texto) {
  await espera(250)
  if (!pode(ctx, 'solicitarCompra')) return falha('Seu perfil não cria solicitações.')
  const t = String(texto ?? '').toLowerCase()
  const ids = idsNoEscopo(ctx)
  const obra = M.obras.filter((o) => ids.has(o.id)).find((o) => t.includes(o.codigo.toLowerCase()) || t.includes(o.nome_curto.toLowerCase()))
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
  const orcados = M.planilha_item_insumos.filter((p) => p.obra_id === obra.id)
  const achado = orcados.map((p) => ({ p, i: insumoDe(p.insumo_id) })).map((x) => ({ ...x, n: pontos(x.i.descricao) }))
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n)[0]
  if (!achado) return falha(`Não achei o insumo na planilha da obra ${obra.codigo}.`)
  const qtd = Number((t.match(/(\d+[.,]?\d*)/) ?? [])[1]?.replace(',', '.')) || 1
  const sd = saldoDaLinha(obra.id, achado.p.insumo_id, achado.p.planilha_item_id)
  return ok({ obra_id: obra.id, obra: obraCurta(obra.id), planilha_item_id: achado.p.planilha_item_id, item_numero: porId(M.planilha_itens, achado.p.planilha_item_id).numero, insumo_id: achado.p.insumo_id, descricao: achado.i.descricao, unidade: siglaUnidade(achado.i.unidade_id), quantidade: qtd, saldo: saldoInsumo({ orcado: sd.orcado, jaPedido: sd.jaPedido, estePedido: qtd }) })
}

