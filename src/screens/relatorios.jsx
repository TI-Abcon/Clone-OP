// Relatórios (E4): listas prontas, filtráveis por obra. Exportar Excel/PDF entra com o banco.
import { useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { gerarRelatorio, listarObras } from '../lib/dados'
import { podeVerValores } from '../lib/perfis'
import { brl, brlUnit, pct, data } from '../lib/formato'
import { PageHeader, Vazio, Conteudo, useDados, Tabela, Icon, Botao } from '../components'

const RELATORIOS = [
  { id: 'resumo', rotulo: 'Resumo das obras', perfis: ['Diretoria', 'Engenheiro', 'Financeiro'] },
  { id: 'apropriacao', rotulo: 'Orçado × comprado × pago por item', perfis: ['Diretoria', 'Engenheiro', 'Financeiro'] },
  { id: 'ordens', rotulo: 'Ordens de compra', perfis: ['Diretoria', 'Comprador', 'Financeiro', 'Engenheiro'] },
  { id: 'precos', rotulo: 'Histórico de preços por insumo', perfis: ['Diretoria', 'Comprador'] },
  { id: 'contas', rotulo: 'Contas a pagar e a receber', perfis: ['Diretoria', 'Financeiro'] },
]

const COLUNAS = {
  resumo: [
    { id: 'obra', rotulo: 'Obra' }, { id: 'orgao', rotulo: 'Órgão' }, { id: 'situacao', rotulo: 'Situação' },
    { id: 'valor', rotulo: 'Valor atualizado', num: true, render: (l) => brl(l.valor) },
    { id: 'medido', rotulo: '% medido', num: true, render: (l) => pct(l.medido_pct, 0) },
    { id: 'custo', rotulo: '% custo', num: true, render: (l) => pct(l.custo_pct, 0) },
    { id: 'fim', rotulo: 'Fim', render: (l) => data(l.fim) }, { id: 'aditivos', rotulo: 'Aditivos', num: true },
  ],
  apropriacao: [
    { id: 'obra', rotulo: 'Obra' }, { id: 'item', rotulo: 'Item' },
    { id: 'orcado', rotulo: 'Orçado', num: true, render: (l) => brl(l.orcado) },
    { id: 'comprado', rotulo: 'Comprado', num: true, render: (l) => brl(l.comprado) },
    { id: 'pago', rotulo: 'Pago', num: true, render: (l) => brl(l.pago) },
    { id: 'saldo', rotulo: 'Saldo', num: true, render: (l) => <span className={l.saldo < 0 ? 't-danger t-strong' : ''}>{brl(l.saldo)}</span> },
  ],
  ordens: [
    { id: 'numero', rotulo: 'Nº' }, { id: 'data', rotulo: 'Data', render: (l) => data(l.data) }, { id: 'obra', rotulo: 'Obra' },
    { id: 'fornecedor', rotulo: 'Fornecedor' }, { id: 'situacao', rotulo: 'Situação' }, { id: 'valor', rotulo: 'Valor', num: true, render: (l) => brl(l.valor) },
  ],
  precos: [
    { id: 'insumo', rotulo: 'Insumo' }, { id: 'unidade', rotulo: 'Un' }, { id: 'data', rotulo: 'Data', render: (l) => data(l.data) },
    { id: 'fornecedor', rotulo: 'Fornecedor' }, { id: 'obra', rotulo: 'Obra' }, { id: 'oc', rotulo: 'OC' }, { id: 'preco', rotulo: 'Preço', num: true, render: (l) => brlUnit(l.preco) },
  ],
  contas: [
    { id: 'natureza', rotulo: 'Tipo' }, { id: 'vencimento', rotulo: 'Vencimento', render: (l) => data(l.vencimento) }, { id: 'empresa', rotulo: 'Empresa' },
    { id: 'obra', rotulo: 'Obra' }, { id: 'quem', rotulo: 'Quem' }, { id: 'descricao', rotulo: 'Descrição' },
    { id: 'situacao', rotulo: 'Situação', render: (l) => <span className={l.situacao === 'Vencida' ? 't-danger t-strong' : ''}>{l.situacao}</span> },
    { id: 'valor', rotulo: 'Valor', num: true, render: (l) => brl(l.valor) },
  ],
}
const SOMA = { apropriacao: ['orcado', 'comprado', 'pago', 'saldo'], ordens: ['valor'], resumo: ['valor'] }

export default function Relatorios() {
  const { ctx, profile } = useSessao()
  const disponiveis = RELATORIOS.filter((r) => r.perfis.includes(profile.role) && (podeVerValores(profile.role) || r.id === 'resumo'))
  const [tipo, setTipo] = useState(disponiveis[0]?.id)
  const [obraId, setObraId] = useState('')
  const obras = useDados(() => listarObras(ctx), [])
  const dados = useDados(() => gerarRelatorio(ctx, tipo, { obraId: obraId || undefined }), [tipo, obraId])
  if (!tipo) return <><PageHeader titulo="Relatórios" /><Vazio icone="relatorio" texto="Nenhum relatório para o seu perfil." /></>
  const colunas = COLUNAS[tipo].filter((c) => podeVerValores(profile.role) || !['valor', 'custo'].includes(c.id))

  return (
    <div className="stack-3">
      <PageHeader titulo="Relatórios" acoes={<>
        <Botao className="btn btn-secondary" disabled title="Exportar entra com o banco"><Icon nome="download" />Excel</Botao>
        <Botao className="btn btn-secondary" disabled title="Exportar entra com o banco"><Icon nome="download" />PDF</Botao>
      </>} />
      <div className="row-flex">
        <select className="ipt" style={{ maxWidth: 320 }} aria-label="Relatório" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {disponiveis.map((r) => <option key={r.id} value={r.id}>{r.rotulo}</option>)}
        </select>
        <select className="ipt" style={{ maxWidth: 280 }} aria-label="Obra" value={obraId} onChange={(e) => setObraId(e.target.value)}>
          <option value="">Todas as obras</option>
          {(obras.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.codigo} — {o.nome_curto}</option>)}
        </select>
      </div>
      <Conteudo dados={dados} linhas={5} vazio={<Vazio icone="relatorio" texto="Nada neste recorte." />}>
        {(ls) => (
          <Tabela linhas={ls} colunas={colunas} rodape={SOMA[tipo] && (
            <tr>{colunas.map((c, i) => <td key={c.id} className={c.num ? 'num' : ''}>{i === 0 ? `Total (${ls.length})` : SOMA[tipo].includes(c.id) ? brl(ls.reduce((s, l) => s + (Number(l[c.id]) || 0), 0)) : ''}</td>)}</tr>
          )} />
        )}
      </Conteudo>
    </div>
  )
}
