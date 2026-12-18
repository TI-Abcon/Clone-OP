// Perfis, telas iniciais, menus e o que cada perfil enxerga.
// Fonte: matriz de permissões do PLANO-DO-PROJETO.md. O texto dos perfis é
// IDÊNTICO ao CHECK de profiles.role no banco — não traduza nem abrevie.

export const PERFIS = ['Pendente', 'Diretoria', 'Engenheiro', 'Assistente técnico', 'Comprador', 'Financeiro']

/** Perfis que enxergam todas as obras (os demais só as de membros_obra). */
const VEEM_TODAS_AS_OBRAS = ['Diretoria', 'Comprador', 'Financeiro']

const TELA_INICIAL = {
  Diretoria: 'painel',
  Engenheiro: 'obras',
  'Assistente técnico': 'obras',
  Comprador: 'solicitacoes',
  Financeiro: 'pagar',
}

export function telaInicial(role) {
  return TELA_INICIAL[role] ?? null
}

/** Assistente técnico nunca vê valor em R$ (nem no Assistente virtual). */
export function podeVerValores(role) {
  return role !== 'Assistente técnico' && role !== 'Pendente'
}

export function veTodasAsObras(role) {
  return VEEM_TODAS_AS_OBRAS.includes(role)
}

/**
 * Filtra as obras que a pessoa pode ver. Espelha a função pode_ver_obra() do banco:
 * a RLS é quem protege de verdade; aqui é só para o mock se comportar igual.
 */
export function obrasVisiveis(obras, profile, membros) {
  if (!profile || !profile.ativo) return []
  if (veTodasAsObras(profile.role)) return obras
  if (profile.role === 'Engenheiro' || profile.role === 'Assistente técnico') {
    const minhas = new Set(membros.filter((m) => m.profile_id === profile.id).map((m) => m.obra_id))
    return obras.filter((o) => minhas.has(o.id))
  }
  return []
}

// ── Menu ────────────────────────────────────────────────────────────────
// Cada item: { id, rotulo, icone, tela?, filhos? }. A ordem é a do menu.

const COMPRAS = {
  solicitacoes: { id: 'solicitacoes', rotulo: 'Solicitações', tela: 'solicitacoes' },
  cotacoes: { id: 'cotacoes', rotulo: 'Cotações', tela: 'cotacoes' },
  ordens: { id: 'ordens', rotulo: 'Ordens de compra', tela: 'ordens' },
  notas: { id: 'notas', rotulo: 'Notas fiscais', tela: 'notas' },
  contratos: { id: 'contratos', rotulo: 'Contratos', tela: 'contratos' },
}
const FIN = {
  pagar: { id: 'pagar', rotulo: 'Contas a pagar', tela: 'pagar' },
  receber: { id: 'receber', rotulo: 'Contas a receber', tela: 'receber' },
  fluxo: { id: 'fluxo', rotulo: 'Fluxo de caixa', tela: 'fluxo' },
}
const PAINEL = { id: 'painel', rotulo: 'Painel', icone: 'painel', tela: 'painel' }
const OBRAS = { id: 'obras', rotulo: 'Obras', icone: 'obras', tela: 'obras' }
const APROVACOES = { id: 'aprovacoes', rotulo: 'Aprovações', icone: 'aprovar', tela: 'aprovacoes' }
const RELATORIOS = { id: 'relatorios', rotulo: 'Relatórios', icone: 'relatorio', tela: 'relatorios' }
const compras = (...ids) => ({ id: 'compras', rotulo: 'Compras', icone: 'compras', filhos: ids.map((i) => COMPRAS[i]) })
const financeiro = (...ids) => ({ id: 'financeiro', rotulo: 'Financeiro', icone: 'financeiro', filhos: ids.map((i) => FIN[i]) })

const MENU = {
  Diretoria: [PAINEL, OBRAS, compras('solicitacoes', 'cotacoes', 'ordens', 'notas', 'contratos'), financeiro('pagar', 'receber', 'fluxo'), APROVACOES, RELATORIOS],
  Engenheiro: [OBRAS, compras('solicitacoes'), RELATORIOS],
  'Assistente técnico': [OBRAS],
  Comprador: [compras('solicitacoes', 'cotacoes', 'ordens', 'notas', 'contratos'), OBRAS, financeiro('pagar'), RELATORIOS],
  Financeiro: [financeiro('pagar', 'receber', 'fluxo'), OBRAS, RELATORIOS],
}

export function menuDoPerfil(role) {
  return MENU[role] ?? []
}

/** Abas de Cadastros (ícone ⚙) que cada perfil vê. Vazio = ícone escondido. */
const CADASTROS = {
  Diretoria: ['empresas', 'orgaos', 'fornecedores', 'insumos', 'unidades', 'bases', 'plano', 'contas', 'fvs', 'usuarios', 'alcadas'],
  Comprador: ['fornecedores', 'insumos'],
  Financeiro: ['contas', 'plano'],
}

export function abasCadastroDoPerfil(role) {
  return CADASTROS[role] ?? []
}

/** Aba em que a obra abre para cada perfil (quem vai a campo cai direto no trabalho do dia). */
const ABA_INICIAL_OBRA = { Engenheiro: 'planilha', 'Assistente técnico': 'rdo' }

export function abaInicialDaObra(role) {
  return ABA_INICIAL_OBRA[role] ?? 'dados'
}

/** Telas que o perfil pode abrir (menu + Cadastros + telas internas). */
export function podeAbrirTela(role, tela) {
  if (!telaInicial(role)) return false
  if (tela === 'perfil') return true
  if (tela === 'cadastros') return abasCadastroDoPerfil(role).length > 0
  if (tela === 'obra') return true
  if (tela === 'nova-solicitacao') return ['Diretoria', 'Engenheiro', 'Comprador'].includes(role)
  if (tela === 'mapa-cotacao') return podeAbrirTela(role, 'cotacoes')
  const telas = menuDoPerfil(role).flatMap((i) => (i.filhos ? i.filhos.map((f) => f.tela) : [i.tela]))
  return telas.includes(tela)
}

/**
 * Barra inferior do celular. Engenheiro e Assistente têm a barra de campo do PRD;
 * os perfis de escritório veem os 3 primeiros itens do menu + "Mais".
 */
export function navMobile(role) {
  if (role === 'Engenheiro') {
    return [
      { id: 'obras', rotulo: 'Obras', icone: 'obras', tela: 'obras' },
      { id: 'nova', rotulo: 'Solicitar', icone: 'mais', tela: 'nova-solicitacao' },
      { id: 'rdo', rotulo: 'RDO', icone: 'calendario', tela: 'obras', params: { aba: 'rdo' } },
      { id: 'assistente', rotulo: 'Assistente', icone: 'assistente', acao: 'assistente' },
    ]
  }
  if (role === 'Assistente técnico') {
    return [
      { id: 'obras', rotulo: 'Obras', icone: 'obras', tela: 'obras' },
      { id: 'rdo', rotulo: 'RDO', icone: 'calendario', tela: 'obras', params: { aba: 'rdo' } },
      { id: 'assistente', rotulo: 'Assistente', icone: 'assistente', acao: 'assistente' },
    ]
  }
  const planos = menuDoPerfil(role).flatMap((i) => (i.filhos ? i.filhos.map((f) => ({ ...f, icone: i.icone })) : [i]))
  return [...planos.slice(0, 3), { id: 'mais', rotulo: 'Mais', icone: 'menu', acao: 'menu' }]
}

/**
 * Quem pode cada ação. Uma lista só: a tela usa para mostrar o botão e a camada de dados
 * (lib/dados.js) para recusar. Engenheiro e Assistente técnico, além do perfil, precisam ser
 * membros da obra — isso a camada de dados confere.
 */
const ACOES = {
  criarObra: ['Diretoria'],
  editarObra: ['Diretoria', 'Engenheiro'],
  verPlanilha: ['Diretoria', 'Engenheiro', 'Assistente técnico', 'Comprador'],
  assinarAditivo: ['Diretoria'],
  registrarCampo: ['Diretoria', 'Engenheiro', 'Assistente técnico'],
  fecharRDO: ['Diretoria', 'Engenheiro'],
  reabrirRDO: ['Diretoria'],
  enviarArquivo: ['Diretoria', 'Engenheiro', 'Assistente técnico'],
  solicitarCompra: ['Diretoria', 'Engenheiro', 'Comprador'],
  excluirRascunho: ['Diretoria'],
  verCotacoes: ['Diretoria', 'Comprador', 'Engenheiro'],
  comprar: ['Diretoria', 'Comprador'],
  receberMaterial: ['Diretoria', 'Comprador', 'Engenheiro'],
  verOrdens: ['Diretoria', 'Comprador', 'Financeiro', 'Engenheiro'],
  verNotas: ['Diretoria', 'Comprador', 'Financeiro'],
  aprovar: ['Diretoria'],
  aprovarMedicaoContrato: ['Diretoria'],
  faturarMedicao: ['Diretoria', 'Financeiro', 'Engenheiro'],
  verContasPagar: ['Diretoria', 'Financeiro', 'Comprador'],
  verContasReceber: ['Diretoria', 'Financeiro'],
  movimentarFinanceiro: ['Diretoria', 'Financeiro'],
  cadastrarFornecedor: ['Diretoria', 'Comprador'],
  cadastrarOrgao: ['Diretoria'],
  // As mesmas listas das políticas de insert do banco (migration cadastros-obras).
  cadastrarEmpresa: ['Diretoria'],
  cadastrarUnidade: ['Diretoria'],
  cadastrarInsumo: ['Diretoria', 'Comprador'],
  cadastrarFinanceiro: ['Diretoria', 'Financeiro'],
  cadastrarModeloFVS: ['Diretoria'],
  gerenciarUsuarios: ['Diretoria'],
}
export const ACOES_DO_SISTEMA = Object.keys(ACOES)

export function perfilPode(role, acao) {
  if (!ACOES[acao]) throw new Error(`Ação desconhecida: ${acao}`)
  return ACOES[acao].includes(role)
}
