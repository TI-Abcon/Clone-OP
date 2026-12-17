// O mock (src/lib/mockData.js) é o molde das linhas que a camada de dados grava no banco.
// Este teste confere, contra o retrato do banco (tests/_schema-snapshot.json), que toda
// tabela do mock existe e todo campo dele é coluna de verdade. O check-schema não pega isso:
// a camada de dados monta o nome da tabela na hora (inserir('obras', ...)).
// Depois de qualquer migration, regenere o retrato.
import { readFileSync } from 'node:fs'
import * as M from '../src/lib/mockData.js'

const banco = JSON.parse(readFileSync(new URL('./_schema-snapshot.json', import.meta.url), 'utf8'))
// Só existem no mock: no banco o painel calcula a partir dos lançamentos.
const SO_NO_MOCK = { obras: ['medido_pct', 'custo_pct'] }

const erros = []
let tabelas = 0
for (const [nome, linhas] of Object.entries(M)) {
  if (!Array.isArray(linhas)) continue
  tabelas++
  if (!banco[nome]) { erros.push(`tabela ${nome} não existe no banco`); continue }
  const campos = new Set(linhas.flatMap((l) => Object.keys(l)))
  for (const c of campos) if (!banco[nome].includes(c) && !SO_NO_MOCK[nome]?.includes(c)) erros.push(`${nome}.${c} não existe no banco`)
}
for (const v of ['v_obras', 'v_planilha_itens', 'v_planilha_item_insumos', 'v_aditivo_itens', 'v_base_servicos']) {
  if (!banco[v]) erros.push(`visão ${v} não existe no banco`)
}

if (erros.length) {
  console.log(`✗ mock × banco:\n  ${erros.join('\n  ')}`)
  process.exit(1)
}
console.log(`${tabelas}/${tabelas} — mock e banco batem`)
