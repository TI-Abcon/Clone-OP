// Obra › Medições (E4): boletim ao órgão — anterior, neste, acumulado e saldo por item.
// O acumulado nunca passa da quantidade ajustada (o banco recusa; aqui a célula fica vermelha).
import { useState } from 'react'
import { perfilPode } from '../lib/perfis'
import { useSessao } from '../lib/SessaoContext'
import { listarMedicoes, obterBoletim, salvarQuantidadeMedida, novaMedicao, avancarMedicao, gerarContaReceber, obterReferencial, listarFotos, usarFotosNaMedicao } from '../lib/dados'
import { referencialPonderado, rotuloMes } from '../lib/planilha'
import { realizadoPorBoletins } from '../lib/medicoes'
import { calcularRetencoes, liquido, RETENCOES } from '../lib/financeiro'
import { brl, brlUnit, qtd, data, pct } from '../lib/formato'
import { Vazio, Conteudo, useDados, Mensagem, Icon, Chip, Confirmar, Gaveta, Botao, Campo } from '../components'
import { GraficoLinhas } from './graficos'

const TOM = { 'Em elaboração': 'warn', Enviada: 'info', Aprovada: 'success', Faturada: 'success' }
const PROXIMO = { 'Em elaboração': 'Enviar ao órgão', Enviada: 'Marcar como aprovado' }

export default function AbaMedicoes({ obra }) {
  const { profile, ctx } = useSessao()
  const lista = useDados(() => listarMedicoes(ctx, obra.id), [obra.id])
  const [sel, setSel] = useState(null)
  const [msg, setMsg] = useState(null)
  const [confirmar, setConfirmar] = useState(null)
  const podeEditar = perfilPode(profile.role, 'editarObra')
  const atual = sel ?? lista.data?.at(-1)?.id

  async function criar() {
    const { data: m, erro } = await novaMedicao(ctx, obra.id)
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    setSel(m.id); lista.recarregar()
  }
  const [faturar, setFaturar] = useState(null)

  async function executar() {
    const { m } = confirmar
    setConfirmar(null)
    const r = await avancarMedicao(ctx, m.id)
    if (r.erro) return setMsg({ tom: 'danger', texto: r.erro })
    setMsg({ tom: 'success', texto: `Boletim nº ${m.numero} agora está ${r.data.situacao.toLowerCase()}.` })
    lista.recarregar()
  }
  function faturado(m) {
    setFaturar(null)
    setMsg({ tom: 'success', texto: `Boletim nº ${m.numero} faturado: a conta a receber foi criada no Financeiro.` })
    lista.recarregar()
  }

  return (
    <div className="stack-3">
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={lista} vazio={<Vazio icone="prancheta" texto="Nenhum boletim de medição ainda." acao={podeEditar && <Botao className="btn btn-primary btn-sm" onClick={criar}>Novo boletim</Botao>} />}>
        {(meds) => {
          const m = meds.find((x) => x.id === atual)
          return (
            <>
              <div className="row-between">
                <div className="row-flex" role="group" aria-label="Boletins">
                  {meds.map((x) => (
                    <button key={x.id} className={`btn btn-sm ${x.id === atual ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={x.id === atual} onClick={() => setSel(x.id)}>
                      Nº {x.numero} · {x.situacao}
                    </button>
                  ))}
                </div>
                {podeEditar && <Botao className="btn btn-secondary" onClick={criar}><Icon nome="mais" />Novo boletim</Botao>}
              </div>
              {m && (
                <section className="card stack-3">
                  <div className="row-between">
                    <div>
                      <h3>Boletim nº {m.numero} <Chip tom={TOM[m.situacao]}>{m.situacao}</Chip></h3>
                      <p className="t-caption">Período {data(m.periodo_inicio)} a {data(m.periodo_fim)} · Valor <strong className="t-num">{brl(m.valor_total)}</strong> · {m.fotos} {m.fotos === 1 ? 'foto' : 'fotos'}</p>
                    </div>
                    <div className="row-flex">
                      {podeEditar && PROXIMO[m.situacao] && <Botao className="btn btn-primary btn-sm" onClick={() => setConfirmar({ m })}>{PROXIMO[m.situacao]}</Botao>}
                      {m.situacao === 'Aprovada' && perfilPode(profile.role, 'faturarMedicao') && <Botao className="btn btn-primary btn-sm" onClick={() => setFaturar(m)}>Gerar conta a receber</Botao>}
                      <Botao className="btn btn-secondary btn-sm" disabled title="O PDF do boletim entra com o banco"><Icon nome="download" />Boletim em PDF</Botao>
                    </div>
                  </div>
                  <Boletim key={m.id + m.situacao} medicaoId={m.id} onMudou={lista.recarregar} />
                  <FotosDoBoletim obra={obra} medicao={m} podeEditar={podeEditar && m.situacao === 'Em elaboração'} onMudou={lista.recarregar} />
                </section>
              )}
              <Curva obra={obra} medicoes={meds} />
            </>
          )
        }}
      </Conteudo>
      <Confirmar aberto={!!confirmar}
        titulo={`${PROXIMO[confirmar?.m.situacao] ?? ''}?`}
        texto="Depois de enviado, o boletim não pode mais ser alterado."
        rotuloOk="Confirmar" onOk={executar} onCancelar={() => setConfirmar(null)} />
      {faturar && <Faturar medicao={faturar} onFeito={() => faturado(faturar)} onFechar={() => setFaturar(null)} />}
    </div>
  )
}

/** Retenções do contrato digitadas na hora: o líquido aparece antes de confirmar. */
function Faturar({ medicao, onFeito, onFechar }) {
  const { ctx } = useSessao()
  const [pcts, setPcts] = useState({})
  const [erro, setErro] = useState(null)
  let ret = null
  let erroPct = null
  try { ret = calcularRetencoes(medicao.valor_total, pcts) } catch (e) { erroPct = e.message }

  async function gerar() {
    const r = await gerarContaReceber(ctx, medicao.id, pcts)
    if (r.erro) return setErro(r.erro)
    onFeito()
  }

  return (
    <Gaveta aberta titulo={`Faturar o boletim nº ${medicao.numero}`} onFechar={onFechar}
      rodape={<><Botao className="btn btn-ghost" onClick={onFechar}>Cancelar</Botao><Botao className="btn btn-primary" disabled={!!erroPct} onClick={gerar}>Gerar conta a receber</Botao></>}>
      <div className="stack-3">
        {erro && <Mensagem msg={{ tom: 'danger', texto: erro }} />}
        <p className="t-caption">Informe as retenções do contrato com o órgão. Deixe em branco o que não se aplica.</p>
        {RETENCOES.map((r) => (
          <Campo key={r} id={`ret-${r}`} rotulo={`${r} (%)`}>
            <input id={`ret-${r}`} className="ipt num" inputMode="decimal" value={pcts[r] ?? ''} onChange={(e) => setPcts({ ...pcts, [r]: e.target.value })} />
          </Campo>
        ))}
        {erroPct && <Mensagem msg={{ tom: 'danger', texto: erroPct }} />}
        <table className="tbl">
          <tbody>
            <tr><td>Valor bruto do boletim</td><td className="num">{brl(medicao.valor_total)}</td></tr>
            {ret && Object.entries(ret).map(([k, v]) => <tr key={k}><td>{k}</td><td className="num">− {brl(v)}</td></tr>)}
            <tr><td><strong>Líquido a receber</strong></td><td className="num"><strong>{ret ? brl(liquido(medicao.valor_total, ret)) : '—'}</strong></td></tr>
          </tbody>
        </table>
      </div>
    </Gaveta>
  )
}

function Boletim({ medicaoId, onMudou }) {
  const { ctx } = useSessao()
  const dados = useDados(() => obterBoletim(ctx, medicaoId), [medicaoId])
  const [rascunho, setRascunho] = useState({})
  const [erros, setErros] = useState({})

  async function gravar(linha, v) {
    const { erro } = await salvarQuantidadeMedida(ctx, medicaoId, linha.item.id, v)
    setErros({ ...erros, [linha.item.id]: erro })
    if (!erro) { dados.recarregar(); onMudou() }
  }

  return (
    <Conteudo dados={dados} linhas={5}>
      {(b) => {
        const total = b.linhas.reduce((s, l) => s + l.valor, 0)
        return (
          <div className="stack-2">
            {Object.values(erros).filter(Boolean).map((e) => <Mensagem key={e} msg={{ tom: 'danger', texto: e }} />)}
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Nº</th><th>Descrição</th><th>Un</th><th className="num">Ajustada</th><th className="num">Anterior</th><th className="num">Neste boletim</th><th className="num">Acumulado</th><th className="num">Saldo</th><th className="num">Preço</th><th className="num">Valor</th></tr></thead>
                <tbody>
                  {b.linhas.map((l) => (
                    <tr key={l.item.id} className={l.excede ? 'excede' : ''}>
                      <td>{l.item.numero}</td><td>{l.item.descricao}</td><td>{l.item.unidade}</td>
                      <td className="num">{qtd(l.ajustada)}</td><td className="num">{qtd(l.anterior)}</td>
                      <td className="num">
                        {b.editavel ? (
                          <input className={`ipt ipt-cel ${erros[l.item.id] ? 'erro' : ''}`} type="number" min="0" step="any" aria-label={`Medido neste boletim em ${l.item.numero}`}
                            value={rascunho[l.item.id] ?? (l.neste || '')} onChange={(e) => setRascunho({ ...rascunho, [l.item.id]: e.target.value })}
                            onBlur={(e) => e.target.value !== String(l.neste || '') && gravar(l, e.target.value)} />
                        ) : qtd(l.neste)}
                      </td>
                      <td className="num">{qtd(l.acumulado)}</td>
                      <td className={`num ${l.saldo < 0 ? 't-danger t-strong' : ''}`}>{qtd(l.saldo)}</td>
                      <td className="num">{brlUnit(l.item.preco_unitario)}</td><td className="num">{brl(l.valor)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan={9}>Total deste boletim</td><td className="num">{brl(total)}</td></tr></tfoot>
              </table>
            </div>
          </div>
        )
      }}
    </Conteudo>
  )
}

function FotosDoBoletim({ obra, medicao, podeEditar, onMudou }) {
  const { ctx } = useSessao()
  const [aberto, setAberto] = useState(false)
  const [marcadas, setMarcadas] = useState(new Set())
  const fotos = useDados(() => listarFotos(ctx, obra.id), [obra.id, aberto])
  if (!podeEditar) return null
  const livres = (fotos.data ?? []).filter((f) => !f.medicao_id)
  async function usar() {
    await usarFotosNaMedicao(ctx, [...marcadas], medicao.id)
    setAberto(false); setMarcadas(new Set()); onMudou()
  }
  return (
    <>
      <Botao className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setAberto(true)}><Icon nome="camera" />Usar fotos neste boletim</Botao>
      <Gaveta aberta={aberto} titulo={`Fotos para o boletim nº ${medicao.numero}`} onFechar={() => setAberto(false)}
        rodape={<><Botao className="btn btn-secondary" onClick={() => setAberto(false)}>Cancelar</Botao><Botao className="btn btn-primary" disabled={!marcadas.size} onClick={usar}>Usar {marcadas.size || ''} {marcadas.size === 1 ? 'foto' : 'fotos'}</Botao></>}>
        {livres.length === 0 ? <Vazio icone="camera" texto="Todas as fotos já estão em algum boletim." /> : (
          <div className="galeria">
            {livres.map((f) => (
              <button key={f.id} className={`foto ${marcadas.has(f.id) ? 'marcada' : ''}`} aria-pressed={marcadas.has(f.id)} style={{ padding: 0, cursor: 'pointer', font: 'inherit', textAlign: 'left' }}
                onClick={() => { const n = new Set(marcadas); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); setMarcadas(n) }}>
                <div className="img">{f.path ? <img src={f.path} alt={f.legenda ?? ''} /> : <Icon nome="camera" tamanho={28} />}</div>
                <div className="txt"><strong>{f.item?.numero} {f.legenda}</strong><span className="t-caption">{data(f.data_foto)}</span></div>
              </button>
            ))}
          </div>
        )}
      </Gaveta>
    </>
  )
}

function Curva({ obra, medicoes }) {
  const { ctx } = useSessao()
  const ref = useDados(() => obterReferencial(ctx, obra.id), [obra.id])
  if (!ref.data || ref.data.meses.length === 0) return null
  const { linhas, valorEtapa, meses } = ref.data
  const previsto = referencialPonderado(linhas, valorEtapa, meses)
  const valorObra = [...valorEtapa.values()].reduce((s, v) => s + v, 0)
  const ultimoMes = medicoes.map((m) => m.periodo_fim).sort().at(-1)?.slice(0, 7)
  const realizado = realizadoPorBoletins(medicoes, valorObra, meses)
  const ultimo = realizado.filter((v) => v !== null).at(-1) ?? 0
  const previstoHoje = previsto.find((p) => p.mes.slice(0, 7) === ultimoMes)?.acumulado ?? 0
  return (
    <section className="card stack-2">
      <div className="row-between">
        <h3>Previsto × realizado (acumulado)</h3>
        <span className={`t-caption ${ultimo < previstoHoje ? 't-danger' : 't-success'}`}>Realizado {pct(ultimo)} · previsto {pct(previstoHoje)} até o último boletim</span>
      </div>
      <GraficoLinhas rotulos={meses.map(rotuloMes)} max={100} sufixo="%"
        series={[{ nome: 'Previsto', valores: previsto.map((p) => p.acumulado), cor: 'var(--text-3)', tracejada: true }, { nome: 'Realizado', valores: realizado, cor: 'var(--primary)' }]} />
    </section>
  )
}
