// Compras › Mapa de cotação (E2): itens nas linhas, fornecedores nas colunas.
// Por linha: orçado, último pago (com a OC de origem) e preço oficial da base.
// Vermelho (texto) = acima do orçado. Amarelo (fundo) = mais de 10% acima do último pago. Os dois podem valer juntos.
import { useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { obterMapa, salvarPrecoCotacao, salvarCondicoesFornecedor, salvarEscolhasMapa, gerarOrdensDaCotacao, adicionarFornecedorCotacao, listarFornecedores } from '../lib/dados'
import { alertasPreco, menorPreco, tomSituacaoCompra } from '../lib/compras'
import { brl, brlUnit, qtd, data, pct } from '../lib/formato'
import { PageHeader, Conteudo, useDados, Mensagem, Chip, Icon, Confirmar, Botao } from '../components'
import { SelectCadastro } from '../components/novo-cadastro'
import { serveParaCotacao } from '../lib/cadastros'

export default function MapaCotacao({ goto, params }) {
  const { ctx } = useSessao()
  const mapa = useDados(() => obterMapa(ctx, params.id), [params.id])
  return (
    <Conteudo dados={mapa} linhas={6}>
      {(m) => <Mapa key={m.cotacao.situacao + m.fornecedores.length} m={m} goto={goto} recarregar={mapa.recarregar} />}
    </Conteudo>
  )
}

function Mapa({ m, goto, recarregar }) {
  const { ctx } = useSessao()
  const [escolhas, setEscolhas] = useState(() => {
    const e = new Map()
    m.linhas.forEach((l) => { const k = l.precos.findIndex((p) => p?.selecionado); if (k >= 0) e.set(l.cotacao_item_id, m.fornecedores[k].id) })
    return e
  })
  const [msg, setMsg] = useState(null)
  const [confirmar, setConfirmar] = useState(false)
  const [novoForn, setNovoForn] = useState('')
  const todosForn = useDados(() => listarFornecedores(ctx, { tipo: 'Fornecedor' }), [])
  const ed = m.editavel
  const c = m.cotacao

  async function preco(fi, linha, v) {
    const { erro } = await salvarPrecoCotacao(ctx, m.fornecedores[fi].id, linha.cotacao_item_id, v)
    if (erro) setMsg({ tom: 'danger', texto: erro })
    else recarregar()
  }
  function compraIdeal() {
    const e = new Map()
    m.linhas.forEach((l) => { const k = menorPreco(l.precos.map((p) => p?.preco_unitario ?? null)); if (k >= 0) e.set(l.cotacao_item_id, m.fornecedores[k].id) })
    setEscolhas(e)
    setMsg({ tom: 'info', texto: 'Compra ideal marcada: o menor preço de cada linha. Confira e gere as ordens.' })
  }
  async function gerar() {
    setConfirmar(false)
    await salvarEscolhasMapa(ctx, c.id, escolhas)
    const { data: ocs, erro } = await gerarOrdensDaCotacao(ctx, c.id)
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    goto('ordens', { aviso: `${ocs.length === 1 ? 'Ordem' : 'Ordens'} ${ocs.map((o) => o.numero).join(', ')} ${ocs.length === 1 ? 'criada' : 'criadas'} e ${ocs.length === 1 ? 'enviada' : 'enviadas'} para aprovação.` })
  }
  async function incluir() {
    if (!novoForn) return
    const { erro } = await adicionarFornecedorCotacao(ctx, c.id, novoForn)
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    setNovoForn(''); recarregar()
  }

  const totalPor = m.fornecedores.map((f, k) => m.linhas.reduce((s, l) => s + (l.precos[k]?.preco_unitario ?? 0) * l.quantidade, 0) + Number(f.frete || 0))
  const totalEscolhido = m.linhas.reduce((s, l) => {
    const k = m.fornecedores.findIndex((f) => f.id === escolhas.get(l.cotacao_item_id))
    return s + (k >= 0 ? (l.precos[k]?.preco_unitario ?? 0) * l.quantidade : 0)
  }, 0)

  return (
    <div className="stack-3">
      <PageHeader titulo={`Mapa de cotação ${c.numero}`} subtitulo={`${c.obra} · solicitações ${m.solicitacoes.join(', ')} · resposta até ${data(c.data_limite)}`} voltar={() => goto('cotacoes')}
        acoes={<Chip tom={tomSituacaoCompra(c.situacao)}>{c.situacao}</Chip>} />
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <div className="legenda">
        <span><span className="amostra" style={{ background: 'var(--surface)' }} /><span className="preco-acima-orcado">R$ 0,00</span> acima do orçado</span>
        <span><span className="amostra preco-acima-ultimo" />mais de 10% acima do último pago</span>
        <span><span className="amostra preco-melhor" />menor preço da linha</span>
      </div>
      <p className="t-caption so-mobile">O mapa é melhor no computador: role para o lado para ver todos os fornecedores.</p>

      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Insumo</th><th className="num">Qtd</th><th className="num">Orçado</th><th className="num">Último pago</th><th className="num">Oficial</th>
              {m.fornecedores.map((f) => <th key={f.id} className="num">{f.nome}{f.situacao === 'Recusou' && <><br /><span className="t-caption">recusou</span></>}</th>)}
            </tr>
          </thead>
          <tbody>
            {m.linhas.map((l) => {
              const melhor = menorPreco(l.precos.map((p) => p?.preco_unitario ?? null))
              return (
                <tr key={l.cotacao_item_id}>
                  <td>{l.descricao}<br /><span className="t-caption">{l.unidade}</span></td>
                  <td className="num">{qtd(l.quantidade)}</td>
                  <td className="num">{brlUnit(l.orcado)}</td>
                  <td className="num">{l.ultimo ? <>{brlUnit(l.ultimo.preco)}<br /><span className="t-caption">{l.ultimo.fornecedor} · {data(l.ultimo.data)}</span></> : '—'}</td>
                  <td className="num">{l.oficial ? <>{brlUnit(l.oficial.preco)}<br /><span className="t-caption">{l.oficial.fonte}</span></> : '—'}</td>
                  {m.fornecedores.map((f, k) => {
                    const p = l.precos[k]?.preco_unitario ?? null
                    const a = alertasPreco(p, { orcado: l.orcado, ultimoPago: l.ultimo?.preco })
                    const escolhido = escolhas.get(l.cotacao_item_id) === f.id
                    const dicas = [a.acimaOrcado && 'acima do orçado', a.acimaUltimoPago && `${pct(a.difUltimoPago, 0)} acima do último pago`].filter(Boolean).join(' e ')
                    return (
                      <td key={f.id} className={`num ${a.acimaUltimoPago ? 'preco-acima-ultimo' : ''} ${k === melhor ? 'preco-melhor' : ''}`} title={dicas || undefined}>
                        {ed && f.situacao !== 'Recusou' ? (
                          <input className={`ipt ipt-cel ${a.acimaOrcado ? 'preco-acima-orcado' : ''}`} type="number" min="0" step="0.01" defaultValue={p ?? ''}
                            aria-label={`Preço de ${f.nome} para ${l.descricao}`} onBlur={(e) => e.target.value !== String(p ?? '') && preco(k, l, e.target.value)} />
                        ) : <span className={a.acimaOrcado ? 'preco-acima-orcado' : ''}>{p === null ? 'sem preço' : brlUnit(p)}</span>}
                        {p !== null && (ed || escolhido) && (
                          <label className="row-flex t-caption" style={{ justifyContent: 'flex-end', gap: 4, marginTop: 4 }}>
                            <input type="radio" name={`esc-${l.cotacao_item_id}`} disabled={!ed} checked={escolhido} onChange={() => setEscolhas(new Map(escolhas).set(l.cotacao_item_id, f.id))} />comprar
                          </label>
                        )}
                        {dicas && <span className="sr-only">{dicas}</span>}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr><td colSpan={5}>Frete</td>{m.fornecedores.map((f) => <td key={f.id} className="num">{ed ? <input className="ipt ipt-cel" type="number" min="0" step="0.01" defaultValue={f.frete ?? ''} aria-label={`Frete de ${f.nome}`} onBlur={(e) => salvarCondicoesFornecedor(ctx, f.id, { frete: Number(e.target.value) || 0 }).then(recarregar)} /> : brl(f.frete)}</td>)}</tr>
            <tr><td colSpan={5}>Condição / prazo</td>{m.fornecedores.map((f) => <td key={f.id} className="num t-caption" style={{ fontWeight: 400 }}>{f.condicao_pagamento ?? '—'}{f.prazo_entrega_dias ? ` · ${f.prazo_entrega_dias} dias` : ''}</td>)}</tr>
            <tr><td colSpan={5}>Total se comprar tudo aqui</td>{totalPor.map((t, k) => <td key={k} className="num">{brl(t)}</td>)}</tr>
          </tfoot>
        </table>
      </div>

      {ed && (
        <div className="row-between">
          <div className="row-flex">
            <SelectCadastro tipo="fornecedor" validar={serveParaCotacao} onCriado={todosForn.recarregar} style={{ maxWidth: 260 }} aria-label="Incluir fornecedor" value={novoForn} onChange={(e) => setNovoForn(e.target.value)}>
              <option value="">Incluir fornecedor…</option>
              {(todosForn.data ?? []).filter((f) => !m.fornecedores.some((x) => x.fornecedor_id === f.id)).map((f) => <option key={f.id} value={f.id}>{f.nome_fantasia || f.razao_social}</option>)}
            </SelectCadastro>
            <Botao className="btn btn-secondary" disabled={!novoForn} onClick={incluir}>Incluir</Botao>
            <Botao className="btn btn-secondary" disabled title="O envio por e-mail ao fornecedor entra com o banco"><Icon nome="arquivo" />Enviar pedido de cotação</Botao>
          </div>
          <div className="row-flex">
            <span className="t-caption">Escolhido: <strong className="t-num">{brl(totalEscolhido)}</strong></span>
            <Botao className="btn btn-secondary" onClick={compraIdeal}>Compra ideal</Botao>
            <Botao className="btn btn-primary" disabled={escolhas.size === 0} onClick={() => setConfirmar(true)}>Gerar ordens de compra</Botao>
          </div>
        </div>
      )}
      <Confirmar aberto={confirmar} titulo="Gerar as ordens de compra?" texto="Sai uma ordem por fornecedor com as linhas marcadas. Todas nascem Em aprovação e vão para a Diretoria." rotuloOk="Gerar ordens" onOk={gerar} onCancelar={() => setConfirmar(false)} />
    </div>
  )
}
