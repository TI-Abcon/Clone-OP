// Compras › Notas fiscais (E3): notas que chegam da SEFAZ e a conciliação nota × ordem de compra.
// Quantidade tem que bater exato; preço diferente alerta. Confirmar cria a conta a pagar.
import { useState } from 'react'
import { perfilPode } from '../lib/perfis'
import { useSessao } from '../lib/SessaoContext'
import { listarNotas, obterConciliacao, vincularNota, confirmarConciliacao } from '../lib/dados'
import { brl, brlUnit, qtd, data, pct } from '../lib/formato'
import { PageHeader, Vazio, Conteudo, useDados, Mensagem, Gaveta, Chip, Tabela, Icon, Alternador, Botao } from '../components'

const TOM = { Recebida: 'warn', Conciliável: 'info', 'Com diferença': 'danger', Conciliada: 'success', Recusada: 'neutro' }
const TOM_ITEM = { Casado: 'success', 'Diferença de quantidade': 'danger', 'Diferença de preço': 'warn', 'Sem par': 'warn' }
const FILTROS = { pendentes: ['Recebida', 'Conciliável', 'Com diferença'], todas: null }

export default function Notas() {
  const { ctx, profile } = useSessao()
  const [filtro, setFiltro] = useState('pendentes')
  const lista = useDados(() => listarNotas(ctx, { situacoes: FILTROS[filtro] }), [filtro])
  const [aberta, setAberta] = useState(null)
  const [msg, setMsg] = useState(null)
  return (
    <div className="stack-3">
      <PageHeader titulo="Notas fiscais" subtitulo="Chegam sozinhas da SEFAZ pelo certificado de cada empresa"
        acoes={perfilPode(profile.role, 'comprar') && <Botao className="btn btn-secondary" disabled title="A importação manual de XML entra com o banco"><Icon nome="upload" />Importar XML</Botao>} />
      <Alternador rotulo="Filtro" opcoes={[{ id: 'pendentes', rotulo: 'A conciliar' }, { id: 'todas', rotulo: 'Todas' }]} valor={filtro} onTrocar={setFiltro} />
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={lista} vazio={<Vazio icone="arquivo" texto="Nenhuma nota para conciliar." />}>
        {(ns) => (
          <Tabela linhas={ns} onAbrir={(n) => setAberta(n.id)} colunas={[
            { id: 'numero', rotulo: 'Nota', render: (n) => <strong>{n.numero}</strong> },
            { id: 'emissao', rotulo: 'Emissão', render: (n) => data(n.data_emissao) },
            { id: 'emitente', rotulo: 'Emitente' },
            { id: 'empresa', rotulo: 'Empresa', mobile: false },
            { id: 'oc', rotulo: 'OC', render: (n) => n.oc_numero ?? <span className="t-warn">sem OC</span> },
            { id: 'valor', rotulo: 'Valor', num: true, render: (n) => brl(n.valor_total) },
            { id: 'situacao', rotulo: 'Situação', render: (n) => <Chip tom={TOM[n.situacao]}>{n.situacao}</Chip> },
          ]} />
        )}
      </Conteudo>
      {aberta && <Conciliacao id={aberta} onFechar={() => setAberta(null)} onMudou={(t) => { setMsg(t); lista.recarregar() }} />}
    </div>
  )
}

function Conciliacao({ id, onFechar, onMudou }) {
  const { ctx, profile } = useSessao()
  const dados = useDados(() => obterConciliacao(ctx, id), [id])
  const [erro, setErro] = useState(null)
  const pode = perfilPode(profile.role, 'comprar')
  const d = dados.data

  async function vincular(opcoes) {
    const { erro } = await vincularNota(ctx, id, opcoes)
    if (erro) return setErro(erro)
    dados.recarregar(); onMudou(null)
  }
  async function confirmar() {
    const { erro } = await confirmarConciliacao(ctx, id)
    if (erro) return setErro(erro)
    onMudou({ tom: 'success', texto: `Nota ${d.nota.numero} conciliada: recebimento registrado e conta a pagar criada com ${d.nota.duplicatas?.length ?? 1} ${d.nota.duplicatas?.length === 1 ? 'parcela' : 'parcelas'}.` })
    onFechar()
  }

  return (
    <Gaveta aberta titulo={d ? `Nota ${d.nota.numero} — ${d.nota.emitente}` : 'Nota fiscal'} onFechar={onFechar}
      rodape={d && pode && <>
        <Botao className="btn btn-secondary" onClick={onFechar}>Fechar</Botao>
        <Botao className="btn btn-primary" disabled={!d.podeConfirmar} title={d.podeConfirmar ? undefined : 'Todos os itens precisam estar casados, com a quantidade igual'} onClick={confirmar}>Confirmar conciliação</Botao>
      </>}>
      <Conteudo dados={dados} linhas={4}>
        {(d) => (
          <div className="stack-3">
            {erro && <Mensagem msg={{ tom: 'danger', texto: erro }} onFechar={() => setErro(null)} />}
            <p className="t-caption">{d.nota.empresa} · emitida em {data(d.nota.data_emissao)} · {brl(d.nota.valor_total)} · <Chip tom={TOM[d.nota.situacao]}>{d.nota.situacao}</Chip></p>
            {!d.nota.ordem_compra_id ? (
              <div className="stack-2">
                <div className="aviso warn"><Icon nome="alerta" /><div>Nota sem ordem de compra. Ligue a uma ordem aberta deste fornecedor ou lance como despesa avulsa em Contas a pagar.</div></div>
                {pode && (d.ocsAbertas.length === 0 ? <p className="t-caption">Nenhuma ordem aberta deste fornecedor.</p> : d.ocsAbertas.map((o) => (
                  <button key={o.id} className="btn btn-secondary" onClick={() => vincular({ ordemId: o.id })}>Ligar à OC {o.numero} ({brl(o.valor_total)})</button>
                )))}
              </div>
            ) : <p>Ordem de compra <strong>{d.nota.oc_numero}</strong></p>}
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Item da nota</th><th className="num">Qtd nota</th><th className="num">Qtd OC</th><th className="num">Preço nota</th><th className="num">Preço OC</th><th>Situação</th></tr></thead>
              <tbody>{d.itens.map((i) => (
                <tr key={i.id}>
                  <td>{i.descricao}<br /><span className="t-caption">{i.codigo_fornecedor} · {i.unidade}{i.oc ? ` → ${i.oc.descricao}` : ''}</span></td>
                  <td className={`num ${i.difQtd ? 't-danger t-strong' : ''}`}>{qtd(i.quantidade)}</td>
                  <td className="num">{i.oc ? qtd(i.oc.quantidade) : '—'}</td>
                  <td className={`num ${i.situacao_casamento === 'Diferença de preço' ? 't-warn t-strong' : ''}`}>{brlUnit(i.preco_unitario)}</td>
                  <td className="num">{i.oc ? brlUnit(i.oc.preco_unitario) : '—'}</td>
                  <td>
                    <Chip tom={TOM_ITEM[i.situacao_casamento]}>{i.situacao_casamento}</Chip>
                    {i.difQtd ? <div className="t-caption">{i.difQtd > 0 ? '+' : ''}{qtd(i.difQtd)} {i.unidade}</div> : null}
                    {i.situacao_casamento === 'Diferença de preço' && <div className="t-caption">{i.difPrecoPct === null ? 'OC sem preço' : pct(i.difPrecoPct)}</div>}
                    {i.situacao_casamento === 'Sem par' && pode && d.ocItensLivres.length > 0 && (
                      <select className="ipt" aria-label="Casar com item da OC" defaultValue="" onChange={(e) => e.target.value && vincular({ notaItemId: i.id, ordemItemId: e.target.value })}>
                        <option value="">Casar com…</option>{d.ocItensLivres.map((o) => <option key={o.id} value={o.id}>{o.descricao}</option>)}
                      </select>
                    )}
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
            {d.itens.some((i) => i.situacao_casamento === 'Diferença de quantidade') && (
              <div className="aviso danger"><Icon nome="alerta" /><div>A quantidade da nota não bate com a ordem. Fale com o fornecedor (nota de devolução ou carta de correção) ou ajuste a ordem antes de conciliar.</div></div>
            )}
            {d.nota.duplicatas?.length > 0 && (
              <div className="stack-1"><h3>Duplicatas da nota</h3>{d.nota.duplicatas.map((p) => <p key={p.numero} className="t-caption">{p.numero}: {brl(p.valor)} vence {data(p.vencimento)}</p>)}</div>
            )}
          </div>
        )}
      </Conteudo>
    </Gaveta>
  )
}
