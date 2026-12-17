// Obra › Fotos (E4): galeria filtrável por item e por boletim. Toda foto é amarrada a um item.
import { useState } from 'react'
import { perfilPode } from '../lib/perfis'
import { useSessao } from '../lib/SessaoContext'
import { listarFotos, opcoesDeCampo, adicionarFoto } from '../lib/dados'
import { data } from '../lib/formato'
import { Vazio, Icon, Conteudo, useDados, Mensagem, Campo, Gaveta } from '../components'

export default function AbaFotos({ obra }) {
  const { ctx, profile } = useSessao()
  const [item, setItem] = useState('')
  const [aberta, setAberta] = useState(null)
  const [nova, setNova] = useState({ planilha_item_id: '', legenda: '', local: '' })
  const [msg, setMsg] = useState(null)
  const fotos = useDados(() => listarFotos(ctx, obra.id, { planilhaItemId: item || undefined }), [obra.id, item])
  const opcoes = useDados(() => opcoesDeCampo(ctx, obra.id), [obra.id])
  const podeEnviar = perfilPode(profile.role, 'registrarCampo')

  async function enviar(e) {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return
    const { erro } = await adicionarFoto(ctx, obra.id, { arquivo, ...nova })
    e.target.value = ''
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    setMsg({ tom: 'success', texto: 'Foto adicionada.' }); setNova({ planilha_item_id: '', legenda: '', local: '' }); fotos.recarregar()
  }

  return (
    <div className="stack-3">
      <div className="row-between">
        <Campo id="filtro-item" rotulo="Item">
          <select id="filtro-item" className="ipt" value={item} onChange={(e) => setItem(e.target.value)}>
            <option value="">Todos os itens</option>
            {(opcoes.data?.itens ?? []).map((i) => <option key={i.id} value={i.id}>{i.numero} {i.descricao}</option>)}
          </select>
        </Campo>
      </div>
      {podeEnviar && (
        <section className="card grade-form">
          <Campo id="nf-item" rotulo="Item da foto" obrigatorio><select id="nf-item" className="ipt" value={nova.planilha_item_id} onChange={(e) => setNova({ ...nova, planilha_item_id: e.target.value })}><option value="">Selecione…</option>{(opcoes.data?.itens ?? []).map((i) => <option key={i.id} value={i.id}>{i.numero} {i.descricao}</option>)}</select></Campo>
          <Campo id="nf-leg" rotulo="Legenda"><input id="nf-leg" className="ipt" value={nova.legenda} onChange={(e) => setNova({ ...nova, legenda: e.target.value })} /></Campo>
          <Campo id="nf-arq" rotulo="Tirar ou escolher foto" ajuda={nova.planilha_item_id ? undefined : 'Escolha o item primeiro.'}><input id="nf-arq" className="ipt" type="file" accept="image/*" capture="environment" disabled={!nova.planilha_item_id} onChange={enviar} style={{ paddingTop: 10 }} /></Campo>
        </section>
      )}
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={fotos} vazio={<Vazio icone="camera" texto="Nenhuma foto ainda." />}>
        {(lista) => (
          <div className="galeria">
            {lista.map((f) => (
              <button key={f.id} className="foto" style={{ padding: 0, cursor: 'pointer', font: 'inherit', textAlign: 'left' }} onClick={() => setAberta(f)}>
                <div className="img">{f.path ? <img src={f.path} alt={f.legenda ?? ''} /> : <Icon nome="camera" tamanho={28} />}</div>
                <div className="txt">
                  <strong>{f.item?.numero} {f.legenda || f.item?.descricao}</strong>
                  <span className="t-caption">{data(f.data_foto)}{f.medicao_numero ? ` · boletim ${f.medicao_numero}` : ''}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </Conteudo>
      <Gaveta aberta={!!aberta} titulo="Foto" onFechar={() => setAberta(null)}>
        {aberta && (
          <div className="stack-2">
            <div className="foto"><div className="img">{aberta.path ? <img src={aberta.path} alt={aberta.legenda ?? ''} /> : <Icon nome="camera" tamanho={40} />}</div></div>
            <p><strong>{aberta.legenda || 'Sem legenda'}</strong></p>
            <p className="t-caption">Item {aberta.item?.numero} {aberta.item?.descricao}</p>
            <p className="t-caption">{data(aberta.data_foto)} · {aberta.local ?? 'local não informado'} · por {aberta.autor}</p>
            {aberta.medicao_numero && <p className="t-caption">Usada no boletim nº {aberta.medicao_numero}</p>}
            {!aberta.path && <p className="t-caption">(Foto de exemplo: a imagem de verdade vem do Storage na Etapa 7.)</p>}
          </div>
        )}
      </Gaveta>
    </div>
  )
}
