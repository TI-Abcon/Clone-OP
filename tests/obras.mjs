// Regras da obra e formatação brasileira.
import { farol, completarPrazo, textoPrazo, semValores, validarObra, ordenarPorFarol } from '../src/lib/obras.js'
import { brl, qtd, data, diasEntre } from '../src/lib/formato.js'

let ok = 0, tot = 0
function conferir(d, real, esperado) {
  tot++
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++
  else console.log(`  ✗ ${d}\n     esperado: ${JSON.stringify(esperado)}\n     veio:     ${JSON.stringify(real)}`)
}

conferir('custo acima do medido é vermelho', farol(27, 32), 'vermelho')
conferir('custo colado (2 p.p.) é amarelo', farol(62, 60), 'amarelo')
conferir('custo igual ao medido é amarelo', farol(50, 50), 'amarelo')
conferir('custo 3 p.p. abaixo ainda é amarelo', farol(18, 15), 'amarelo')
conferir('custo com folga é verde', farol(18, 12), 'verde')
conferir('sem números não tem farol', farol(null, 10), null)
conferir('vermelhos primeiro', ordenarPorFarol([{ id: 'v', medido_pct: 50, custo_pct: 10 }, { id: 'r', medido_pct: 10, custo_pct: 50 }]).map((o) => o.id), ['r', 'v'])

conferir('início + prazo calcula o fim', completarPrazo({ data_inicio: '2026-01-01', prazo_dias: 30 }).data_fim_contratual, '2026-01-31')
conferir('início + fim calcula o prazo', completarPrazo({ data_inicio: '2026-01-01', data_fim_contratual: '2026-03-01' }).prazo_dias, 59)
conferir('fim + prazo calcula o início', completarPrazo({ data_fim_contratual: '2026-01-31', prazo_dias: 30 }).data_inicio, '2026-01-01')
conferir('prazo vencido', textoPrazo('2026-10-26', '2026-12-15'), { texto: 'Prazo vencido há 50 dias', atrasado: true })
conferir('prazo a vencer', textoPrazo('2026-12-16', '2026-12-15'), { texto: 'Faltam 1 dia', atrasado: false })

const o = semValores({ id: 'x', nome: 'Obra', valor_contratado: 10, custo_pct: 5, medido_pct: 3 })
conferir('semValores tira R$ e mantém o resto', [o.valor_contratado, o.custo_pct, o.medido_pct, o.nome], [undefined, undefined, 3, 'Obra'])
conferir('obra sem código não salva', Object.keys(validarObra({ empresa_id: 'e', orgao_id: 'o', nome: 'n', nome_curto: 'n', situacao: 'Em andamento', categoria: 'Obra pública', regime_desoneracao: 'Sem desoneração' })), ['codigo'])
conferir('situação fora da lista é recusada', validarObra({ situacao: 'Ativa' }).situacao, 'Situação inválida.')

conferir('R$ no padrão brasileiro', brl(3352730.53), 'R$ 3.352.730,53')
conferir('quantidade sem zeros sobrando', qtd(57.2), '57,2')
conferir('data sem pular dia pelo fuso', data('2026-10-26'), '26/10/2026')
conferir('dias entre datas atravessando o ano', diasEntre('2026-12-31', '2027-01-01'), 1)

console.log(`${ok}/${tot} — obras e formato`)
process.exit(ok === tot ? 0 : 1)
