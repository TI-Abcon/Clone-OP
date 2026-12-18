// Formulário de cada cadastro, usado em dois lugares: na tela Cadastros e no "+ Novo"
// de qualquer seletor (o cadastro nasce sem sair da tela onde se estava escolhendo).
import { Children, useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { TIPOS_EMPRESA, TIPOS_ORGAO, TIPOS_FORNECEDOR, TIPOS_INSUMO, TIPOS_PLANO, podeCadastrar } from '../lib/cadastros'
import {
  salvarOrgao, salvarEmpresa, salvarFornecedor, salvarUnidade, salvarInsumo, salvarPlanoConta, salvarContaBancaria,
  criarModeloFVS, listarUnidades, listarPlanoContas,
} from '../lib/dados'
import { Gaveta, Campo, Mensagem, Botao, Icon, useDados } from './index'

const Texto = ({ id, rotulo, form, set, k, obrigatorio, ...props }) => (
  <Campo id={id} rotulo={rotulo} obrigatorio={obrigatorio}>
    <input id={id} className="ipt" value={form[k] ?? ''} onChange={(e) => set(k, e.target.value)} {...props} />
  </Campo>
)
const Lista = ({ id, rotulo, form, set, k, opcoes, obrigatorio, children }) => (
  <Campo id={id} rotulo={rotulo} obrigatorio={obrigatorio}>
    <select id={id} className="ipt" value={form[k] ?? ''} onChange={(e) => set(k, e.target.value)}>
      {children}
      {opcoes?.map((o) => <option key={o}>{o}</option>)}
    </select>
  </Campo>
)

function CamposOrgao(p) {
  return <>
    <Texto id="o-nome" rotulo="Nome" k="nome" obrigatorio {...p} />
    <Texto id="o-sigla" rotulo="Sigla" k="sigla" {...p} />
    <Lista id="o-tipo" rotulo="Tipo" k="tipo" opcoes={TIPOS_ORGAO} {...p} />
  </>
}

function CamposEmpresa(p) {
  return <>
    <Texto id="e-razao" rotulo="Razão social" k="razao_social" obrigatorio {...p} />
    <Texto id="e-curto" rotulo="Nome curto" k="nome_curto" obrigatorio {...p} />
    <Texto id="e-cnpj" rotulo="CNPJ" k="cnpj" obrigatorio inputMode="numeric" {...p} />
    <Lista id="e-tipo" rotulo="Tipo" k="tipo" opcoes={TIPOS_EMPRESA} {...p} />
    {p.form.tipo === 'Consórcio' && <Texto id="e-part" rotulo="Participação da ABCON (%)" k="participacao_abcon" type="number" min="0" max="100" step="0.01" {...p} />}
    <Texto id="e-cert" rotulo="Validade do certificado digital A1" k="certificado_validade" type="date" {...p} />
  </>
}

function CamposFornecedor(p) {
  return <>
    <Texto id="f-razao" rotulo="Razão social" k="razao_social" obrigatorio {...p} />
    <Texto id="f-fantasia" rotulo="Nome fantasia" k="nome_fantasia" {...p} />
    <Texto id="f-doc" rotulo="CNPJ ou CPF" k="cnpj_cpf" obrigatorio inputMode="numeric" {...p} />
    <Lista id="f-tipo" rotulo="Tipo" k="tipo" opcoes={TIPOS_FORNECEDOR} {...p} />
    <Texto id="f-cat" rotulo="Categorias (separadas por vírgula)" k="categorias" {...p} />
    <Texto id="f-contato" rotulo="Contato" k="contato_nome" {...p} />
    <Texto id="f-email" rotulo="E-mail" k="email" type="email" {...p} />
    <Texto id="f-tel" rotulo="Telefone" k="telefone" type="tel" {...p} />
  </>
}

function CamposUnidade(p) {
  return <>
    <Texto id="u-sigla" rotulo="Sigla" k="sigla" obrigatorio placeholder="ex.: m²" {...p} />
    <Texto id="u-desc" rotulo="Descrição" k="descricao" obrigatorio placeholder="ex.: metro quadrado" {...p} />
    <p className="t-caption">Depois de criada, a unidade não muda: a sigla aparece em todas as planilhas.</p>
  </>
}

function CamposInsumo(p) {
  const unidades = useDados(() => listarUnidades(), [])
  return <>
    <Texto id="i-desc" rotulo="Descrição" k="descricao" obrigatorio {...p} />
    <Campo id="i-un" rotulo="Unidade" obrigatorio>
      <SelectCadastro tipo="unidade" id="i-un" value={p.form.unidade_id} onChange={(e) => p.set('unidade_id', e.target.value)} onCriado={unidades.recarregar}>
        <option value="">Selecione…</option>
        {(unidades.data ?? []).map((u) => <option key={u.id} value={u.id}>{u.sigla} — {u.descricao}</option>)}
      </SelectCadastro>
    </Campo>
    <Lista id="i-tipo" rotulo="Tipo" k="tipo" opcoes={TIPOS_INSUMO} {...p} />
    <Texto id="i-cod" rotulo="Código (opcional)" k="codigo" {...p} />
    <Texto id="i-cat" rotulo="Categoria" k="categoria" {...p} />
  </>
}

function CamposPlano(p) {
  const plano = useDados(() => listarPlanoContas(), [])
  const maes = (plano.data ?? []).filter((c) => !c.pai_id)
  return <>
    <Lista id="p-pai" rotulo="Conta-mãe" k="pai_id" {...p}>
      <option value="">Nenhuma (conta principal)</option>
      {maes.map((c) => <option key={c.id} value={c.id}>{c.codigo} {c.descricao} ({c.tipo})</option>)}
    </Lista>
    <Texto id="p-cod" rotulo="Código" k="codigo" obrigatorio placeholder="ex.: 2.5" {...p} />
    <Texto id="p-desc" rotulo="Descrição" k="descricao" obrigatorio {...p} />
    {p.form.pai_id
      ? <p className="t-caption">O tipo vem da conta-mãe.</p>
      : <Lista id="p-tipo" rotulo="Tipo" k="tipo" opcoes={TIPOS_PLANO} {...p} />}
    <p className="t-caption">Despesas e receitas são lançadas nas subcontas (as que têm conta-mãe).</p>
  </>
}

function CamposConta(p) {
  const { empresas, recarregarEmpresas } = useSessao()
  return <>
    <Campo id="c-emp" rotulo="Empresa" obrigatorio>
      <SelectCadastro tipo="empresa" id="c-emp" value={p.form.empresa_id} onChange={(e) => p.set('empresa_id', e.target.value)} onCriado={recarregarEmpresas}>
        <option value="">Selecione…</option>
        {empresas.map((e) => <option key={e.id} value={e.id}>{e.nome_curto}</option>)}
      </SelectCadastro>
    </Campo>
    <Texto id="c-desc" rotulo="Nome da conta" k="descricao" obrigatorio placeholder="ex.: ABCON — Itaú" {...p} />
    <Texto id="c-banco" rotulo="Banco" k="banco" obrigatorio {...p} />
    <Texto id="c-ag" rotulo="Agência" k="agencia" {...p} />
    <Texto id="c-conta" rotulo="Conta" k="conta" {...p} />
    <Texto id="c-saldo" rotulo="Saldo inicial (R$)" k="saldo_inicial" type="number" step="0.01" {...p} />
    <Texto id="c-data" rotulo="Saldo em" k="data_saldo_inicial" type="date" {...p} />
  </>
}

function CamposModeloFVS({ form, set }) {
  const mudar = (k, campo, v) => set('itens', form.itens.map((i, j) => (j === k ? { ...i, [campo]: v } : i)))
  return <>
    <Campo id="m-nome" rotulo="Nome do modelo" obrigatorio><input id="m-nome" className="ipt" value={form.nome} onChange={(e) => set('nome', e.target.value)} /></Campo>
    <h3>Verificações</h3>
    {form.itens.map((i, k) => (
      <div key={k} className="stack-1">
        <Campo id={`m-v-${k}`} rotulo={`${k + 1}. O que verificar`}><input id={`m-v-${k}`} className="ipt" value={i.descricao} onChange={(e) => mudar(k, 'descricao', e.target.value)} /></Campo>
        <Campo id={`m-c-${k}`} rotulo="Critério de aceitação"><input id={`m-c-${k}`} className="ipt" value={i.criterio_aceitacao} onChange={(e) => mudar(k, 'criterio_aceitacao', e.target.value)} /></Campo>
      </div>
    ))}
    <Botao className="btn btn-secondary" onClick={() => set('itens', [...form.itens, { descricao: '', criterio_aceitacao: '' }])}><Icon nome="mais" />Mais uma verificação</Botao>
  </>
}

const CADASTROS = {
  orgao: { novo: 'Novo órgão', editar: 'Editar órgão', Campos: CamposOrgao, salvar: salvarOrgao,
    vazio: () => ({ nome: '', sigla: '', tipo: 'Público' }), rotulo: (o) => (o.sigla ? `${o.sigla} — ${o.nome}` : o.nome) },
  empresa: { novo: 'Nova empresa', editar: 'Editar empresa', Campos: CamposEmpresa, salvar: salvarEmpresa,
    vazio: () => ({ razao_social: '', nome_curto: '', cnpj: '', tipo: 'Empresa', participacao_abcon: '', certificado_validade: '' }), rotulo: (e) => e.nome_curto },
  fornecedor: { novo: 'Novo fornecedor', editar: 'Editar fornecedor', Campos: CamposFornecedor, salvar: salvarFornecedor,
    vazio: () => ({ razao_social: '', nome_fantasia: '', cnpj_cpf: '', tipo: 'Fornecedor', categorias: '', contato_nome: '', email: '', telefone: '' }),
    rotulo: (f) => f.nome_fantasia || f.razao_social },
  unidade: { novo: 'Nova unidade', Campos: CamposUnidade, salvar: salvarUnidade,
    vazio: () => ({ sigla: '', descricao: '' }), rotulo: (u) => u.sigla },
  insumo: { novo: 'Novo insumo', editar: 'Editar insumo', Campos: CamposInsumo, salvar: salvarInsumo,
    vazio: () => ({ descricao: '', unidade_id: '', tipo: 'Material', codigo: '', categoria: '' }), rotulo: (i) => i.descricao },
  plano: { novo: 'Nova conta do plano', editar: 'Editar conta do plano', Campos: CamposPlano, salvar: salvarPlanoConta,
    vazio: () => ({ pai_id: '', codigo: '', descricao: '', tipo: 'Despesa' }), rotulo: (p) => `${p.codigo} ${p.descricao}` },
  conta: { novo: 'Nova conta bancária', editar: 'Editar conta bancária', Campos: CamposConta, salvar: salvarContaBancaria,
    vazio: () => ({ empresa_id: '', descricao: '', banco: '', agencia: '', conta: '', saldo_inicial: '', data_saldo_inicial: '' }), rotulo: (c) => c.descricao },
  fvs: { novo: 'Novo modelo de FVS', Campos: CamposModeloFVS, salvar: criarModeloFVS,
    vazio: () => ({ nome: '', itens: [{ descricao: '', criterio_aceitacao: '' }] }), rotulo: (m) => m.nome },
}

/**
 * Gaveta de criar/editar um cadastro. `inicial` preenche campos (ou traz o registro a editar, com id).
 * `validar(form)` (opcional, de lib/cadastros.js) recusa antes de gravar o que a tela não aceitaria.
 * `onSalvo(linha)` recebe a linha gravada, com id.
 */
export function GavetaCadastro({ tipo, aberta, inicial, validar, onFechar, onSalvo }) {
  return aberta ? <Formulario tipo={tipo} inicial={inicial} validar={validar} onFechar={onFechar} onSalvo={onSalvo} /> : null
}

function Formulario({ tipo, inicial, validar, onFechar, onSalvo }) {
  const { ctx } = useSessao()
  const C = CADASTROS[tipo]
  const [form, setForm] = useState(() => ({ ...C.vazio(), ...inicial }))
  const [erro, setErro] = useState(null)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  async function salvar() {
    const recusa = validar?.(form)
    if (recusa) return setErro(recusa)
    const { data, erro } = await C.salvar(ctx, form)
    if (erro) return setErro(erro)
    await onSalvo(data)
  }
  return (
    <Gaveta aberta titulo={form.id ? C.editar : C.novo} onFechar={onFechar}
      rodape={<><Botao className="btn btn-secondary" onClick={onFechar}>Cancelar</Botao><Botao className="btn btn-primary" onClick={salvar}>Salvar</Botao></>}>
      <div className="stack-3">
        {erro && <Mensagem msg={{ tom: 'danger', texto: erro }} />}
        <C.Campos form={form} set={set} />
      </div>
    </Gaveta>
  )
}

const NOVO = '__novo__'

/**
 * <select> de um cadastro com "+ Novo …" no fim da lista: cria ali mesmo e já deixa escolhido.
 * As opções vêm como filhos, iguais às de um <select>. `onCriado(linha)` avisa a tela para
 * recarregar a lista dela; enquanto ela não volta, a opção nova aparece aqui mesmo (só enquanto
 * está escolhida: depois disso vale o filtro da tela).
 */
export function SelectCadastro({ tipo, inicial, validar, onCriado, onChange, value, children, ...props }) {
  const { profile } = useSessao()
  const C = CADASTROS[tipo]
  const [aberta, setAberta] = useState(false)
  const [criado, setCriado] = useState(null)
  const valores = Children.toArray(children).map((c) => String(c.props?.value ?? ''))
  return (
    <>
      <select className="ipt" {...props} value={value} onChange={(e) => (e.target.value === NOVO ? setAberta(true) : onChange(e))}>
        {children}
        {criado && value === criado.id && !valores.includes(criado.id) && <option value={criado.id}>{C.rotulo(criado)}</option>}
        {podeCadastrar(profile.role, tipo) && <option value={NOVO}>+ {C.novo}…</option>}
      </select>
      <GavetaCadastro tipo={tipo} aberta={aberta} inicial={inicial} validar={validar} onFechar={() => setAberta(false)}
        onSalvo={async (linha) => {
          setAberta(false)
          setCriado(linha)
          await onCriado?.(linha)
          onChange({ target: { value: linha.id } })
        }} />
    </>
  )
}
