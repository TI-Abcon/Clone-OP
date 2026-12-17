// Regras de medição (boletim ao órgão) e de campo (RDO, FVS).
import { perfilPode } from './perfis.js'

export const SITUACOES_MEDICAO = ['Em elaboração', 'Enviada', 'Aprovada', 'Faturada']
export const SITUACOES_RDO = ['Rascunho', 'Preenchido', 'Fechado']
export const CLIMAS = ['Bom', 'Nublado', 'Chuva fraca', 'Chuva forte', 'Impraticável']
export const VINCULOS = ['Próprio', 'Empreiteiro']
export const RESULTADOS_FVS = ['Conforme', 'Não conforme', 'Não se aplica']
export const SITUACOES_FVS = ['Aprovada', 'Reprovada', 'Aprovada com ressalva']

/**
 * Linhas de um boletim: para cada item, medido anterior (boletins de número
 * menor), neste boletim, acumulado, saldo e valor. `excede` quando o acumulado
 * passa da quantidade ajustada — o banco recusa.
 */
export function linhasBoletim(itens, medicoes, medicaoItens, medicao) {
  const numero = new Map(medicoes.map((m) => [m.id, m.numero]))
  const daObra = medicaoItens.filter((mi) => numero.has(mi.medicao_id))
  return itens.filter((i) => i.tipo === 'Item').map((i) => {
    const doItem = daObra.filter((mi) => mi.planilha_item_id === i.id)
    const anterior = doItem.filter((mi) => numero.get(mi.medicao_id) < medicao.numero).reduce((s, mi) => s + Number(mi.quantidade_medida), 0)
    const neste = doItem.filter((mi) => mi.medicao_id === medicao.id).reduce((s, mi) => s + Number(mi.quantidade_medida), 0)
    const ajustada = Number(i.quantidade_ajustada ?? i.quantidade_contratual ?? 0)
    const acumulado = anterior + neste
    return {
      item: i, ajustada, anterior, neste, acumulado,
      saldo: ajustada - acumulado,
      valor: neste * Number(i.preco_unitario || 0),
      excede: acumulado > ajustada + 1e-9,
    }
  })
}

/** Valor total de um boletim. */
export function valorBoletim(medicaoItens, medicaoId) {
  return medicaoItens.filter((mi) => mi.medicao_id === medicaoId)
    .reduce((s, mi) => s + Number(mi.quantidade_medida) * Number(mi.preco_unitario), 0)
}

/**
 * % realizado acumulado por mês, pelo fim do período de cada boletim.
 * medicoes: [{ periodo_fim, valor_total }]. Meses depois do último boletim ficam null (a linha para ali).
 */
export function realizadoPorBoletins(medicoes, valorObra, meses) {
  const ultimo = medicoes.map((m) => m.periodo_fim.slice(0, 7)).sort().at(-1)
  let acum = 0
  return meses.map((mes) => {
    if (!ultimo || mes.slice(0, 7) > ultimo) return null
    acum += medicoes.filter((m) => m.periodo_fim.slice(0, 7) === mes.slice(0, 7)).reduce((s, m) => s + Number(m.valor_total), 0)
    return valorObra ? (acum / valorObra) * 100 : 0
  })
}

/** Total de horas e pessoas do efetivo de um RDO. */
export function resumoEfetivo(efetivo) {
  return {
    pessoas: efetivo.reduce((s, e) => s + Number(e.quantidade_pessoas || 0), 0),
    horas: efetivo.reduce((s, e) => s + Number(e.horas || 0), 0),
  }
}

/** Resultado sugerido da FVS a partir das respostas. */
export function resultadoSugeridoFVS(respostas) {
  const nc = respostas.filter((r) => r.resultado === 'Não conforme').length
  if (nc === 0) return 'Aprovada'
  return nc >= Math.ceil(respostas.filter((r) => r.resultado !== 'Não se aplica').length / 2) ? 'Reprovada' : 'Aprovada com ressalva'
}

/** Pode editar o RDO? Fechado só a Diretoria reabre. */
export function podeEditarRDO(rdo, role) {
  if (!perfilPode(role, 'registrarCampo')) return false
  return rdo?.situacao !== 'Fechado' || perfilPode(role, 'reabrirRDO')
}
