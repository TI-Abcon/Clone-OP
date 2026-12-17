// Formatação no padrão brasileiro. Regra pura: sem React, sem banco.
// Toda tela usa estas funções — nunca formate número ou data "na mão" na tela.

const fmtCache = new Map()
function fmt(casasMin, casasMax) {
  const chave = `${casasMin}-${casasMax}`
  if (!fmtCache.has(chave)) {
    fmtCache.set(chave, new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: casasMin,
      maximumFractionDigits: casasMax,
    }))
  }
  return fmtCache.get(chave)
}

const vazio = (v) => v === null || v === undefined || v === '' || Number.isNaN(Number(v))

/** R$ 1.234,56 — sempre duas casas. */
export function brl(v) {
  if (vazio(v)) return '—'
  return `R$ ${fmt(2, 2).format(Number(v))}`
}

/** Preço unitário: até 4 casas, mínimo 2 (R$ 47,8 → R$ 47,80; R$ 1,2345). */
export function brlUnit(v) {
  if (vazio(v)) return '—'
  return `R$ ${fmt(2, 4).format(Number(v))}`
}

/** Quantidade: até 4 casas, sem zeros sobrando (210 → 210; 57,2 → 57,2). */
export function qtd(v) {
  if (vazio(v)) return '—'
  return fmt(0, 4).format(Number(v))
}

/** Percentual com 1 casa (27 → 27,0%). */
export function pct(v, casas = 1) {
  if (vazio(v)) return '—'
  return `${fmt(casas, casas).format(Number(v))}%`
}

/**
 * Data do banco ('2026-10-26' ou '2026-10-26T13:00:00Z') → '26/10/2026'.
 * Lê a parte da data como texto para não deslocar um dia por causa do fuso.
 */
export function data(v) {
  if (!v) return '—'
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return '—'
  return `${m[3]}/${m[2]}/${m[1]}`
}

/** Hoje no fuso local, como 'aaaa-mm-dd' (não usa toISOString, que vira UTC). */
export function hojeISO(agora = new Date()) {
  const a = agora.getFullYear()
  const m = String(agora.getMonth() + 1).padStart(2, '0')
  const d = String(agora.getDate()).padStart(2, '0')
  return `${a}-${m}-${d}`
}

/** Dias corridos de `de` até `ate` (datas 'aaaa-mm-dd'). Negativo se `ate` já passou. */
export function diasEntre(de, ate) {
  if (!de || !ate) return null
  const [a1, m1, d1] = de.slice(0, 10).split('-').map(Number)
  const [a2, m2, d2] = ate.slice(0, 10).split('-').map(Number)
  const ms = Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)
  return Math.round(ms / 86400000)
}

/** Soma dias a uma data 'aaaa-mm-dd'. */
export function somarDias(dataISO, dias) {
  if (!dataISO || dias === null || dias === undefined || dias === '') return null
  const [a, m, d] = dataISO.slice(0, 10).split('-').map(Number)
  const t = new Date(Date.UTC(a, m - 1, d + Number(dias)))
  return t.toISOString().slice(0, 10)
}
