import { perfilPode } from './perfis.js'

// Importar a planilha contratual do Excel (padrão PMSP/SEA e parecidos): achar o cabeçalho,
// separar etapas de itens, ligar unidade e serviço da base. Regra pura, sem banco.

const sem = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
const norm = (s) => sem(s).toUpperCase().replace(/[^A-Z0-9/ ]/g, ' ').replace(/\s+/g, ' ').trim()
const txt = (v) => (v === null || v === undefined ? '' : String(v).trim())
const num = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  const s = txt(v)
  if (!s) return null
  // Número digitado como texto, no jeito brasileiro: 1.234,56
  const n = Number(s.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}
const r2 = (v) => Math.round(v * 100) / 100
const r4 = (v) => Math.round(v * 10000) / 10000

/** Colunas pelo texto do cabeçalho. Devolve null se a linha não é um cabeçalho de planilha. */
export function lerCabecalho(linha) {
  const h = linha.map(norm)
  const achar = (re, depois = -1) => h.findIndex((t, i) => i > depois && re.test(t))
  const descricao = achar(/^(DESCRI|DISCRIMINA|ESPECIFICA|SERVICO)/)
  const unidade = achar(/^(UNID|UND|UN$)/)
  const quantidade = achar(/^(QTD|QTDE|QUANT)/)
  if (descricao < 0 || unidade < 0 || quantidade < 0) return null
  const unitario = h.findIndex((t, i) => i > quantidade && /(UNIT|CUSTO|PRECO|VALOR)/.test(t) && !/TOTAL/.test(t))
  return {
    item: achar(/^(ITEM|N$|NO$|NUM)/), codigo: achar(/^COD/), fonte: achar(/^(FONTE|BASE|REFER|ORIGEM|TABELA)/),
    descricao, unidade, quantidade, unitario,
    // "PREÇO C/ BDI", "VALOR COM BDI": o preço do arquivo já tem o BDI dentro.
    precosComBdi: unitario >= 0 && /BDI/.test(h[unitario]) && !/(S\/|SEM) ?BDI/.test(h[unitario]),
  }
}

export function acharCabecalho(linhas, ate = 60) {
  for (let r = 0; r < Math.min(linhas.length, ate); r++) {
    const c = lerCabecalho(linhas[r] ?? [])
    if (c) return { linha: r, colunas: c }
  }
  return null
}

/** Abas que parecem a planilha, a mais provável primeiro (pelo cabeçalho e pelo nome). */
export function ordenarAbas(candidatas) {
  const nota = ({ nome, cabecalho }) => (cabecalho ? 10 : 0) +
    (/OR[CÇ]AMENTO|PLANILHA|CONTRAT|PROPOSTA/i.test(sem(nome)) ? 5 : 0) -
    (/BASE|EDIF|INFRA|SINAPI|CDHU|CPU|MEM|COMPOSI|INSUMO|CRON/i.test(sem(nome)) ? 4 : 0)
  return candidatas.filter((c) => c.cabecalho).sort((a, b) => nota(b) - nota(a))
}

const ehTotal = (d) => /^(SUB ?TOTAL|TOTAL|VALOR TOTAL|BDI)\b/.test(norm(d))
const numeroDoArquivo = (v) => (typeof v === 'number' ? String(v) : txt(v)).replace(/\.$/, '')

/**
 * Linhas do Excel → etapas e itens, na ordem. Item = linha com unidade; etapa = linha com
 * descrição e sem unidade. Etapa que termina sem item (linhas de total no rodapé) é descartada.
 * Numeração: a do arquivo, se ele tem coluna de item completa e sem repetição; senão, gerada.
 */
export function interpretarPlanilha(linhas) {
  const cab = acharCabecalho(linhas)
  if (!cab) return { erro: 'Não achei o cabeçalho da planilha (colunas de descrição, unidade e quantidade).' }
  const c = cab.colunas
  const brutas = []
  for (let r = cab.linha + 1; r < linhas.length; r++) {
    const l = linhas[r] ?? []
    const descricao = txt(l[c.descricao]).replace(/\s+/g, ' ')
    if (!descricao || ehTotal(descricao)) continue
    const base = { linhaExcel: r + 1, numeroArquivo: c.item >= 0 ? numeroDoArquivo(l[c.item]) : '', codigo: c.codigo >= 0 ? (numeroDoArquivo(l[c.codigo]) || null) : null, descricao }
    const unidade = txt(l[c.unidade])
    if (unidade) {
      brutas.push({ ...base, tipo: 'Item', fonte: c.fonte >= 0 ? txt(l[c.fonte]) || null : null, unidade, quantidade: num(l[c.quantidade]) ?? 0, unitario: c.unitario >= 0 ? num(l[c.unitario]) : null })
    } else {
      brutas.push({ ...base, tipo: 'Etapa' })
    }
  }
  // Etapa sem nenhum item depois dela (títulos do rodapé) sai.
  const ultimoItem = brutas.findLastIndex((b) => b.tipo === 'Item')
  const linhasOk = brutas.filter((b, i) => b.tipo === 'Item' || i < ultimoItem)
  const usarArquivo = c.item >= 0 && linhasOk.length > 0 && linhasOk.every((x) => x.numeroArquivo) && new Set(linhasOk.map((x) => x.numeroArquivo)).size === linhasOk.length
  const saida = []
  let etapa = null, subetapa = null
  const cont = { etapa: 0, sub: new Map(), item: new Map() }
  const proximo = (paiIdx, prefixo) => { const n = (cont.item.get(paiIdx) ?? 0) + 1; cont.item.set(paiIdx, n); return prefixo ? `${prefixo}.${n}` : String(n) }
  for (const b of linhasOk) {
    if (b.tipo === 'Etapa') {
      // Com numeração do arquivo, "1.2" embaixo da etapa "1" é subetapa.
      const ehSub = usarArquivo && etapa !== null && b.numeroArquivo.startsWith(`${saida[etapa].numero}.`)
      if (ehSub) {
        saida.push({ ...b, tipo: 'Subetapa', pai: etapa, numero: b.numeroArquivo })
        subetapa = saida.length - 1
      } else {
        cont.etapa++
        saida.push({ ...b, tipo: 'Etapa', pai: null, numero: usarArquivo ? b.numeroArquivo : String(cont.etapa) })
        etapa = saida.length - 1; subetapa = null
      }
      continue
    }
    const pai = subetapa ?? etapa
    saida.push({ ...b, pai, numero: usarArquivo ? b.numeroArquivo : proximo(pai, pai === null ? '' : saida[pai].numero) })
  }
  const itens = saida.filter((x) => x.tipo === 'Item')
  const avisos = []
  if (!usarArquivo) avisos.push(c.item >= 0 ? 'A coluna de item tem buracos ou números repetidos: a numeração foi refeita (1, 1.1, 1.2…).' : 'O arquivo não tem coluna de item: a numeração foi gerada (1, 1.1, 1.2…).')
  const semPreco = itens.filter((i) => i.unitario === null).length
  if (semPreco) avisos.push(`${semPreco} ${semPreco === 1 ? 'item está' : 'itens estão'} sem preço unitário.`)
  const semQtd = itens.filter((i) => !i.quantidade).length
  if (semQtd) avisos.push(`${semQtd} ${semQtd === 1 ? 'item está' : 'itens estão'} com quantidade zero.`)
  if (!itens.length) return { erro: 'Achei o cabeçalho, mas nenhum item (linha com unidade) embaixo dele.' }
  return { linhaCabecalho: cab.linha + 1, colunas: c, precosComBdi: c.precosComBdi, linhas: saida, avisos }
}

// ── Unidade e serviço da base ──

const chaveUnidade = (s) => sem(s).toLowerCase().replace(/²/g, '2').replace(/³/g, '3').replace(/[.\s]/g, '')
/** Sigla do Excel ("M2", "MÊS", "UN.") no formato do cadastro ("m²", "mês", "un"). */
export function siglaBonita(s) {
  const k = txt(s).toLowerCase().replace(/\.$/, '').replace(/\s+/g, '')
  return k.replace(/^(m|cm|mm|km)2$/, '$1²').replace(/^(m|cm|mm|km)3$/, '$1³')
}
export function acharUnidade(sigla, unidades) {
  const k = chaveUnidade(siglaBonita(sigla))
  return unidades.find((u) => chaveUnidade(u.sigla) === k) ?? null
}

/** "EDIF", "SIURB-INFRA", "CPOS"… → a fonte das bases de referência. */
export function fonteDaBase(fonte) {
  const f = norm(fonte)
  if (!f) return null
  // Composição própria da empresa (CPU = composição de preço unitário).
  if (/^CPU\b|PROPRI/.test(f)) return 'Própria'
  // Código de insumo (SINAPI-INS) não é serviço: ligar por ele daria um serviço errado.
  if (/\bINS(UMO)?\b/.test(f)) return null
  if (/CPOS/.test(f)) return 'CDHU-CPOS'
  if (/CDHU/.test(f)) return 'CDHU'
  if (/SINAPI/.test(f)) return 'SINAPI'
  if (/FDE/.test(f)) return 'FDE'
  if (/EDIF/.test(f)) return 'PMSP-EDIF'
  if (/INFRA/.test(f)) return 'PMSP-INFRA'
  if (/AUX/.test(f)) return 'PMSP-AUX'
  return null
}

/**
 * Serviço da base com o código do item (novo "01-001-007", ou antigo "10107"), na fonte do item.
 * Entre bases da mesma fonte, prefere a do regime da obra e a vigente.
 */
export function acharServico({ codigo, fonte }, servicos, bases, regime) {
  const dig = String(codigo ?? '').replace(/\D/g, '')
  const f = fonteDaBase(fonte)
  if (!dig || !f || f === 'Própria') return null
  const daFonte = new Map(bases.filter((b) => b.fonte === f).map((b) => [b.id, b]))
  const achados = servicos.filter((s) => daFonte.has(s.base_id) && (String(s.codigo).replace(/\D/g, '') === dig || s.codigo_antigo === dig))
  const nota = (s) => { const b = daFonte.get(s.base_id); return (b.regime === regime ? 2 : 0) + (b.vigente ? 1 : 0) }
  return achados.sort((a, b) => nota(b) - nota(a))[0] ?? null
}

/** Custo e preço do item com o BDI da obra, conforme o arquivo traga o preço com ou sem BDI. */
export function custoEPreco(unitario, bdi, precosComBdi) {
  if (unitario === null || unitario === undefined) return { custo_unitario: null, preco_unitario: null }
  const f = 1 + Number(bdi || 0) / 100
  return precosComBdi
    ? { custo_unitario: r4(unitario / f), preco_unitario: r4(unitario) }
    : { custo_unitario: r4(unitario), preco_unitario: r2(unitario * f) }
}

/** A planilha contratual entra uma vez só, por quem edita a obra; depois, mudança é por aditivo. */
export const podeImportarPlanilha = (role, itensDaObra) => perfilPode(role, 'editarObra') && itensDaObra.length === 0

/** Situação da composição de um item ao importar. */
export function situacaoAoImportar(item, servico) {
  if (servico) return 'Encontrada na base'
  return fonteDaBase(item.fonte) === 'Própria' ? 'Própria' : 'Não encontrada'
}

/** Por fonte do arquivo: quantos itens e quantos ligados à base (o "fontes encontradas" da prévia). */
export function resumoPorFonte(itens) {
  const m = new Map()
  for (const i of itens) {
    const f = i.fonte || '(sem fonte)'
    const r = m.get(f) ?? { fonte: f, itens: 0, encontrados: 0, proprios: 0 }
    r.itens++
    if (i.situacao_composicao === 'Encontrada na base') r.encontrados++
    if (i.situacao_composicao === 'Própria') r.proprios++
    m.set(f, r)
  }
  return [...m.values()].sort((a, b) => b.itens - a.itens)
}
