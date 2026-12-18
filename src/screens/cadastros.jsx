// Cadastros (ícone ⚙). As abas visíveis dependem do perfil (lib/perfis.js).
import { useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { abasCadastroDoPerfil, PERFIS } from '../lib/perfis'
import {
  listarOrgaos, listarUsuarios, liberarUsuario, listarFornecedores, listarInsumos,
  listarUnidades, listarBases, buscarServicos, obterServico, listarPlanoContas, listarContasBancarias, listarModelosFVS,
  listarAlcadas, listarObras,
} from '../lib/dados'
import { GavetaCadastro } from '../components/novo-cadastro'
import { podeCadastrar } from '../lib/cadastros'
import { brl, brlUnit, qtd, data, diasEntre, hojeISO } from '../lib/formato'
import { PageHeader, Abas, Vazio, Chip, Conteudo, useDados, Tabela, Gaveta, Campo, Mensagem, Icon, Botao } from '../components'

const ROTULOS = {
  empresas: 'Empresas', orgaos: 'Órgãos', fornecedores: 'Fornecedores', insumos: 'Insumos', unidades: 'Unidades',
  bases: 'Bases de referência', plano: 'Plano de contas', contas: 'Contas bancárias', fvs: 'Modelos de FVS',
  usuarios: 'Usuários e acessos', alcadas: 'Alçadas de aprovação',
}
const doc = (d) => (d?.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : d?.length === 11 ? d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : d ?? '—')

export default function Cadastros() {
  const { profile } = useSessao()
  const ids = abasCadastroDoPerfil(profile.role)
  const [aba, setAba] = useState(ids[0])
  const TELA = { empresas: Empresas, orgaos: Orgaos, fornecedores: Fornecedores, insumos: Insumos, unidades: Unidades, bases: Bases, plano: Plano, contas: Contas, fvs: ModelosFVS, usuarios: Usuarios, alcadas: Alcadas }[aba]
  return (
    <div className="stack-3">
      <PageHeader titulo="Cadastros" />
      <Abas abas={ids.map((id) => ({ id, rotulo: ROTULOS[id] }))} ativa={aba} onTrocar={setAba} />
      {TELA && <TELA />}
    </div>
  )
}

/** Botão "Novo …" + a gaveta do cadastro; `editar(linha)` abre a mesma gaveta com o registro. */
function useCadastro(tipo, recarregar) {
  const { profile } = useSessao()
  const [aberto, setAberto] = useState(null)
  const pode = podeCadastrar(profile.role, tipo)
  return {
    editar: pode ? (linha) => setAberto(linha) : undefined,
    botao: (rotulo) => pode && <Botao className="btn btn-primary" style={{ alignSelf: 'flex-end' }} onClick={() => setAberto({})}><Icon nome="mais" />{rotulo}</Botao>,
    gaveta: <GavetaCadastro tipo={tipo} aberta={!!aberto} inicial={aberto} onFechar={() => setAberto(null)} onSalvo={() => { setAberto(null); recarregar() }} />,
  }
}

function Empresas() {
  const { empresas, recarregarEmpresas } = useSessao()
  const cad = useCadastro('empresa', recarregarEmpresas)
  const hoje = hojeISO()
  return (
    <div className="stack-2">
      {cad.botao('Nova empresa')}
      <Tabela linhas={empresas} onAbrir={cad.editar} colunas={[
        { id: 'nome', rotulo: 'Nome', render: (e) => <strong>{e.nome_curto}</strong> },
        { id: 'razao', rotulo: 'Razão social', render: (e) => e.razao_social, mobile: false },
        { id: 'tipo', rotulo: 'Tipo' },
        { id: 'cnpj', rotulo: 'CNPJ', render: (e) => doc(e.cnpj) },
        { id: 'part', rotulo: 'Part. ABCON', num: true, render: (e) => (e.participacao_abcon ? `${e.participacao_abcon}%` : '—') },
        { id: 'cert', rotulo: 'Certificado A1', render: (e) => { const f = diasEntre(hoje, e.certificado_validade); return <span className={f <= 30 ? 't-danger t-strong' : ''}>{data(e.certificado_validade)}{f <= 30 ? ` (${f < 0 ? 'vencido' : `vence em ${f} dias`})` : ''}</span> } },
      ]} />
      {cad.gaveta}
    </div>
  )
}

function Orgaos() {
  const lista = useDados(() => listarOrgaos(), [])
  const cad = useCadastro('orgao', lista.recarregar)
  return (
    <div className="stack-2">
      {cad.botao('Novo órgão')}
      <Conteudo dados={lista} vazio={<Vazio texto="Nenhum órgão cadastrado." />}>
        {(ls) => <Tabela linhas={ls} onAbrir={cad.editar} colunas={[{ id: 'sigla', rotulo: 'Sigla', render: (o) => <strong>{o.sigla}</strong> }, { id: 'nome', rotulo: 'Nome' }, { id: 'tipo', rotulo: 'Tipo' }]} />}
      </Conteudo>
      {cad.gaveta}
    </div>
  )
}

function Fornecedores() {
  const { ctx } = useSessao()
  const [busca, setBusca] = useState('')
  const lista = useDados(() => listarFornecedores(ctx), [])
  const cad = useCadastro('fornecedor', lista.recarregar)
  const t = busca.trim().toLowerCase()
  return (
    <div className="stack-2">
      <div className="row-between">
        <input className="ipt" type="search" style={{ maxWidth: 360 }} placeholder="Buscar por nome, CNPJ ou categoria" aria-label="Buscar fornecedor" value={busca} onChange={(e) => setBusca(e.target.value)} />
        {cad.botao('Novo fornecedor')}
      </div>
      <Conteudo dados={lista}>
        {(ls) => <Tabela onAbrir={cad.editar && ((f) => cad.editar({ ...f, categorias: (f.categorias ?? []).join(', ') }))}
          linhas={ls.filter((f) => !t || `${f.razao_social} ${f.nome_fantasia} ${f.cnpj_cpf} ${(f.categorias ?? []).join(' ')}`.toLowerCase().includes(t))} colunas={[
            { id: 'nome', rotulo: 'Nome', render: (f) => <strong>{f.nome_fantasia || f.razao_social}</strong> },
            { id: 'razao', rotulo: 'Razão social', render: (f) => f.razao_social, mobile: false },
            { id: 'doc', rotulo: 'CNPJ/CPF', render: (f) => doc(f.cnpj_cpf) },
            { id: 'tipo', rotulo: 'Tipo' },
            { id: 'cat', rotulo: 'Categorias', render: (f) => (f.categorias ?? []).join(', ') },
          ]} />}
      </Conteudo>
      {cad.gaveta}
    </div>
  )
}

function Insumos() {
  const { ctx } = useSessao()
  const [busca, setBusca] = useState('')
  const lista = useDados(() => listarInsumos(ctx, { busca }), [busca])
  const cad = useCadastro('insumo', lista.recarregar)
  return (
    <div className="stack-2">
      <div className="row-between">
        <input className="ipt" type="search" style={{ maxWidth: 360 }} placeholder="Buscar por código ou descrição" aria-label="Buscar insumo" value={busca} onChange={(e) => setBusca(e.target.value)} />
        {cad.botao('Novo insumo')}
      </div>
      <Conteudo dados={lista} vazio={<Vazio texto="Nenhum insumo encontrado." />}>
        {/* Só o insumo próprio se edita; o das bases oficiais vem da carga. */}
        {(ls) => <Tabela linhas={ls} onAbrir={cad.editar && ((i) => i.fonte === 'Própria' && cad.editar(i))} colunas={[{ id: 'codigo', rotulo: 'Código', render: (i) => i.codigo ?? '—' }, { id: 'fonte', rotulo: 'Fonte' }, { id: 'descricao', rotulo: 'Descrição' }, { id: 'unidade', rotulo: 'Un' }, { id: 'tipo', rotulo: 'Tipo' }, { id: 'categoria', rotulo: 'Categoria', render: (i) => i.categoria ?? '—' }]} />}
      </Conteudo>
      {cad.gaveta}
    </div>
  )
}

function Unidades() {
  const lista = useDados(() => listarUnidades(), [])
  const cad = useCadastro('unidade', lista.recarregar)
  return (
    <div className="stack-2">
      {cad.botao('Nova unidade')}
      <Conteudo dados={lista}>{(ls) => <Tabela linhas={ls} colunas={[{ id: 'sigla', rotulo: 'Sigla', render: (u) => <strong>{u.sigla}</strong> }, { id: 'descricao', rotulo: 'Descrição' }]} />}</Conteudo>
      {cad.gaveta}
    </div>
  )
}

function Bases() {
  const { ctx } = useSessao()
  const bases = useDados(() => listarBases(), [])
  const [busca, setBusca] = useState('')
  const servicos = useDados(() => buscarServicos(ctx, { busca }), [busca])
  const [aberto, setAberto] = useState(null)
  const servico = useDados(() => (aberto ? obterServico(ctx, aberto) : Promise.resolve({ data: null, erro: null })), [aberto])
  return (
    <div className="stack-3">
      <Conteudo dados={bases}>
        {(ls) => <Tabela linhas={ls} colunas={[
          { id: 'fonte', rotulo: 'Fonte', render: (b) => <strong>{b.fonte}</strong> }, { id: 'data', rotulo: 'Data-base', render: (b) => data(b.data_base).slice(3) },
          { id: 'regime', rotulo: 'Regime' }, { id: 'bdi', rotulo: 'BDI ref.', num: true, render: (b) => `${qtd(b.bdi_referencia)}%` },
          { id: 'enc', rotulo: 'Encargos', num: true, render: (b) => `${qtd(b.encargos_referencia)}%` }, { id: 'servicos', rotulo: 'Serviços', num: true },
          { id: 'vig', rotulo: 'Vigente', render: (b) => (b.vigente ? <Chip tom="success">Vigente</Chip> : '—') },
        ]} />}
      </Conteudo>
      <h3>Buscar serviço</h3>
      <input className="ipt" type="search" style={{ maxWidth: 420 }} placeholder="Código novo (1001007), antigo (10107) ou descrição" aria-label="Buscar serviço" value={busca} onChange={(e) => setBusca(e.target.value)} />
      <Conteudo dados={servicos} vazio={<Vazio texto="Nada encontrado." />}>
        {(ls) => <Tabela linhas={ls} onAbrir={(s) => setAberto(s.id)} colunas={[{ id: 'codigo', rotulo: 'Código', render: (s) => <>{s.codigo}{s.codigo_antigo && <span className="t-caption"> (antigo {s.codigo_antigo})</span>}</> }, { id: 'descricao', rotulo: 'Descrição' }, { id: 'unidade', rotulo: 'Un' }, { id: 'custo', rotulo: 'Custo', num: true, render: (s) => brlUnit(s.custo_unitario) }, { id: 'base', rotulo: 'Base', mobile: false }]} />}
      </Conteudo>
      <Gaveta aberta={!!aberto} titulo={servico.data ? `${servico.data.codigo} — ${servico.data.descricao}` : 'Serviço'} onFechar={() => setAberto(null)}>
        <Conteudo dados={servico}>
          {(s) => s && <div className="stack-3">
            <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Insumo</th><th className="num">Coef.</th><th className="num">Preço</th></tr></thead>
              <tbody>{s.composicao.map((c) => <tr key={c.id}><td>{c.descricao}<br /><span className="t-caption">{c.tipo} · {c.unidade}</span></td><td className="num">{qtd(c.coeficiente)}</td><td className="num">{brlUnit(c.preco)}</td></tr>)}</tbody></table></div>
            <p><strong>Como mede:</strong> {s.criterio_como_mede}</p>
            <p><strong>O que remunera:</strong> {s.criterio_o_que_remunera}</p>
          </div>}
        </Conteudo>
      </Gaveta>
      <p className="t-caption">A carga das bases PMSP (arquivos .zip da prefeitura) entra junto com o banco.</p>
    </div>
  )
}

function Plano() {
  const lista = useDados(() => listarPlanoContas(), [])
  const cad = useCadastro('plano', lista.recarregar)
  return (
    <div className="stack-2">
      {cad.botao('Nova conta')}
      <Conteudo dados={lista}>{(ls) => <Tabela linhas={ls} onAbrir={cad.editar && ((p) => cad.editar({ ...p, pai_id: p.pai_id ?? '' }))} colunas={[{ id: 'codigo', rotulo: 'Código', render: (p) => <span style={{ paddingLeft: p.pai_id ? 16 : 0, fontWeight: p.pai_id ? 400 : 700 }}>{p.codigo}</span> }, { id: 'descricao', rotulo: 'Descrição' }, { id: 'tipo', rotulo: 'Tipo' }]} />}</Conteudo>
      {cad.gaveta}
    </div>
  )
}

function Contas() {
  const { ctx } = useSessao()
  const lista = useDados(() => listarContasBancarias(ctx), [])
  const cad = useCadastro('conta', lista.recarregar)
  return (
    <div className="stack-2">
      {cad.botao('Nova conta bancária')}
      <Conteudo dados={lista} vazio={<Vazio texto="Nenhuma conta bancária." />}>{(ls) => <Tabela linhas={ls} onAbrir={cad.editar} colunas={[{ id: 'descricao', rotulo: 'Conta', render: (c) => <strong>{c.descricao}</strong> }, { id: 'empresa', rotulo: 'Empresa' }, { id: 'banco', rotulo: 'Banco' }, { id: 'ag', rotulo: 'Agência / conta', render: (c) => `${c.agencia ?? '—'} / ${c.conta ?? '—'}` }, { id: 'saldo', rotulo: 'Saldo inicial', num: true, render: (c) => brl(c.saldo_inicial) }, { id: 'em', rotulo: 'Em', render: (c) => data(c.data_saldo_inicial) }]} />}</Conteudo>
      {cad.gaveta}
    </div>
  )
}

function ModelosFVS() {
  const lista = useDados(() => listarModelosFVS(), [])
  const cad = useCadastro('fvs', lista.recarregar)
  return (
    <div className="stack-2">
      {cad.botao('Novo modelo')}
      <Conteudo dados={lista}>
        {(ls) => ls.map((m) => (
          <details key={m.id} className="card">
            <summary style={{ cursor: 'pointer' }}><strong>{m.nome}</strong> <span className="t-caption">· {m.itens.length} verificações</span></summary>
            <ol style={{ marginTop: 'var(--s2)' }}>{m.itens.map((i) => <li key={i.id}>{i.descricao}{i.criterio_aceitacao && <span className="t-caption"> — {i.criterio_aceitacao}</span>}</li>)}</ol>
          </details>
        ))}
      </Conteudo>
      {cad.gaveta}
    </div>
  )
}

function Usuarios() {
  const { ctx } = useSessao()
  const lista = useDados(() => listarUsuarios(ctx), [])
  const obras = useDados(() => listarObras(ctx), [])
  const [liberar, setLiberar] = useState(null)
  const [msg, setMsg] = useState(null)
  const campo = liberar && ['Engenheiro', 'Assistente técnico'].includes(liberar.role)

  async function salvar() {
    const { erro } = await liberarUsuario(ctx, liberar.id, liberar.role, liberar.obras)
    if (erro) return setMsg({ tom: 'danger', texto: erro })
    setMsg({ tom: 'success', texto: `${liberar.nome} liberado como ${liberar.role}.` }); setLiberar(null); lista.recarregar()
  }
  return (
    <div className="stack-2">
      <Mensagem msg={msg} onFechar={() => setMsg(null)} />
      <Conteudo dados={lista}>
        {(ls) => <Tabela linhas={ls} colunas={[
          { id: 'nome', rotulo: 'Nome', render: (u) => <strong>{u.nome}</strong> }, { id: 'email', rotulo: 'E-mail' },
          { id: 'role', rotulo: 'Perfil', render: (u) => (u.role === 'Pendente' ? <Chip tom="warn">Pendente</Chip> : u.role) },
          { id: 'obras', rotulo: 'Obras', render: (u) => (u.obras.length ? u.obras.join(', ') : '—'), mobile: false },
          { id: 'acao', rotulo: '', render: (u) => <Botao className={`btn btn-sm ${u.role === 'Pendente' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setLiberar({ id: u.id, nome: u.nome, role: u.role === 'Pendente' ? '' : u.role, obras: [] })}>{u.role === 'Pendente' ? 'Liberar' : 'Mudar acesso'}</Botao> },
        ]} />}
      </Conteudo>
      <Gaveta aberta={!!liberar} titulo={liberar ? `Acesso de ${liberar.nome}` : ''} onFechar={() => setLiberar(null)}
        rodape={<><Botao className="btn btn-secondary" onClick={() => setLiberar(null)}>Cancelar</Botao><Botao className="btn btn-primary" onClick={salvar}>Salvar acesso</Botao></>}>
        {liberar && <div className="stack-3">
          <Campo id="u-role" rotulo="Perfil" obrigatorio><select id="u-role" className="ipt" value={liberar.role} onChange={(e) => setLiberar({ ...liberar, role: e.target.value })}><option value="">Selecione…</option>{PERFIS.filter((p) => p !== 'Pendente').map((p) => <option key={p}>{p}</option>)}</select></Campo>
          {campo && <fieldset className="stack-1" style={{ border: 0, padding: 0 }}>
            <legend className="t-strong">Obras que pode ver</legend>
            {(obras.data ?? []).map((o) => (
              <label key={o.id} className="row-flex" style={{ gap: 8, minHeight: 36 }}>
                <input type="checkbox" checked={liberar.obras.includes(o.id)} onChange={() => setLiberar({ ...liberar, obras: liberar.obras.includes(o.id) ? liberar.obras.filter((x) => x !== o.id) : [...liberar.obras, o.id] })} />{o.codigo} — {o.nome_curto}
              </label>
            ))}
          </fieldset>}
          {liberar.role === 'Assistente técnico' && <p className="t-caption">O Assistente técnico nunca vê valores em R$.</p>}
        </div>}
      </Gaveta>
    </div>
  )
}

function Alcadas() {
  const { ctx } = useSessao()
  const lista = useDados(() => listarAlcadas(ctx), [])
  return (
    <div className="stack-2">
      <p className="t-caption">Quem aprova cada tipo de documento, por empresa. Todos os níveis obrigatórios precisam aprovar; uma reprovação reprova.</p>
      <Conteudo dados={lista}>{(ls) => <Tabela linhas={ls} colunas={[{ id: 'empresa', rotulo: 'Empresa' }, { id: 'tipo_documento', rotulo: 'Documento' }, { id: 'nivel', rotulo: 'Nível', num: true }, { id: 'aprovador', rotulo: 'Aprovador' }, { id: 'min', rotulo: 'A partir de', num: true, render: (a) => brl(a.valor_minimo) }]} />}</Conteudo>
    </div>
  )
}
