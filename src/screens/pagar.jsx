// Financeiro › Contas a pagar (E3): parcelas por vencimento. Programar e baixar em lote.
// Comprador vê só o que nasceu de ordem de compra, sem mexer.
import { useState } from 'react'
import { perfilPode } from '../lib/perfis'
import { useSessao } from '../lib/SessaoContext'
import { listarContasPagar, programarParcelas, baixarParcelas, salvarDocumentoPagar, listarContasBancarias, listarObras, listarFornecedores, listarPlanoContas, itensParaSolicitar, cancelarDocumentoFinanceiro } from '../lib/dados'
import { totaisContas, tomSituacaoFin, parcelaMovimentavel, PARCELA_FECHADA, TIPOS_DOCUMENTO_FIN } from '../lib/financeiro'
import { brl, data, hojeISO, somarDias } from '../lib/formato'
import { PageHeader, Vazio, Conteudo, useDados, Mensagem, Chip, Tabela, useSelecao, Numero, Gaveta, Campo, Icon, Alternador, Confirmar, Botao } from '../components'
import { SelectCadastro } from '../components/novo-cadastro'
import { maeDeDespesa, serveParaDespesa } from '../lib/cadastros'

const PERIODOS = [{ id: '7', rotulo: '7 dias' }, { id: '30', rotulo: '30 dias' }, { id: 'tudo', rotulo: 'Tudo' }]

export default function ContasPagar() {
  const { ctx, profile } = useSessao()
  const hoje = hojeISO()
  const [periodo, setPeriodo] = useState('30')
  const [situacao, setSituacao] = useState('')
  const lista = useDados(() => listarContasPagar(ctx, { ate: periodo === 'tudo' ? undefined : somarDias(hoje, Number(periodo)), situacao: situacao || undefined }), [periodo, situacao])
  const todas = useDados(() => listarContasPagar(ctx), [lista.data])
  const sel = useSelecao()
  const [acao, setAcao] = useState(null)
  const [novo, setNovo] = useState(false)
  const [aberta, setAberta] = useState(null)
  const [msg, setMsg] = useState(null)
  const mexe = perfilPode(profile.role, 'movimentarFinanceiro')
  const totais = totaisContas(todas.data ?? [], hoje)
  const feito = (texto) => { setMsg({ tom: 'success', texto }); sel.limpar(); setAcao(null); lista.recarregar() }

  return (
    <div className="stack-3">
      <PageHeader titulo="Contas a pagar" acoes={mexe && <Botao className="btn btn-primary" onClick={() => setNovo(true)}><Icon nome="mais" />Novo documento</Botao>} />
      <div className="grade-cards">
        <Numero rotulo="Vencidas" valor={brl(totais.vencidas)} tom={totais.vencidas ? 'danger' : undefined} />
        <Numero rotulo="Vencem hoje" valor={brl(totais.hoje)} tom={totais.hoje ? 'warn' : undefined} />
        <Numero rotulo="Próximos 7 dias" valor={brl(totais.proximos7)} />
        <Numero rotulo="Programadas" valor={brl(totais.programadas)} />
      </div>
      <div className="row-between">
        <Alternador rotulo="Período" opcoes={PERIODOS} valor={periodo} onTrocar={setPeriodo} />
        <select className="ipt" style={{ maxWidth: 220 }} aria-label="Situação" value={situacao} onChange={(e) => setSituacao(e.target.value)}>
          <option value="">Todas as situações</option>{['Vencida', 'Prevista', 'A pagar', 'Programada', 'Paga', 'Cancelada'].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      {profile.role === 'Comprador' && <p className="t-caption">Você vê só as contas que nasceram de ordens de compra.</p>}
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={lista} vazio={<Vazio icone="financeiro" texto="Nenhuma conta neste período." />}>
        {(ls) => (
          <Tabela linhas={ls} onAbrir={(l) => setAberta(l)} selecao={mexe ? { ...sel, pode: (l) => parcelaMovimentavel(l, l.documento) } : undefined}
            classeLinha={(l) => (sel.ids.has(l.id) ? 'selecionada' : '')}
            colunas={[
              { id: 'venc', rotulo: 'Vencimento', render: (l) => <span className={l.vencida ? 't-danger t-strong' : ''}>{data(l.vencimento)}</span> },
              { id: 'fornecedor', rotulo: 'Fornecedor' },
              { id: 'descricao', rotulo: 'Descrição', render: (l) => <>{l.descricao}{l.parcela_rotulo && <span className="t-caption"> · parc. {l.parcela_rotulo}</span>}</> },
              { id: 'doc', rotulo: 'Documento', render: (l) => l.documento_rotulo, mobile: false },
              { id: 'obra', rotulo: 'Obra', mobile: false },
              { id: 'empresa', rotulo: 'Empresa', mobile: false },
              { id: 'valor', rotulo: 'Valor', num: true, render: (l) => brl(l.valor) },
              { id: 'situacao', rotulo: 'Situação', render: (l) => <Chip tom={tomSituacaoFin(l.situacao, l.vencida)}>{l.vencida ? 'Vencida' : l.situacao}</Chip> },
            ]} />
        )}
      </Conteudo>
      {mexe && sel.ids.size > 0 && (
        <div className="card row-between" style={{ position: 'sticky', bottom: 'var(--s3)' }}>
          <span>{sel.ids.size} selecionadas · <strong className="t-num">{brl((lista.data ?? []).filter((l) => sel.ids.has(l.id)).reduce((s, l) => s + l.valor, 0))}</strong></span>
          <div className="row-flex">
            <Botao className="btn btn-secondary" onClick={() => setAcao('programar')}>Programar pagamento</Botao>
            <Botao className="btn btn-primary" onClick={() => setAcao('baixar')}>Dar baixa</Botao>
          </div>
        </div>
      )}
      {acao && <AcaoLote acao={acao} ids={[...sel.ids]} onFechar={() => setAcao(null)} onFeito={feito} />}
      {novo && <NovoDocumento onFechar={() => setNovo(false)} onSalvo={() => { setNovo(false); feito('Documento lançado.') }} />}
      {aberta && <DetalheParcela linha={aberta} mexe={mexe} onFechar={() => setAberta(null)} onFeito={(t) => { setAberta(null); feito(t) }} />}
    </div>
  )
}

function AcaoLote({ acao, ids, onFechar, onFeito }) {
  const { ctx } = useSessao()
  const contas = useDados(() => listarContasBancarias(ctx), [])
  const [form, setForm] = useState({ conta: '', data: hojeISO(), valor: '', comprovante: null })
  const [erro, setErro] = useState(null)
  async function ok() {
    const r = acao === 'programar'
      ? await programarParcelas(ctx, ids, { contaBancariaId: form.conta, data: form.data })
      : await baixarParcelas(ctx, ids, { data: form.data, valorPago: form.valor, comprovante: form.comprovante })
    if (r.erro) return setErro(r.erro)
    onFeito(acao === 'programar' ? `${ids.length} ${ids.length === 1 ? 'parcela programada' : 'parcelas programadas'}.` : `${ids.length} ${ids.length === 1 ? 'parcela paga' : 'parcelas pagas'}.`)
  }
  return (
    <Gaveta aberta titulo={acao === 'programar' ? 'Programar pagamento' : 'Dar baixa'} onFechar={onFechar}
      rodape={<><Botao className="btn btn-secondary" onClick={onFechar}>Cancelar</Botao><Botao className="btn btn-primary" onClick={ok}>Confirmar</Botao></>}>
      <div className="stack-3">
        {erro && <Mensagem msg={{ tom: 'danger', texto: erro }} />}
        {acao === 'programar' && <Campo id="conta" rotulo="Conta bancária" obrigatorio><SelectCadastro tipo="conta" onCriado={contas.recarregar} id="conta" className="ipt" value={form.conta} onChange={(e) => setForm({ ...form, conta: e.target.value })}><option value="">Selecione…</option>{(contas.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.descricao}</option>)}</SelectCadastro></Campo>}
        <Campo id="dt" rotulo={acao === 'programar' ? 'Data programada' : 'Data do pagamento'} obrigatorio><input id="dt" className="ipt" type="date" value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} /></Campo>
        {acao === 'baixar' && ids.length === 1 && <Campo id="vp" rotulo="Valor pago" ajuda="Deixe vazio para o valor da parcela."><input id="vp" className="ipt" type="number" step="0.01" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} /></Campo>}
        {acao === 'baixar' && <Campo id="comp" rotulo="Comprovante"><input id="comp" className="ipt" type="file" accept="image/*,.pdf" onChange={(e) => setForm({ ...form, comprovante: e.target.files?.[0] ?? null })} style={{ paddingTop: 10 }} /></Campo>}
        <p className="t-caption">A conta bancária tem que ser da mesma empresa da parcela.</p>
      </div>
    </Gaveta>
  )
}

function DetalheParcela({ linha, mexe, onFechar, onFeito }) {
  const { ctx } = useSessao()
  const [confirmar, setConfirmar] = useState(false)
  const [erro, setErro] = useState(null)
  const d = linha.documento
  async function cancelar() {
    setConfirmar(false)
    const { erro } = await cancelarDocumentoFinanceiro(ctx, d.id)
    if (erro) return setErro(erro)
    onFeito(`Documento “${d.descricao}” cancelado.`)
  }
  return (
    <Gaveta aberta titulo={d.descricao} onFechar={onFechar}
      rodape={mexe && !PARCELA_FECHADA.includes(linha.situacao) && <Botao className="btn btn-ghost" onClick={() => setConfirmar(true)}>Cancelar documento</Botao>}>
      <div className="stack-2">
        {erro && <Mensagem msg={{ tom: 'danger', texto: erro }} />}
        <p><strong>{linha.fornecedor}</strong> · {linha.empresa}</p>
        <p className="t-caption">{linha.documento_rotulo} · obra {linha.obra}</p>
        <p>Parcela {linha.parcela_rotulo || 'única'}: <strong className="t-num">{brl(linha.valor)}</strong> · vence {data(linha.vencimento)}</p>
        <p><Chip tom={tomSituacaoFin(linha.situacao, linha.vencida)}>{linha.vencida ? 'Vencida' : linha.situacao}</Chip></p>
        {linha.data_programada && <p className="t-caption">Programada para {data(linha.data_programada)} em {linha.conta}</p>}
        {linha.data_pagamento && <p className="t-caption">Paga em {data(linha.data_pagamento)}: {brl(linha.valor_pago)}</p>}
        {linha.situacao === 'Prevista' && <p className="t-caption">Prevista: nasceu da ordem de compra e vira “A pagar” quando a nota fiscal for conciliada.</p>}
      </div>
      <Confirmar aberto={confirmar} titulo="Cancelar este documento?" texto="Todas as parcelas dele são canceladas. Isso não se desfaz." rotuloOk="Cancelar documento" perigoso onOk={cancelar} onCancelar={() => setConfirmar(false)} />
    </Gaveta>
  )
}

function NovoDocumento({ onFechar, onSalvo }) {
  const { ctx } = useSessao()
  const obras = useDados(() => listarObras(ctx), [])
  const forn = useDados(() => listarFornecedores(ctx), [])
  const plano = useDados(() => listarPlanoContas(), [])
  const [f, setF] = useState({ obra_id: '', tipo: 'Boleto', numero: '', fornecedor_id: '', descricao: '', valor_total: '', parcelas: '1', vencimento: somarDias(hojeISO(), 10), plano_conta_id: '', planilha_item_id: '' })
  const itens = useDados(() => (f.obra_id ? itensParaSolicitar(ctx, f.obra_id) : Promise.resolve({ data: [], erro: null })), [f.obra_id])
  const [erro, setErro] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function salvar() {
    const { erro } = await salvarDocumentoPagar(ctx, f)
    if (erro) return setErro(erro)
    onSalvo()
  }
  return (
    <Gaveta aberta titulo="Novo documento a pagar" onFechar={onFechar}
      rodape={<><Botao className="btn btn-secondary" onClick={onFechar}>Cancelar</Botao><Botao className="btn btn-primary" onClick={salvar}>Lançar</Botao></>}>
      <div className="stack-3">
        {erro && <Mensagem msg={{ tom: 'danger', texto: erro }} />}
        <p className="t-caption">Para despesas sem ordem de compra: VT, aluguel, folha, taxas. Todo custo cai numa obra e num item (ou etapa) da planilha.</p>
        <Campo id="d-obra" rotulo="Obra" obrigatorio><select id="d-obra" className="ipt" value={f.obra_id} onChange={(e) => setF({ ...f, obra_id: e.target.value, planilha_item_id: '' })}><option value="">Selecione…</option>{(obras.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.codigo} — {o.nome_curto} ({o.empresa_nome})</option>)}</select></Campo>
        <Campo id="d-item" rotulo="Item ou etapa (apropriação)" obrigatorio><select id="d-item" className="ipt" value={f.planilha_item_id} disabled={!f.obra_id} onChange={set('planilha_item_id')}><option value="">Selecione…</option>{(itens.data ?? []).map((i) => <option key={i.id} value={i.id}>{i.numero} {i.descricao}</option>)}</select></Campo>
        <Campo id="d-desc" rotulo="Descrição" obrigatorio><input id="d-desc" className="ipt" value={f.descricao} onChange={set('descricao')} /></Campo>
        <div className="row-flex">
          <Campo id="d-tipo" rotulo="Tipo"><select id="d-tipo" className="ipt" value={f.tipo} onChange={set('tipo')}>{TIPOS_DOCUMENTO_FIN.filter((t) => t !== 'Medição').map((t) => <option key={t}>{t}</option>)}</select></Campo>
          <Campo id="d-num" rotulo="Número"><input id="d-num" className="ipt" value={f.numero} onChange={set('numero')} /></Campo>
        </div>
        <Campo id="d-forn" rotulo="Fornecedor"><SelectCadastro tipo="fornecedor" onCriado={forn.recarregar} id="d-forn" className="ipt" value={f.fornecedor_id} onChange={set('fornecedor_id')}><option value="">—</option>{(forn.data ?? []).map((x) => <option key={x.id} value={x.id}>{x.nome_fantasia || x.razao_social}</option>)}</SelectCadastro></Campo>
        <Campo id="d-plano" rotulo="Plano de contas" obrigatorio><SelectCadastro tipo="plano" inicial={{ tipo: 'Despesa', pai_id: maeDeDespesa(plano.data ?? []) }} validar={serveParaDespesa(plano.data ?? [])} onCriado={plano.recarregar} id="d-plano" className="ipt" value={f.plano_conta_id} onChange={set('plano_conta_id')}><option value="">Selecione…</option>{(plano.data ?? []).filter((p) => p.tipo === 'Despesa' && p.pai_id).map((p) => <option key={p.id} value={p.id}>{p.codigo} {p.descricao}</option>)}</SelectCadastro></Campo>
        <div className="row-flex">
          <Campo id="d-valor" rotulo="Valor total" obrigatorio><input id="d-valor" className="ipt" type="number" step="0.01" value={f.valor_total} onChange={set('valor_total')} /></Campo>
          <Campo id="d-parc" rotulo="Parcelas"><input id="d-parc" className="ipt" type="number" min="1" max="24" value={f.parcelas} onChange={set('parcelas')} /></Campo>
          <Campo id="d-venc" rotulo="1º vencimento" obrigatorio><input id="d-venc" className="ipt" type="date" value={f.vencimento} onChange={set('vencimento')} /></Campo>
        </div>
      </div>
    </Gaveta>
  )
}
