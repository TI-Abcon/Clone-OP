// Compras › Nova solicitação (E2): a compra nasce da composição de um item da planilha.
// Cada linha mostra orçado, já pedido, este pedido e o saldo; saldo negativo manda para aprovação.
import { useEffect, useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { listarObras, itensParaSolicitar, insumosParaSolicitar, linhaNaoOrcada, listarInsumos, salvarSolicitacao, obterSolicitacao } from '../lib/dados'
import { analisarSolicitacao, avisoAprovacao, saldoInsumo } from '../lib/compras'
import { qtd, hojeISO, somarDias } from '../lib/formato'
import { PageHeader, Vazio, Campo, Icon, Mensagem, Gaveta, Chip, Botao } from '../components'
import { GavetaCadastro } from '../components/novo-cadastro'
import { podeCadastrar } from '../lib/cadastros'

export default function NovaSolicitacao({ goto, params }) {
  const { ctx } = useSessao()
  const [obras, setObras] = useState([])
  const [obraId, setObraId] = useState(params?.obraId ?? params?.previa?.obra_id ?? '')
  const [necessidade, setNecessidade] = useState(somarDias(hojeISO(), 7))
  const [descricao, setDescricao] = useState('')
  const [itensPlanilha, setItensPlanilha] = useState([])
  const [escolhidos, setEscolhidos] = useState(params?.itemId ? [params.itemId] : params?.previa ? [params.previa.planilha_item_id] : [])
  const [linhas, setLinhas] = useState([])
  const [buscaInsumo, setBuscaInsumo] = useState(null)
  const [msg, setMsg] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const editando = params?.id ?? null

  useEffect(() => {
    listarObras(ctx).then(({ data }) => setObras((data ?? []).filter((o) => ['Em andamento', 'Não iniciada'].includes(o.situacao))))
  }, [])

  // Rascunho: volta com as linhas e quantidades salvas.
  useEffect(() => {
    if (!editando) return
    obterSolicitacao(ctx, editando).then(async ({ data: s }) => {
      if (!s) return
      setObraId(s.obra_id); setNecessidade(s.data_necessidade); setDescricao(s.descricao ?? '')
      const ids = [...new Set(s.lista.map((i) => i.planilha_item_id).filter(Boolean))]
      setEscolhidos(ids)
      const { data: base } = await insumosParaSolicitar(ctx, s.obra_id, ids, { excluirSolicitacaoId: editando })
      const qtdPor = new Map(s.lista.map((i) => [`${i.planilha_item_id ?? 'avulso'}|${i.insumo_id}`, i.quantidade]))
      const avulsos = await Promise.all(s.lista.filter((i) => !i.orcado).map((i) => linhaNaoOrcada(ctx, s.obra_id, i.insumo_id).then((r) => r.data)))
      setLinhas([...(base ?? []), ...avulsos].map((l) => ({ ...l, estePedido: qtdPor.get(l.chave) ?? '' })))
    })
  }, [editando])

  useEffect(() => {
    if (!obraId) return setItensPlanilha([])
    itensParaSolicitar(ctx, obraId).then(({ data }) => setItensPlanilha(data ?? []))
  }, [obraId])

  // Escolher itens/etapas traz os insumos da composição (mantém o que já foi digitado).
  useEffect(() => {
    if (!obraId || editando) return
    if (escolhidos.length === 0) return setLinhas((ls) => ls.filter((l) => l.naoOrcado))
    insumosParaSolicitar(ctx, obraId, escolhidos).then(({ data }) => setLinhas((antes) => {
      const digitado = new Map(antes.map((l) => [l.chave, l.estePedido]))
      const previa = params?.previa
      const novas = (data ?? []).map((l) => ({ ...l, estePedido: digitado.get(l.chave) ?? (previa && l.insumo_id === previa.insumo_id && l.planilha_item_id === previa.planilha_item_id ? previa.quantidade : '') }))
      return [...novas, ...antes.filter((l) => l.naoOrcado)]
    }))
  }, [obraId, escolhidos.join(',')])

  const comSaldo = linhas.map((l) => ({ ...l, saldo: saldoInsumo({ orcado: l.orcado, jaPedido: l.jaPedido, estePedido: Number(l.estePedido) || 0, naoOrcado: l.naoOrcado }) }))
  const analise = analisarSolicitacao(comSaldo.map((l) => ({ ...l, estePedido: Number(l.estePedido) || 0 })))
  const algumaQtd = comSaldo.some((l) => Number(l.estePedido) > 0)
  const alternar = (id) => setEscolhidos(escolhidos.includes(id) ? escolhidos.filter((x) => x !== id) : [...escolhidos, id])
  const mudarQtd = (chave, v) => setLinhas(linhas.map((l) => (l.chave === chave ? { ...l, estePedido: v } : l)))

  async function adicionarAvulso(insumo) {
    setBuscaInsumo(null)
    if (linhas.some((l) => l.chave === `avulso|${insumo.id}`)) return
    const { data } = await linhaNaoOrcada(ctx, obraId, insumo.id)
    setLinhas([...linhas, { ...data, estePedido: '' }])
  }

  async function salvar(enviar) {
    setSalvando(true)
    const { data, erro } = await salvarSolicitacao(ctx, { id: editando, obra_id: obraId, descricao, data_necessidade: necessidade, linhas: comSaldo, enviar, origem: params?.previa ? 'Assistente' : 'Tela' })
    setSalvando(false)
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    goto('solicitacoes', { aviso: `Solicitação ${data.numero} ${enviar ? (data.situacao === 'Em aprovação' ? 'enviada para aprovação' : 'enviada ao Comprador') : 'salva como rascunho'}.` })
  }

  const itensVisiveis = itensPlanilha.filter((i) => i.tipo !== 'Item' || i.tem_composicao)

  return (
    <div className="stack-3">
      <PageHeader titulo={editando ? 'Continuar solicitação' : 'Nova solicitação'} voltar={() => goto('solicitacoes')} />
      {params?.previa && <div className="aviso info"><Icon nome="assistente" /><div>Prévia montada pelo Assistente. Confira as quantidades antes de enviar.</div></div>}
      <div className="card grade-form">
        <Campo id="obra" rotulo="Obra" obrigatorio>
          <select id="obra" className="ipt" value={obraId} disabled={!!editando} onChange={(e) => { setObraId(e.target.value); setEscolhidos([]); setLinhas([]) }}>
            <option value="">Selecione…</option>
            {obras.map((o) => <option key={o.id} value={o.id}>{o.codigo} — {o.nome_curto}</option>)}
          </select>
        </Campo>
        <Campo id="necessidade" rotulo="Data de necessidade" obrigatorio>
          <input id="necessidade" type="date" className="ipt" value={necessidade} onChange={(e) => setNecessidade(e.target.value)} />
        </Campo>
        <Campo id="descricao" rotulo="Para que é">
          <input id="descricao" className="ipt" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: material do gradil" />
        </Campo>
      </div>

      {obraId && !editando && (
        <section className="card stack-2">
          <h3>Etapas e itens da planilha</h3>
          <p className="t-caption">Marque a etapa inteira ou só os itens. Itens sem composição não aparecem (não têm saldo para conferir).</p>
          <div className="stack-1" style={{ maxHeight: 260, overflow: 'auto' }}>
            {itensVisiveis.map((i) => (
              <label key={i.id} className="row-flex" style={{ gap: 8, minHeight: 36, paddingLeft: i.pai_id ? 24 : 0, fontWeight: i.tipo === 'Item' ? 400 : 600 }}>
                <input type="checkbox" checked={escolhidos.includes(i.id)} onChange={() => alternar(i.id)} />
                {i.numero} {i.descricao}
              </label>
            ))}
          </div>
        </section>
      )}

      {linhas.length === 0
        ? <Vazio icone="lista" texto={obraId ? 'Escolha uma etapa ou item para ver os insumos.' : 'Escolha a obra para começar.'} />
        : (
          <section className="stack-2">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Item</th><th>Insumo</th><th>Un</th><th className="num">Orçado</th><th className="num">Já pedido</th><th className="num">Este pedido</th><th className="num">Saldo</th></tr></thead>
                <tbody>
                  {comSaldo.map((l) => (
                    <tr key={l.chave}>
                      <td>{l.item_numero}</td>
                      <td>{l.descricao}{l.naoOrcado ? <> <Chip tom="warn">Não orçado</Chip></> : <span className="t-caption"> · {l.tipo}</span>}</td>
                      <td>{l.unidade}</td>
                      <td className="num">{l.naoOrcado ? '—' : qtd(l.orcado)}</td>
                      <td className="num">{l.naoOrcado ? '—' : qtd(l.jaPedido)}</td>
                      <td className="num"><input className="ipt ipt-cel" type="number" min="0" step="any" aria-label={`Quantidade de ${l.descricao}`} value={l.estePedido} onChange={(e) => mudarQtd(l.chave, e.target.value)} /></td>
                      <td className={`num ${l.saldo !== null && l.saldo < 0 ? 't-danger t-strong' : ''}`}>{l.saldo === null ? '—' : qtd(l.saldo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Botao className="btn btn-secondary" style={{ alignSelf: 'flex-start' }} onClick={() => setBuscaInsumo('')}><Icon nome="mais" />Insumo não orçado</Botao>
          </section>
        )}

      {algumaQtd && <div className={`aviso ${analise.vaiParaAprovacao ? 'warn' : 'success'}`}><Icon nome={analise.vaiParaAprovacao ? 'alerta' : 'aprovar'} /><div>{avisoAprovacao(analise)}</div></div>}
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      {!algumaQtd && <p className="t-caption" style={{ textAlign: 'right' }}>{!obraId ? 'Escolha a obra, marque os itens e informe a quantidade de pelo menos um insumo.' : 'Informe a quantidade de pelo menos um insumo para salvar ou enviar.'}</p>}
      <div className="row-flex" style={{ justifyContent: 'flex-end' }}>
        <Botao className="btn btn-secondary" onClick={() => goto('solicitacoes')}>Cancelar</Botao>
        <Botao className="btn btn-secondary" disabled={!algumaQtd || salvando} onClick={() => salvar(false)}>Salvar rascunho</Botao>
        <Botao className="btn btn-primary" disabled={!algumaQtd || salvando} onClick={() => salvar(true)}>{analise.vaiParaAprovacao ? 'Enviar para aprovação' : 'Enviar'}</Botao>
      </div>

      <BuscarInsumo aberta={buscaInsumo !== null} onFechar={() => setBuscaInsumo(null)} onEscolher={adicionarAvulso} />
    </div>
  )
}

function BuscarInsumo({ aberta, onFechar, onEscolher }) {
  const { ctx, profile } = useSessao()
  const [termo, setTermo] = useState('')
  const [lista, setLista] = useState([])
  const [cadastrando, setCadastrando] = useState(false)
  useEffect(() => { if (aberta) listarInsumos(ctx, { busca: termo }).then(({ data }) => setLista(data ?? [])) }, [aberta, termo])
  return (
    <>
      <Gaveta aberta={aberta} titulo="Insumo não orçado" onFechar={onFechar}>
        <div className="stack-2">
          <p className="t-caption">Insumo fora da composição: a solicitação vai para aprovação da Diretoria.</p>
          <input className="ipt" type="search" autoFocus placeholder="Buscar insumo por código ou descrição" aria-label="Buscar insumo" value={termo} onChange={(e) => setTermo(e.target.value)} />
          {podeCadastrar(profile.role, 'insumo') && (
            <Botao className="btn btn-secondary" onClick={() => setCadastrando(true)}><Icon nome="mais" />Cadastrar insumo novo</Botao>
          )}
          {lista.slice(0, 20).map((i) => (
            <button key={i.id} className="btn btn-secondary" style={{ justifyContent: 'space-between', height: 'auto', padding: 10, textAlign: 'left' }} onClick={() => onEscolher(i)}>
              <span>{i.descricao}<br /><span className="t-caption">{i.codigo ?? 'Próprio'} · {i.tipo} · {i.unidade}</span></span><Icon nome="mais" />
            </button>
          ))}
        </div>
      </Gaveta>
      <GavetaCadastro tipo="insumo" aberta={cadastrando} inicial={{ descricao: termo }} onFechar={() => setCadastrando(false)}
        onSalvo={(insumo) => { setCadastrando(false); onEscolher(insumo) }} />
    </>
  )
}
