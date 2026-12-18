// Compras › Contratos (E2): contratos de empreiteiro, amarrados a itens da planilha.
// Também é a aba Contratos da obra (recebe `obra`). Medição aprovada vira conta a pagar.
import { useState } from 'react'
import { perfilPode } from '../lib/perfis'
import { useSessao } from '../lib/SessaoContext'
import { listarContratos, obterContrato, salvarContrato, salvarMedicaoContrato, aprovarMedicaoContrato, listarObras, listarFornecedores, listarPlanilha } from '../lib/dados'
import { tomSituacaoCompra } from '../lib/compras'
import { brl, brlUnit, qtd, data, pct, hojeISO, somarDias } from '../lib/formato'
import { PageHeader, Vazio, Icon, Conteudo, useDados, Mensagem, Campo, Gaveta, Chip, Tabela, Barra, Botao } from '../components'
import { SelectCadastro } from '../components/novo-cadastro'
import { serveParaContrato } from '../lib/cadastros'

export default function Contratos({ obra }) {
  const { ctx, profile } = useSessao()
  const lista = useDados(() => listarContratos(ctx, { obraId: obra?.id }), [obra?.id])
  const [aberto, setAberto] = useState(null)
  const [novo, setNovo] = useState(false)
  const [msg, setMsg] = useState(null)
  const podeCriar = perfilPode(profile.role, 'comprar')
  const botao = podeCriar && <Botao className="btn btn-primary" onClick={() => setNovo(true)}><Icon nome="mais" />Novo contrato</Botao>

  return (
    <div className="stack-3">
      {obra ? <div className="row-flex" style={{ justifyContent: 'flex-end' }}>{botao}</div> : <PageHeader titulo="Contratos" subtitulo="Empreiteiros e prestadores" acoes={botao} />}
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={lista} vazio={<Vazio icone="arquivo" texto="Nenhum contrato." />}>
        {(cs) => (
          <Tabela linhas={cs} onAbrir={(c) => setAberto(c.id)} colunas={[
            { id: 'numero', rotulo: 'Nº', render: (c) => <strong>{c.numero}</strong> },
            ...(obra ? [] : [{ id: 'obra', rotulo: 'Obra' }]),
            { id: 'fornecedor', rotulo: 'Empreiteiro' },
            { id: 'objeto', rotulo: 'Objeto', mobile: false },
            { id: 'valor', rotulo: 'Valor', num: true, render: (c) => brl(c.valor_total) },
            { id: 'medido', rotulo: 'Medido', render: (c) => <span className="row-flex" style={{ flexWrap: 'nowrap' }}><Barra valor={c.medido_pct} /><span className="t-num">{pct(c.medido_pct, 0)}</span></span> },
            { id: 'situacao', rotulo: 'Situação', render: (c) => <Chip tom={tomSituacaoCompra(c.situacao)}>{c.situacao}</Chip> },
          ]} />
        )}
      </Conteudo>
      {aberto && <Detalhe id={aberto} onFechar={() => setAberto(null)} onMudou={lista.recarregar} />}
      {novo && <NovoContrato obraFixa={obra} onFechar={() => setNovo(false)} onSalvo={(c) => { setNovo(false); setMsg({ tom: 'success', texto: `Contrato nº ${c.numero} criado e enviado para aprovação da Diretoria.` }); lista.recarregar() }} />}
    </div>
  )
}

function Detalhe({ id, onFechar, onMudou }) {
  const { ctx, profile } = useSessao()
  const dados = useDados(() => obterContrato(ctx, id), [id])
  const [medir, setMedir] = useState(false)
  const [qtds, setQtds] = useState({})
  const [msg, setMsg] = useState(null)
  const podeMedir = perfilPode(profile.role, 'editarObra')

  async function salvarMedicao() {
    const hoje = hojeISO()
    const { erro } = await salvarMedicaoContrato(ctx, id, { periodo_inicio: somarDias(hoje, -30), periodo_fim: hoje, quantidades: qtds })
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    setMsg({ tom: 'success', texto: 'Medição lançada em elaboração.' }); setMedir(false); setQtds({}); dados.recarregar(); onMudou()
  }
  async function aprovar(m) {
    const { erro } = await aprovarMedicaoContrato(ctx, m.id)
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    setMsg({ tom: 'success', texto: `Medição ${m.numero} aprovada: a conta a pagar (líquida da retenção) foi criada no Financeiro.` }); dados.recarregar(); onMudou()
  }

  return (
    <Gaveta aberta titulo={dados.data ? `Contrato nº ${dados.data.numero}` : 'Contrato'} onFechar={onFechar}>
      <Conteudo dados={dados} linhas={4}>
        {(c) => (
          <div className="stack-3">
            <Mensagem msg={msg} onFechar={() => setMsg(null)} />
            <div className="stack-1">
              <p><strong>{c.fornecedor}</strong> · {c.obra}</p>
              <p>{c.objeto}</p>
              <p className="t-caption">{data(c.data_inicio)} a {data(c.data_fim)} · Retenção {c.retencao_percentual ?? 0}% · Valor <strong className="t-num">{brl(c.valor_total)}</strong></p>
              <Chip tom={tomSituacaoCompra(c.situacao)}>{c.situacao}</Chip>
            </div>
            {c.aprovacoes.length > 0 && <p className="t-caption">Aprovação: {c.aprovacoes.map((a) => `${a.aprovador} (${a.situacao.toLowerCase()})`).join(' · ')}</p>}
            <h3>Itens</h3>
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Item</th><th className="num">Qtd</th><th className="num">Preço</th><th className="num">Valor</th></tr></thead>
              <tbody>{c.itens.map((i) => <tr key={i.id}><td>{i.numero} {i.descricao}</td><td className="num">{qtd(i.quantidade)} {i.unidade}</td><td className="num">{brlUnit(i.preco_unitario)}</td><td className="num">{brl(i.valor)}</td></tr>)}</tbody>
            </table></div>
            <div className="row-between"><h3>Medições do empreiteiro</h3>{podeMedir && c.situacao === 'Ativo' && <Botao className="btn btn-secondary btn-sm" onClick={() => setMedir(!medir)}><Icon nome="mais" />Nova medição</Botao>}</div>
            {medir && (
              <div className="card card-tint stack-2">
                {c.itens.map((i) => (
                  <Campo key={i.id} id={`mc-${i.id}`} rotulo={`${i.numero} ${i.descricao} (${i.unidade})`}>
                    <input id={`mc-${i.id}`} className="ipt" type="number" min="0" step="any" value={qtds[i.id] ?? ''} onChange={(e) => setQtds({ ...qtds, [i.id]: e.target.value })} />
                  </Campo>
                ))}
                <Botao className="btn btn-primary" onClick={salvarMedicao}>Lançar medição</Botao>
              </div>
            )}
            {c.medicoes.length === 0 ? <p className="t-caption">Nenhuma medição ainda.</p> : c.medicoes.map((m) => (
              <div key={m.id} className="row-between card" style={{ padding: 'var(--s3)' }}>
                <span>Nº {m.numero} · {data(m.periodo_inicio)} a {data(m.periodo_fim)}<br /><span className="t-caption">Bruto {brl(m.valor)} · retenção {brl(m.retencao)}</span></span>
                <span className="row-flex"><Chip tom={m.situacao === 'Em elaboração' ? 'warn' : 'success'}>{m.situacao}</Chip>
                  {m.situacao === 'Em elaboração' && perfilPode(profile.role, 'aprovarMedicaoContrato') && <Botao className="btn btn-primary btn-sm" onClick={() => aprovar(m)}>Aprovar</Botao>}</span>
              </div>
            ))}
          </div>
        )}
      </Conteudo>
    </Gaveta>
  )
}

function NovoContrato({ obraFixa, onFechar, onSalvo }) {
  const { ctx } = useSessao()
  const obras = useDados(() => listarObras(ctx), [])
  const forn = useDados(() => listarFornecedores(ctx), [])
  const [form, setForm] = useState({ obra_id: obraFixa?.id ?? '', fornecedor_id: '', objeto: '', retencao_percentual: '5', data_inicio: '', data_fim: '' })
  const [itens, setItens] = useState([{ planilha_item_id: '', quantidade: '', preco_unitario: '' }])
  const planilha = useDados(() => (form.obra_id ? listarPlanilha(ctx, form.obra_id) : Promise.resolve({ data: [], erro: null })), [form.obra_id])
  const [erro, setErro] = useState(null)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const mudar = (k, c, v) => setItens(itens.map((l, i) => (i === k ? { ...l, [c]: v } : l)))
  const total = itens.reduce((s, i) => s + (Number(i.quantidade) || 0) * (Number(i.preco_unitario) || 0), 0)
  const empreiteiros = (forn.data ?? []).filter((f) => f.tipo !== 'Fornecedor')

  async function salvar() {
    const { data, erro } = await salvarContrato(ctx, { ...form, itens })
    if (erro) return setErro(erro)
    onSalvo(data)
  }
  return (
    <Gaveta aberta titulo="Novo contrato" onFechar={onFechar}
      rodape={<><span className="t-caption" style={{ marginRight: 'auto' }}>Total <strong className="t-num">{brl(total)}</strong></span><Botao className="btn btn-secondary" onClick={onFechar}>Cancelar</Botao><Botao className="btn btn-primary" onClick={salvar}>Enviar para aprovação</Botao></>}>
      <div className="stack-3">
        {erro && <Mensagem msg={{ tom: 'danger', texto: erro }} />}
        {!obraFixa && <Campo id="ct-obra" rotulo="Obra" obrigatorio><select id="ct-obra" className="ipt" value={form.obra_id} onChange={set('obra_id')}><option value="">Selecione…</option>{(obras.data ?? []).filter((o) => o.situacao === 'Em andamento').map((o) => <option key={o.id} value={o.id}>{o.codigo} — {o.nome_curto}</option>)}</select></Campo>}
        <Campo id="ct-forn" rotulo="Empreiteiro ou prestador" obrigatorio><SelectCadastro tipo="fornecedor" inicial={{ tipo: 'Empreiteiro' }} validar={serveParaContrato} onCriado={forn.recarregar} id="ct-forn" className="ipt" value={form.fornecedor_id} onChange={set('fornecedor_id')}><option value="">Selecione…</option>{empreiteiros.map((f) => <option key={f.id} value={f.id}>{f.nome_fantasia || f.razao_social}</option>)}</SelectCadastro></Campo>
        <Campo id="ct-obj" rotulo="Objeto" obrigatorio><input id="ct-obj" className="ipt" value={form.objeto} onChange={set('objeto')} /></Campo>
        <div className="row-flex">
          <Campo id="ct-ret" rotulo="Retenção (%)"><input id="ct-ret" className="ipt" type="number" min="0" value={form.retencao_percentual} onChange={set('retencao_percentual')} /></Campo>
          <Campo id="ct-ini" rotulo="Início"><input id="ct-ini" className="ipt" type="date" value={form.data_inicio} onChange={set('data_inicio')} /></Campo>
          <Campo id="ct-fim" rotulo="Fim"><input id="ct-fim" className="ipt" type="date" value={form.data_fim} onChange={set('data_fim')} /></Campo>
        </div>
        <h3>Itens da planilha</h3>
        {itens.map((l, k) => (
          <div key={k} className="card card-tint stack-2">
            <Campo id={`cti-${k}`} rotulo="Item"><select id={`cti-${k}`} className="ipt" value={l.planilha_item_id} disabled={!form.obra_id} onChange={(e) => mudar(k, 'planilha_item_id', e.target.value)}><option value="">Selecione…</option>{(planilha.data ?? []).filter((i) => i.tipo === 'Item').map((i) => <option key={i.id} value={i.id}>{i.numero} {i.descricao} ({qtd(i.quantidade_ajustada)} {i.unidade})</option>)}</select></Campo>
            <div className="row-flex">
              <Campo id={`ctq-${k}`} rotulo="Quantidade"><input id={`ctq-${k}`} className="ipt" type="number" min="0" step="any" value={l.quantidade} onChange={(e) => mudar(k, 'quantidade', e.target.value)} /></Campo>
              <Campo id={`ctp-${k}`} rotulo="Preço unitário"><input id={`ctp-${k}`} className="ipt" type="number" min="0" step="0.01" value={l.preco_unitario} onChange={(e) => mudar(k, 'preco_unitario', e.target.value)} /></Campo>
            </div>
          </div>
        ))}
        <Botao className="btn btn-secondary" onClick={() => setItens([...itens, { planilha_item_id: '', quantidade: '', preco_unitario: '' }])}><Icon nome="mais" />Adicionar item</Botao>
      </div>
    </Gaveta>
  )
}
