// Regras de compras: saldo da solicitação, último preço pago e alertas do
// mapa de cotação. Fonte: PRD-BACKEND.md. Regra pura.

export const SITUACOES_SOLICITACAO = ['Rascunho', 'Em aprovação', 'Aberta', 'Em cotação', 'Pedido emitido', 'Recebida', 'Não aprovada', 'Cancelada']
export const SITUACOES_OC = ['Em aprovação', 'Aprovada', 'Enviada', 'Recebida parcialmente', 'Recebida', 'Não aprovada', 'Cancelada']
export const SITUACOES_COTACAO = ['Nova', 'Enviada', 'Respondida parcialmente', 'Respondida', 'Pedido parcial', 'Pedido gerado', 'Cancelada']
/** OC que ainda recebe material (e nota). */
export const OC_RECEBIVEL = ['Aprovada', 'Enviada', 'Recebida parcialmente']
/** Solicitação que ainda pode ser cancelada: não entrou em compra. */
export const SOLICITACAO_CANCELAVEL = ['Rascunho', 'Aberta', 'Em aprovação']
export const SITUACOES_CONTRATO = ['Em aprovação', 'Ativo', 'Encerrado', 'Não aprovado', 'Cancelado']

export function tomSituacaoCompra(s) {
  if (['Aberta', 'Aprovada', 'Ativo', 'Respondida', 'Enviada'].includes(s)) return 'info'
  if (['Em aprovação', 'Em cotação', 'Respondida parcialmente', 'Recebida parcialmente', 'Pedido parcial', 'Nova'].includes(s)) return 'warn'
  if (['Pedido emitido', 'Recebida', 'Pedido gerado', 'Encerrado'].includes(s)) return 'success'
  if (['Não aprovada', 'Não aprovado', 'Cancelada', 'Cancelado'].includes(s)) return 'danger'
  return 'neutro'
}

/** Saldo = orçado − já pedido − este pedido. Não orçado não tem saldo (null). */
export function saldoInsumo({ orcado, jaPedido = 0, estePedido = 0, naoOrcado = false }) {
  if (naoOrcado) return null
  return Number(orcado || 0) - Number(jaPedido || 0) - Number(estePedido || 0)
}

const SOLICITACAO_NAO_CONTA = ['Cancelada', 'Não aprovada']

/**
 * Já pedido de um insumo numa obra (e, se informado, num item da planilha):
 * soma das solicitações não rejeitadas e não canceladas, sem contar a atual.
 */
export function jaPedido(itensSolicitados, solicitacoes, { obraId, insumoId, planilhaItemId, excluirSolicitacaoId }) {
  const situacao = new Map(solicitacoes.map((s) => [s.id, s.situacao]))
  return itensSolicitados
    .filter((i) => i.obra_id === obraId && i.insumo_id === insumoId &&
      (planilhaItemId === undefined || i.planilha_item_id === planilhaItemId) &&
      i.solicitacao_id !== excluirSolicitacaoId &&
      i.situacao !== 'Rejeitado' &&
      !SOLICITACAO_NAO_CONTA.includes(situacao.get(i.solicitacao_id)))
    .reduce((s, i) => s + Number(i.quantidade || 0), 0)
}

/**
 * Motivos para a solicitação ir para aprovação ao enviar.
 * Devolve { acimaDoOrcado, naoOrcados, vaiParaAprovacao, situacaoAoEnviar }.
 */
export function analisarSolicitacao(itens) {
  const comQtd = itens.filter((i) => Number(i.estePedido) > 0)
  const acimaDoOrcado = comQtd.filter((i) => !i.naoOrcado && saldoInsumo(i) < 0).length
  const naoOrcados = comQtd.filter((i) => i.naoOrcado).length
  const vaiParaAprovacao = acimaDoOrcado > 0 || naoOrcados > 0
  return { acimaDoOrcado, naoOrcados, vaiParaAprovacao, situacaoAoEnviar: vaiParaAprovacao ? 'Em aprovação' : 'Aberta' }
}

/** Texto do rodapé da Nova solicitação. */
export function avisoAprovacao({ acimaDoOrcado, naoOrcados, vaiParaAprovacao }) {
  if (!vaiParaAprovacao) return 'Dentro do orçado.'
  const partes = []
  if (acimaDoOrcado) partes.push(`${acimaDoOrcado} ${acimaDoOrcado === 1 ? 'item acima do orçado' : 'itens acima do orçado'}`)
  if (naoOrcados) partes.push(`${naoOrcados} ${naoOrcados === 1 ? 'insumo não orçado' : 'insumos não orçados'}`)
  return `Esta solicitação vai para aprovação: ${partes.join(', ')}.`
}

/**
 * Último preço pago de um insumo, em qualquer obra, de OC não cancelada nem reprovada.
 * Devolve { preco, data, fornecedor_id } ou null.
 */
export function ultimoPago(ordemItens, ordens, insumoId, { excluirOrdemId } = {}) {
  const valida = new Map(ordens
    .filter((o) => !['Cancelada', 'Não aprovada', 'Em aprovação'].includes(o.situacao) && o.id !== excluirOrdemId)
    .map((o) => [o.id, o]))
  let melhor = null
  for (const i of ordemItens) {
    const o = valida.get(i.ordem_compra_id)
    if (!o || i.insumo_id !== insumoId) continue
    if (!melhor || o.created_at > melhor.data) melhor = { preco: Number(i.preco_unitario), data: o.created_at.slice(0, 10), fornecedor_id: o.fornecedor_id }
  }
  return melhor
}

/** Tolerância do alerta amarelo: preço acima do último pago em mais de 10%. */
export const TOLERANCIA_ULTIMO_PAGO = 0.10

/**
 * Alertas de um preço no mapa de cotação. Os dois podem valer ao mesmo tempo:
 * vermelho (texto) = acima do orçado; amarelo (fundo) = mais de 10% acima do último pago.
 */
export function alertasPreco(preco, { orcado, ultimoPago: ult } = {}) {
  const vazio = { acimaOrcado: false, acimaUltimoPago: false, difUltimoPago: null }
  if (preco === null || preco === undefined || preco === '') return vazio
  const p = Number(preco)
  const temOrc = orcado !== null && orcado !== undefined
  const temUlt = ult !== null && ult !== undefined
  return {
    acimaOrcado: temOrc && p > Number(orcado),
    acimaUltimoPago: temUlt && p > Number(ult) * (1 + TOLERANCIA_ULTIMO_PAGO),
    difUltimoPago: temUlt && Number(ult) ? ((p - Number(ult)) / Number(ult)) * 100 : null,
  }
}

/** "Compra ideal": índice do menor preço da linha (ignora quem não cotou). */
export function menorPreco(precos) {
  let idx = -1
  precos.forEach((p, i) => {
    if (p === null || p === undefined || p === '') return
    if (idx < 0 || Number(p) < Number(precos[idx])) idx = i
  })
  return idx
}

/**
 * Uma OC por fornecedor com os itens marcados.
 * selecoes: [{ fornecedor_id, insumo_id, quantidade, preco_unitario, ... }].
 */
export function agruparOrdensPorFornecedor(selecoes) {
  const por = new Map()
  for (const s of selecoes) {
    if (!por.has(s.fornecedor_id)) por.set(s.fornecedor_id, [])
    por.get(s.fornecedor_id).push(s)
  }
  return [...por.entries()].map(([fornecedor_id, itens]) => ({
    fornecedor_id,
    itens,
    valor_total: Math.round(itens.reduce((t, i) => t + Number(i.quantidade) * Number(i.preco_unitario), 0) * 100) / 100,
  }))
}

/** Situação da OC depois de um recebimento. */
export function situacaoAposRecebimento(itens) {
  const tudo = itens.every((i) => Number(i.quantidade_recebida) >= Number(i.quantidade))
  const algum = itens.some((i) => Number(i.quantidade_recebida) > 0)
  return tudo ? 'Recebida' : algum ? 'Recebida parcialmente' : null
}
