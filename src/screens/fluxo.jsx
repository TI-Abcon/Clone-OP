// Financeiro › Fluxo de caixa (E3): semanas com entradas, saídas e saldo corrido, por empresa/conta.
// Embaixo, o extrato importado (OFX) para conciliar.
import { useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { movimentosDoFluxo, listarContasBancarias, listarMovimentosBancarios, criarDocumentoDoMovimento } from '../lib/dados'
import { fluxoPorSemana } from '../lib/financeiro'
import { brl, data, hojeISO, somarDias } from '../lib/formato'
import { PageHeader, Conteudo, useDados, Mensagem, Chip, Icon, Tabela, Botao } from '../components'
import { GraficoBarras } from './graficos'

export default function FluxoCaixa() {
  const { ctx } = useSessao()
  const [conta, setConta] = useState('')
  const contas = useDados(() => listarContasBancarias(ctx), [])
  const fluxo = useDados(() => movimentosDoFluxo(ctx, { contaBancariaId: conta || undefined }), [conta])
  const extrato = useDados(() => listarMovimentosBancarios(ctx, conta || undefined), [conta])
  const [msg, setMsg] = useState(null)
  const hoje = hojeISO()

  async function criarDoc(m) {
    const { erro } = await criarDocumentoDoMovimento(ctx, m.id)
    setMsg(erro ? { tom: 'danger', texto: erro } : { tom: 'success', texto: `Lançamento criado e conciliado: ${m.descricao}.` })
    extrato.recarregar(); fluxo.recarregar()
  }

  return (
    <div className="stack-3">
      <PageHeader titulo="Fluxo de caixa" subtitulo="Realizado pela data do pagamento; o futuro pela data programada ou vencimento" />
      <div className="row-flex">
        <select className="ipt" style={{ maxWidth: 280 }} aria-label="Conta bancária" value={conta} onChange={(e) => setConta(e.target.value)}>
          <option value="">Todas as contas{ctx.empresaId ? ' desta empresa' : ''}</option>
          {(contas.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.descricao}</option>)}
        </select>
        <Botao className="btn btn-secondary" disabled title="A leitura do arquivo OFX do banco entra com o banco de dados"><Icon nome="upload" />Importar extrato (OFX)</Botao>
      </div>
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={fluxo} linhas={4}>
        {(f) => {
          const semanas = fluxoPorSemana(f.movimentos, f.saldoInicial, f.dataInicial, somarDias(hoje, 56))
          return (
            <>
              <p className="t-caption">Saldo inicial {brl(f.saldoInicial)} em {data(f.dataInicial)}.</p>
              <section className="card stack-2">
                <GraficoBarras grupos={semanas.map((s) => ({ rotulo: data(s.semana).slice(0, 5), valores: [s.entradas, s.saidas] }))}
                  series={[{ nome: 'Entradas', cor: 'var(--success)' }, { nome: 'Saídas', cor: 'var(--danger)' }]} formatar={brl} />
              </section>
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th>Semana</th><th className="num">Entradas</th><th className="num">Saídas</th><th className="num">Saldo no fim</th></tr></thead>
                <tbody>{semanas.map((s) => (
                  <tr key={s.semana} className={s.semana <= hoje && hoje <= s.fim ? 'selecionada' : ''}>
                    <td>{data(s.semana)} a {data(s.fim)}{s.fim < hoje ? <span className="t-caption"> · realizado</span> : ''}</td>
                    <td className="num t-success">{brl(s.entradas)}</td><td className="num t-danger">{brl(s.saidas)}</td>
                    <td className={`num t-strong ${s.saldo < 0 ? 't-danger' : ''}`}>{brl(s.saldo)}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            </>
          )
        }}
      </Conteudo>
      <section className="stack-2">
        <h2>Extrato do banco</h2>
        <Conteudo dados={extrato}>
          {(ms) => (
            <Tabela linhas={ms} colunas={[
              { id: 'data', rotulo: 'Data', render: (m) => data(m.data) },
              { id: 'conta', rotulo: 'Conta', mobile: false },
              { id: 'descricao', rotulo: 'Descrição' },
              { id: 'valor', rotulo: 'Valor', num: true, render: (m) => <span className={m.valor < 0 ? 't-danger' : 't-success'}>{brl(m.valor)}</span> },
              { id: 'conc', rotulo: 'Conciliação', render: (m) => (m.conciliado ? <Chip tom="success">{m.parcela ?? 'Conciliado'}</Chip> : <Botao className="btn btn-secondary btn-sm" onClick={() => criarDoc(m)}>Criar lançamento</Botao>) },
            ]} />
          )}
        </Conteudo>
      </section>
    </div>
  )
}
