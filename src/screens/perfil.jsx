// Meu perfil: a pessoa vê os próprios dados e edita nome e telefone.
import { useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { salvarMeuPerfil } from '../lib/dados'
import { PageHeader, Campo, Mensagem, Botao } from '../components'

export default function MeuPerfil() {
  const { ctx, profile, onSair } = useSessao()
  const [f, setF] = useState({ nome: profile.nome, telefone: profile.telefone ?? '' })
  const [msg, setMsg] = useState(null)
  async function salvar() {
    const { erro } = await salvarMeuPerfil(ctx, f)
    setMsg(erro ? { tom: 'danger', texto: erro } : { tom: 'success', texto: 'Dados salvos.' })
  }
  return (
    <div className="stack-3" style={{ maxWidth: 560 }}>
      <PageHeader titulo="Meu perfil" />
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <div className="card stack-3">
        <Campo id="p-nome" rotulo="Nome" obrigatorio><input id="p-nome" className="ipt" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Campo>
        <Campo id="p-email" rotulo="E-mail"><input id="p-email" className="ipt" value={profile.email} disabled /></Campo>
        <Campo id="p-tel" rotulo="Telefone"><input id="p-tel" className="ipt" type="tel" value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} /></Campo>
        <Campo id="p-perfil" rotulo="Perfil" ajuda="Só a Diretoria muda o perfil."><input id="p-perfil" className="ipt" value={profile.role} disabled /></Campo>
        <div className="row-between">
          <Botao className="btn btn-secondary" onClick={onSair}>Sair</Botao>
          <Botao className="btn btn-primary" onClick={salvar}>Salvar</Botao>
        </div>
      </div>
    </div>
  )
}
