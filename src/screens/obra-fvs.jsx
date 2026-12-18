// Obra › FVS (E4): ficha de verificação de serviço a partir de um modelo.
import { useState } from 'react'
import { perfilPode } from '../lib/perfis'
import { useSessao } from '../lib/SessaoContext'
import { listarFVS, salvarFVS, listarModelosFVS, opcoesDeCampo } from '../lib/dados'
import { RESULTADOS_FVS, SITUACOES_FVS, resultadoSugeridoFVS } from '../lib/medicoes'
import { data, hojeISO } from '../lib/formato'
import { Vazio, Icon, Conteudo, useDados, Mensagem, Campo, Gaveta, Chip, Botao } from '../components'
import { SelectCadastro } from '../components/novo-cadastro'

const TOM = { Aprovada: 'success', 'Aprovada com ressalva': 'warn', Reprovada: 'danger' }
const TOM_R = { Conforme: 'success', 'Não conforme': 'danger', 'Não se aplica': 'neutro' }

export default function AbaFVS({ obra }) {
  const { ctx, profile } = useSessao()
  const lista = useDados(() => listarFVS(ctx, obra.id), [obra.id])
  const [nova, setNova] = useState(false)
  const [msg, setMsg] = useState(null)
  const podeCriar = perfilPode(profile.role, 'registrarCampo')
  return (
    <div className="stack-3">
      <div className="row-between">
        <p className="t-caption">Inspeção do serviço antes de medir. A FVS reprovada segura a medição do item.</p>
        {podeCriar && <Botao className="btn btn-primary" onClick={() => setNova(true)}><Icon nome="mais" />Nova FVS</Botao>}
      </div>
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={lista} vazio={<Vazio icone="prancheta" texto="Nenhuma FVS nesta obra." />}>
        {(fvs) => fvs.map((f) => (
          <details key={f.id} className="card">
            <summary className="row-between" style={{ cursor: 'pointer' }}>
              <span><strong>{f.item?.numero} {f.item?.descricao}</strong><br /><span className="t-caption">{f.modelo} · {f.local} · {data(f.data)} · {f.inspetor}</span></span>
              <Chip tom={TOM[f.situacao]}>{f.situacao}</Chip>
            </summary>
            <ul className="stack-1" style={{ listStyle: 'none', padding: 0, marginTop: 'var(--s3)' }}>
              {f.respostas.map((r) => (
                <li key={r.id} className="row-between"><span>{r.descricao}{r.observacao && <><br /><span className="t-caption">{r.observacao}</span></>}</span><Chip tom={TOM_R[r.resultado]}>{r.resultado}</Chip></li>
              ))}
            </ul>
          </details>
        ))}
      </Conteudo>
      {nova && <NovaFVS obra={obra} onFechar={() => setNova(false)} onSalvo={() => { setNova(false); setMsg({ tom: 'success', texto: 'FVS registrada.' }); lista.recarregar() }} />}
    </div>
  )
}

function NovaFVS({ obra, onFechar, onSalvo }) {
  const { ctx } = useSessao()
  const modelos = useDados(() => listarModelosFVS(), [])
  const opcoes = useDados(() => opcoesDeCampo(ctx, obra.id), [obra.id])
  const [form, setForm] = useState({ planilha_item_id: '', modelo_id: '', local: '', data: hojeISO(), situacao: '' })
  const [resp, setResp] = useState({})
  const [erro, setErro] = useState(null)
  const modelo = (modelos.data ?? []).find((m) => m.id === form.modelo_id)
  const sugerido = modelo && modelo.itens.every((i) => resp[i.id]) ? resultadoSugeridoFVS(modelo.itens.map((i) => resp[i.id])) : null

  async function salvar() {
    const { erro } = await salvarFVS(ctx, obra.id, { ...form, situacao: form.situacao || sugerido, respostas: resp })
    if (erro) return setErro(erro)
    onSalvo()
  }
  return (
    <Gaveta aberta titulo="Nova FVS" onFechar={onFechar}
      rodape={<><Botao className="btn btn-secondary" onClick={onFechar}>Cancelar</Botao><Botao className="btn btn-primary" onClick={salvar}>Salvar FVS</Botao></>}>
      <div className="stack-3">
        {erro && <Mensagem msg={{ tom: 'danger', texto: erro }} />}
        <Campo id="fvs-item" rotulo="Item" obrigatorio><select id="fvs-item" className="ipt" value={form.planilha_item_id} onChange={(e) => setForm({ ...form, planilha_item_id: e.target.value })}><option value="">Selecione…</option>{(opcoes.data?.itens ?? []).map((i) => <option key={i.id} value={i.id}>{i.numero} {i.descricao}</option>)}</select></Campo>
        <Campo id="fvs-modelo" rotulo="Modelo" obrigatorio><SelectCadastro tipo="fvs" onCriado={modelos.recarregar} id="fvs-modelo" className="ipt" value={form.modelo_id} onChange={(e) => { setForm({ ...form, modelo_id: e.target.value }); setResp({}) }}><option value="">Selecione…</option>{(modelos.data ?? []).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</SelectCadastro></Campo>
        <Campo id="fvs-local" rotulo="Local"><input id="fvs-local" className="ipt" value={form.local} onChange={(e) => setForm({ ...form, local: e.target.value })} /></Campo>
        {modelo?.itens.map((i) => (
          <fieldset key={i.id} className="card card-tint stack-1" style={{ border: '1px solid var(--border)' }}>
            <legend className="t-strong">{i.ordem}. {i.descricao}</legend>
            <p className="t-caption">{i.criterio_aceitacao}</p>
            <div className="row-flex">
              {RESULTADOS_FVS.map((r) => (
                <label key={r} className="row-flex" style={{ gap: 6, minHeight: 44 }}>
                  <input type="radio" name={`r-${i.id}`} checked={resp[i.id]?.resultado === r} onChange={() => setResp({ ...resp, [i.id]: { ...resp[i.id], resultado: r } })} />{r}
                </label>
              ))}
            </div>
            {resp[i.id]?.resultado === 'Não conforme' && <input className="ipt" placeholder="O que está errado?" aria-label="Observação" value={resp[i.id]?.observacao ?? ''} onChange={(e) => setResp({ ...resp, [i.id]: { ...resp[i.id], observacao: e.target.value } })} />}
          </fieldset>
        ))}
        {modelo && (
          <Campo id="fvs-sit" rotulo="Resultado final" ajuda={sugerido ? `Sugerido pelas respostas: ${sugerido}` : 'Responda todas as verificações.'}>
            <select id="fvs-sit" className="ipt" value={form.situacao || sugerido || ''} onChange={(e) => setForm({ ...form, situacao: e.target.value })}><option value="">—</option>{SITUACOES_FVS.map((s) => <option key={s}>{s}</option>)}</select>
          </Campo>
        )}
      </div>
    </Gaveta>
  )
}
