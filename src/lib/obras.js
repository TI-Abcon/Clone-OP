// Regras da obra que não dependem de tela. Os textos das listas são IDÊNTICOS
// aos CHECK do banco (PRD-BACKEND.md) — com acento e maiúscula.
import { diasEntre, hojeISO, somarDias } from './formato.js'

export const SITUACOES_OBRA = ['Não iniciada', 'Em andamento', 'Paralisada', 'Finalizada', 'Cancelada']
export const CATEGORIAS_OBRA = ['Obra pública', 'Obra privada', 'Subcontratada']
export const MODALIDADES = ['Concorrência', 'Tomada de preços', 'Pregão', 'Ata de registro de preço', 'Dispensa', 'Contrato privado', 'Outra']
export const REGIMES = ['Sem desoneração', 'Com desoneração']

/** Filtro padrão da lista de obras: só as que estão "vivas". */
export const SITUACOES_PADRAO_LISTA = ['Em andamento', 'Não iniciada', 'Paralisada']

/** Cor da etiqueta de situação. */
export function tomSituacao(situacao) {
  return {
    'Em andamento': 'info',
    'Não iniciada': 'neutro',
    Paralisada: 'warn',
    Finalizada: 'success',
    Cancelada: 'danger',
  }[situacao] ?? 'neutro'
}

/** Ordem da lista: em andamento primeiro, canceladas por último. */
export function ordenarObras(obras) {
  const peso = Object.fromEntries(SITUACOES_OBRA.map((s, i) => [s, i]))
  peso['Em andamento'] = -1
  return [...obras].sort((a, b) =>
    (peso[a.situacao] ?? 9) - (peso[b.situacao] ?? 9) || String(a.codigo).localeCompare(String(b.codigo), 'pt-BR', { numeric: true }))
}

/**
 * Farol do custo contra o medido, em pontos percentuais.
 * [PROPOSTA] do plano: verde = custo abaixo do medido com folga;
 * amarelo = colado (até 3 p.p. abaixo do medido, ou igual);
 * vermelho = custo passou do medido.
 */
export const FAROL_LIMITE_PP = 3
export function farol(medidoPct, custoPct) {
  if (medidoPct === null || medidoPct === undefined || custoPct === null || custoPct === undefined) return null
  const folga = Number(medidoPct) - Number(custoPct)
  if (folga < 0) return 'vermelho'
  if (folga <= FAROL_LIMITE_PP) return 'amarelo'
  return 'verde'
}

/** Painel: vermelhos primeiro, depois amarelos, verdes e sem farol. */
export function ordenarPorFarol(obras) {
  const peso = { vermelho: 0, amarelo: 1, verde: 2 }
  return [...obras].sort((a, b) =>
    (peso[farol(a.medido_pct, a.custo_pct)] ?? 3) - (peso[farol(b.medido_pct, b.custo_pct)] ?? 3))
}

/** "Faltam 12 dias" / "Prazo vencido há 3 dias" / "Termina hoje". */
export function textoPrazo(dataFim, hoje = hojeISO()) {
  const d = diasEntre(hoje, dataFim)
  if (d === null) return { texto: 'Sem prazo definido', atrasado: false }
  if (d < 0) return { texto: `Prazo vencido há ${-d} ${-d === 1 ? 'dia' : 'dias'}`, atrasado: true }
  if (d === 0) return { texto: 'Termina hoje', atrasado: false }
  return { texto: `Faltam ${d} ${d === 1 ? 'dia' : 'dias'}`, atrasado: false }
}

/**
 * Início, prazo e fim: preencher dois calcula o terceiro (PRD, aba Dados e contrato).
 * Devolve os três campos coerentes. Se os três vierem, o fim manda no prazo.
 */
export function completarPrazo({ data_inicio, prazo_dias, data_fim_contratual }) {
  const temPrazo = prazo_dias !== null && prazo_dias !== undefined && prazo_dias !== ''
  if (data_inicio && data_fim_contratual) {
    return { data_inicio, data_fim_contratual, prazo_dias: diasEntre(data_inicio, data_fim_contratual) }
  }
  if (data_inicio && temPrazo) {
    return { data_inicio, prazo_dias: Number(prazo_dias), data_fim_contratual: somarDias(data_inicio, prazo_dias) }
  }
  if (data_fim_contratual && temPrazo) {
    return { data_fim_contratual, prazo_dias: Number(prazo_dias), data_inicio: somarDias(data_fim_contratual, -Number(prazo_dias)) }
  }
  return { data_inicio: data_inicio || null, prazo_dias: temPrazo ? Number(prazo_dias) : null, data_fim_contratual: data_fim_contratual || null }
}

/** Campos de R$ da obra: somem da resposta para quem não pode ver valores. */
const CAMPOS_VALOR_OBRA = ['valor_contratado', 'valor_atualizado', 'custo_pct', 'margem', 'bdi_obra', 'bdi_equipamentos']
export function semValores(obra) {
  const copia = { ...obra }
  for (const c of CAMPOS_VALOR_OBRA) delete copia[c]
  return copia
}

/** Campos obrigatórios do formulário Dados e contrato. Devolve { campo: mensagem }. */
export function validarObra(o) {
  const erros = {}
  const obrig = {
    empresa_id: 'Escolha a empresa.',
    orgao_id: 'Escolha o órgão contratante.',
    codigo: 'Informe o código da obra.',
    nome: 'Informe o nome da obra.',
    nome_curto: 'Informe o nome curto.',
    situacao: 'Escolha a situação.',
    categoria: 'Escolha a categoria.',
    regime_desoneracao: 'Escolha o regime.',
  }
  for (const [campo, msg] of Object.entries(obrig)) {
    if (!o[campo] || String(o[campo]).trim() === '') erros[campo] = msg
  }
  if (o.situacao && !SITUACOES_OBRA.includes(o.situacao)) erros.situacao = 'Situação inválida.'
  return erros
}
