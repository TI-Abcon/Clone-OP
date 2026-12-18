// Obra › Planilha (E1): a planilha contratual, centro do sistema.
// Árvore de etapas e itens, visão Contratual × Ajustada (por aditivo), Curva ABC
// e a gaveta do serviço (composição, critério de medição, compra do item).
import { useEffect, useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { listarPlanilha, obterServicoDoItem, buscarServicos, vincularComposicao, listarInsumosOrcadosDaObra, previaImportacao, importarPlanilha } from '../lib/dados'
import { abrirXlsx } from '../lib/xlsx'
import { acharCabecalho, ordenarAbas, interpretarPlanilha, podeImportarPlanilha } from '../lib/importar-planilha'
import { podeVerValores , perfilPode} from '../lib/perfis'
import { resumoPlanilha, totaisPorEtapa, curvaABC } from '../lib/planilha'
import { brl, brlUnit, qtd, pct } from '../lib/formato'
import { Vazio, Gaveta, Icon, Campo, Chip, Conteudo, useDados, Alternador, Numero, Mensagem, Botao } from '../components'

const TOM_COMPOSICAO = { 'Encontrada na base': 'success', Própria: 'info', 'Não encontrada': 'warn' }

export default function AbaPlanilha({ obra, goto }) {
  const { profile, ctx } = useSessao()
  const [visao, setVisao] = useState('Ajustada')
  const [modo, setModo] = useState('planilha')
  const [importar, setImportar] = useState(false)
  const [aberto, setAberto] = useState(null)
  const [busca, setBusca] = useState('')
  const dados = useDados(() => listarPlanilha(ctx, obra.id), [obra.id])
  const [msg, setMsg] = useState(null)
  const podeEditar = perfilPode(profile.role, 'editarObra')
  const podeImportar = dados.data ? podeImportarPlanilha(profile.role, dados.data) : false
  const verValores = podeVerValores(profile.role)

  return (
    <div className="stack-3">
      <div className="row-between">
        <div className="row-flex">
          {podeImportar && <Botao className="btn btn-secondary" onClick={() => setImportar(true)}><Icon nome="upload" />Importar planilha (Excel)</Botao>}
          <Botao className="btn btn-secondary" disabled title="A exportação entra com o banco"><Icon nome="download" />Exportar</Botao>
        </div>
        <div className="row-flex">
          {verValores && <Alternador rotulo="Modo" opcoes={[{ id: 'planilha', rotulo: 'Planilha' }, { id: 'abc', rotulo: 'Curva ABC' }]} valor={modo} onTrocar={setModo} />}
          {modo === 'planilha' && <Alternador rotulo="Visão da planilha" opcoes={['Contratual', 'Ajustada']} valor={visao} onTrocar={setVisao} />}
        </div>
      </div>

      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <p className="t-caption so-mobile">A planilha é melhor no computador.</p>

      <Conteudo dados={dados} linhas={6} vazio={
        <Vazio icone="lista" texto="Esta obra ainda não tem planilha. Importe o Excel da planilha contratual."
          acao={podeImportar && <Botao className="btn btn-secondary btn-sm" onClick={() => setImportar(true)}>Importar planilha</Botao>} />}>
        {(itens) => modo === 'abc'
          ? <CurvaABC itens={itens} obraId={obra.id} />
          : <Arvore itens={itens} visao={visao} verValores={verValores} busca={busca} setBusca={setBusca} onAbrir={(i) => setAberto(i.id)} />}
      </Conteudo>

      {!verValores && <p className="t-caption">As colunas de valores não aparecem para o seu perfil.</p>}

      <GavetaServico itemId={aberto} onFechar={() => setAberto(null)} obra={obra} goto={goto}
        onMudou={dados.recarregar} podeEditar={podeEditar} verValores={verValores} />

      {importar && <ImportarPlanilha obra={obra} onFechar={() => setImportar(false)}
        onImportou={(r) => { setImportar(false); dados.recarregar(); setMsg({ tom: 'success', texto: `Planilha importada: ${r.etapas} etapas e ${r.itens} itens${r.naoEncontrados ? `. ${r.naoEncontrados} itens ficaram "Não encontrada": abra o item para ligar à base ou marcar como Própria` : ''}.` }) }} />}
    </div>
  )
}

/** Gaveta de importação: arquivo → aba → prévia (o que vai entrar) → importar. */
function ImportarPlanilha({ obra, onFechar, onImportou }) {
  const { ctx } = useSessao()
  const [arquivo, setArquivo] = useState(null) // { nome, xlsx, abas }
  const [aba, setAba] = useState('')
  const [interpretado, setInterpretado] = useState(null)
  const [bdi, setBdi] = useState(obra.bdi_obra ?? '')
  const [comBdi, setComBdi] = useState(false)
  const [previa, setPrevia] = useState(null)
  const [erro, setErro] = useState(null)
  const [lendo, setLendo] = useState(false)

  async function escolherArquivo(file) {
    setErro(null); setArquivo(null); setInterpretado(null); setPrevia(null)
    if (!file) return
    setLendo(true)
    try {
      const xlsx = await abrirXlsx(await file.arrayBuffer())
      const candidatas = []
      for (const nome of xlsx.abas) candidatas.push({ nome, cabecalho: acharCabecalho(await xlsx.linhas(nome, 60)) })
      const abas = ordenarAbas(candidatas).map((c) => c.nome)
      if (!abas.length) throw new Error('Nenhuma aba deste arquivo tem o cabeçalho de planilha (descrição, unidade e quantidade).')
      setArquivo({ nome: file.name, xlsx, abas })
      await lerAba(xlsx, abas[0])
    } catch (e) {
      setErro(e.message || 'Não consegui ler este arquivo. Ele é um Excel .xlsx?')
    } finally {
      setLendo(false)
    }
  }
  async function lerAba(xlsx, nome) {
    setAba(nome); setPrevia(null)
    const r = interpretarPlanilha(await xlsx.linhas(nome))
    if (r.erro) { setInterpretado(null); return setErro(r.erro) }
    setErro(null); setInterpretado(r); setComBdi(r.precosComBdi)
  }
  useEffect(() => {
    if (!interpretado) return
    let vivo = true
    previaImportacao(ctx, obra.id, interpretado, { bdi, precosComBdi: comBdi }).then(({ data, erro }) => {
      if (!vivo) return
      setPrevia(data); setErro(erro)
    })
    return () => { vivo = false }
  }, [interpretado, bdi, comBdi])

  async function importar() {
    const { data, erro } = await importarPlanilha(ctx, obra.id, interpretado, { bdi, precosComBdi: comBdi })
    if (erro) return setErro(erro)
    onImportou(data)
  }

  const MOSTRAR = 40
  return (
    <Gaveta aberta titulo="Importar planilha" onFechar={onFechar}
      rodape={<><Botao className="btn btn-secondary" onClick={onFechar}>Cancelar</Botao>
        <Botao className="btn btn-primary" disabled={!previa?.podeImportar} onClick={importar} rotuloOcupado="Importando…">{previa ? `Importar ${previa.itens} itens` : 'Importar'}</Botao></>}>
      <div className="stack-3">
        <p>Planilha contratual de <strong>{obra.nome_curto}</strong>. Entra uma vez só: depois, mudanças são por aditivo.</p>
        <Campo id="arquivo-planilha" rotulo="Arquivo Excel (.xlsx)" ajuda={lendo ? 'Lendo o arquivo…' : arquivo ? arquivo.nome : 'Padrão PMSP/SEA: código, fonte, descrição, unidade, quantidade e preço unitário.'}>
          <input id="arquivo-planilha" type="file" accept=".xlsx" className="ipt" style={{ paddingTop: 10 }} disabled={lendo} onChange={(e) => escolherArquivo(e.target.files?.[0])} />
        </Campo>
        {arquivo?.abas.length > 1 && (
          <Campo id="aba-planilha" rotulo="Aba do Excel">
            <select id="aba-planilha" className="ipt" value={aba} onChange={(e) => lerAba(arquivo.xlsx, e.target.value)}>
              {arquivo.abas.map((a) => <option key={a}>{a}</option>)}
            </select>
          </Campo>
        )}
        {interpretado && <>
          <div className="duas-colunas">
            <Campo id="imp-bdi" rotulo="BDI da obra (%)" obrigatorio>
              <input id="imp-bdi" className="ipt" type="number" min="0" max="100" step="0.01" value={bdi} onChange={(e) => setBdi(e.target.value)} />
            </Campo>
            <Campo id="imp-combdi" rotulo="Preços do arquivo">
              <select id="imp-combdi" className="ipt" value={comBdi ? 'com' : 'sem'} onChange={(e) => setComBdi(e.target.value === 'com')}>
                <option value="sem">Sem BDI (custo)</option>
                <option value="com">Já com BDI (preço)</option>
              </select>
            </Campo>
          </div>
          <p className="t-caption">Cabeçalho achado na linha {interpretado.linhaCabecalho} da aba "{aba}".</p>
        </>}
        {erro && <Mensagem msg={{ tom: 'danger', texto: erro }} />}
        {previa && <>
          <div className="duas-colunas">
            <div className="card"><span className="t-caption">Etapas</span><br /><strong className="t-num">{previa.etapas}</strong></div>
            <div className="card"><span className="t-caption">Itens</span><br /><strong className="t-num">{previa.itens}</strong></div>
            <div className="card"><span className="t-caption">Ligados à base</span><br /><strong className="t-num">{previa.encontrados}</strong> <span className="t-caption">de {previa.itens}{previa.proprios ? ` · ${previa.proprios} próprios` : ''}</span></div>
            <div className="card"><span className="t-caption">Total com BDI</span><br /><strong className="t-num">{brl(previa.total)}</strong></div>
          </div>
          {previa.unidadesNovas.length > 0 && <p className="t-caption">Unidades novas que serão cadastradas: {previa.unidadesNovas.join(', ')}.</p>}
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Fonte no arquivo</th><th className="num">Itens</th><th className="num">Na base</th><th className="num">Próprios</th><th className="num">Não encontrados</th></tr></thead>
              <tbody>{previa.porFonte.map((f) => <tr key={f.fonte}><td>{f.fonte}</td><td className="num">{f.itens}</td><td className="num">{f.encontrados}</td><td className="num">{f.proprios}</td><td className="num">{f.itens - f.encontrados - f.proprios}</td></tr>)}</tbody>
            </table>
          </div>
          {previa.naoEncontrados > 0 && <p className="t-caption">Itens "Não encontrada" entram com quantidade e preço do arquivo; a composição (insumos para comprar) é ligada depois, item a item, ou quando a base da fonte for carregada.</p>}
          {previa.avisos.map((a) => <div key={a} className="aviso warn"><Icon nome="alerta" /><div>{a}</div></div>)}
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Item</th><th>Descrição</th><th className="num">Qtd</th><th className="num">Preço</th></tr></thead>
              <tbody>{previa.amostra.slice(0, MOSTRAR).map((l) => l.tipo === 'Item'
                ? <tr key={l.id}><td className="t-num">{l.numero}</td><td>{l.descricao}<br /><span className="t-caption">{[l.fonte, l.codigo].filter(Boolean).join(' ')}</span>{l.situacao === 'Não encontrada' && <> <Chip tom="warn">Não encontrada</Chip></>}</td><td className="num" style={{ whiteSpace: 'nowrap' }}>{qtd(l.quantidade)} {l.unidade}</td><td className="num">{l.preco === null ? '—' : brlUnit(l.preco)}</td></tr>
                : <tr key={l.id}><td className="t-num t-strong">{l.numero}</td><td colSpan={3} className="t-strong">{l.descricao}</td></tr>)}</tbody>
            </table>
          </div>
          {previa.amostra.length > MOSTRAR && <p className="t-caption">… e mais {previa.amostra.length - MOSTRAR} linhas.</p>}
        </>}
      </div>
    </Gaveta>
  )
}

function Arvore({ itens, visao, verValores, busca, setBusca, onAbrir }) {
  const ajustada = visao === 'Ajustada'
  const linhas = itens.map((i) => ({ ...i, quantidade_ajustada: ajustada ? i.quantidade_ajustada : i.quantidade_contratual }))
  const totais = verValores ? totaisPorEtapa(linhas) : new Map()
  const resumo = resumoPlanilha(linhas)
  const termo = busca.trim().toLowerCase()
  const visiveis = termo ? linhas.filter((i) => `${i.numero} ${i.codigo ?? ''} ${i.descricao}`.toLowerCase().includes(termo)) : linhas
  const naoEncontradas = linhas.filter((i) => i.tipo === 'Item' && i.situacao_composicao === 'Não encontrada').length

  return (
    <div className="stack-3">
      {verValores && (
        <div className="grade-cards">
          <Numero rotulo={`Preço total (${visao.toLowerCase()})`} valor={brl(resumo.preco)} nota={`${resumo.itens} itens`} />
          <Numero rotulo="Custo direto" valor={brl(resumo.custo)} />
          <Numero rotulo="Valor com composição" valor={pct(resumo.pctComComposicao)} tom={naoEncontradas ? 'warn' : undefined}
            nota={naoEncontradas ? `${naoEncontradas} ${naoEncontradas === 1 ? 'item sem composição' : 'itens sem composição'}: sem ele a compra não tem saldo` : 'Todos os itens têm composição'} />
        </div>
      )}
      <input className="ipt" type="search" placeholder="Buscar item por número, código ou descrição" aria-label="Buscar item" value={busca} onChange={(e) => setBusca(e.target.value)} style={{ maxWidth: 420 }} />
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Nº</th><th>Código</th><th>Descrição</th><th>Un</th>
              <th className="num">Qtd {visao.toLowerCase()}</th>
              {verValores && <><th className="num">Preço unit.</th><th className="num">Total</th></>}
              <th className="num">Medido</th><th className="num">Saldo</th>
              {verValores && <th>ABC</th>}
              <th>Composição</th>
            </tr>
          </thead>
          <tbody>
            {visiveis.map((i) => i.tipo !== 'Item' ? (
              <tr key={i.id} className={i.nivel === 0 ? 'etapa' : 'etapa-2'}>
                <td>{i.numero}</td><td colSpan={3}>{i.descricao}</td><td />
                {verValores && <><td /><td className="num">{brl(totais.get(i.id) ?? 0)}</td></>}
                <td /><td />{verValores && <td />}<td />
              </tr>
            ) : (
              <tr key={i.id} className="clicavel" onClick={() => onAbrir(i)}>
                <td className={`recuo-${Math.min(i.nivel, 2)}`}>{i.numero}</td>
                <td className="t-num">{i.codigo ?? '—'}{i.origem === 'Aditivo' && <> <Chip tom="info">Aditivo</Chip></>}</td>
                <td>{i.descricao}</td>
                <td>{i.unidade}</td>
                <td className="num">{qtd(i.quantidade_ajustada)}{ajustada && i.quantidade_ajustada !== i.quantidade_contratual && <span className="t-caption"> (contr. {qtd(i.quantidade_contratual)})</span>}</td>
                {verValores && <><td className="num">{brlUnit(i.preco_unitario)}</td><td className="num">{brl(i.quantidade_ajustada * (i.preco_unitario ?? 0))}</td></>}
                <td className="num">{qtd(i.medido)}</td>
                <td className={`num ${i.saldo < 0 ? 't-danger t-strong' : ''}`}>{qtd(i.saldo)}</td>
                {verValores && <td>{i.classe_abc ?? '—'}</td>}
                <td><Chip tom={TOM_COMPOSICAO[i.situacao_composicao]}>{i.situacao_composicao === 'Encontrada na base' ? 'Base' : i.situacao_composicao}</Chip></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function CurvaABC({ itens, obraId }) {
  const { ctx } = useSessao()
  const [de, setDe] = useState('servicos')
  const insumos = useDados(() => listarInsumosOrcadosDaObra(ctx, obraId), [obraId])
  const linhas = de === 'servicos'
    ? curvaABC(itens.filter((i) => i.tipo === 'Item'), (i) => i.quantidade_ajustada * i.preco_unitario).map((l) => ({ ...l, rotulo: `${l.numero} ${l.descricao}` }))
    : curvaABC(insumos.data ?? [], (i) => i.valor).map((l) => ({ ...l, rotulo: `${l.descricao} (${l.tipo})` }))
  return (
    <div className="stack-3">
      <Alternador rotulo="Curva ABC de" opcoes={[{ id: 'servicos', rotulo: 'Serviços' }, { id: 'insumos', rotulo: 'Insumos orçados' }]} valor={de} onTrocar={setDe} />
      <p className="t-caption">A = itens que somam até 80% do valor · B = até 95% · C = o resto. Comece a negociar pelos itens A.</p>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Classe</th><th>{de === 'servicos' ? 'Serviço' : 'Insumo'}</th><th className="num">Valor</th><th className="num">% do total</th><th className="num">% acumulado</th></tr></thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.id}><td><Chip tom={l.classe === 'A' ? 'danger' : l.classe === 'B' ? 'warn' : 'neutro'}>{l.classe}</Chip></td><td>{l.rotulo}</td>
                <td className="num">{brl(l.valor)}</td><td className="num">{pct(l.pct)}</td><td className="num">{pct(l.pctAcumulado)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function GavetaServico({ itemId, onFechar, obra, goto, onMudou, podeEditar, verValores }) {
  const { ctx } = useSessao()
  const dados = useDados(() => (itemId ? obterServicoDoItem(ctx, itemId) : Promise.resolve({ data: null, erro: null })), [itemId])
  const [busca, setBusca] = useState('')
  const [achados, setAchados] = useState(null)
  const [msg, setMsg] = useState(null)
  const d = dados.data

  async function procurar(e) {
    e.preventDefault()
    const { data } = await buscarServicos(ctx, { busca })
    setAchados(data ?? [])
  }
  async function vincular(opcoes) {
    const { erro } = await vincularComposicao(ctx, itemId, opcoes)
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    setMsg({ tom: 'success', texto: opcoes.propria ? 'Item marcado como composição própria.' : 'Composição vinculada. A compra deste item já tem saldo.' })
    setAchados(null); setBusca('')
    dados.recarregar(); onMudou()
  }

  return (
    <Gaveta aberta={!!itemId} titulo={d ? `${d.item.numero} — ${d.item.descricao}` : 'Item'} onFechar={() => { setMsg(null); setAchados(null); onFechar() }}
      rodape={d && <>
        <Botao className="btn btn-secondary" onClick={onFechar}>Fechar</Botao>
        {perfilPode(ctx.profile.role, 'solicitarCompra') && d.composicao.length > 0 &&
          <Botao className="btn btn-primary" onClick={() => goto('nova-solicitacao', { obraId: obra.id, itemId })}><Icon nome="compras" />Solicitar compra deste item</Botao>}
      </>}>
      <Conteudo dados={dados} linhas={4}>
        {(d) => (
          <div className="stack-3">
            <Mensagem msg={msg} onFechar={() => setMsg(null)} />
            <div className="row-flex t-caption">
              <span>Unidade <strong>{d.item.unidade}</strong></span>
              <span>Ajustada <strong className="t-num">{qtd(d.item.quantidade_ajustada)}</strong></span>
              {verValores && <span>Preço <strong className="t-num">{brlUnit(d.item.preco_unitario)}</strong></span>}
              <span>Fonte <strong>{d.item.fonte ?? '—'}</strong></span>
            </div>

            {d.item.situacao_composicao === 'Não encontrada' ? (
              <div className="stack-2">
                <div className="aviso warn"><Icon nome="alerta" /><div>O código <strong>{d.item.codigo}</strong> não foi achado na base. Sem composição, a compra deste item não tem saldo para conferir.</div></div>
                {podeEditar && (
                  <>
                    <form className="row-flex" onSubmit={procurar}>
                      <input className="ipt" style={{ flex: 1 }} placeholder="Buscar na base por código (novo ou antigo) ou descrição" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar serviço na base" />
                      <Botao className="btn btn-secondary">Buscar</Botao>
                    </form>
                    {achados && (achados.length === 0 ? <p className="t-caption">Nada encontrado.</p> : (
                      <div className="stack-1">
                        {achados.slice(0, 8).map((s) => (
                          <button key={s.id} className="btn btn-secondary" style={{ justifyContent: 'space-between', height: 'auto', padding: 10, textAlign: 'left' }} onClick={() => vincular({ servicoId: s.id })}>
                            <span><strong className="t-num">{s.codigo}</strong> {s.descricao}<br /><span className="t-caption">{s.base} · {s.unidade}</span></span>
                            <span>Usar</span>
                          </button>
                        ))}
                      </div>
                    ))}
                    <Botao className="btn btn-ghost btn-sm" onClick={() => vincular({ propria: true })}>Não está na base: marcar como composição própria</Botao>
                  </>
                )}
              </div>
            ) : (
              <>
                <h3>Composição</h3>
                {d.composicao.length === 0 ? <p className="t-caption">Composição própria ainda sem insumos lançados.</p> : (
                  <div className="tbl-wrap">
                    <table className="tbl">
                      <thead><tr><th>Insumo</th><th className="num">Coef.</th><th className="num">Orçado</th><th className="num">Pedido</th><th className="num">Comprado</th><th className="num">Saldo</th></tr></thead>
                      <tbody>
                        {d.composicao.map((c) => {
                          const saldo = c.quantidade_orcada - c.pedido
                          return (
                            <tr key={c.id}>
                              <td>{c.descricao}<br /><span className="t-caption">{c.tipo} · {c.unidade}{verValores && c.preco_unitario_orcado ? ` · ${brlUnit(c.preco_unitario_orcado)}` : ''}</span></td>
                              <td className="num">{qtd(c.coeficiente)}</td><td className="num">{qtd(c.quantidade_orcada)}</td>
                              <td className="num">{qtd(c.pedido)}</td><td className="num">{qtd(c.comprado)}</td>
                              <td className={`num ${saldo < 0 ? 't-danger t-strong' : ''}`}>{qtd(saldo)}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {d.contratado > 0 && <p className="t-caption">Contratado com empreiteiro: <strong className="t-num">{qtd(d.contratado)} {d.item.unidade}</strong></p>}
              </>
            )}

            {d.servico && (
              <div className="card card-tint stack-1">
                <h3>Critério de medição</h3>
                <p><strong>Como mede:</strong> {d.servico.criterio_como_mede}</p>
                <p><strong>O que remunera:</strong> {d.servico.criterio_o_que_remunera}</p>
                {d.servico.normas && <p className="t-caption">Normas: {d.servico.normas}{d.servico.detalhe_tecnico_ref ? ` · ${d.servico.detalhe_tecnico_ref}` : ''}</p>}
              </div>
            )}
          </div>
        )}
      </Conteudo>
    </Gaveta>
  )
}
