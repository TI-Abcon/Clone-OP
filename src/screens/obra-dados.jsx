// Obra › Dados e contrato (E1).
import { useEffect, useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { listarOrgaos, salvarObra, listarEquipeDaObra } from '../lib/dados'
import { podeVerValores, perfilPode } from '../lib/perfis'
import { SITUACOES_OBRA, CATEGORIAS_OBRA, MODALIDADES, REGIMES, validarObra, completarPrazo } from '../lib/obras'
import { Campo, Confirmar } from '../components'
import { SelectCadastro } from '../components/novo-cadastro'

const VAZIA = {
  empresa_id: '', orgao_id: '', codigo: '', nome: '', nome_curto: '', situacao: 'Não iniciada', categoria: 'Obra pública',
  numero_contrato: '', processo_administrativo: '', modalidade: '', ata_registro_preco: '', data_base: '',
  regime_desoneracao: 'Sem desoneração', bdi_obra: '', bdi_equipamentos: '', valor_contratado: '',
  data_inicio: '', prazo_dias: '', data_fim_contratual: '', fiscal_nome: '', responsavel_tecnico: '', art: '', cno: '',
  endereco: '', bairro: '', cidade: 'São Paulo', uf: 'SP', observacao: '',
}

export default function AbaDados({ obra, onSalvo, onCancelar }) {
  const { profile, empresas, recarregarEmpresas, ctx } = useSessao()
  const [form, setForm] = useState(() => {
    const base = { ...VAZIA, ...(obra ?? {}) }
    for (const k of Object.keys(base)) if (base[k] === null) base[k] = ''
    if (base.data_base) base.data_base = base.data_base.slice(0, 7)
    return base
  })
  const [orgaos, setOrgaos] = useState([])
  const [equipe, setEquipe] = useState([])
  const [erros, setErros] = useState({})
  const [salvando, setSalvando] = useState(false)
  const [mensagem, setMensagem] = useState(null)
  const [cancelar, setCancelar] = useState(false)

  const role = profile.role
  const podeEditar = perfilPode(role, obra ? 'editarObra' : 'criarObra')
  const verValores = podeVerValores(role)

  const carregarOrgaos = () => listarOrgaos().then(({ data }) => setOrgaos(data ?? []))
  useEffect(() => { carregarOrgaos() }, [])
  useEffect(() => { if (obra?.id) listarEquipeDaObra(ctx, obra.id).then(({ data }) => setEquipe(data ?? [])) }, [obra?.id])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  // Preencher dois de início/prazo/fim calcula o terceiro, ao sair do campo.
  const recalcularPrazo = () => {
    const c = completarPrazo(form)
    setForm({ ...form, data_inicio: c.data_inicio ?? '', prazo_dias: c.prazo_dias ?? '', data_fim_contratual: c.data_fim_contratual ?? '' })
  }

  async function salvar(e) {
    e.preventDefault()
    const v = validarObra(form)
    setErros(v)
    if (Object.keys(v).length) return setMensagem({ tom: 'danger', texto: 'Confira os campos marcados.' })
    setSalvando(true)
    const linha = Object.fromEntries(Object.entries(form).map(([k, val]) => [k, val === '' ? null : val]))
    if (linha.data_base) linha.data_base = `${linha.data_base}-01`
    for (const k of ['bdi_obra', 'bdi_equipamentos', 'valor_contratado', 'prazo_dias']) if (linha[k] !== null) linha[k] = Number(linha[k])
    const { data, erro } = await salvarObra(ctx, linha)
    setSalvando(false)
    if (erro) return setMensagem({ tom: 'danger', texto: erro })
    setMensagem({ tom: 'success', texto: 'Obra salva.' })
    onSalvo(data)
  }

  const campo = (k, rotulo, props = {}, opcoes) => {
    const { obrigatorio, className, ajuda, cadastro, onCriado, ...resto } = props
    const desab = !podeEditar || resto.disabled
    const itens = opcoes && [
      <option key="" value="">Selecione…</option>,
      ...opcoes.map((o) => typeof o === 'string'
        ? <option key={o} value={o}>{o}</option>
        : <option key={o.value} value={o.value}>{o.label}</option>),
    ]
    return (
      <Campo id={k} rotulo={rotulo} obrigatorio={obrigatorio} erro={erros[k]} ajuda={ajuda} className={className}>
        {cadastro ? (
          <SelectCadastro tipo={cadastro} onCriado={onCriado} id={k} value={form[k]} onChange={set(k)} disabled={desab} aria-invalid={!!erros[k]}>{itens}</SelectCadastro>
        ) : opcoes ? (
          <select id={k} className="ipt" value={form[k]} onChange={set(k)} disabled={desab} aria-invalid={!!erros[k]}>{itens}</select>
        ) : resto.type === 'textarea' ? (
          <textarea id={k} className="ipt" value={form[k]} onChange={set(k)} disabled={desab} />
        ) : (
          <input id={k} className="ipt" value={form[k]} onChange={set(k)} aria-invalid={!!erros[k]} {...resto} disabled={desab} />
        )}
      </Campo>
    )
  }

  return (
    <form className="stack-4" onSubmit={salvar} noValidate>
      <section className="card stack-3">
        <h2>Identificação</h2>
        <div className="grade-form">
          {campo('empresa_id', 'Empresa', { obrigatorio: true, disabled: role !== 'Diretoria', cadastro: 'empresa', onCriado: recarregarEmpresas }, empresas.map((e) => ({ value: e.id, label: e.nome_curto })))}
          {campo('orgao_id', 'Órgão contratante', { obrigatorio: true, cadastro: 'orgao', onCriado: carregarOrgaos }, orgaos.map((o) => ({ value: o.id, label: o.sigla ? `${o.sigla} — ${o.nome}` : o.nome })))}
          {campo('codigo', 'Código', { obrigatorio: true, placeholder: 'ex.: 2.1' })}
          {campo('nome', 'Nome', { obrigatorio: true, className: 'col-2' })}
          {campo('nome_curto', 'Nome curto', { obrigatorio: true, ajuda: 'Aparece nos cartões.' })}
          {campo('situacao', 'Situação', { obrigatorio: true }, SITUACOES_OBRA)}
          {campo('categoria', 'Categoria', { obrigatorio: true }, CATEGORIAS_OBRA)}
        </div>
      </section>

      <section className="card stack-3">
        <h2>Contrato</h2>
        <div className="grade-form">
          {campo('numero_contrato', 'Nº do contrato')}
          {campo('processo_administrativo', 'Processo administrativo')}
          {campo('ata_registro_preco', 'Ata de registro de preço')}
          {campo('modalidade', 'Modalidade', {}, MODALIDADES)}
          {campo('data_base', 'Data-base', { type: 'month' })}
          {campo('regime_desoneracao', 'Regime', { obrigatorio: true }, REGIMES)}
          {verValores && campo('bdi_obra', 'BDI obra (%)', { type: 'number', step: '0.01', inputMode: 'decimal' })}
          {verValores && campo('bdi_equipamentos', 'BDI equipamentos (%)', { type: 'number', step: '0.01', inputMode: 'decimal' })}
          {verValores && campo('valor_contratado', 'Valor contratado (R$)', { type: 'number', step: '0.01', inputMode: 'decimal' })}
          {campo('data_inicio', 'Início', { type: 'date', onBlur: recalcularPrazo })}
          {campo('prazo_dias', 'Prazo (dias)', { type: 'number', inputMode: 'numeric', onBlur: recalcularPrazo, ajuda: 'Preencha dois dos três e o terceiro é calculado.' })}
          {campo('data_fim_contratual', 'Fim contratual', { type: 'date', onBlur: recalcularPrazo })}
        </div>
      </section>

      <section className="card stack-3">
        <h2>Responsáveis e local</h2>
        <div className="grade-form">
          {campo('fiscal_nome', 'Fiscal')}
          {campo('responsavel_tecnico', 'Responsável técnico')}
          {campo('art', 'ART')}
          {campo('cno', 'CNO')}
          {campo('endereco', 'Endereço', { className: 'col-2' })}
          {campo('bairro', 'Bairro')}
          {campo('cidade', 'Cidade')}
          {campo('uf', 'UF', { maxLength: 2 })}
          {campo('observacao', 'Observação', { type: 'textarea', className: 'col-3' })}
        </div>
      </section>

      {obra && (
        <section className="card stack-2">
          <h2>Equipe da obra</h2>
          {equipe.length === 0
            ? <p className="t-caption">Ninguém da equipe de campo nesta obra ainda.</p>
            : <ul className="stack-1" style={{ margin: 0, paddingLeft: 18 }}>
                {equipe.map((m) => <li key={m.id}>{m.nome} — <span className="t-caption">{m.funcao}</span></li>)}
              </ul>}
          {role === 'Diretoria' && <p className="t-caption">A inclusão de pessoas na equipe é feita em Cadastros › Usuários e acessos.</p>}
        </section>
      )}

      {mensagem && <div className={`aviso ${mensagem.tom}`} role="status">{mensagem.texto}</div>}

      {podeEditar && (
        <div className="row-flex" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary" onClick={() => setCancelar(true)}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
      )}

      <Confirmar aberto={cancelar} titulo="Descartar alterações?" texto="O que você mudou neste formulário não será salvo."
        rotuloOk="Descartar" perigoso onOk={() => { setCancelar(false); onCancelar() }} onCancelar={() => setCancelar(false)} />
    </form>
  )
}
