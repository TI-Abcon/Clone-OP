// Compras › Cotações (E2): lista; abrir leva ao mapa de cotação.
import { useSessao } from '../lib/SessaoContext'
import { listarCotacoes } from '../lib/dados'
import { tomSituacaoCompra } from '../lib/compras'
import { data } from '../lib/formato'
import { PageHeader, Vazio, Conteudo, useDados, Chip, Tabela, Botao } from '../components'

export default function Cotacoes({ goto }) {
  const { ctx } = useSessao()
  const lista = useDados(() => listarCotacoes(ctx), [])
  return (
    <div className="stack-3">
      <PageHeader titulo="Cotações" subtitulo="Para cotar, marque solicitações Abertas na lista de Solicitações" />
      <Conteudo dados={lista} vazio={<Vazio icone="compras" texto="Nenhuma cotação. Abra Solicitações e marque as que quer cotar." acao={<Botao className="btn btn-secondary btn-sm" onClick={() => goto('solicitacoes')}>Ir para Solicitações</Botao>} />}>
        {(cs) => (
          <Tabela linhas={cs} onAbrir={(c) => goto('mapa-cotacao', { id: c.id })} colunas={[
            { id: 'numero', rotulo: 'Nº', render: (c) => <strong>{c.numero}</strong> },
            { id: 'obra', rotulo: 'Obra' },
            { id: 'descricao', rotulo: 'Descrição' },
            { id: 'itens', rotulo: 'Itens', num: true },
            { id: 'fornecedores', rotulo: 'Fornecedores', num: true },
            { id: 'limite', rotulo: 'Resposta até', render: (c) => data(c.data_limite) },
            { id: 'situacao', rotulo: 'Situação', render: (c) => <Chip tom={tomSituacaoCompra(c.situacao)}>{c.situacao}</Chip> },
          ]} />
        )}
      </Conteudo>
    </div>
  )
}
