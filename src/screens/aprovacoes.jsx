// Aprovações (E2): a fila da Diretoria. Aprovar ou reprovar em lote; reprovar pede o motivo.
// Ninguém aprova o que criou.
import { useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { listarAprovacoes, responderAprovacoes } from '../lib/dados'
import { brl, data } from '../lib/formato'
import { PageHeader, Vazio, Conteudo, useDados, Mensagem, Chip, Tabela, useSelecao, Abas, Campo, Botao } from '../components'

export default function Aprovacoes() {
  const { ctx } = useSessao()
  const [aba, setAba] = useState('pendentes')
  const lista = useDados(() => listarAprovacoes(ctx, aba), [aba])
  const sel = useSelecao()
  const [reprovar, setReprovar] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [msg, setMsg] = useState(null)

  async function responder(decisao) {
    const { data: r, erro } = await responderAprovacoes(ctx, [...sel.ids], decisao, motivo)
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    const n = sel.ids.size - (r.recusadas?.length ?? 0)
    setMsg({ tom: 'success', texto: `${n} ${n === 1 ? 'documento' : 'documentos'} ${decisao === 'Aprovado' ? 'aprovado' : 'reprovado'}${n === 1 ? '' : 's'}.${r.recusadas?.length ? ` Não foi possível: ${r.recusadas.join('; ')}.` : ''}` })
    sel.limpar(); setReprovar(false); setMotivo(''); lista.recarregar()
  }

  const colunas = [
    { id: 'tipo', rotulo: 'Documento', render: (a) => <><strong>{a.tipo_documento} {a.numero}</strong>{a.motivo !== 'Alçada' && <> <Chip tom="danger">{a.motivo}</Chip></>}</> },
    { id: 'obra', rotulo: 'Obra' },
    { id: 'fornecedor', rotulo: 'Fornecedor', render: (a) => (a.fornecedor === '—' ? a.solicitante : a.fornecedor) },
    { id: 'valor', rotulo: 'Valor', num: true, render: (a) => brl(a.valor) },
    { id: 'saldo', rotulo: 'Saldo do orçamento depois', num: true, render: (a) => (a.saldo_depois === null ? '—' : <span className={a.saldo_depois < 0 ? 't-danger t-strong' : ''}>{brl(a.saldo_depois)}</span>) },
    { id: 'outros', rotulo: 'Outros níveis', render: (a) => a.outros.join(' · ') || '—', mobile: false },
    aba === 'pendentes'
      ? { id: 'dias', rotulo: 'Esperando', render: (a) => <span className={a.dias > 2 ? 't-danger t-strong' : ''}>{a.dias === 0 ? 'hoje' : `${a.dias} ${a.dias === 1 ? 'dia' : 'dias'}`}</span> }
      : { id: 'resp', rotulo: 'Resposta', render: (a) => <>{a.aprovador} em {data(a.respondido_em)}{a.justificativa && <><br /><span className="t-caption">“{a.justificativa}”</span></>}</> },
  ]

  return (
    <div className="stack-3">
      <PageHeader titulo="Aprovações" subtitulo="Ordens, contratos e solicitações fora do orçado" />
      <Abas abas={[{ id: 'pendentes', rotulo: 'Pendentes para mim' }, { id: 'aprovadas', rotulo: 'Aprovadas' }, { id: 'reprovadas', rotulo: 'Reprovadas' }]} ativa={aba} onTrocar={(a) => { sel.limpar(); setAba(a) }} />
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={lista} vazio={<Vazio icone="aprovar" texto={aba === 'pendentes' ? 'Nada esperando sua aprovação.' : 'Nada aqui.'} />}>
        {(ls) => (
          <Tabela linhas={ls} colunas={colunas} selecao={aba === 'pendentes' ? { ...sel, pode: (a) => a.pode } : undefined}
            classeLinha={(a) => (sel.ids.has(a.id) ? 'selecionada' : '')} />
        )}
      </Conteudo>
      {aba === 'pendentes' && (lista.data ?? []).some((a) => !a.pode) && <p className="t-caption">Linhas sem caixa de marcar: {(lista.data ?? []).filter((a) => !a.pode).map((a) => `${a.tipo_documento} ${a.numero} (${a.motivo_bloqueio.toLowerCase()})`).join('; ')}.</p>}
      {aba === 'pendentes' && sel.ids.size > 0 && (
        <div className="card stack-2" style={{ position: 'sticky', bottom: 'var(--s3)' }}>
          {reprovar ? (
            <>
              <Campo id="motivo" rotulo="Motivo da reprovação" obrigatorio><textarea id="motivo" className="ipt" rows={2} autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Campo>
              <div className="row-flex" style={{ justifyContent: 'flex-end' }}>
                <Botao className="btn btn-secondary" onClick={() => setReprovar(false)}>Voltar</Botao>
                <Botao className="btn btn-danger" onClick={() => responder('Reprovado')}>Reprovar {sel.ids.size}</Botao>
              </div>
            </>
          ) : (
            <div className="row-between">
              <span>{sel.ids.size} {sel.ids.size === 1 ? 'selecionado' : 'selecionados'}</span>
              <div className="row-flex">
                <Botao className="btn btn-secondary" onClick={() => setReprovar(true)}>Reprovar</Botao>
                <Botao className="btn btn-primary" onClick={() => responder('Aprovado')}>Aprovar {sel.ids.size}</Botao>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
