// Compras › Solicitações (E2). Lista; o Comprador seleciona as Abertas da mesma obra e manda cotar.
import { useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { listarSolicitacoes, obterSolicitacao, criarCotacao, cancelarSolicitacao, excluirRascunho } from '../lib/dados'
import { podeAbrirTela , perfilPode} from '../lib/perfis'
import { SITUACOES_SOLICITACAO, SOLICITACAO_CANCELAVEL, tomSituacaoCompra } from '../lib/compras'
import { data, qtd, diasEntre, hojeISO } from '../lib/formato'
import { PageHeader, Vazio, Icon, Conteudo, useDados, Mensagem, Gaveta, Chip, Tabela, useSelecao, Confirmar, Botao } from '../components'

export default function Solicitacoes({ goto, params }) {
  const { ctx, profile } = useSessao()
  const [situacao, setSituacao] = useState('')
  const lista = useDados(() => listarSolicitacoes(ctx, { situacao: situacao || undefined }), [situacao])
  const sel = useSelecao()
  const [aberta, setAberta] = useState(null)
  const [msg, setMsg] = useState(params?.aviso ? { tom: 'success', texto: params.aviso } : null)
  const podeCotar = perfilPode(profile.role, 'comprar')
  const hoje = hojeISO()

  async function cotar() {
    const { data: c, erro } = await criarCotacao(ctx, [...sel.ids])
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    sel.limpar()
    goto('mapa-cotacao', { id: c.id })
  }

  return (
    <div className="stack-3">
      <PageHeader titulo="Solicitações" subtitulo="Pedidos de compra que nascem da planilha"
        acoes={podeAbrirTela(profile.role, 'nova-solicitacao') && <Botao className="btn btn-primary" onClick={() => goto('nova-solicitacao')}><Icon nome="mais" />Nova solicitação</Botao>} />
      <div className="row-between">
        <select className="ipt" style={{ maxWidth: 240 }} aria-label="Filtrar por situação" value={situacao} onChange={(e) => setSituacao(e.target.value)}>
          <option value="">Todas as situações</option>
          {SITUACOES_SOLICITACAO.map((s) => <option key={s}>{s}</option>)}
        </select>
        {podeCotar && sel.ids.size > 0 && <Botao className="btn btn-primary" onClick={cotar}>Cotar {sel.ids.size} {sel.ids.size === 1 ? 'solicitação' : 'solicitações'}</Botao>}
      </div>
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={lista} vazio={<Vazio icone="compras" texto="Nenhuma solicitação aqui." />}>
        {(ls) => (
          <Tabela linhas={ls} onAbrir={(s) => setAberta(s.id)}
            selecao={podeCotar ? { ...sel, pode: (s) => s.situacao === 'Aberta' } : undefined}
            colunas={[
              { id: 'numero', rotulo: 'Nº', render: (s) => <strong>{s.numero}</strong> },
              { id: 'obra', rotulo: 'Obra' },
              { id: 'descricao', rotulo: 'Descrição', render: (s) => <>{s.descricao}{s.fora_do_orcado && <> <Chip tom="danger">Fora do orçado</Chip></>}</> },
              { id: 'itens', rotulo: 'Itens', num: true },
              { id: 'necessidade', rotulo: 'Precisa em', render: (s) => <span className={['Aberta', 'Em cotação', 'Em aprovação'].includes(s.situacao) && diasEntre(hoje, s.data_necessidade) < 0 ? 't-danger t-strong' : ''}>{data(s.data_necessidade)}</span> },
              { id: 'solicitante', rotulo: 'Solicitante', mobile: false },
              { id: 'situacao', rotulo: 'Situação', render: (s) => <Chip tom={tomSituacaoCompra(s.situacao)}>{s.situacao}</Chip> },
            ]} />
        )}
      </Conteudo>
      {podeCotar && <p className="t-caption">Marque solicitações Abertas da mesma obra para montar uma cotação.</p>}
      {aberta && <Detalhe id={aberta} goto={goto} onFechar={() => setAberta(null)} onMudou={(t) => { setMsg(t); lista.recarregar() }} />}
    </div>
  )
}

function Detalhe({ id, goto, onFechar, onMudou }) {
  const { ctx, profile } = useSessao()
  const dados = useDados(() => obterSolicitacao(ctx, id), [id])
  const [confirmar, setConfirmar] = useState(null)
  const s = dados.data

  async function executar() {
    const acao = confirmar
    setConfirmar(null)
    const { erro } = acao === 'excluir' ? await excluirRascunho(ctx, id) : await cancelarSolicitacao(ctx, id)
    onMudou(erro ? { tom: 'danger', texto: erro } : { tom: 'success', texto: acao === 'excluir' ? `Rascunho ${s.numero} excluído.` : `Solicitação ${s.numero} cancelada.` })
    if (!erro) onFechar()
  }

  return (
    <Gaveta aberta titulo={s ? `Solicitação ${s.numero}` : 'Solicitação'} onFechar={onFechar}
      rodape={s && <>
        {s.situacao === 'Rascunho' && perfilPode(profile.role, 'excluirRascunho') && <Botao className="btn btn-ghost" onClick={() => setConfirmar('excluir')}>Excluir rascunho</Botao>}
        {SOLICITACAO_CANCELAVEL.includes(s.situacao) && <Botao className="btn btn-secondary" onClick={() => setConfirmar('cancelar')}>Cancelar solicitação</Botao>}
        {s.situacao === 'Rascunho' && <Botao className="btn btn-primary" onClick={() => goto('nova-solicitacao', { id: s.id })}>Continuar editando</Botao>}
      </>}>
      <Conteudo dados={dados} linhas={4}>
        {(s) => (
          <div className="stack-3">
            <p><strong>{s.obra}</strong></p>
            <p>{s.descricao}</p>
            <p className="t-caption">Por {s.solicitante} em {data(s.created_at)} · precisa em {data(s.data_necessidade)} · <Chip tom={tomSituacaoCompra(s.situacao)}>{s.situacao}</Chip></p>
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Item</th><th>Insumo</th><th className="num">Qtd</th><th className="num">Saldo depois</th><th>Situação</th></tr></thead>
              <tbody>{s.lista.map((i) => (
                <tr key={i.id}><td>{i.item_numero}</td><td>{i.descricao}{!i.orcado && <> <Chip tom="warn">Não orçado</Chip></>}</td><td className="num">{qtd(i.quantidade)} {i.unidade}</td>
                  <td className={`num ${i.saldo < 0 ? 't-danger t-strong' : ''}`}>{i.saldo === null ? '—' : qtd(i.saldo)}</td><td>{i.situacao}</td></tr>
              ))}</tbody>
            </table></div>
            {s.aprovacoes.length > 0 && (
              <div className="stack-1"><h3>Aprovação</h3>{s.aprovacoes.map((a) => <p key={a.id} className="t-caption">{a.aprovador}: {a.situacao.toLowerCase()}{a.justificativa ? ` — “${a.justificativa}”` : ''}</p>)}</div>
            )}
          </div>
        )}
      </Conteudo>
      <Confirmar aberto={!!confirmar} titulo={confirmar === 'excluir' ? 'Excluir o rascunho?' : 'Cancelar a solicitação?'}
        texto={confirmar === 'excluir' ? 'O rascunho some de vez. Isso não se desfaz.' : 'Ela deixa de contar no “já pedido” e sai das listas de cotação.'}
        rotuloOk={confirmar === 'excluir' ? 'Excluir' : 'Cancelar solicitação'} perigoso onOk={executar} onCancelar={() => setConfirmar(null)} />
    </Gaveta>
  )
}
