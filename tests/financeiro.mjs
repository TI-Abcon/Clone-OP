// Financeiro: situação da parcela, totais, retenções, conciliação de nota e fluxo.
import { situacaoParcela, totaisContas, liquido, casarNota, calcularRetencoes, inicioSemana, fluxoPorSemana, avisosCertificado } from '../src/lib/financeiro.js'

let ok = 0, tot = 0
function conferir(d, real, esperado) {
  tot++
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++
  else console.log(`  ✗ ${d}\n     esperado: ${JSON.stringify(esperado)}\n     veio:     ${JSON.stringify(real)}`)
}

const hoje = '2026-12-17'
conferir('a pagar vencida', situacaoParcela({ situacao: 'Aberta', vencimento: '2026-12-10' }, { situacao: 'A pagar' }, hoje), { situacao: 'A pagar', vencida: true })
conferir('vence hoje não é vencida', situacaoParcela({ situacao: 'Aberta', vencimento: hoje }, { situacao: 'A pagar' }, hoje).vencida, false)
conferir('paga nunca vence', situacaoParcela({ situacao: 'Paga', vencimento: '2026-01-01' }, { situacao: 'A pagar' }, hoje), { situacao: 'Paga', vencida: false })
conferir('documento cancelado cancela a parcela', situacaoParcela({ situacao: 'Aberta', vencimento: '2026-01-01' }, { situacao: 'Cancelada' }, hoje), { situacao: 'Cancelada', vencida: false })

const t = totaisContas([
  { valor: 100, situacao: 'A pagar', vencida: true, vencimento: '2026-12-10' },
  { valor: 50, situacao: 'A pagar', vencida: false, vencimento: hoje },
  { valor: 30, situacao: 'A pagar', vencida: false, vencimento: '2026-12-24' },
  { valor: 7, situacao: 'A pagar', vencida: false, vencimento: '2026-12-25' },
  { valor: 200, situacao: 'Programada', vencida: false, vencimento: '2026-12-18' },
  { valor: 999, situacao: 'Paga', vencida: false, vencimento: '2026-12-18' },
], hoje)
conferir('totais do topo', t, { vencidas: 100, hoje: 50, proximos7: 30, programadas: 200 })

conferir('líquido = bruto − retenções', liquido(1000, { 'ISS': 50, 'Caução': 50.01 }), 899.99)
conferir('sem retenção', liquido(1000), 1000)

const oc = [{ id: 'o1', quantidade: 102, preco_unitario: 10 }, { id: 'o2', quantidade: 5, preco_unitario: 2 }]
const dif = casarNota([{ id: 'n1', ordem_compra_item_id: 'o1', quantidade: 110, preco_unitario: 10 }, { id: 'n2', ordem_compra_item_id: 'o2', quantidade: 5, preco_unitario: 2 }], oc)
conferir('quantidade diferente bloqueia', [dif.itens[0].situacao_casamento, dif.itens[0].difQtd, dif.podeConfirmar, dif.situacao], ['Diferença de quantidade', 8, false, 'Com diferença'])
const preco = casarNota([{ id: 'n1', ordem_compra_item_id: 'o2', quantidade: 5, preco_unitario: 2.2 }], oc)
conferir('preço diferente alerta', [preco.itens[0].situacao_casamento, Math.round(preco.itens[0].difPrecoPct)], ['Diferença de preço', 10])
conferir('item sem par', casarNota([{ id: 'n1', quantidade: 1, preco_unitario: 1 }], oc).itens[0].situacao_casamento, 'Sem par')
conferir('tudo casado pode confirmar', casarNota([{ id: 'n1', ordem_compra_item_id: 'o2', quantidade: 5, preco_unitario: 2 }], oc).podeConfirmar, true)
conferir('nota sem itens não confirma', casarNota([], oc).podeConfirmar, false)

const parcial = casarNota([{ id: 'n3', ordem_compra_item_id: 'o1', quantidade: 52, preco_unitario: 10 }], oc, new Map([['o1', 50]]))
conferir('segunda nota parcial casa com o que falta', [parcial.itens[0].situacao_casamento, parcial.podeConfirmar], ['Casado', true])
conferir('nota passando do que falta', casarNota([{ id: 'n3', ordem_compra_item_id: 'o1', quantidade: 60, preco_unitario: 10 }], oc, new Map([['o1', 50]])).itens[0].difQtd, 8)
const ocSemPreco = [{ id: 'o3', quantidade: 1, preco_unitario: 0 }]
conferir('OC sem preço não casa com nota cobrando', casarNota([{ id: 'n4', ordem_compra_item_id: 'o3', quantidade: 1, preco_unitario: 500 }], ocSemPreco).itens[0].situacao_casamento, 'Diferença de preço')
conferir('retenções pelos percentuais', calcularRetencoes(1000, { ISS: '2', INSS: 11, Caução: '' }), { ISS: 20, INSS: 110 })
conferir('líquido com as retenções calculadas', liquido(1000, calcularRetencoes(1000, { ISS: 2, INSS: 11, Caução: 5 })), 820)
let erroPct = null
try { calcularRetencoes(1000, { ISS: -1 }) } catch (e) { erroPct = e.message }
conferir('percentual negativo recusado', erroPct, 'Percentual de ISS inválido.')

conferir('segunda-feira da semana (quinta)', inicioSemana('2026-12-17'), '2026-12-14')
conferir('segunda-feira da semana (domingo)', inicioSemana('2026-12-20'), '2026-12-14')
const f = fluxoPorSemana([{ data: '2026-12-15', valor: 1000 }, { data: '2026-12-16', valor: -300 }, { data: '2026-12-22', valor: -800 }], 500, '2026-12-17', '2026-12-28')
conferir('fluxo semanal com saldo corrido', f.map((s) => [s.semana, s.entradas, s.saidas, s.saldo]), [['2026-12-14', 1000, 300, 1200], ['2026-12-21', 0, 800, 400], ['2026-12-28', 0, 0, 400]])

const av = avisosCertificado([{ nome_curto: 'A', certificado_validade: '2027-08-30' }, { nome_curto: 'B', certificado_validade: '2026-12-20' }, { nome_curto: 'C', certificado_validade: '2026-12-10' }, { nome_curto: 'D' }], hoje)
conferir('aviso de certificado: só quem vence em 30 dias', av.length, 2)
conferir('texto do que vence', av[0].startsWith('Certificado digital da empresa B vence em 3 dias'), true)
conferir('texto do vencido', av[1].includes('venceu há 7 dias'), true)

console.log(`${ok}/${tot} — financeiro`)
if (ok !== tot) process.exit(1)
