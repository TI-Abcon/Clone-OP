// Saldo da solicitação e alertas do mapa de cotação (o diferencial do sistema).
import { saldoInsumo, jaPedido, analisarSolicitacao, avisoAprovacao, ultimoPago, alertasPreco, menorPreco, agruparOrdensPorFornecedor, situacaoAposRecebimento } from '../src/lib/compras.js'

let ok = 0, tot = 0
function conferir(d, real, esperado) {
  tot++
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++
  else console.log(`  ✗ ${d}\n     esperado: ${JSON.stringify(esperado)}\n     veio:     ${JSON.stringify(real)}`)
}

conferir('saldo = orçado − já pedido − este pedido', saldoInsumo({ orcado: 110, jaPedido: 8, estePedido: 110 }), -8)
conferir('não orçado não tem saldo', saldoInsumo({ orcado: 0, estePedido: 5, naoOrcado: true }), null)

const sols = [{ id: 's1', situacao: 'Aberta' }, { id: 's2', situacao: 'Cancelada' }, { id: 's3', situacao: 'Rascunho' }]
const itens = [
  { solicitacao_id: 's1', obra_id: 'o1', insumo_id: 'i1', planilha_item_id: 'p1', quantidade: 10 },
  { solicitacao_id: 's2', obra_id: 'o1', insumo_id: 'i1', planilha_item_id: 'p1', quantidade: 50 },
  { solicitacao_id: 's3', obra_id: 'o1', insumo_id: 'i1', planilha_item_id: 'p2', quantidade: 4 },
  { solicitacao_id: 's1', obra_id: 'o1', insumo_id: 'i1', planilha_item_id: 'p1', quantidade: 3, situacao: 'Rejeitado' },
  { solicitacao_id: 's1', obra_id: 'o2', insumo_id: 'i1', planilha_item_id: 'p9', quantidade: 99 },
]
conferir('já pedido ignora cancelada, rejeitado e outra obra', jaPedido(itens, sols, { obraId: 'o1', insumoId: 'i1' }), 14)
conferir('já pedido por item da planilha', jaPedido(itens, sols, { obraId: 'o1', insumoId: 'i1', planilhaItemId: 'p1' }), 10)
conferir('já pedido sem contar a solicitação em edição', jaPedido(itens, sols, { obraId: 'o1', insumoId: 'i1', excluirSolicitacaoId: 's3' }), 10)

const dentro = analisarSolicitacao([{ orcado: 100, jaPedido: 0, estePedido: 50 }])
conferir('dentro do orçado fica Aberta', dentro.situacaoAoEnviar, 'Aberta')
const fora = analisarSolicitacao([{ orcado: 100, jaPedido: 60, estePedido: 50 }, { naoOrcado: true, estePedido: 2 }, { orcado: 5, estePedido: 0 }])
conferir('acima do orçado + não orçado vai para aprovação', [fora.acimaDoOrcado, fora.naoOrcados, fora.situacaoAoEnviar], [1, 1, 'Em aprovação'])
conferir('aviso do rodapé', avisoAprovacao(fora), 'Esta solicitação vai para aprovação: 1 item acima do orçado, 1 insumo não orçado.')
conferir('aviso dentro do orçado', avisoAprovacao(dentro), 'Dentro do orçado.')

const ordens = [
  { id: 'a', situacao: 'Recebida', created_at: '2026-10-01T10:00:00', fornecedor_id: 'f1' },
  { id: 'b', situacao: 'Aprovada', created_at: '2026-11-05T10:00:00', fornecedor_id: 'f2' },
  { id: 'c', situacao: 'Cancelada', created_at: '2026-12-01T10:00:00', fornecedor_id: 'f3' },
  { id: 'd', situacao: 'Em aprovação', created_at: '2026-12-10T10:00:00', fornecedor_id: 'f4' },
]
const oi = ['a', 'b', 'c', 'd'].map((o, k) => ({ ordem_compra_id: o, insumo_id: 'i1', preco_unitario: [30, 31.4, 20, 10][k] }))
conferir('último pago: a mais recente válida', ultimoPago(oi, ordens, 'i1'), { preco: 31.4, data: '2026-11-05', fornecedor_id: 'f2' })
conferir('último pago: nenhum', ultimoPago(oi, ordens, 'i9'), null)

conferir('preço acima do orçado e >10% do último pago', alertasPreco(41, { orcado: 34.5, ultimoPago: 35.4 }).acimaOrcado && alertasPreco(41, { orcado: 34.5, ultimoPago: 35.4 }).acimaUltimoPago, true)
conferir('10% exatos não alerta amarelo', alertasPreco(110, { orcado: 200, ultimoPago: 100 }), { acimaOrcado: false, acimaUltimoPago: false, difUltimoPago: 10 })
conferir('sem preço não alerta', alertasPreco(null, { orcado: 1, ultimoPago: 1 }), { acimaOrcado: false, acimaUltimoPago: false, difUltimoPago: null })
conferir('sem histórico só olha o orçado', alertasPreco(5, { orcado: 4 }), { acimaOrcado: true, acimaUltimoPago: false, difUltimoPago: null })

conferir('menor preço ignora quem não cotou', menorPreco([null, 40, 38.9, '']), 2)
conferir('ninguém cotou', menorPreco([null, null]), -1)

const ocs = agruparOrdensPorFornecedor([
  { fornecedor_id: 'f1', quantidade: 2, preco_unitario: 10.005 },
  { fornecedor_id: 'f2', quantidade: 1, preco_unitario: 5 },
  { fornecedor_id: 'f1', quantidade: 1, preco_unitario: 1 },
])
conferir('uma OC por fornecedor, total arredondado', ocs.map((o) => [o.fornecedor_id, o.itens.length, o.valor_total]), [['f1', 2, 21.01], ['f2', 1, 5]])

conferir('recebeu tudo', situacaoAposRecebimento([{ quantidade: 5, quantidade_recebida: 5 }]), 'Recebida')
conferir('recebeu parte', situacaoAposRecebimento([{ quantidade: 5, quantidade_recebida: 5 }, { quantidade: 2, quantidade_recebida: 0 }]), 'Recebida parcialmente')
conferir('não recebeu nada', situacaoAposRecebimento([{ quantidade: 5, quantidade_recebida: 0 }]), null)

console.log(`${ok}/${tot} — compras`)
if (ok !== tot) process.exit(1)
