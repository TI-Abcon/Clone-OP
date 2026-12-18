// Planilha contratual: aditivos, árvore, totais, Curva ABC e referencial.
import { quantidadeAjustada, montarArvore, totaisPorEtapa, resumoPlanilha, curvaABC, etapasForaDe100, mesesEntre, referencialPonderado, rotuloMes } from '../src/lib/planilha.js'

let ok = 0, tot = 0
function conferir(d, real, esperado) {
  tot++
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++
  else console.log(`  ✗ ${d}\n     esperado: ${JSON.stringify(esperado)}\n     veio:     ${JSON.stringify(real)}`)
}

const item = { id: 'p1', quantidade_contratual: 100 }
const ads = [{ id: 'a1', situacao: 'Assinado' }, { id: 'a2', situacao: 'Em elaboração' }, { id: 'a3', situacao: 'Assinado' }]
conferir('só aditivo assinado conta', quantidadeAjustada(item, [
  { aditivo_id: 'a1', planilha_item_id: 'p1', tipo: 'Extensão', quantidade: 40 },
  { aditivo_id: 'a2', planilha_item_id: 'p1', tipo: 'Adição', quantidade: 999 },
  { aditivo_id: 'a3', planilha_item_id: 'p1', tipo: 'Redução', quantidade: 15 },
], ads), 125)
conferir('supressão zera', quantidadeAjustada(item, [{ aditivo_id: 'a1', planilha_item_id: 'p1', tipo: 'Supressão', quantidade: 100 }], ads), 0)
conferir('redução nunca deixa negativo', quantidadeAjustada(item, [{ aditivo_id: 'a1', planilha_item_id: 'p1', tipo: 'Redução', quantidade: 300 }], ads), 0)
conferir('o item original não muda', item.quantidade_contratual, 100)

const pl = [
  { id: 'e2', pai_id: null, ordem: 2, numero: '2', tipo: 'Etapa' },
  { id: 'e1', pai_id: null, ordem: 1, numero: '1', tipo: 'Etapa' },
  { id: 'i10', pai_id: 'e1', ordem: 10, numero: '1.10', tipo: 'Item', quantidade_contratual: 2, preco_unitario: 10, custo_unitario: 8, situacao_composicao: 'Encontrada na base' },
  { id: 'i2', pai_id: 'e1', ordem: 2, numero: '1.2', tipo: 'Item', quantidade_contratual: 1, preco_unitario: 100, custo_unitario: 70, situacao_composicao: 'Não encontrada' },
  { id: 'i3', pai_id: 'e2', ordem: 1, numero: '2.1', tipo: 'Item', quantidade_ajustada: 5, quantidade_contratual: 1, preco_unitario: 20, custo_unitario: 10, situacao_composicao: 'Própria' },
]
conferir('árvore ordenada com nível', montarArvore(pl).map((i) => `${i.numero}:${i.nivel}`), ['1:0', '1.2:1', '1.10:1', '2:0', '2.1:1'])
conferir('total por etapa usa a ajustada', [...totaisPorEtapa(pl).entries()].sort(), [['e1', 120], ['e2', 100]])
const r = resumoPlanilha(pl)
conferir('resumo: custo, preço, itens', [r.custo, r.preco, r.itens], [136, 220, 3])
conferir('% com composição', Math.round(r.pctComComposicao * 100) / 100, 54.55)

const abc = curvaABC([{ n: 'x', v: 70 }, { n: 'y', v: 20 }, { n: 'z', v: 6 }, { n: 'w', v: 4 }, { n: 'zero', v: 0 }], (l) => l.v)
conferir('ABC: quem cruza 80% ainda é A; zero sai', abc.map((l) => `${l.n}${l.classe}`), ['xA', 'yA', 'zB', 'wC'])

conferir('etapa fora de 100%', etapasForaDe100([
  { planilha_item_id: 'e1', percentual: 60 }, { planilha_item_id: 'e1', percentual: 40 },
  { planilha_item_id: 'e2', percentual: 90 },
], ['e1', 'e2', 'e3']), ['e2', 'e3'])
conferir('meses atravessando o ano', mesesEntre('2026-11-15', '2027-02-01'), ['2026-11-01', '2026-12-01', '2027-01-01', '2027-02-01'])
conferir('meses sem data', mesesEntre(null, '2027-01-01'), [])

const meses = ['2026-08-01', '2026-09-01']
const pond = referencialPonderado([
  { planilha_item_id: 'e1', mes: '2026-08-01', percentual: 100 },
  { planilha_item_id: 'e2', mes: '2026-08-01', percentual: 50 },
  { planilha_item_id: 'e2', mes: '2026-09-01', percentual: 50 },
], new Map([['e1', 100], ['e2', 300]]), meses)
conferir('referencial ponderado pelo valor da etapa', pond.map((p) => [p.pct, p.acumulado]), [[62.5, 62.5], [37.5, 100]])
conferir('rótulo do mês', rotuloMes('2026-08-01'), 'ago/26')

// Total da planilha soma as linhas já arredondadas no centavo (como o Excel do órgão)
const centavos = [{ id: 'e', tipo: 'Etapa' }, ...['a', 'b'].map((id) => ({ id, pai_id: 'e', tipo: 'Item', quantidade_contratual: 3, preco_unitario: 0.335, custo_unitario: 0.335 }))]
conferir('preço total soma linhas arredondadas', resumoPlanilha(centavos).preco, 2.02)
conferir('etapa soma linhas arredondadas', totaisPorEtapa(centavos).get('e'), 2.02)

console.log(`${ok}/${tot} — planilha`)
if (ok !== tot) process.exit(1)
