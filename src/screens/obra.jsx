// Obra — cabeçalho e abas. Abas de entregas futuras aparecem com "Em breve".
import { useEffect, useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { obterObra } from '../lib/dados'
import { podeVerValores, perfilPode } from '../lib/perfis'
import { tomSituacao } from '../lib/obras'
import { brl, data, pct } from '../lib/formato'
import { PageHeader, Chip, Abas, Carregando, Erro, Icon } from '../components'
import AbaDados from './obra-dados'
import AbaPlanilha from './obra-planilha'
import AbaAditivos from './obra-aditivos'
import AbaReferencial from './obra-referencial'
import AbaArquivos from './obra-arquivos'
import AbaMedicoes from './obra-medicoes'
import AbaRDO from './obra-rdo'
import AbaFotos from './obra-fotos'
import AbaFVS from './obra-fvs'
import Contratos from './contratos'

/** Entrega em construção. Abas de entregas maiores ficam desabilitadas (no mock, todas abertas). */
const ENTREGA_ATUAL = 4

const ABAS = [
  { id: 'dados', rotulo: 'Dados e contrato', entrega: 1 },
  { id: 'planilha', rotulo: 'Planilha', entrega: 1, acao: 'verPlanilha' },
  { id: 'aditivos', rotulo: 'Aditivos', entrega: 1 },
  { id: 'referencial', rotulo: 'Referencial', entrega: 1 },
  { id: 'medicoes', rotulo: 'Medições', entrega: 4, valores: true },
  { id: 'contratos', rotulo: 'Contratos', entrega: 2, valores: true },
  { id: 'rdo', rotulo: 'RDO', entrega: 4 },
  { id: 'fotos', rotulo: 'Fotos', entrega: 4 },
  { id: 'fvs', rotulo: 'FVS', entrega: 4 },
  { id: 'arquivos', rotulo: 'Arquivos', entrega: 1 },
]

export default function Obra({ goto, params }) {
  const { profile, ctx } = useSessao()
  const nova = !params?.id
  const [estado, setEstado] = useState({ carregando: !nova, erro: null, obra: null })
  const verValores = podeVerValores(profile.role)

  const abas = ABAS
    .filter((a) => (verValores || !a.valores) && (!a.acao || perfilPode(profile.role, a.acao)))
    .map((a) => {
      const futura = a.entrega > ENTREGA_ATUAL
      // Obra nova: as abas existem, mas só abrem depois que a obra é salva.
      const esperaSalvar = nova && a.id !== 'dados'
      return { ...a, desabilitada: futura || esperaSalvar, motivo: futura ? 'Em breve' : esperaSalvar ? 'Após salvar' : undefined }
    })
  const pedida = abas.find((a) => a.id === params?.aba && !a.desabilitada)
  const [aba, setAba] = useState(pedida?.id ?? (nova ? 'dados' : abas.some((a) => a.id === 'planilha') ? 'planilha' : 'dados'))

  async function carregar(silencioso) {
    if (nova) return
    if (!silencioso) setEstado((e) => ({ ...e, carregando: true, erro: null }))
    const { data: obra, erro } = await obterObra(ctx, params.id)
    setEstado({ carregando: false, erro, obra })
  }
  useEffect(() => { carregar() }, [params?.id])

  const voltar = () => goto('obras')

  if (estado.carregando) return <Carregando linhas={3} />
  if (estado.erro) return <><PageHeader titulo="Obra" voltar={voltar} /><Erro texto={estado.erro} tentarDeNovo={carregar} /></>

  const o = estado.obra

  return (
    <div className="stack-3">
      {nova ? (
        <PageHeader titulo="Nova obra" voltar={voltar} />
      ) : (
        <div className="card stack-2">
          <div className="row-between" style={{ alignItems: 'flex-start' }}>
            <div className="row-flex" style={{ flexWrap: 'nowrap', minWidth: 0 }}>
              <button className="btn btn-ghost btn-icon" onClick={voltar} aria-label="Voltar para Obras"><Icon nome="esquerda" /></button>
              <div style={{ minWidth: 0 }}>
                <p className="t-micro">{o.codigo} · {o.empresa_nome} · {o.orgao_sigla}</p>
                <h1 style={{ fontSize: 20 }}>{o.nome}</h1>
              </div>
            </div>
            <Chip tom={tomSituacao(o.situacao)}>{o.situacao}</Chip>
          </div>
          <div className="row-flex t-caption" style={{ gap: 'var(--s5)' }}>
            <span>Contrato <strong>{o.numero_contrato || '—'}</strong></span>
            {verValores && <span>Valor atualizado <strong className="t-num">{brl(o.valor_atualizado)}</strong></span>}
            <span>Prazo <strong>{data(o.data_inicio)} → {data(o.data_fim_contratual)}</strong></span>
            <span>Medido <strong className="t-num">{pct(o.medido_pct, 0)}</strong></span>
          </div>
        </div>
      )}

      <Abas abas={abas} ativa={aba} onTrocar={setAba} />

      {aba === 'dados' && <AbaDados obra={o} onSalvo={(salva) => (nova ? goto('obra', { id: salva.id, aba: 'planilha' }) : setEstado({ ...estado, obra: salva }))} onCancelar={voltar} />}
      {aba === 'planilha' && <AbaPlanilha obra={o} goto={goto} />}
      {aba === 'aditivos' && <AbaAditivos obra={o} onMudou={() => carregar(true)} />}
      {aba === 'referencial' && <AbaReferencial obra={o} />}
      {aba === 'medicoes' && <AbaMedicoes obra={o} />}
      {aba === 'contratos' && <Contratos obra={o} />}
      {aba === 'rdo' && <AbaRDO obra={o} />}
      {aba === 'fotos' && <AbaFotos obra={o} />}
      {aba === 'fvs' && <AbaFVS obra={o} />}
      {aba === 'arquivos' && <AbaArquivos obra={o} />}
    </div>
  )
}
