// Peças reutilizáveis da interface. Ícones são SVG inline (nada de emoji).
import { useEffect, useRef, useState } from 'react'

const PATHS = {
  painel: 'M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z',
  obras: 'M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6',
  compras: 'M6 6h15l-1.5 9h-12zM6 6 5 3H2M9 20a1 1 0 1 0 0 .01M18 20a1 1 0 1 0 0 .01',
  financeiro: 'M3 7h18v12H3zM3 10h18M7 15h4',
  aprovar: 'M9 12l2 2 4-4M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  relatorio: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  config: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  sino: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  busca: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  usuario: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  sair: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  mais: 'M12 5v14M5 12h14',
  baixo: 'M6 9l6 6 6-6',
  direita: 'M9 18l6-6-6-6',
  esquerda: 'M15 18l-6-6 6-6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  fechar: 'M18 6 6 18M6 6l12 12',
  arquivo: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  assistente: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM8 10h.01M12 10h.01M16 10h.01',
  calendario: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM16 2v4M8 2v4M3 10h18',
  camera: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  alerta: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
  filtro: 'M22 3H2l8 9.5V19l4 2v-8.5z',
  relogio: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  prancheta: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 2h6v4H9z',
  pasta: 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z',
  lista: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  lapis: 'M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z',
  colapsar: 'M11 17l-5-5 5-5M18 17l-5-5 5-5',
  expandir: 'M13 17l5-5-5-5M6 17l5-5-5-5',
}

export function Icon({ nome, tamanho = 20, titulo }) {
  const d = PATHS[nome] ?? PATHS.arquivo
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden={titulo ? undefined : 'true'} role={titulo ? 'img' : undefined}>
      {titulo && <title>{titulo}</title>}
      <path d={d} />
    </svg>
  )
}

export function PageHeader({ titulo, subtitulo, acoes, voltar }) {
  return (
    <div className="row-between" style={{ marginBottom: 'var(--s4)' }}>
      <div className="row-flex" style={{ flexWrap: 'nowrap', minWidth: 0 }}>
        {voltar && (
          <button className="btn btn-ghost btn-icon" onClick={voltar} aria-label="Voltar">
            <Icon nome="esquerda" />
          </button>
        )}
        <div style={{ minWidth: 0 }}>
          <h1>{titulo}</h1>
          {subtitulo && <p className="t-caption" style={{ marginTop: 2 }}>{subtitulo}</p>}
        </div>
      </div>
      {acoes && <div className="row-flex">{acoes}</div>}
    </div>
  )
}

export function Chip({ tom = 'neutro', children }) {
  return <span className={`chip ${tom === 'neutro' ? '' : tom}`}>{children}</span>
}

/** Os três estados de toda tela que busca dado. */
export function Carregando({ linhas = 3, altura = 72 }) {
  return (
    <div className="stack-2" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: linhas }, (_, i) => <div key={i} className="esqueleto" style={{ height: altura }} />)}
    </div>
  )
}

export function Vazio({ icone = 'lista', texto, acao }) {
  return (
    <div className="estado">
      <Icon nome={icone} tamanho={32} />
      <p>{texto}</p>
      {acao}
    </div>
  )
}

export function Erro({ texto, tentarDeNovo }) {
  return (
    <div className="estado" role="alert">
      <Icon nome="alerta" tamanho={32} />
      <p>{texto || 'Não foi possível carregar. Verifique sua conexão e tente de novo.'}</p>
      {tentarDeNovo && <button className="btn btn-secondary btn-sm" onClick={tentarDeNovo}>Tentar de novo</button>}
    </div>
  )
}

/** Aviso de módulo que nasce numa entrega futura (o mock completo vem na Etapa 4). */
export function EmBreve({ entrega, texto }) {
  return (
    <div className="aviso info">
      <Icon nome="relogio" />
      <div>
        <strong>Entrega {entrega}.</strong> {texto}
      </div>
    </div>
  )
}

export function Abas({ abas, ativa, onTrocar }) {
  const ref = useRef(null)
  // No celular a fileira de abas rola para o lado: a aba ativa precisa ficar à vista.
  useEffect(() => {
    const el = ref.current?.querySelector('[aria-selected="true"]')
    if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [ativa])
  return (
    <div className="abas" role="tablist" ref={ref}>
      {abas.map((a) => (
        <button key={a.id} role="tab" aria-selected={ativa === a.id} disabled={a.desabilitada}
          onClick={() => onTrocar(a.id)} title={a.desabilitada ? (a.motivo ?? 'Em breve') : undefined}>
          {a.rotulo}
          {a.desabilitada && <span className="em-breve">{a.motivo ?? 'Em breve'}</span>}
        </button>
      ))}
    </div>
  )
}

// Gavetas podem abrir uma por cima da outra ("+ Novo" dentro de um formulário):
// o Esc fecha só a de cima.
const pilhaEsc = []
function useEsc(aberto, onFechar) {
  const fechar = useRef(onFechar)
  useEffect(() => { fechar.current = onFechar })
  useEffect(() => {
    if (!aberto) return
    const eu = {}
    pilhaEsc.push(eu)
    const f = (e) => { if (e.key === 'Escape' && pilhaEsc.at(-1) === eu) fechar.current() }
    window.addEventListener('keydown', f)
    return () => { window.removeEventListener('keydown', f); pilhaEsc.splice(pilhaEsc.indexOf(eu), 1) }
  }, [aberto])
}

export function Gaveta({ aberta, titulo, onFechar, children, rodape }) {
  useEsc(aberta, onFechar)
  if (!aberta) return null
  return (
    <>
      <div className="veu" onClick={onFechar} />
      <aside className="gaveta" role="dialog" aria-modal="true" aria-label={titulo}>
        <header>
          <h2>{titulo}</h2>
          <button className="btn btn-ghost btn-icon" onClick={onFechar} aria-label="Fechar"><Icon nome="fechar" /></button>
        </header>
        <div className="corpo">{children}</div>
        {rodape && <footer>{rodape}</footer>}
      </aside>
    </>
  )
}

/**
 * Botão de ação. Se `onClick` devolve uma promessa (salvar, aprovar, dar baixa), o botão trava
 * e mostra "Salvando…" até ela voltar: clique duplo não duplica ordem, pagamento nem aprovação.
 */
export function Botao({ onClick, disabled, children, rotuloOcupado = 'Salvando…', ...props }) {
  const [ocupado, setOcupado] = useState(false)
  const trava = useRef(false)
  const vivo = useRef(true)
  useEffect(() => { vivo.current = true; return () => { vivo.current = false } }, [])
  async function clicar(e) {
    if (trava.current) return
    const r = onClick?.(e)
    if (r && typeof r.then === 'function') {
      trava.current = true
      setOcupado(true)
      try { await r } finally {
        trava.current = false
        if (vivo.current) setOcupado(false)
      }
    }
  }
  return <button {...props} disabled={disabled || ocupado} aria-busy={ocupado || undefined} onClick={clicar}>{ocupado ? rotuloOcupado : children}</button>
}

export function Confirmar({ aberto, titulo, texto, rotuloOk = 'Confirmar', perigoso, onOk, onCancelar }) {
  useEsc(aberto, onCancelar)
  if (!aberto) return null
  return (
    <>
      <div className="veu" onClick={onCancelar} />
      <div className="dialogo" role="alertdialog" aria-modal="true" aria-label={titulo}>
        <h2>{titulo}</h2>
        <p>{texto}</p>
        <div className="row-flex" style={{ justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={onCancelar}>Cancelar</button>
          <Botao className={`btn ${perigoso ? 'btn-danger' : 'btn-primary'}`} onClick={onOk}>{rotuloOk}</Botao>
        </div>
      </div>
    </>
  )
}

export function Barra({ valor, tom }) {
  const v = Math.max(0, Math.min(100, Number(valor) || 0))
  return <div className={`barra ${tom ?? ''}`}><span style={{ width: `${v}%` }} /></div>
}

/** Campo com rótulo sempre visível e erro do lado do campo. */
export function Campo({ id, rotulo, obrigatorio, erro, ajuda, className, children }) {
  return (
    <div className={`campo ${className ?? ''}`}>
      <label htmlFor={id}>{rotulo}{obrigatorio && <span className="obrig"> *</span>}</label>
      {children}
      {erro ? <span className="erro" id={`${id}-erro`}>{erro}</span> : ajuda && <span className="ajuda">{ajuda}</span>}
    </div>
  )
}

/**
 * Logo ABCON. Os PNGs são quadrados com muita margem branca: a caixa recorta
 * a margem (object-fit) para o desenho ocupar o espaço.
 * tipo 'completo' = símbolo + nome; 'simbolo' = só o símbolo.
 */
export function Logo({ tipo = 'completo', altura = 40 }) {
  const completo = tipo === 'completo'
  const largura = completo ? Math.round(altura * 2.3) : altura
  return (
    <span className={`logo-box ${completo ? '' : 'simbolo'}`} style={{ width: largura, height: altura }}>
      <img src={completo ? '/logo-abcon-19.png' : '/logo-abcon-31.png'} alt="ABCON" />
    </span>
  )
}

/**
 * Busca dado e guarda os três estados. `buscar` devolve { data, erro } (camada de dados).
 * Recarrega quando `deps` mudam; `recarregar()` busca de novo depois de salvar.
 */
export function useDados(buscar, deps = []) {
  const [estado, setEstado] = useState({ carregando: true, erro: null, data: null, de: null })
  const [versao, setVersao] = useState(0)
  const chave = [...deps, versao]
  useEffect(() => {
    let vivo = true
    setEstado((e) => ({ ...e, carregando: true, erro: null }))
    buscar().then(({ data, erro }) => { if (vivo) setEstado({ carregando: false, erro, data, de: chave }) })
    return () => { vivo = false }
  }, chave)
  // No primeiro desenho depois de mudar o que se busca, o efeito ainda não rodou:
  // o dado guardado é da busca anterior, então ainda está carregando.
  const atual = estado.de !== null && estado.de.length === chave.length && estado.de.every((d, i) => Object.is(d, chave[i]))
  const { de: _de, ...resto } = estado
  return { ...resto, carregando: estado.carregando || !atual, recarregar: () => setVersao((v) => v + 1) }
}

/** Mostra carregando/erro; senão chama `children(data)` — que pode ser null quando a busca não achou nada. */
export function Conteudo({ dados, linhas = 3, altura = 44, vazio, children }) {
  if (dados.erro) return <Erro texto={dados.erro} tentarDeNovo={dados.recarregar} />
  // Ainda sem dado nenhum desta busca nem de antes: esqueleto, nunca children() com sobra.
  if (dados.carregando && (dados.data === null || dados.data === undefined)) return <Carregando linhas={linhas} altura={altura} />
  if (vazio && !dados.carregando && (!dados.data || dados.data.length === 0)) return vazio
  return children(dados.data)
}

/** Mensagem de retorno depois de uma ação (sucesso/erro), com fechar. */
export function Mensagem({ msg, onFechar }) {
  if (!msg) return null
  return (
    <div className={`aviso ${msg.tom}`} role={msg.tom === 'danger' ? 'alert' : 'status'}>
      <Icon nome={msg.tom === 'danger' ? 'alerta' : 'aprovar'} />
      <div style={{ flex: 1 }}>{msg.texto}</div>
      {onFechar && <button className="btn btn-ghost btn-icon btn-sm" onClick={onFechar} aria-label="Fechar aviso"><Icon nome="fechar" tamanho={16} /></button>}
    </div>
  )
}

/** Número grande do topo (Painel, Contas). */
export function Numero({ rotulo, valor, nota, tom }) {
  return (
    <div className="card stack-1">
      <span className="t-micro">{rotulo}</span>
      <span className={`numero-grande ${tom ? `t-${tom}` : ''}`}>{valor}</span>
      {nota && <span className="t-caption">{nota}</span>}
    </div>
  )
}

/**
 * Lista que é tabela no computador e cartões no celular.
 * colunas: [{ id, rotulo, num, render(linha), mobile: false para esconder no cartão }].
 * selecao: { ids: Set, alternar(id), todos(ids) } opcional.
 */
export function Tabela({ colunas, linhas, onAbrir, selecao, classeLinha, chave = 'id', rodape, vazio = 'Nada encontrado com esses filtros.' }) {
  // Linha que abre algo também abre pelo teclado (Enter ou espaço), não só pelo mouse.
  const teclado = (l) => (onAbrir ? {
    tabIndex: 0,
    onKeyDown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); onAbrir(l) } },
  } : {})
  if (linhas.length === 0) return <Vazio icone="lista" texto={vazio} />
  const marcavel = (l) => !selecao?.pode || selecao.pode(l)
  const tudo = selecao && linhas.filter(marcavel).length > 0 && linhas.filter(marcavel).every((l) => selecao.ids.has(l[chave]))
  return (
    <>
      <div className="tbl-wrap so-desktop">
        <table className="tbl">
          <thead>
            <tr>
              {selecao && <th style={{ width: 36 }}><input type="checkbox" aria-label="Selecionar todas" checked={!!tudo}
                onChange={() => selecao.todos(tudo ? [] : linhas.filter(marcavel).map((l) => l[chave]))} /></th>}
              {colunas.map((c) => <th key={c.id} className={c.num ? 'num' : ''}>{c.rotulo}</th>)}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l[chave]} className={`${onAbrir ? 'clicavel' : ''} ${classeLinha?.(l) ?? ''}`} onClick={onAbrir ? () => onAbrir(l) : undefined} {...teclado(l)}>
                {selecao && <td onClick={(e) => e.stopPropagation()}>{marcavel(l) && <input type="checkbox" aria-label="Selecionar" checked={selecao.ids.has(l[chave])} onChange={() => selecao.alternar(l[chave])} />}</td>}
                {colunas.map((c) => <td key={c.id} className={c.num ? 'num' : ''}>{c.render ? c.render(l) : l[c.id]}</td>)}
              </tr>
            ))}
          </tbody>
          {rodape && <tfoot>{rodape}</tfoot>}
        </table>
      </div>
      <div className="so-mobile stack-1">
        {linhas.map((l) => (
          <div key={l[chave]} className={`card cartao-linha ${classeLinha?.(l) ?? ''}`} onClick={onAbrir ? () => onAbrir(l) : undefined} role={onAbrir ? 'button' : undefined} {...teclado(l)}>
            {selecao && marcavel(l) && <input type="checkbox" aria-label="Selecionar" checked={selecao.ids.has(l[chave])} onClick={(e) => e.stopPropagation()} onChange={() => selecao.alternar(l[chave])} />}
            <dl>
              {colunas.filter((c) => c.mobile !== false).map((c) => (
                <div key={c.id}><dt>{c.rotulo}</dt><dd className={c.num ? 't-num' : ''}>{c.render ? c.render(l) : l[c.id]}</dd></div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </>
  )
}

/** Conjunto de ids selecionados (para ações em lote). */
export function useSelecao() {
  const [ids, setIds] = useState(() => new Set())
  return {
    ids,
    alternar: (id) => setIds((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n }),
    todos: (lista) => setIds(new Set(lista)),
    limpar: () => setIds(new Set()),
  }
}

/** Botões de alternar (filtro de situação, visão, período). */
export function Alternador({ opcoes, valor, onTrocar, rotulo }) {
  return (
    <div className="row-flex" role="group" aria-label={rotulo} style={{ gap: 'var(--s2)' }}>
      {opcoes.map((o) => {
        const id = typeof o === 'string' ? o : o.id
        const txt = typeof o === 'string' ? o : o.rotulo
        const ativo = Array.isArray(valor) ? valor.includes(id) : valor === id
        return <button key={id} className={`btn btn-sm ${ativo ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={ativo} onClick={() => onTrocar(id)}>{txt}</button>
      })}
    </div>
  )
}
