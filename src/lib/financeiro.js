// Regras do financeiro: situação da parcela, totais, conciliação de nota e fluxo.
import { diasEntre, somarDias } from './formato.js'

export const NATUREZAS = ['A pagar', 'A receber']
/** Documento que já pode ser programado e baixado. Prevista, Em aprovação e Cancelada não. */
export const DOCUMENTO_LIBERADO = ['A pagar', 'A receber']
/** Parcela que não se mexe mais. */
export const PARCELA_FECHADA = ['Paga', 'Recebida', 'Cancelada']
export const RETENCOES = ['ISS', 'INSS', 'Caução']

/** Parcela que pode ser programada ou baixada: ainda aberta e com o documento liberado. */
export function parcelaMovimentavel(parcela, documento) {
  return !PARCELA_FECHADA.includes(parcela.situacao) && DOCUMENTO_LIBERADO.includes(documento.situacao)
}
export const TIPOS_DOCUMENTO_FIN = ['Nota fiscal', 'Boleto', 'Recibo', 'Folha', 'Imposto', 'Medição', 'Outro']

/**
 * Situação que a lista mostra para uma parcela:
 * a da parcela quando ela já foi programada, paga, recebida ou cancelada;
 * senão a do documento (Prevista, A pagar, A receber, Em aprovação).
 * "Vencida" é uma marca à parte, para quem ainda deve.
 */
export function situacaoParcela(parcela, documento, hoje) {
  const fechadas = ['Programada', 'Paga', 'Recebida', 'Cancelada']
  const situacao = fechadas.includes(parcela.situacao) ? parcela.situacao
    : documento.situacao === 'Cancelada' ? 'Cancelada' : documento.situacao
  const emAberto = !['Paga', 'Recebida', 'Cancelada'].includes(situacao)
  const vencida = emAberto && diasEntre(hoje, parcela.vencimento) < 0
  return { situacao, vencida }
}

export function tomSituacaoFin(s, vencida) {
  if (vencida) return 'danger'
  return { Prevista: 'neutro', 'A pagar': 'warn', 'A receber': 'warn', Programada: 'info', Paga: 'success', Recebida: 'success', Cancelada: 'danger', 'Em aprovação': 'warn' }[s] ?? 'neutro'
}

/** Totais do topo de Contas a pagar. linhas: [{ valor, situacao, vencida, vencimento }]. */
export function totaisContas(linhas, hoje) {
  const aberto = linhas.filter((l) => !['Paga', 'Recebida', 'Cancelada', 'Programada'].includes(l.situacao))
  const soma = (ls) => ls.reduce((s, l) => s + Number(l.valor), 0)
  const em7 = somarDias(hoje, 7)
  return {
    vencidas: soma(aberto.filter((l) => l.vencida)),
    hoje: soma(aberto.filter((l) => l.vencimento === hoje)),
    proximos7: soma(aberto.filter((l) => l.vencimento > hoje && l.vencimento <= em7)),
    programadas: soma(linhas.filter((l) => l.situacao === 'Programada')),
  }
}

/** Valor líquido de uma medição faturada: bruto − retenções. */
export function liquido(valorBruto, retencoes) {
  const r = Object.values(retencoes ?? {}).reduce((s, v) => s + Number(v || 0), 0)
  return Math.round((Number(valorBruto) - r) * 100) / 100
}

/**
 * Casa os itens da nota com os da OC. Quantidade exata; qualquer diferença de preço alerta.
 * Devolve cada item com { situacao_casamento, difQtd, difPrecoPct } e a situação da nota.
 */
export function casarNota(notaItens, ocItens, jaConciliado = new Map()) {
  const porId = new Map(ocItens.map((i) => [i.id, i]))
  const itens = notaItens.map((n) => {
    const o = n.ordem_compra_item_id ? porId.get(n.ordem_compra_item_id) : null
    if (!o) return { ...n, situacao_casamento: 'Sem par', difQtd: null, difPrecoPct: null }
    // A nota casa com o que ainda está em aberto na OC (pedido − o que outras notas já conciliaram).
    const emAberto = Number(o.quantidade) - Number(jaConciliado.get(o.id) || 0)
    const difQtd = Number(n.quantidade) - emAberto
    const po = Number(o.preco_unitario)
    const pn = Number(n.preco_unitario)
    // OC sem preço: qualquer preço na nota é diferença (null = não dá para calcular o %).
    const difPrecoPct = po ? ((pn - po) / po) * 100 : pn ? null : 0
    const precoDifere = difPrecoPct === null || Math.abs(difPrecoPct) > 0.0001
    const situacao_casamento = Math.abs(difQtd) > 1e-9 ? 'Diferença de quantidade' : precoDifere ? 'Diferença de preço' : 'Casado'
    return { ...n, situacao_casamento, difQtd, difPrecoPct }
  })
  const tudoCasado = itens.length > 0 && itens.every((i) => i.situacao_casamento === 'Casado')
  return { itens, situacao: tudoCasado ? 'Conciliável' : 'Com diferença', podeConfirmar: tudoCasado }
}

/** Segunda-feira da semana de uma data 'aaaa-mm-dd'. */
export function inicioSemana(dataISO) {
  const [a, m, d] = dataISO.split('-').map(Number)
  const dow = new Date(Date.UTC(a, m - 1, d)).getUTCDay() // 0 = domingo
  return somarDias(dataISO, -((dow + 6) % 7))
}

/**
 * Fluxo de caixa por semana: entradas e saídas (realizadas pela data de
 * pagamento; programadas/previstas pelo vencimento) e o saldo corrido.
 * movimentos: [{ data, valor (+ entra / − sai) }].
 */
export function fluxoPorSemana(movimentos, saldoInicial, de, ate) {
  const semanas = []
  for (let s = inicioSemana(de); s <= ate; s = somarDias(s, 7)) semanas.push(s)
  let saldo = Number(saldoInicial)
  return semanas.map((s) => {
    const fim = somarDias(s, 6)
    const doPeriodo = movimentos.filter((m) => m.data >= s && m.data <= fim)
    const entradas = doPeriodo.filter((m) => m.valor > 0).reduce((t, m) => t + m.valor, 0)
    const saidas = doPeriodo.filter((m) => m.valor < 0).reduce((t, m) => t - m.valor, 0)
    saldo += entradas - saidas
    return { semana: s, fim, entradas, saidas, saldo }
  })
}

/** Certificados A1 vencendo em até 30 dias (ou vencidos): avisos do Painel. */
export function avisosCertificado(empresas, hoje, dias = 30) {
  return empresas
    .filter((e) => e.certificado_validade)
    .map((e) => ({ empresa: e, faltam: diasEntre(hoje, e.certificado_validade) }))
    .filter((x) => x.faltam <= dias)
    .map(({ empresa, faltam }) => faltam < 0
      ? `Certificado digital da empresa ${empresa.nome_curto} venceu há ${-faltam} dias: a busca de notas na SEFAZ está parada.`
      : `Certificado digital da empresa ${empresa.nome_curto} vence em ${faltam} ${faltam === 1 ? 'dia' : 'dias'}: renove para a busca de notas na SEFAZ não parar.`)
}

/**
 * Retenções da medição em R$, a partir dos percentuais digitados
 * ({ ISS: 2, INSS: 11, Caução: 5 }). Percentual vazio ou zero não entra.
 */
export function calcularRetencoes(bruto, percentuais) {
  const ret = {}
  for (const nome of RETENCOES) {
    const p = Number(String(percentuais?.[nome] ?? '').replace(',', '.'))
    if (Number.isNaN(p) || p < 0 || p >= 100) throw new Error(`Percentual de ${nome} inválido.`)
    if (p > 0) ret[nome] = Math.round(Number(bruto) * p) / 100
  }
  return ret
}
