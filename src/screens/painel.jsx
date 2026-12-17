// Painel (início da Diretoria): números das obras em andamento, farol custo × medido,
// o que está parado e o caixa dos próximos 30 dias.
import { useSessao } from '../lib/SessaoContext'
import { resumoPainel } from '../lib/dados'
import { farol, ordenarPorFarol, textoPrazo } from '../lib/obras'
import { brl, pct, data } from '../lib/formato'
import { PageHeader, Vazio, Conteudo, useDados, Numero, Icon } from '../components'
import { GraficoBarras } from './graficos'

const ROTULO_FAROL = { verde: 'Custo abaixo do medido', amarelo: 'Custo colado no medido', vermelho: 'Custo passou do medido' }

export default function Painel({ goto }) {
  const { ctx } = useSessao()
  const dados = useDados(() => resumoPainel(ctx), [])
  return (
    <div className="stack-4">
      <PageHeader titulo="Painel" subtitulo="Obras em andamento" />
      <Conteudo dados={dados} linhas={4} altura={88}>
        {(p) => {
          const obras = ordenarPorFarol(p.obras)
          return (
            <>
              {p.avisos.map((a) => <div key={a} className="aviso danger"><Icon nome="alerta" /><div>{a}</div></div>)}
              <div className="grade-cards">
                <Numero rotulo="Contratado atualizado" valor={brl(p.numeros.contratado)} nota={`${obras.length} ${obras.length === 1 ? 'obra' : 'obras'} em andamento`} />
                <Numero rotulo="Medido acumulado" valor={brl(p.numeros.medido)} />
                <Numero rotulo="Custo realizado" valor={brl(p.numeros.custo)} />
                <Numero rotulo="Margem real" valor={brl(p.numeros.margem)} nota={`${pct(p.numeros.margemPct)} do medido`} tom={p.numeros.margem < 0 ? 'danger' : 'success'} />
              </div>

              <section className="stack-2">
                <h2>Obras</h2>
                {obras.length === 0 ? <Vazio icone="obras" texto="Nenhuma obra em andamento." /> : (
                  <div className="tbl-wrap">
                    <table className="tbl">
                      <thead><tr><th aria-label="Farol" /><th>Obra</th><th>Órgão</th><th className="num">% medido</th><th className="num">% custo</th><th>Prazo</th><th className="num">Compras pendentes</th></tr></thead>
                      <tbody>
                        {obras.map((o) => {
                          const f = farol(o.medido_pct, o.custo_pct)
                          const prazo = textoPrazo(o.data_fim_contratual)
                          return (
                            <tr key={o.id} className="clicavel" onClick={() => goto('obra', { id: o.id, aba: 'medicoes' })}>
                              <td>{f && <span className={`dot ${f}`} title={ROTULO_FAROL[f]} aria-label={ROTULO_FAROL[f]} role="img" />}</td>
                              <td><strong>{o.codigo}</strong> {o.nome_curto}<br /><span className="t-caption">{o.empresa_nome}</span></td>
                              <td>{o.orgao_sigla}</td>
                              <td className="num">{pct(o.medido_pct, 0)}</td>
                              <td className={`num ${f === 'vermelho' ? 't-danger t-strong' : ''}`}>{pct(o.custo_pct, 0)}</td>
                              <td className={prazo.atrasado ? 't-danger' : ''}>{prazo.texto}</td>
                              <td className="num">{o.compras_pendentes}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="legenda"><span><span className="dot verde" />custo abaixo do medido</span><span><span className="dot amarelo" />folga de até 3 pontos</span><span><span className="dot vermelho" />custo passou do medido</span></p>
              </section>

              <div className="grade-cards">
                <section className="card stack-2">
                  <h2>Aprovações paradas há mais de 2 dias</h2>
                  {p.paradas.length === 0 ? <p className="t-caption">Nada parado agora.</p> : p.paradas.map((a) => (
                    <button key={a.id} className="btn btn-ghost" style={{ justifyContent: 'space-between', height: 'auto', padding: 8, textAlign: 'left' }} onClick={() => goto('aprovacoes')}>
                      <span>{a.tipo_documento} {a.numero} · {a.obra}<br /><span className="t-caption">com {a.aprovador} há {a.dias} dias</span></span>
                      <span className="t-num">{brl(a.valor)}</span>
                    </button>
                  ))}
                </section>
                <section className="card stack-2">
                  <h2>Notas com diferença</h2>
                  {p.notas.length === 0 ? <p className="t-caption">Nenhuma nota com diferença.</p> : p.notas.map((n) => (
                    <button key={n.id} className="btn btn-ghost" style={{ justifyContent: 'space-between', height: 'auto', padding: 8, textAlign: 'left' }} onClick={() => goto('notas')}>
                      <span>Nota {n.numero} · {n.emitente}<br /><span className="t-caption">emitida em {data(n.data_emissao)}</span></span>
                      <span className="t-num">{brl(n.valor_total)}</span>
                    </button>
                  ))}
                </section>
              </div>

              <section className="card stack-2">
                <h2>Caixa dos próximos 30 dias</h2>
                <GraficoBarras grupos={p.semanas.map((s) => ({ rotulo: data(s.inicio).slice(0, 5), valores: [s.receber, s.pagar] }))}
                  series={[{ nome: 'A receber', cor: 'var(--success)' }, { nome: 'A pagar', cor: 'var(--danger)' }]} formatar={brl} />
                <p className="t-caption">A pagar inclui as vencidas na primeira semana. A receber é o líquido das medições faturadas.</p>
              </section>
            </>
          )
        }}
      </Conteudo>
    </div>
  )
}
