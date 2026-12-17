// Medição (boletim) e campo (RDO, FVS).
import { linhasBoletim, valorBoletim, realizadoPorBoletins, resumoEfetivo, resultadoSugeridoFVS, podeEditarRDO } from '../src/lib/medicoes.js'

let ok = 0, tot = 0
function conferir(d, real, esperado) {
  tot++
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++
  else console.log(`  ✗ ${d}\n     esperado: ${JSON.stringify(esperado)}\n     veio:     ${JSON.stringify(real)}`)
}

const itens = [{ id: 'e', tipo: 'Etapa' }, { id: 'p1', tipo: 'Item', quantidade_contratual: 100, quantidade_ajustada: 120, preco_unitario: 10 }]
const meds = [{ id: 'm1', numero: 1 }, { id: 'm2', numero: 2 }, { id: 'm3', numero: 3 }]
const mis = [
  { medicao_id: 'm1', planilha_item_id: 'p1', quantidade_medida: 50, preco_unitario: 10 },
  { medicao_id: 'm2', planilha_item_id: 'p1', quantidade_medida: 60, preco_unitario: 10 },
  { medicao_id: 'm3', planilha_item_id: 'p1', quantidade_medida: 30, preco_unitario: 10 },
  { medicao_id: 'outra-obra', planilha_item_id: 'p1', quantidade_medida: 999, preco_unitario: 10 },
]
const [l2] = linhasBoletim(itens, meds, mis, meds[1])
conferir('boletim 2: anterior, neste, acumulado, saldo, valor', [l2.anterior, l2.neste, l2.acumulado, l2.saldo, l2.valor, l2.excede], [50, 60, 110, 10, 600, false])
const [l3] = linhasBoletim(itens, meds, mis, meds[2])
conferir('passar da ajustada marca excede', [l3.acumulado, l3.excede], [140, true])
conferir('etapa não vira linha', linhasBoletim(itens, meds, mis, meds[0]).length, 1)
conferir('valor do boletim', valorBoletim(mis, 'm2'), 600)

const meses = ['2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01']
conferir('realizado acumulado para no último boletim', realizadoPorBoletins([{ periodo_fim: '2026-08-31', valor_total: 100 }, { periodo_fim: '2026-10-31', valor_total: 300 }], 1000, meses), [10, 10, 40, null])
conferir('sem boletim, sem linha', realizadoPorBoletins([], 1000, meses), [null, null, null, null])

conferir('efetivo do dia', resumoEfetivo([{ quantidade_pessoas: 4, horas: 32 }, { quantidade_pessoas: 2, horas: 16 }]), { pessoas: 6, horas: 48 })

conferir('FVS tudo conforme', resultadoSugeridoFVS([{ resultado: 'Conforme' }, { resultado: 'Não se aplica' }]), 'Aprovada')
conferir('FVS uma falha em quatro', resultadoSugeridoFVS([{ resultado: 'Não conforme' }, { resultado: 'Conforme' }, { resultado: 'Conforme' }, { resultado: 'Conforme' }]), 'Aprovada com ressalva')
conferir('FVS metade falhou', resultadoSugeridoFVS([{ resultado: 'Não conforme' }, { resultado: 'Conforme' }, { resultado: 'Não se aplica' }]), 'Reprovada')

conferir('RDO fechado: engenheiro não edita', podeEditarRDO({ situacao: 'Fechado' }, 'Engenheiro'), false)
conferir('RDO fechado: diretoria reabre', podeEditarRDO({ situacao: 'Fechado' }, 'Diretoria'), true)
conferir('RDO novo: assistente preenche', podeEditarRDO(null, 'Assistente técnico'), true)
conferir('conta pendente não mexe em RDO', podeEditarRDO(null, 'Pendente'), false)
conferir('financeiro não mexe em RDO', podeEditarRDO({ situacao: 'Rascunho' }, 'Financeiro'), false)

console.log(`${ok}/${tot} — medições`)
if (ok !== tot) process.exit(1)
