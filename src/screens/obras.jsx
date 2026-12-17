// Obras — lista em cartões (E1). Início do Engenheiro e do Assistente técnico.
import { useEffect, useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { listarObras, listarOrgaos } from '../lib/dados'
import { podeVerValores, perfilPode, abaInicialDaObra } from '../lib/perfis'
import { SITUACOES_OBRA, SITUACOES_PADRAO_LISTA, ordenarObras, tomSituacao, textoPrazo } from '../lib/obras'
import { pct } from '../lib/formato'
import { PageHeader, Chip, Carregando, Vazio, Erro, Barra, Icon, Botao } from '../components'


export default function Obras({ goto, params }) {
  const { profile, empresaId, ctx } = useSessao()
  const [estado, setEstado] = useState({ carregando: true, erro: null, obras: [] })
  const [orgaos, setOrgaos] = useState([])
  const [busca, setBusca] = useState(params?.busca ?? '')
  const [orgaoId, setOrgaoId] = useState('')
  const [situacoes, setSituacoes] = useState(SITUACOES_PADRAO_LISTA)
  const verValores = podeVerValores(profile.role)

  async function carregar() {
    setEstado((e) => ({ ...e, carregando: true, erro: null }))
    const { data, erro } = await listarObras(ctx)
    setEstado({ carregando: false, erro, obras: data ?? [] })
  }
  useEffect(() => { carregar() }, [empresaId])
  useEffect(() => { listarOrgaos().then(({ data }) => setOrgaos(data ?? [])) }, [])

  const termo = busca.trim().toLowerCase()
  const lista = ordenarObras(estado.obras.filter((o) =>
    situacoes.includes(o.situacao) &&
    (!orgaoId || o.orgao_id === orgaoId) &&
    (!termo || `${o.codigo} ${o.nome} ${o.nome_curto}`.toLowerCase().includes(termo))))

  const alternarSituacao = (s) =>
    setSituacoes(situacoes.includes(s) ? situacoes.filter((x) => x !== s) : [...situacoes, s])

  const abrir = (o) => goto('obra', { id: o.id, aba: params?.aba ?? abaInicialDaObra(profile.role) })

  return (
    <div>
      <PageHeader
        titulo="Obras"
        subtitulo={params?.aba === 'rdo' ? 'Escolha a obra para abrir o RDO' : undefined}
        acoes={perfilPode(profile.role, 'criarObra') && (
          <Botao className="btn btn-primary" onClick={() => goto('obra', { id: null, aba: 'dados' })}>
            <Icon nome="mais" />Nova obra
          </Botao>
        )}
      />

      <div className="card stack-2" style={{ marginBottom: 'var(--s4)' }}>
        <div className="row-flex">
          <input className="ipt" type="search" style={{ flex: '1 1 220px' }} placeholder="Buscar por nome ou código"
            aria-label="Buscar obra" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <select className="ipt" style={{ flex: '0 1 240px' }} aria-label="Órgão" value={orgaoId} onChange={(e) => setOrgaoId(e.target.value)}>
            <option value="">Todos os órgãos</option>
            {orgaos.map((o) => <option key={o.id} value={o.id}>{o.sigla} — {o.nome}</option>)}
          </select>
        </div>
        <div className="row-flex" style={{ gap: 6 }} role="group" aria-label="Situação">
          {SITUACOES_OBRA.map((s) => (
            <button key={s} className={`btn btn-sm ${situacoes.includes(s) ? 'btn-primary' : 'btn-secondary'}`}
              aria-pressed={situacoes.includes(s)} onClick={() => alternarSituacao(s)}>{s}</button>
          ))}
        </div>
      </div>

      {estado.carregando ? <Carregando linhas={4} altura={150} />
        : estado.erro ? <Erro texto={estado.erro} tentarDeNovo={carregar} />
        : estado.obras.length === 0 ? (
          <Vazio icone="obras" texto={profile.role === 'Engenheiro' || profile.role === 'Assistente técnico'
            ? 'Você ainda não está em nenhuma obra. Peça à Diretoria para incluir você.'
            : 'Nenhuma obra ainda. Cadastre a primeira.'} />
        ) : lista.length === 0 ? (
          <Vazio icone="filtro" texto="Nenhuma obra com estes filtros." />
        ) : (
          <div className="grade-cards">
            {lista.map((o) => <CartaoObra key={o.id} obra={o} verValores={verValores} onAbrir={() => abrir(o)} />)}
          </div>
        )}
    </div>
  )
}

function CartaoObra({ obra: o, verValores, onAbrir }) {
  const prazo = textoPrazo(o.data_fim_contratual)
  const custoAcima = verValores && o.custo_pct > o.medido_pct
  return (
    <button className="card stack-2" onClick={onAbrir}>
      <div className="row-between" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <p className="t-micro">{o.codigo} · {o.empresa_nome}</p>
          <h3 style={{ marginTop: 2 }}>{o.nome_curto}</h3>
          <p className="t-caption">{o.orgao_sigla}</p>
        </div>
        <Chip tom={tomSituacao(o.situacao)}>{o.situacao}</Chip>
      </div>
      <div className="stack-1">
        <div className="row-between t-caption"><span>Medido</span><span className="t-num">{pct(o.medido_pct, 0)}</span></div>
        <Barra valor={o.medido_pct} />
      </div>
      {verValores && (
        <div className="stack-1">
          <div className="row-between t-caption">
            <span>Custo sobre o orçado</span>
            <span className={`t-num ${custoAcima ? 't-danger t-strong' : ''}`}>{pct(o.custo_pct, 0)}</span>
          </div>
          <Barra valor={o.custo_pct} tom={custoAcima ? 'danger' : undefined} />
        </div>
      )}
      <div className="row-between t-caption">
        <span className={prazo.atrasado ? 't-danger t-strong' : ''}>{prazo.texto}</span>
        {o.compras_pendentes > 0 && <span>{o.compras_pendentes} {o.compras_pendentes === 1 ? 'compra pendente' : 'compras pendentes'}</span>}
      </div>
    </button>
  )
}
