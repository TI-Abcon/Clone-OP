// Financeiro › Contas a receber (E3): medições faturadas, com bruto, retenções e líquido.
import { useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { listarContasReceber, baixarParcelas } from '../lib/dados'
import { tomSituacaoFin } from '../lib/financeiro'
import { brl, data, hojeISO } from '../lib/formato'
import { PageHeader, Vazio, Conteudo, useDados, Mensagem, Chip, Tabela, Numero, Gaveta, Campo, Botao } from '../components'

export default function ContasReceber() {
  const { ctx } = useSessao()
  const lista = useDados(() => listarContasReceber(ctx), [])
  const [receber, setReceber] = useState(null)
  const [dataRec, setDataRec] = useState(hojeISO())
  const [msg, setMsg] = useState(null)
  const ls = lista.data ?? []
  const aberto = ls.filter((l) => !['Recebida', 'Cancelada'].includes(l.situacao))

  async function baixar() {
    const { erro } = await baixarParcelas(ctx, [receber.id], { data: dataRec })
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    setMsg({ tom: 'success', texto: `Recebimento de ${receber.descricao} registrado.` }); setReceber(null); lista.recarregar()
  }

  return (
    <div className="stack-3">
      <PageHeader titulo="Contas a receber" subtitulo="Nascem do boletim de medição faturado" />
      <div className="grade-cards">
        <Numero rotulo="A receber (líquido)" valor={brl(aberto.reduce((s, l) => s + l.valor, 0))} />
        <Numero rotulo="Vencidas" valor={brl(aberto.filter((l) => l.vencida).reduce((s, l) => s + l.valor, 0))} tom={aberto.some((l) => l.vencida) ? 'danger' : undefined} />
        <Numero rotulo="Retido (caução, ISS, INSS)" valor={brl(ls.reduce((s, l) => s + (l.bruto - l.liquido), 0))} />
      </div>
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={lista} vazio={<Vazio icone="financeiro" texto="Nenhuma conta a receber. Fature um boletim de medição na obra." />}>
        {(ls) => (
          <Tabela linhas={ls} onAbrir={(l) => !['Recebida', 'Cancelada'].includes(l.situacao) && setReceber(l)} colunas={[
            { id: 'venc', rotulo: 'Vencimento', render: (l) => <span className={l.vencida ? 't-danger t-strong' : ''}>{data(l.vencimento)}</span> },
            { id: 'orgao', rotulo: 'Órgão', render: (l) => l.fornecedor },
            { id: 'descricao', rotulo: 'Descrição' },
            { id: 'empresa', rotulo: 'Empresa', mobile: false },
            { id: 'bruto', rotulo: 'Bruto', num: true, render: (l) => brl(l.bruto) },
            { id: 'ret', rotulo: 'Retenções', render: (l) => Object.entries(l.retencoes ?? {}).map(([k, v]) => `${k} ${brl(v)}`).join(' · ') || '—', mobile: false },
            { id: 'valor', rotulo: 'Líquido', num: true, render: (l) => <strong>{brl(l.valor)}</strong> },
            { id: 'situacao', rotulo: 'Situação', render: (l) => <Chip tom={tomSituacaoFin(l.situacao, l.vencida)}>{l.vencida ? 'Vencida' : l.situacao}</Chip> },
          ]} />
        )}
      </Conteudo>
      <Gaveta aberta={!!receber} titulo="Registrar recebimento" onFechar={() => setReceber(null)}
        rodape={<><Botao className="btn btn-secondary" onClick={() => setReceber(null)}>Cancelar</Botao><Botao className="btn btn-primary" onClick={baixar}>Confirmar</Botao></>}>
        {receber && (
          <div className="stack-3">
            <p>{receber.descricao}: <strong className="t-num">{brl(receber.valor)}</strong></p>
            <Campo id="dr" rotulo="Data do crédito"><input id="dr" className="ipt" type="date" value={dataRec} onChange={(e) => setDataRec(e.target.value)} /></Campo>
          </div>
        )}
      </Gaveta>
    </div>
  )
}
