// Compras › Ordens de compra (E2): lista, detalhe, recebimento (total ou parcial), enviar e cancelar.
import { useState } from 'react'
import { perfilPode } from '../lib/perfis'
import { useSessao } from '../lib/SessaoContext'
import { listarOrdens, obterOrdem, registrarRecebimento, mudarSituacaoOrdem } from '../lib/dados'
import { SITUACOES_OC, OC_RECEBIVEL, tomSituacaoCompra } from '../lib/compras'
import { brl, brlUnit, qtd, data } from '../lib/formato'
import { PageHeader, Vazio, Conteudo, useDados, Mensagem, Gaveta, Chip, Tabela, Confirmar, Icon, Botao } from '../components'

export default function Ordens({ params }) {
  const { ctx } = useSessao()
  const [situacao, setSituacao] = useState('')
  const lista = useDados(() => listarOrdens(ctx, { situacao: situacao || undefined }), [situacao])
  const [aberta, setAberta] = useState(null)
  const [msg, setMsg] = useState(params?.aviso ? { tom: 'success', texto: params.aviso } : null)
  return (
    <div className="stack-3">
      <PageHeader titulo="Ordens de compra" />
      <select className="ipt" style={{ maxWidth: 240 }} aria-label="Filtrar por situação" value={situacao} onChange={(e) => setSituacao(e.target.value)}>
        <option value="">Todas as situações</option>{SITUACOES_OC.map((s) => <option key={s}>{s}</option>)}
      </select>
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={lista} vazio={<Vazio icone="compras" texto="Nenhuma ordem de compra." />}>
        {(os) => (
          <Tabela linhas={os} onAbrir={(o) => setAberta(o.id)} colunas={[
            { id: 'numero', rotulo: 'Nº', render: (o) => <strong>{o.numero}</strong> },
            { id: 'data', rotulo: 'Data', render: (o) => data(o.created_at) },
            { id: 'obra', rotulo: 'Obra' },
            { id: 'fornecedor', rotulo: 'Fornecedor' },
            { id: 'entrega', rotulo: 'Entrega', render: (o) => data(o.data_entrega_prevista), mobile: false },
            { id: 'valor', rotulo: 'Valor', num: true, render: (o) => brl(o.valor_total) },
            { id: 'situacao', rotulo: 'Situação', render: (o) => <Chip tom={tomSituacaoCompra(o.situacao)}>{o.situacao}</Chip> },
          ]} />
        )}
      </Conteudo>
      {aberta && <Detalhe id={aberta} onFechar={() => setAberta(null)} onMudou={(t) => { setMsg(t); lista.recarregar() }} />}
    </div>
  )
}

function Detalhe({ id, onFechar, onMudou }) {
  const { ctx, profile } = useSessao()
  const dados = useDados(() => obterOrdem(ctx, id), [id])
  const [receber, setReceber] = useState(null)
  const [confirmar, setConfirmar] = useState(null)
  const [erro, setErro] = useState(null)
  const o = dados.data
  const compra = perfilPode(profile.role, 'comprar')
  const podeReceber = o && OC_RECEBIVEL.includes(o.situacao) && perfilPode(profile.role, 'receberMaterial')

  async function gravarRecebimento() {
    const { erro } = await registrarRecebimento(ctx, id, receber)
    if (erro) return setErro(erro)
    setReceber(null); setErro(null); dados.recarregar()
    onMudou({ tom: 'success', texto: `Recebimento da ordem ${o.numero} registrado.` })
  }
  async function mudar(situacao) {
    setConfirmar(null)
    const { erro } = await mudarSituacaoOrdem(ctx, id, situacao)
    if (erro) return setErro(erro)
    dados.recarregar(); onMudou({ tom: 'success', texto: `Ordem ${o.numero}: ${situacao.toLowerCase()}.` })
  }
  const pendente = (i) => i.quantidade - i.quantidade_recebida

  return (
    <Gaveta aberta titulo={o ? `Ordem de compra ${o.numero}` : 'Ordem de compra'} onFechar={onFechar}
      rodape={o && <>
        {compra && !['Recebida', 'Recebida parcialmente', 'Cancelada', 'Não aprovada'].includes(o.situacao) && <Botao className="btn btn-ghost" onClick={() => setConfirmar('Cancelada')}>Cancelar ordem</Botao>}
        <Botao className="btn btn-secondary" disabled title="O PDF da ordem entra com o banco"><Icon nome="download" />PDF</Botao>
        {compra && o.situacao === 'Aprovada' && <Botao className="btn btn-secondary" onClick={() => mudar('Enviada')}>Marcar como enviada</Botao>}
        {podeReceber && !receber && <Botao className="btn btn-primary" onClick={() => setReceber(Object.fromEntries(o.itens.map((i) => [i.id, pendente(i)])))}>Registrar recebimento</Botao>}
        {receber && <Botao className="btn btn-primary" onClick={gravarRecebimento}>Confirmar recebimento</Botao>}
      </>}>
      <Conteudo dados={dados} linhas={4}>
        {(o) => (
          <div className="stack-3">
            {erro && <Mensagem msg={{ tom: 'danger', texto: erro }} onFechar={() => setErro(null)} />}
            <div className="stack-1">
              <p><strong>{o.fornecedor}</strong> · {o.obra}</p>
              <p className="t-caption">Criada por {o.criador} em {data(o.created_at)} · {o.condicao_pagamento ?? '—'} · entrega {data(o.data_entrega_prevista)}</p>
              <Chip tom={tomSituacaoCompra(o.situacao)}>{o.situacao}</Chip>
            </div>
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Item</th><th>Insumo</th><th className="num">Pedido</th><th className="num">Recebido</th>{receber && <th className="num">Recebendo agora</th>}<th className="num">Preço</th><th className="num">Total</th></tr></thead>
              <tbody>{o.itens.map((i) => (
                <tr key={i.id}><td>{i.item_numero}</td><td>{i.descricao}</td><td className="num">{qtd(i.quantidade)} {i.unidade}</td><td className="num">{qtd(i.quantidade_recebida)}</td>
                  {receber && <td className="num"><input className="ipt ipt-cel" type="number" min="0" max={pendente(i)} step="any" aria-label={`Recebendo ${i.descricao}`} value={receber[i.id]} onChange={(e) => setReceber({ ...receber, [i.id]: e.target.value })} /></td>}
                  <td className="num">{brlUnit(i.preco_unitario)}</td><td className="num">{brl(i.quantidade * i.preco_unitario)}</td></tr>
              ))}</tbody>
              <tfoot><tr><td colSpan={receber ? 6 : 5}>Total {o.frete ? `(com frete de ${brl(o.frete)})` : ''}</td><td className="num">{brl(o.valor_total)}</td></tr></tfoot>
            </table></div>
            {receber && <p className="t-caption">Deixe a quantidade que chegou. Menos que o pedido deixa a ordem “Recebida parcialmente”.</p>}
            <div className="stack-1">
              <h3>Aprovação</h3>
              {o.aprovacoes.length === 0 ? <p className="t-caption">Sem aprovações.</p> : o.aprovacoes.map((a) => (
                <p key={a.id} className="t-caption">Nível {a.nivel} · {a.aprovador}: <strong>{a.situacao.toLowerCase()}</strong>{a.respondido_em ? ` em ${data(a.respondido_em)}` : ''}{a.justificativa ? ` — “${a.justificativa}”` : ''}</p>
              ))}
            </div>
            {o.recebimentos.length > 0 && (
              <div className="stack-1"><h3>Recebimentos</h3>{o.recebimentos.map((r) => <p key={r.id} className="t-caption">{data(r.data)} por {r.recebedor}{r.nota_fiscal_id ? ' (com nota fiscal)' : ''}</p>)}</div>
            )}
          </div>
        )}
      </Conteudo>
      <Confirmar aberto={!!confirmar} titulo="Cancelar a ordem?" texto="A ordem deixa de valer e o insumo volta a ter saldo para comprar. Isso não se desfaz." rotuloOk="Cancelar ordem" perigoso onOk={() => mudar(confirmar)} onCancelar={() => setConfirmar(null)} />
    </Gaveta>
  )
}
