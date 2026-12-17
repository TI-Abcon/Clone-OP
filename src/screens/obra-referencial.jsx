// Obra › Referencial (E1): % de cada etapa por mês. Cada linha soma 100%.
// Embaixo, a curva prevista acumulada da obra (ponderada pelo valor das etapas).
import { useState } from 'react'
import { perfilPode } from '../lib/perfis'
import { useSessao } from '../lib/SessaoContext'
import { obterReferencial, salvarReferencial } from '../lib/dados'
import { somaPorEtapa, etapasForaDe100, referencialPonderado, rotuloMes } from '../lib/planilha'
import { pct } from '../lib/formato'
import { Vazio, Conteudo, useDados, Mensagem, Icon, Botao } from '../components'
import { GraficoLinhas } from './graficos'

export default function AbaReferencial({ obra }) {
  const { profile, ctx } = useSessao()
  const dados = useDados(() => obterReferencial(ctx, obra.id), [obra.id])
  const podeEditar = perfilPode(profile.role, 'editarObra')
  return (
    <Conteudo dados={dados} linhas={4}>
      {(r) => r.etapas.length === 0
        ? <Vazio icone="calendario" texto="Importe a planilha antes de montar o referencial." />
        : <Grade key={dados.data ? 'ok' : 'x'} r={r} obra={obra} podeEditar={podeEditar} onSalvo={dados.recarregar} ctx={ctx} />}
    </Conteudo>
  )
}

function Grade({ r, obra, podeEditar, onSalvo, ctx }) {
  const [linhas, setLinhas] = useState(() => r.linhas.map((l) => ({ ...l })))
  const [msg, setMsg] = useState(null)
  const valor = (etapa, mes) => linhas.find((l) => l.planilha_item_id === etapa && l.mes === mes)?.percentual ?? ''
  const mudar = (etapa, mes, v) => {
    const resto = linhas.filter((l) => !(l.planilha_item_id === etapa && l.mes === mes))
    setLinhas(v === '' ? resto : [...resto, { planilha_item_id: etapa, mes, percentual: Number(v) }])
  }
  const somas = somaPorEtapa(linhas)
  const fora = etapasForaDe100(linhas, r.etapas.map((e) => e.id))
  const curva = referencialPonderado(linhas, r.valorEtapa, r.meses)

  async function salvar() {
    if (fora.length) return setMsg({ tom: 'danger', texto: `Cada etapa precisa somar 100%. Confira: ${r.etapas.filter((e) => fora.includes(e.id)).map((e) => e.numero).join(', ')}.` })
    const { erro } = await salvarReferencial(ctx, obra.id, linhas)
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    setMsg({ tom: 'success', texto: 'Referencial salvo.' })
    onSalvo()
  }

  return (
    <div className="stack-3">
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Etapa</th>{r.meses.map((m) => <th key={m} className="num">{rotuloMes(m)}</th>)}<th className="num">Soma</th></tr></thead>
          <tbody>
            {r.etapas.map((e) => {
              const s = somas.get(e.id) ?? 0
              return (
                <tr key={e.id}>
                  <td><strong>{e.numero}</strong> {e.descricao}</td>
                  {r.meses.map((m) => (
                    <td key={m} className="num">
                      {podeEditar
                        ? <input className="ipt ipt-cel" style={{ minWidth: 56 }} type="number" min="0" max="100" step="any" aria-label={`${e.descricao} em ${rotuloMes(m)}`} value={valor(e.id, m)} onChange={(ev) => mudar(e.id, m, ev.target.value)} />
                        : (valor(e.id, m) === '' ? '' : pct(valor(e.id, m), 0))}
                    </td>
                  ))}
                  <td className={`num t-strong ${Math.abs(s - 100) > 0.01 ? 't-danger' : 't-success'}`}>{pct(s, 0)}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr><td>Obra no mês (ponderado)</td>{curva.map((c) => <td key={c.mes} className="num">{pct(c.pct, 1)}</td>)}<td /></tr>
            <tr><td>Previsto acumulado</td>{curva.map((c) => <td key={c.mes} className="num">{pct(c.acumulado, 0)}</td>)}<td /></tr>
          </tfoot>
        </table>
      </div>
      {podeEditar && <div className="row-flex" style={{ justifyContent: 'flex-end' }}><Botao className="btn btn-primary" onClick={salvar}><Icon nome="aprovar" />Salvar referencial</Botao></div>}
      <section className="card stack-2">
        <h3>Previsto acumulado da obra</h3>
        <GraficoLinhas rotulos={curva.map((c) => rotuloMes(c.mes))} series={[{ nome: 'Previsto', valores: curva.map((c) => c.acumulado), cor: 'var(--primary)' }]} max={100} sufixo="%" />
      </section>
    </div>
  )
}
