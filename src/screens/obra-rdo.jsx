// Obra › RDO (E4): diário de obra. Calendário do mês + o dia em blocos.
// No celular, um bloco por vez (Clima → Efetivo → Serviços → Ocorrências → Fotos).
import { useState } from 'react'
import { perfilPode } from '../lib/perfis'
import { useSessao } from '../lib/SessaoContext'
import { listarRDOsDoMes, obterRDO, salvarRDO, opcoesDeCampo, efetivoAnterior, adicionarFoto } from '../lib/dados'
import { CLIMAS, VINCULOS, resumoEfetivo, podeEditarRDO } from '../lib/medicoes'
import { hojeISO, data, qtd } from '../lib/formato'
import { Conteudo, useDados, Mensagem, Icon, Chip, Campo, Botao } from '../components'
import { SelectCadastro } from '../components/novo-cadastro'
import { serveComoFuncao } from '../lib/cadastros'

const TOM = { Rascunho: 'warn', Preenchido: 'info', Fechado: 'success' }
const BLOCOS = ['Clima', 'Efetivo', 'Serviços', 'Ocorrências', 'Fotos']
const SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

function diasDoMes(mes) {
  const [a, m] = mes.split('-').map(Number)
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate()
  const primeiro = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7
  return { total, primeiro, dia: (d) => `${mes.slice(0, 7)}-${String(d).padStart(2, '0')}` }
}
function mesAo(mes, delta) {
  let [a, m] = mes.split('-').map(Number)
  m += delta
  if (m < 1) { m = 12; a-- } if (m > 12) { m = 1; a++ }
  return `${a}-${String(m).padStart(2, '0')}-01`
}

export default function AbaRDO({ obra }) {
  const { ctx } = useSessao()
  const hoje = hojeISO()
  const [mes, setMes] = useState(`${hoje.slice(0, 7)}-01`)
  const [dia, setDia] = useState(hoje)
  const doMes = useDados(() => listarRDOsDoMes(ctx, obra.id, mes), [obra.id, mes])
  const { total, primeiro, dia: diaISO } = diasDoMes(mes)
  const porDia = new Map((doMes.data ?? []).map((r) => [r.data, r.situacao]))
  const nomeMes0 = new Date(`${mes}T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  const nomeMes = nomeMes0.charAt(0).toUpperCase() + nomeMes0.slice(1)

  return (
    <div className="stack-3">
      <section className="card stack-2" style={{ maxWidth: 520 }}>
        <div className="row-between">
          <button className="btn btn-ghost btn-icon" onClick={() => setMes(mesAo(mes, -1))} aria-label="Mês anterior"><Icon nome="esquerda" /></button>
          <strong>{nomeMes}</strong>
          <button className="btn btn-ghost btn-icon" onClick={() => setMes(mesAo(mes, 1))} aria-label="Próximo mês" disabled={mes.slice(0, 7) >= hoje.slice(0, 7)}><Icon nome="direita" /></button>
        </div>
        <div className="calendario">
          {SEMANA.map((s) => <span key={s} className="dia-semana">{s}</span>)}
          {Array.from({ length: primeiro }, (_, i) => <span key={`v${i}`} />)}
          {Array.from({ length: total }, (_, i) => {
            const d = diaISO(i + 1)
            const sit = porDia.get(d)
            return (
              <button key={d} aria-pressed={d === dia} className={d === hoje ? 'hoje' : ''} disabled={d > hoje} onClick={() => setDia(d)}
                aria-label={`${data(d)}${sit ? `, RDO ${sit.toLowerCase()}` : ', sem RDO'}`}>
                {i + 1}
                {sit ? <span className={`dot ${sit === 'Fechado' ? 'verde' : sit === 'Preenchido' ? 'azul' : 'amarelo'}`} /> : <span style={{ height: 8 }} />}
              </button>
            )
          })}
        </div>
        <p className="legenda"><span><span className="dot verde" />Fechado</span><span><span className="dot azul" />Preenchido</span><span><span className="dot amarelo" />Rascunho</span></p>
      </section>
      <Dia key={dia} obra={obra} dia={dia} onSalvo={doMes.recarregar} />
    </div>
  )
}

function Dia({ obra, dia, onSalvo }) {
  const { ctx, profile } = useSessao()
  const rdo = useDados(() => obterRDO(ctx, obra.id, dia), [obra.id, dia])
  const opcoes = useDados(() => opcoesDeCampo(ctx, obra.id), [obra.id])
  return (
    <Conteudo dados={rdo} linhas={4}>
      {(r) => opcoes.data && <Formulario obra={obra} dia={dia} rdo={r} opcoes={opcoes.data} onNovaFuncao={opcoes.recarregar} role={profile.role} onSalvo={() => { rdo.recarregar(); onSalvo() }} />}
    </Conteudo>
  )
}

function Formulario({ obra, dia, rdo, opcoes, onNovaFuncao, role, onSalvo }) {
  const { ctx } = useSessao()
  const editavel = podeEditarRDO(rdo, role)
  const [form, setForm] = useState(() => ({
    data: dia, clima_manha: rdo?.clima_manha ?? '', clima_tarde: rdo?.clima_tarde ?? '', ocorrencias: rdo?.ocorrencias ?? '',
    efetivo: rdo?.efetivo ?? [], apontamentos: rdo?.apontamentos ?? [],
  }))
  const [bloco, setBloco] = useState(0)
  const [msg, setMsg] = useState(null)
  const [foto, setFoto] = useState({ planilha_item_id: '', legenda: '' })
  const set = (k, v) => setForm({ ...form, [k]: v })
  const mudarLinha = (lista, k, campo, v) => set(lista, form[lista].map((l, i) => (i === k ? { ...l, [campo]: v } : l)))
  const resumo = resumoEfetivo(form.efetivo)

  async function salvar(situacao) {
    const { erro } = await salvarRDO(ctx, obra.id, { ...form, situacao })
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    setMsg({ tom: 'success', texto: situacao === 'Fechado' ? 'RDO fechado.' : situacao === 'Preenchido' ? 'RDO marcado como preenchido.' : 'Rascunho salvo.' })
    onSalvo()
  }
  async function copiarOntem() {
    const { data: ef, erro } = await efetivoAnterior(ctx, obra.id, dia)
    if (erro) return setMsg({ tom: 'warn', texto: erro })
    set('efetivo', ef)
  }
  async function enviarFoto(e) {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return
    const { erro } = await adicionarFoto(ctx, obra.id, { arquivo, planilha_item_id: foto.planilha_item_id, legenda: foto.legenda, rdo_id: rdo?.id })
    e.target.value = ''
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    setMsg({ tom: 'success', texto: 'Foto adicionada.' }); setFoto({ planilha_item_id: '', legenda: '' }); onSalvo()
  }

  const blocos = [
    <div key="clima" className="grade-form">
      {['clima_manha', 'clima_tarde'].map((k) => (
        <Campo key={k} id={k} rotulo={k === 'clima_manha' ? 'Clima de manhã' : 'Clima à tarde'}>
          <select id={k} className="ipt" value={form[k]} disabled={!editavel} onChange={(e) => set(k, e.target.value)}><option value="">—</option>{CLIMAS.map((c) => <option key={c}>{c}</option>)}</select>
        </Campo>
      ))}
    </div>,
    <div key="efetivo" className="stack-2">
      <div className="row-between">
        <span className="t-caption">{resumo.pessoas} pessoas · {qtd(resumo.horas)} h</span>
        {editavel && <Botao className="btn btn-secondary btn-sm" onClick={copiarOntem}>Copiar efetivo de ontem</Botao>}
      </div>
      {form.efetivo.map((e, k) => (
        <div key={k} className="card card-tint grade-form">
          <Campo id={`ef-f-${k}`} rotulo="Função"><SelectCadastro tipo="insumo" inicial={{ tipo: 'Mão de obra' }} validar={serveComoFuncao} onCriado={onNovaFuncao} id={`ef-f-${k}`} className="ipt" disabled={!editavel} value={e.insumo_id} onChange={(ev) => mudarLinha('efetivo', k, 'insumo_id', ev.target.value)}><option value="">Selecione…</option>{opcoes.funcoes.map((f) => <option key={f.id} value={f.id}>{f.descricao}</option>)}</SelectCadastro></Campo>
          <Campo id={`ef-v-${k}`} rotulo="Vínculo"><select id={`ef-v-${k}`} className="ipt" disabled={!editavel} value={e.vinculo} onChange={(ev) => mudarLinha('efetivo', k, 'vinculo', ev.target.value)}>{VINCULOS.map((v) => <option key={v}>{v}</option>)}</select></Campo>
          {e.vinculo === 'Empreiteiro' && <Campo id={`ef-c-${k}`} rotulo="Contrato"><select id={`ef-c-${k}`} className="ipt" disabled={!editavel} value={e.contrato_id ?? ''} onChange={(ev) => mudarLinha('efetivo', k, 'contrato_id', ev.target.value)}><option value="">—</option>{opcoes.contratos.map((c) => <option key={c.id} value={c.id}>{c.rotulo}</option>)}</select></Campo>}
          <Campo id={`ef-p-${k}`} rotulo="Pessoas"><input id={`ef-p-${k}`} className="ipt" type="number" min="0" disabled={!editavel} value={e.quantidade_pessoas} onChange={(ev) => mudarLinha('efetivo', k, 'quantidade_pessoas', ev.target.value)} /></Campo>
          <Campo id={`ef-h-${k}`} rotulo="Horas (total)"><input id={`ef-h-${k}`} className="ipt" type="number" min="0" step="0.5" disabled={!editavel} value={e.horas} onChange={(ev) => mudarLinha('efetivo', k, 'horas', ev.target.value)} /></Campo>
          <Campo id={`ef-i-${k}`} rotulo="Serviço (item)"><select id={`ef-i-${k}`} className="ipt" disabled={!editavel} value={e.planilha_item_id ?? ''} onChange={(ev) => mudarLinha('efetivo', k, 'planilha_item_id', ev.target.value)}><option value="">—</option>{opcoes.itens.map((i) => <option key={i.id} value={i.id}>{i.numero} {i.descricao}</option>)}</select></Campo>
          {editavel && <Botao className="btn btn-ghost btn-sm" onClick={() => set('efetivo', form.efetivo.filter((_, i) => i !== k))}>Remover</Botao>}
        </div>
      ))}
      {editavel && <Botao className="btn btn-secondary" onClick={() => set('efetivo', [...form.efetivo, { insumo_id: '', vinculo: 'Próprio', quantidade_pessoas: '', horas: '', planilha_item_id: '' }])}><Icon nome="mais" />Adicionar função</Botao>}
    </div>,
    <div key="servicos" className="stack-2">
      {form.apontamentos.map((a, k) => (
        <div key={k} className="card card-tint grade-form">
          <Campo id={`ap-i-${k}`} rotulo="Item" className="col-2"><select id={`ap-i-${k}`} className="ipt" disabled={!editavel} value={a.planilha_item_id} onChange={(ev) => mudarLinha('apontamentos', k, 'planilha_item_id', ev.target.value)}><option value="">Selecione…</option>{opcoes.itens.map((i) => <option key={i.id} value={i.id}>{i.numero} {i.descricao} ({i.unidade})</option>)}</select></Campo>
          <Campo id={`ap-q-${k}`} rotulo="Quantidade executada"><input id={`ap-q-${k}`} className="ipt" type="number" min="0" step="any" disabled={!editavel} value={a.quantidade_executada} onChange={(ev) => mudarLinha('apontamentos', k, 'quantidade_executada', ev.target.value)} /></Campo>
          <Campo id={`ap-o-${k}`} rotulo="Observação" className="col-3"><input id={`ap-o-${k}`} className="ipt" disabled={!editavel} value={a.observacao ?? ''} onChange={(ev) => mudarLinha('apontamentos', k, 'observacao', ev.target.value)} /></Campo>
        </div>
      ))}
      {editavel && <Botao className="btn btn-secondary" onClick={() => set('apontamentos', [...form.apontamentos, { planilha_item_id: '', quantidade_executada: '', observacao: '' }])}><Icon nome="mais" />Apontar serviço</Botao>}
      {form.apontamentos.length === 0 && !editavel && <p className="t-caption">Nenhum serviço apontado.</p>}
    </div>,
    <Campo key="oc" id="ocorrencias" rotulo="Ocorrências do dia">
      <textarea id="ocorrencias" className="ipt" rows={4} disabled={!editavel} value={form.ocorrencias} onChange={(e) => set('ocorrencias', e.target.value)} placeholder="Chuva, falta de material, visita da fiscalização…" />
    </Campo>,
    <div key="fotos" className="stack-2">
      {rdo?.fotos?.length ? <p className="t-caption">{rdo.fotos.length} {rdo.fotos.length === 1 ? 'foto' : 'fotos'} deste dia (veja na aba Fotos).</p> : <p className="t-caption">Nenhuma foto neste dia.</p>}
      {editavel && rdo && (
        <div className="grade-form">
          <Campo id="foto-item" rotulo="Item da foto" obrigatorio><select id="foto-item" className="ipt" value={foto.planilha_item_id} onChange={(e) => setFoto({ ...foto, planilha_item_id: e.target.value })}><option value="">Selecione…</option>{opcoes.itens.map((i) => <option key={i.id} value={i.id}>{i.numero} {i.descricao}</option>)}</select></Campo>
          <Campo id="foto-leg" rotulo="Legenda"><input id="foto-leg" className="ipt" value={foto.legenda} onChange={(e) => setFoto({ ...foto, legenda: e.target.value })} /></Campo>
          <Campo id="foto-arq" rotulo="Tirar ou escolher foto"><input id="foto-arq" className="ipt" type="file" accept="image/*" capture="environment" disabled={!foto.planilha_item_id} onChange={enviarFoto} style={{ paddingTop: 10 }} /></Campo>
        </div>
      )}
      {editavel && !rdo && <p className="t-caption">Salve o rascunho do dia para anexar fotos.</p>}
    </div>,
  ]

  return (
    <section className="card stack-3">
      <div className="row-between">
        <h3>RDO de {data(dia)} {rdo ? <Chip tom={TOM[rdo.situacao]}>{rdo.situacao}</Chip> : <Chip>Sem RDO</Chip>}</h3>
        {rdo && <span className="t-caption">por {rdo.autor}</span>}
      </div>
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      {!editavel && rdo?.situacao === 'Fechado' && <p className="t-caption">RDO fechado: só a Diretoria reabre.</p>}

      <div className="so-desktop stack-3">
        {blocos.map((b, i) => <div key={BLOCOS[i]} className="stack-1"><h4>{BLOCOS[i]}</h4>{b}</div>)}
      </div>
      <div className="so-mobile stack-3">
        <div className="passos">{BLOCOS.map((b, i) => <button key={b} className={`passo ${i === bloco ? 'atual' : i < bloco ? 'feito' : ''}`} onClick={() => setBloco(i)} style={{ font: 'inherit', cursor: 'pointer' }}>{b}</button>)}</div>
        {blocos[bloco]}
        <div className="row-between">
          <Botao className="btn btn-secondary" disabled={bloco === 0} onClick={() => setBloco(bloco - 1)}>Anterior</Botao>
          <Botao className="btn btn-secondary" disabled={bloco === BLOCOS.length - 1} onClick={() => setBloco(bloco + 1)}>Próximo</Botao>
        </div>
      </div>

      {editavel && (
        <div className="row-flex" style={{ justifyContent: 'flex-end' }}>
          <Botao className="btn btn-secondary" onClick={() => salvar('Rascunho')}>Salvar rascunho</Botao>
          <Botao className="btn btn-secondary" onClick={() => salvar('Preenchido')}>Marcar como preenchido</Botao>
          {perfilPode(role, 'fecharRDO') && <Botao className="btn btn-primary" onClick={() => salvar('Fechado')}>Fechar RDO</Botao>}
        </div>
      )}
    </section>
  )
}
