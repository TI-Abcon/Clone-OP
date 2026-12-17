// Regras de aprovação por alçada. Fonte: PRD-BACKEND.md (alcadas_aprovacao e aprovacoes).

export const TIPOS_DOCUMENTO = ['Solicitação fora do orçado', 'Ordem de compra', 'Contrato', 'Documento a pagar']

/**
 * Níveis que um documento precisa: os da empresa e tipo cujo valor mínimo
 * é atingido. Devolve as linhas de aprovação a criar (situação Pendente).
 */
export function niveisNecessarios(alcadas, { empresa_id, tipo_documento, valor }) {
  return alcadas
    .filter((a) => a.empresa_id === empresa_id && a.tipo_documento === tipo_documento && Number(valor) >= Number(a.valor_minimo))
    .sort((a, b) => a.nivel - b.nivel)
    .map((a) => ({ nivel: a.nivel, aprovador_id: a.aprovador_id, obrigatorio: a.obrigatorio }))
}

/**
 * Resultado do documento a partir das linhas: um Reprovado reprova;
 * só aprova quando todos os níveis obrigatórios estão Aprovado.
 */
export function resultadoDocumento(linhas) {
  if (linhas.some((l) => l.situacao === 'Reprovado')) return 'Reprovado'
  const obrig = linhas.filter((l) => l.obrigatorio !== false)
  if (obrig.length && obrig.every((l) => l.situacao === 'Aprovado')) return 'Aprovado'
  return 'Pendente'
}

/**
 * Quem criou o documento não aprova o próprio. Se a alçada cai nele, o nível
 * passa para outro aprovador (o primeiro de `substitutos` que não seja o
 * criador nem já esteja em outro nível). Sem substituto, o nível sai quando
 * há outro nível para aprovar; se era o único, fica e o documento espera a
 * Diretoria ajustar a alçada.
 */
export function trocarAprovadorCriador(niveis, criadorId, substitutos) {
  const usados = new Set(niveis.map((n) => n.aprovador_id))
  const trocados = niveis.map((n) => {
    if (!criadorId || n.aprovador_id !== criadorId) return n
    const outro = substitutos.find((id) => id !== criadorId && !usados.has(id))
    if (!outro) return { ...n, semSubstituto: true }
    usados.add(outro)
    return { ...n, aprovador_id: outro }
  })
  const restantes = trocados.filter((n) => !n.semSubstituto)
  return (restantes.length ? restantes : trocados).map(({ semSubstituto: _s, ...n }) => n)
}

/** Quem pode responder esta linha agora. Quem criou o documento não aprova o próprio. */
export function podeResponder(linha, profileId, criadorId) {
  if (linha.situacao !== 'Pendente') return { pode: false, motivo: 'Já respondida.' }
  if (linha.aprovador_id !== profileId) return { pode: false, motivo: 'Outro aprovador.' }
  if (criadorId && criadorId === profileId) return { pode: false, motivo: 'Você criou este documento.' }
  return { pode: true, motivo: null }
}

/** Reprovar exige justificativa. */
export function validarResposta(decisao, justificativa) {
  if (decisao === 'Reprovado' && !String(justificativa ?? '').trim()) return 'Escreva o motivo da reprovação.'
  return null
}

/** Para onde o documento vai quando a aprovação termina. */
export function situacaoDoDocumento(tipo, resultado) {
  if (resultado === 'Pendente') return null
  const ok = resultado === 'Aprovado'
  return {
    'Ordem de compra': ok ? 'Aprovada' : 'Não aprovada',
    Contrato: ok ? 'Ativo' : 'Não aprovado',
    'Solicitação fora do orçado': ok ? 'Aberta' : 'Não aprovada',
    'Documento a pagar': ok ? 'A pagar' : 'Cancelada',
  }[tipo]
}
