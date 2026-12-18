// Regras da planilha contratual: quantidade ajustada por aditivo, árvore,
// totais, Curva ABC e referencial. Regra pura (sem React, sem banco).

export const SITUACOES_COMPOSICAO = ['Encontrada na base', 'Própria', 'Não encontrada']
export const TIPOS_ADITIVO = ['Adição', 'Extensão', 'Redução', 'Supressão']
export const SITUACOES_ADITIVO = ['Em elaboração', 'Assinado', 'Cancelado']

/**
 * Quantidade ajustada de um item = contratual + adições + extensões − reduções;
 * supressão zera. Só contam aditivos ASSINADOS. O item original nunca muda.
 */
export function quantidadeAjustada(item, aditivoItens, aditivos) {
  const assinados = new Set(aditivos.filter((a) => a.situacao === 'Assinado').map((a) => a.id))
  const meus = aditivoItens.filter((ai) => ai.planilha_item_id === item.id && assinados.has(ai.aditivo_id))
  if (meus.some((ai) => ai.tipo === 'Supressão')) return 0
  let q = Number(item.quantidade_contratual || 0)
  for (const ai of meus) {
    if (ai.tipo === 'Adição' || ai.tipo === 'Extensão') q += Number(ai.quantidade)
    if (ai.tipo === 'Redução') q -= Number(ai.quantidade)
  }
  return Math.max(0, q)
}

/** Ordena e devolve a planilha com nível (0 etapa, 1 item da etapa...). */
export function montarArvore(itens) {
  const filhos = new Map()
  for (const i of itens) {
    const k = i.pai_id ?? 'raiz'
    if (!filhos.has(k)) filhos.set(k, [])
    filhos.get(k).push(i)
  }
  const ordenar = (lista) => [...lista].sort((a, b) => a.ordem - b.ordem || String(a.numero).localeCompare(String(b.numero), 'pt-BR', { numeric: true }))
  const saida = []
  const visitar = (pai, nivel) => {
    for (const i of ordenar(filhos.get(pai) ?? [])) {
      saida.push({ ...i, nivel })
      visitar(i.id, nivel + 1)
    }
  }
  visitar('raiz', 0)
  return saida
}

// O total de cada linha é arredondado no centavo antes de somar: é assim que a planilha
// contratual (e o Excel do órgão) fecha. Somar sem arredondar desvia alguns centavos.
const r2 = (v) => Math.round(v * 100) / 100

/** Total de um item (quantidade × preço) e soma das etapas a partir dos itens. */
export function totaisPorEtapa(itens) {
  const total = new Map()
  const porId = new Map(itens.map((i) => [i.id, i]))
  for (const i of itens) {
    if (i.tipo !== 'Item') continue
    const v = r2(Number(i.quantidade_ajustada ?? i.quantidade_contratual ?? 0) * Number(i.preco_unitario || 0))
    let p = i.pai_id
    while (p) {
      total.set(p, r2((total.get(p) ?? 0) + v))
      p = porId.get(p)?.pai_id
    }
  }
  return total
}

/** Resumo do topo da aba Planilha. */
export function resumoPlanilha(itens) {
  const so = itens.filter((i) => i.tipo === 'Item')
  const q = (i) => Number(i.quantidade_ajustada ?? i.quantidade_contratual ?? 0)
  const custo = so.reduce((s, i) => s + r2(q(i) * Number(i.custo_unitario || 0)), 0)
  const preco = so.reduce((s, i) => s + r2(q(i) * Number(i.preco_unitario || 0)), 0)
  const comComposicao = so.filter((i) => i.situacao_composicao !== 'Não encontrada')
    .reduce((s, i) => s + r2(q(i) * Number(i.preco_unitario || 0)), 0)
  return { custo: r2(custo), preco: r2(preco), itens: so.length, pctComComposicao: preco ? (comComposicao / preco) * 100 : 0 }
}

/**
 * Curva ABC: ordena por valor e classifica pelo acumulado.
 * A até 80%, B até 95%, C o resto (limites [DESCOBRIR NO USO]).
 */
export const LIMITES_ABC = { A: 80, B: 95 }
export function curvaABC(linhas, valorDe) {
  const comValor = linhas.map((l) => ({ ...l, valor: Number(valorDe(l)) || 0 })).filter((l) => l.valor > 0)
  const total = comValor.reduce((s, l) => s + l.valor, 0)
  let acum = 0
  return comValor.sort((a, b) => b.valor - a.valor).map((l) => {
    const antes = total ? (acum / total) * 100 : 0
    acum += l.valor
    const pctAcum = total ? (acum / total) * 100 : 0
    // A classe é decidida por onde a linha COMEÇA no acumulado: o item que cruza 80% ainda é A.
    const classe = antes < LIMITES_ABC.A ? 'A' : antes < LIMITES_ABC.B ? 'B' : 'C'
    return { ...l, pct: total ? (l.valor / total) * 100 : 0, pctAcumulado: pctAcum, classe }
  })
}

/** Soma do referencial por etapa (precisa dar 100). */
export function somaPorEtapa(referencial) {
  const s = new Map()
  for (const r of referencial) s.set(r.planilha_item_id, (s.get(r.planilha_item_id) ?? 0) + Number(r.percentual || 0))
  return s
}

/** Etapas cujo referencial não soma 100% (tolerância de 0,01). */
export function etapasForaDe100(referencial, etapaIds) {
  const s = somaPorEtapa(referencial)
  return etapaIds.filter((id) => Math.abs((s.get(id) ?? 0) - 100) > 0.01)
}

/** Lista de meses 'aaaa-mm-01' do primeiro ao último, sem buracos. */
export function mesesEntre(inicio, fim) {
  if (!inicio || !fim) return []
  let [a, m] = inicio.slice(0, 7).split('-').map(Number)
  const [af, mf] = fim.slice(0, 7).split('-').map(Number)
  const saida = []
  while (a < af || (a === af && m <= mf)) {
    saida.push(`${a}-${String(m).padStart(2, '0')}-01`)
    m++
    if (m > 12) { m = 1; a++ }
  }
  return saida
}

/**
 * % previsto acumulado da obra por mês, ponderado pelo valor de cada etapa.
 * valorEtapa: Map etapaId → R$. Devolve [{ mes, pct, acumulado }].
 */
export function referencialPonderado(referencial, valorEtapa, meses) {
  const total = [...valorEtapa.values()].reduce((s, v) => s + v, 0)
  let acum = 0
  return meses.map((mes) => {
    const noMes = referencial.filter((r) => r.mes === mes)
      .reduce((s, r) => s + (Number(r.percentual) / 100) * (valorEtapa.get(r.planilha_item_id) ?? 0), 0)
    const pct = total ? (noMes / total) * 100 : 0
    acum += pct
    return { mes, pct, acumulado: acum }
  })
}

const NOMES_MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** '2026-08-01' → 'ago/26'. */
export function rotuloMes(mes) {
  const [a, m] = mes.split('-').map(Number)
  return `${NOMES_MES[m - 1]}/${String(a).slice(2)}`
}

/**
 * Insumos de um serviço da base, abrindo as composições auxiliares (coeficiente × coeficiente).
 * Insumo que aparece em mais de um ramo é somado. Uma auxiliar que voltasse para si mesma
 * é cortada (a base não deveria ter isso, mas um ciclo travaria a tela).
 */
export function explodirComposicao(servicoId, composicaoItens, fator = 1, caminho = new Set()) {
  if (caminho.has(servicoId)) return new Map()
  const dentro = new Set(caminho).add(servicoId)
  const soma = new Map()
  for (const c of composicaoItens.filter((x) => x.servico_id === servicoId)) {
    const coef = Number(c.coeficiente) * fator
    if (c.insumo_id) soma.set(c.insumo_id, (soma.get(c.insumo_id) ?? 0) + coef)
    else if (c.servico_auxiliar_id) {
      for (const [ins, v] of explodirComposicao(c.servico_auxiliar_id, composicaoItens, coef, dentro)) soma.set(ins, (soma.get(ins) ?? 0) + v)
    }
  }
  return soma
}

/** Quantidade orçada de um insumo: guarda 6 casas, como a coluna do banco (numeric 18,6). */
export const quantidadeOrcada = (coeficiente, quantidade) => Math.round(Number(coeficiente) * Number(quantidade) * 1e6) / 1e6
