// Assistente virtual (E4): painel lateral aberto pelo botão flutuante.
// No modo demonstração as respostas são montadas a partir dos dados de exemplo (sem IA).
// Nunca envia nada sozinho; respeita o perfil (Assistente técnico não recebe valores).
import { useState } from 'react'
import { perfilPode } from '../lib/perfis'
import { useSessao } from '../lib/SessaoContext'
import { perguntarAssistente, montarSolicitacaoPorTexto } from '../lib/dados'
import { qtd } from '../lib/formato'
import { Gaveta, Icon, Botao } from '../components'

const SUGESTOES = ['Como estão as obras?', 'Tem obra atrasada?', 'Quantas aprovações estão pendentes?']

export default function Assistente({ aberto, onFechar, goto }) {
  const { ctx, profile } = useSessao()
  const [modo, setModo] = useState('perguntar')
  const [texto, setTexto] = useState('')
  const [conversa, setConversa] = useState([])
  const [previa, setPrevia] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const podeSolicitar = perfilPode(profile.role, 'solicitarCompra')

  async function enviar(e, pergunta) {
    e?.preventDefault()
    const t = (pergunta ?? texto).trim()
    if (!t) return
    setTexto(''); setOcupado(true)
    if (modo === 'perguntar') {
      const { data, erro } = await perguntarAssistente(ctx, t)
      setConversa((c) => [...c, { eu: t }, { ele: erro ?? data }])
    } else {
      const { data, erro } = await montarSolicitacaoPorTexto(ctx, t)
      setConversa((c) => [...c, { eu: t }, { ele: erro ?? `Montei a prévia: ${qtd(data.quantidade)} ${data.unidade} de ${data.descricao}, item ${data.item_numero} da obra ${data.obra}. Saldo depois: ${qtd(data.saldo)} ${data.unidade}.` }])
      setPrevia(erro ? null : data)
    }
    setOcupado(false)
  }

  return (
    <Gaveta aberta={aberto} titulo="Assistente" onFechar={onFechar}
      rodape={
        <form className="row-flex" style={{ width: '100%', flexWrap: 'nowrap' }} onSubmit={enviar}>
          <input className="ipt" style={{ flex: 1 }} aria-label="Mensagem para o Assistente" value={texto} onChange={(e) => setTexto(e.target.value)}
            placeholder={modo === 'perguntar' ? 'Pergunte sobre as obras' : 'Ex.: 20 m de tubo 1 na CCSM'} />
          <Botao className="btn btn-primary" disabled={ocupado}>Enviar</Botao>
        </form>
      }>
      <div className="stack-3">
        <div className="row-flex" role="group" aria-label="O que fazer">
          <Botao className={`btn btn-sm ${modo === 'perguntar' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={modo === 'perguntar'} onClick={() => setModo('perguntar')}>Perguntar sobre as obras</Botao>
          {podeSolicitar && <Botao className={`btn btn-sm ${modo === 'solicitar' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={modo === 'solicitar'} onClick={() => setModo('solicitar')}>Montar uma solicitação</Botao>}
        </div>
        <p className="t-caption">Modo demonstração: as respostas saem dos dados de exemplo. A ligação com a IA entra depois do banco.</p>
        {conversa.length === 0 && modo === 'perguntar' && (
          <div className="stack-1">{SUGESTOES.map((s) => <button key={s} className="btn btn-secondary" style={{ justifyContent: 'flex-start' }} onClick={() => enviar(null, s)}>{s}</button>)}</div>
        )}
        <div className="chat" aria-live="polite">
          {conversa.map((m, i) => <div key={i} className={`balao ${m.eu ? 'eu' : 'ele'}`}>{m.eu ?? m.ele}</div>)}
          {ocupado && <div className="balao ele">…</div>}
        </div>
        {previa && modo === 'solicitar' && (
          <Botao className="btn btn-primary" onClick={() => { onFechar(); goto('nova-solicitacao', { previa }) ; setPrevia(null) }}>
            <Icon nome="compras" />Abrir a prévia para conferir e enviar
          </Botao>
        )}
      </div>
    </Gaveta>
  )
}
