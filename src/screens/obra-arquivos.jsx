// Obra › Arquivos (E1): pastas Projetos, Contrato, Medições, Outros.
// No mock o arquivo enviado fica só na memória (vai para o Storage do Supabase na Etapa 7).
import { useState } from 'react'
import { perfilPode } from '../lib/perfis'
import { useSessao } from '../lib/SessaoContext'
import { listarArquivos, enviarArquivo } from '../lib/dados'
import { data } from '../lib/formato'
import { Vazio, Icon, Conteudo, useDados, Alternador, Mensagem } from '../components'

const PASTAS = ['Projetos', 'Contrato', 'Medições', 'Outros']
const tamanho = (b) => (b >= 1e6 ? `${(b / 1e6).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`)

export default function AbaArquivos({ obra }) {
  const { ctx, profile } = useSessao()
  const [pasta, setPasta] = useState('Projetos')
  const [msg, setMsg] = useState(null)
  const dados = useDados(() => listarArquivos(ctx, obra.id), [obra.id])
  const podeEnviar = perfilPode(profile.role, 'enviarArquivo')

  async function enviar(e) {
    const arq = e.target.files?.[0]
    if (!arq) return
    const { erro } = await enviarArquivo(ctx, obra.id, pasta, arq)
    e.target.value = ''
    setMsg(erro ? { tom: 'danger', texto: erro } : { tom: 'success', texto: `${arq.name} enviado para ${pasta}.` })
    if (!erro) dados.recarregar()
  }

  return (
    <div className="stack-3">
      <div className="row-between">
        <Alternador rotulo="Pasta" opcoes={PASTAS} valor={pasta} onTrocar={setPasta} />
        {podeEnviar && (
          <label className="btn btn-primary" style={{ cursor: 'pointer' }}>
            <Icon nome="upload" />Enviar arquivo
            <input type="file" onChange={enviar} style={{ display: 'none' }} />
          </label>
        )}
      </div>
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={dados}>
        {(lista) => {
          const daPasta = lista.filter((a) => a.pasta === pasta)
          if (daPasta.length === 0) return <Vazio icone="pasta" texto={`Nenhum arquivo em ${pasta}.`} />
          return (
            <div className="stack-1">
              {daPasta.map((a) => (
                <div key={a.id} className="card row-between" style={{ padding: 'var(--s3) var(--s4)' }}>
                  <span className="row-flex" style={{ flexWrap: 'nowrap', minWidth: 0 }}><Icon nome="arquivo" /><span style={{ overflowWrap: 'anywhere' }}>{a.nome}</span></span>
                  <span className="t-caption">{tamanho(a.tamanho)} · {data(a.created_at)}</span>
                </div>
              ))}
            </div>
          )
        }}
      </Conteudo>
    </div>
  )
}
