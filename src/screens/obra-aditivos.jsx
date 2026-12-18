// Obra › Aditivos (E1). O item original nunca muda: o aditivo assinado muda a quantidade ajustada.
import { useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { listarAditivos, salvarAditivo, assinarAditivo, cancelarAditivo, listarPlanilha, listarUnidades } from '../lib/dados'
import { podeVerValores , perfilPode} from '../lib/perfis'
import { TIPOS_ADITIVO } from '../lib/planilha'
import { brl, brlUnit, qtd, data } from '../lib/formato'
import { Vazio, Gaveta, Icon, Campo, Chip, Conteudo, useDados, Confirmar, Mensagem, Botao } from '../components'
import { SelectCadastro } from '../components/novo-cadastro'

const TOM = { Assinado: 'success', 'Em elaboração': 'warn', Cancelado: 'danger' }
const LINHA_VAZIA = { tipo: 'Extensão', planilha_item_id: '', quantidade: '', novo: { descricao: '', unidade_id: 'un-un', preco_unitario: '', pai_id: '' } }

export default function AbaAditivos({ obra, onMudou }) {
  const { profile, ctx } = useSessao()
  const dados = useDados(() => listarAditivos(ctx, obra.id), [obra.id])
  const [novo, setNovo] = useState(false)
  const [confirmar, setConfirmar] = useState(null)
  const [msg, setMsg] = useState(null)
  const verValores = podeVerValores(profile.role)
  const podeEditar = perfilPode(profile.role, 'editarObra')

  async function executar() {
    const { acao, ad } = confirmar
    setConfirmar(null)
    const { erro } = acao === 'assinar' ? await assinarAditivo(ctx, ad.id) : await cancelarAditivo(ctx, ad.id)
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    setMsg({ tom: 'success', texto: acao === 'assinar' ? `Aditivo nº ${ad.numero} assinado. A planilha ajustada e o saldo de compra já foram recalculados.` : `Aditivo nº ${ad.numero} cancelado.` })
    dados.recarregar(); onMudou?.()
  }

  return (
    <div className="stack-3">
      <div className="row-between">
        <p className="t-caption">Cada aditivo assinado gera uma versão da planilha. A quantidade contratual fica guardada para sempre.</p>
        {podeEditar && <Botao className="btn btn-primary" onClick={() => setNovo(true)}><Icon nome="mais" />Novo aditivo</Botao>}
      </div>
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={dados} vazio={<Vazio icone="arquivo" texto="Nenhum aditivo nesta obra." />}>
        {(lista) => lista.map((a) => (
          <section key={a.id} className="card stack-2">
            <div className="row-between">
              <div>
                <h3>Aditivo nº {a.numero} {a.objeto && <span className="t-caption">— {a.objeto}</span>}</h3>
                <p className="t-caption">
                  {a.data_assinatura ? `Assinado em ${data(a.data_assinatura)}` : `Criado em ${data(a.created_at)}`}
                  {a.prazo_dias_acrescido ? ` · +${a.prazo_dias_acrescido} dias de prazo` : ''}
                  {verValores && <> · Valor <strong className="t-num">{brl(a.valor)}</strong></>}
                </p>
              </div>
              <div className="row-flex">
                <Chip tom={TOM[a.situacao]}>{a.situacao}</Chip>
                {a.situacao === 'Em elaboração' && perfilPode(profile.role, 'assinarAditivo') && <Botao className="btn btn-primary btn-sm" onClick={() => setConfirmar({ acao: 'assinar', ad: a })}>Marcar como assinado</Botao>}
                {a.situacao === 'Em elaboração' && podeEditar && <Botao className="btn btn-ghost btn-sm" onClick={() => setConfirmar({ acao: 'cancelar', ad: a })}>Cancelar</Botao>}
              </div>
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Tipo</th><th>Item</th><th>Un</th><th className="num">Quantidade</th>{verValores && <><th className="num">Preço unit.</th><th className="num">Valor</th></>}</tr></thead>
                <tbody>{a.itens.map((i) => (
                  <tr key={i.id}><td><Chip tom={i.tipo === 'Redução' || i.tipo === 'Supressão' ? 'danger' : 'info'}>{i.tipo}</Chip></td><td>{i.numero} {i.descricao}</td><td>{i.unidade}</td>
                    <td className="num">{qtd(i.quantidade)}</td>{verValores && <><td className="num">{brlUnit(i.preco_unitario)}</td><td className={`num ${i.valor < 0 ? 't-danger' : ''}`}>{brl(i.valor)}</td></>}</tr>
                ))}</tbody>
              </table>
            </div>
          </section>
        ))}
      </Conteudo>

      {novo && <NovoAditivo obra={obra} onFechar={() => setNovo(false)} onSalvo={(n) => { setNovo(false); setMsg({ tom: 'success', texto: `Aditivo nº ${n} criado em elaboração. Ele só muda a planilha quando for marcado como assinado.` }); dados.recarregar() }} />}

      <Confirmar aberto={!!confirmar} titulo={confirmar?.acao === 'assinar' ? 'Marcar aditivo como assinado?' : 'Cancelar aditivo?'}
        texto={confirmar?.acao === 'assinar' ? 'A quantidade ajustada dos itens muda, o saldo de compra é recalculado e uma versão da planilha é guardada. Isso não se desfaz.' : 'O aditivo deixa de valer. Os itens novos que ele criou continuam com quantidade zero.'}
        rotuloOk={confirmar?.acao === 'assinar' ? 'Marcar como assinado' : 'Cancelar aditivo'} perigoso={confirmar?.acao === 'cancelar'}
        onOk={executar} onCancelar={() => setConfirmar(null)} />
    </div>
  )
}

function NovoAditivo({ obra, onFechar, onSalvo }) {
  const { ctx } = useSessao()
  const planilha = useDados(() => listarPlanilha(ctx, obra.id), [obra.id])
  const unidades = useDados(() => listarUnidades(), [])
  const [objeto, setObjeto] = useState('')
  const [prazo, setPrazo] = useState('')
  const [linhas, setLinhas] = useState([{ ...LINHA_VAZIA }])
  const [erro, setErro] = useState(null)
  const itens = (planilha.data ?? []).filter((i) => i.tipo === 'Item')
  const etapas = (planilha.data ?? []).filter((i) => i.tipo !== 'Item')
  const mudar = (k, campo, v) => setLinhas(linhas.map((l, i) => (i === k ? { ...l, [campo]: v } : l)))
  const mudarNovo = (k, campo, v) => setLinhas(linhas.map((l, i) => (i === k ? { ...l, novo: { ...l.novo, [campo]: v } } : l)))

  async function salvar() {
    const { data, erro } = await salvarAditivo(ctx, obra.id, { objeto, prazo_dias_acrescido: prazo, itens: linhas })
    if (erro) return setErro(erro)
    onSalvo(data.numero)
  }

  return (
    <Gaveta aberta titulo="Novo aditivo" onFechar={onFechar}
      rodape={<><Botao className="btn btn-secondary" onClick={onFechar}>Cancelar</Botao><Botao className="btn btn-primary" onClick={salvar}>Salvar em elaboração</Botao></>}>
      <div className="stack-3">
        {erro && <Mensagem msg={{ tom: 'danger', texto: erro }} />}
        <Campo id="ad-objeto" rotulo="Objeto"><input id="ad-objeto" className="ipt" value={objeto} onChange={(e) => setObjeto(e.target.value)} /></Campo>
        <Campo id="ad-prazo" rotulo="Dias de prazo acrescidos"><input id="ad-prazo" className="ipt" type="number" min="0" value={prazo} onChange={(e) => setPrazo(e.target.value)} /></Campo>
        {linhas.map((l, k) => (
          <div key={k} className="card stack-2">
            <div className="row-between"><strong>Linha {k + 1}</strong>{linhas.length > 1 && <Botao className="btn btn-ghost btn-sm" onClick={() => setLinhas(linhas.filter((_, i) => i !== k))}>Remover</Botao>}</div>
            <Campo id={`ad-tipo-${k}`} rotulo="Tipo">
              <select id={`ad-tipo-${k}`} className="ipt" value={l.tipo} onChange={(e) => mudar(k, 'tipo', e.target.value)}>{TIPOS_ADITIVO.map((t) => <option key={t}>{t}</option>)}</select>
            </Campo>
            {l.tipo === 'Adição' ? (
              <>
                <Campo id={`ad-pai-${k}`} rotulo="Etapa onde entra"><select id={`ad-pai-${k}`} className="ipt" value={l.novo.pai_id} onChange={(e) => mudarNovo(k, 'pai_id', e.target.value)}><option value="">Selecione…</option>{etapas.map((e) => <option key={e.id} value={e.id}>{e.numero} {e.descricao}</option>)}</select></Campo>
                <Campo id={`ad-desc-${k}`} rotulo="Descrição do item novo" obrigatorio><input id={`ad-desc-${k}`} className="ipt" value={l.novo.descricao} onChange={(e) => mudarNovo(k, 'descricao', e.target.value)} /></Campo>
                <div className="row-flex">
                  <Campo id={`ad-un-${k}`} rotulo="Unidade"><SelectCadastro tipo="unidade" onCriado={unidades.recarregar} id={`ad-un-${k}`} className="ipt" value={l.novo.unidade_id} onChange={(e) => mudarNovo(k, 'unidade_id', e.target.value)}>{(unidades.data ?? []).map((u) => <option key={u.id} value={u.id}>{u.sigla}</option>)}</SelectCadastro></Campo>
                  <Campo id={`ad-preco-${k}`} rotulo="Preço unitário"><input id={`ad-preco-${k}`} className="ipt" type="number" step="0.01" value={l.novo.preco_unitario} onChange={(e) => mudarNovo(k, 'preco_unitario', e.target.value)} /></Campo>
                </div>
              </>
            ) : (
              <Campo id={`ad-item-${k}`} rotulo="Item da planilha" obrigatorio>
                <select id={`ad-item-${k}`} className="ipt" value={l.planilha_item_id} onChange={(e) => mudar(k, 'planilha_item_id', e.target.value)}>
                  <option value="">Selecione…</option>
                  {itens.map((i) => <option key={i.id} value={i.id}>{i.numero} {i.descricao} ({qtd(i.quantidade_ajustada)} {i.unidade})</option>)}
                </select>
              </Campo>
            )}
            {l.tipo !== 'Supressão' && <Campo id={`ad-q-${k}`} rotulo="Quantidade" obrigatorio><input id={`ad-q-${k}`} className="ipt" type="number" step="any" min="0" value={l.quantidade} onChange={(e) => mudar(k, 'quantidade', e.target.value)} /></Campo>}
          </div>
        ))}
        <Botao className="btn btn-secondary" onClick={() => setLinhas([...linhas, { ...LINHA_VAZIA }])}><Icon nome="mais" />Adicionar linha</Botao>
      </div>
    </Gaveta>
  )
}
