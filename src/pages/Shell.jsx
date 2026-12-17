// A moldura do app, igual para todos os perfis: barra superior, menu lateral
// (computador), barra inferior (celular) e o botão do Assistente.
// O que muda por perfil (menu, tela inicial, Cadastros) vem de lib/perfis.js.
import { lazy, Suspense, useEffect, useState } from 'react'
import { useSessao } from '../lib/SessaoContext'
import { menuDoPerfil, navMobile, telaInicial, podeAbrirTela, abasCadastroDoPerfil } from '../lib/perfis'
import { Icon, Gaveta, Erro, Logo, Carregando, Botao } from '../components'
import { listarAvisos } from '../lib/dados'

// Cada tela é carregada só quando abre: o app inicial fica leve no celular.
const Painel = lazy(() => import('../screens/painel'))
const Obras = lazy(() => import('../screens/obras'))
const Obra = lazy(() => import('../screens/obra'))
const Solicitacoes = lazy(() => import('../screens/solicitacoes'))
const NovaSolicitacao = lazy(() => import('../screens/nova-solicitacao'))
const Cotacoes = lazy(() => import('../screens/cotacoes'))
const MapaCotacao = lazy(() => import('../screens/mapa-cotacao'))
const Ordens = lazy(() => import('../screens/ordens'))
const Notas = lazy(() => import('../screens/notas'))
const Contratos = lazy(() => import('../screens/contratos'))
const ContasPagar = lazy(() => import('../screens/pagar'))
const ContasReceber = lazy(() => import('../screens/receber'))
const FluxoCaixa = lazy(() => import('../screens/fluxo'))
const Aprovacoes = lazy(() => import('../screens/aprovacoes'))
const Relatorios = lazy(() => import('../screens/relatorios'))
const Cadastros = lazy(() => import('../screens/cadastros'))
const MeuPerfil = lazy(() => import('../screens/perfil'))
const Assistente = lazy(() => import('../screens/assistente'))

const TELAS = {
  painel: Painel, obras: Obras, obra: Obra,
  solicitacoes: Solicitacoes, 'nova-solicitacao': NovaSolicitacao,
  cotacoes: Cotacoes, 'mapa-cotacao': MapaCotacao, ordens: Ordens, notas: Notas, contratos: Contratos,
  pagar: ContasPagar, receber: ContasReceber, fluxo: FluxoCaixa,
  aprovacoes: Aprovacoes, relatorios: Relatorios, cadastros: Cadastros, perfil: MeuPerfil,
}

function useLargura() {
  const [desktop, setDesktop] = useState(() => window.innerWidth >= 900)
  useEffect(() => {
    const f = () => setDesktop(window.innerWidth >= 900)
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return desktop
}

export default function Shell() {
  const { profile, empresas, empresaId, setEmpresaId, onSair, ctx } = useSessao()
  const role = profile.role
  const desktop = useLargura()
  const [route, setRoute] = useState({ screen: telaInicial(role), params: {}, n: 0 })
  const [menuMin, setMenuMin] = useState(false)
  const [abertos, setAbertos] = useState(() => new Set(['compras', 'financeiro']))
  const [menuUsuario, setMenuUsuario] = useState(false)
  const [avisos, setAvisos] = useState(false)
  const [listaAvisos, setListaAvisos] = useState([])
  const [menuMobile, setMenuMobile] = useState(false)
  const [assistente, setAssistente] = useState(false)
  const [busca, setBusca] = useState('')

  useEffect(() => { listarAvisos(ctx).then(({ data }) => setListaAvisos(data ?? [])) }, [route.n, ctx])

  const goto = (screen, params = {}) => {
    setRoute((r) => ({ screen, params, n: r.n + 1 }))
    setMenuMobile(false)
    window.scrollTo(0, 0)
  }

  const menu = menuDoPerfil(role)
  const temCadastros = abasCadastroDoPerfil(role).length > 0
  const Tela = TELAS[route.screen]
  const permitido = podeAbrirTela(role, route.screen)
  const atual = (tela) => route.screen === tela || (tela === 'obras' && route.screen === 'obra')

  const alternar = (id) => {
    const n = new Set(abertos)
    if (n.has(id)) n.delete(id); else n.add(id)
    setAbertos(n)
  }

  function itemMenu(item) {
    if (!item.filhos) {
      return (
        <button key={item.id} aria-current={atual(item.tela)} onClick={() => goto(item.tela)} title={menuMin ? item.rotulo : undefined}>
          <Icon nome={item.icone} />{!menuMin && item.rotulo}
        </button>
      )
    }
    const aberto = abertos.has(item.id) && !menuMin
    const algumAtivo = item.filhos.some((f) => atual(f.tela))
    return (
      <div key={item.id}>
        <button aria-expanded={aberto} aria-current={menuMin && algumAtivo}
          onClick={() => (menuMin ? goto(item.filhos[0].tela) : alternar(item.id))} title={menuMin ? item.rotulo : undefined}>
          <Icon nome={item.icone} />
          {!menuMin && <><span style={{ flex: 1 }}>{item.rotulo}</span><Icon nome={aberto ? 'baixo' : 'direita'} tamanho={16} /></>}
        </button>
        {aberto && (
          <div className="sub">
            {item.filhos.map((f) => (
              <button key={f.id} aria-current={atual(f.tela)} onClick={() => goto(f.tela)}>{f.rotulo}</button>
            ))}
          </div>
        )}
      </div>
    )
  }

  function cliqueMobile(item) {
    if (item.acao === 'assistente') return setAssistente(true)
    if (item.acao === 'menu') return setMenuMobile(true)
    goto(item.tela, item.params)
  }

  return (
    <div className="app" data-desktop={desktop ? '1' : '0'} data-menu-min={menuMin ? '1' : '0'}>
      <header className="topbar">
        {desktop && (
          <button className="btn btn-ghost btn-icon" onClick={() => setMenuMin(!menuMin)}
            aria-label={menuMin ? 'Expandir menu' : 'Recolher menu'}>
            <Icon nome={menuMin ? 'expandir' : 'colapsar'} />
          </button>
        )}
        <Logo tipo={desktop ? "completo" : "simbolo"} altura={desktop ? 40 : 34} />

        {empresas.length > 1 && (
          <select className="ipt" style={{ width: 'auto', minWidth: desktop ? 190 : 110 }} aria-label="Empresa"
            value={empresaId} onChange={(e) => setEmpresaId(e.target.value)}>
            <option value="">{desktop ? 'Todas as empresas' : 'Todas'}</option>
            {empresas.map((e) => <option key={e.id} value={e.id}>{e.nome_curto}</option>)}
          </select>
        )}

        {desktop ? (
          <form className="busca" role="search" onSubmit={(e) => { e.preventDefault(); goto('obras', { busca }) }}>
            <input className="ipt" type="search" placeholder="Buscar obra por nome ou código" aria-label="Buscar"
              value={busca} onChange={(e) => setBusca(e.target.value)} />
          </form>
        ) : <span className="espaco" />}
        {desktop && <span className="espaco" />}

        {temCadastros && (
          <button className="btn btn-ghost btn-icon" aria-label="Cadastros" title="Cadastros"
            aria-current={route.screen === 'cadastros'} onClick={() => goto('cadastros')}>
            <Icon nome="config" />
          </button>
        )}
        <div style={{ position: 'relative' }}>
          <button className="btn btn-ghost btn-icon" aria-label={`Avisos${listaAvisos.length ? ` (${listaAvisos.length})` : ''}`} onClick={() => setAvisos(!avisos)} style={{ position: 'relative' }}>
            <Icon nome="sino" />
            {listaAvisos.length > 0 && <span className="dot vermelho" style={{ position: 'absolute', top: 8, right: 8 }} />}
          </button>
          {avisos && (
            <div className="menu-pop" style={{ padding: 8, minWidth: 280 }} onClick={() => setAvisos(false)}>
              {listaAvisos.length === 0 ? <p className="t-caption" style={{ padding: 8 }}>Nenhum aviso agora.</p> : listaAvisos.map((a) => (
                <button key={a.texto} onClick={() => a.tela && goto(a.tela)} style={{ alignItems: 'flex-start', whiteSpace: 'normal', textAlign: 'left' }}>
                  <span className={`dot ${a.tom === 'danger' ? 'vermelho' : a.tom === 'warn' ? 'amarelo' : 'azul'}`} style={{ marginTop: 6 }} />{a.texto}
                </button>
              ))}
            </div>
          )}
        </div>
        <div style={{ position: 'relative' }}>
          <Botao className="btn btn-ghost" onClick={() => setMenuUsuario(!menuUsuario)} aria-expanded={menuUsuario}
            aria-label={`Usuário ${profile.nome}`}>
            <Icon nome="usuario" />
            {desktop && <span style={{ color: 'var(--text)' }}>{profile.nome}</span>}
          </Botao>
          {menuUsuario && (
            <div className="menu-pop" onClick={() => setMenuUsuario(false)}>
              <p className="t-caption" style={{ padding: '6px 10px' }}>{profile.nome} · {role}</p>
              <button onClick={() => goto('perfil')}><Icon nome="usuario" tamanho={18} />Meu perfil</button>
              <button onClick={onSair}><Icon nome="sair" tamanho={18} />Sair</button>
            </div>
          )}
        </div>
      </header>

      <nav className="sidebar" aria-label="Menu principal">
        {menu.map(itemMenu)}
      </nav>

      <main className="app-body">
        <div className="conteudo" key={empresaId}>
          {Tela && permitido
            ? <Suspense fallback={<Carregando />}><Tela key={route.n} goto={goto} params={route.params} /></Suspense>
            : <Erro texto="Você não tem acesso a esta informação." />}
        </div>
      </main>

      <nav className="bottom-nav" aria-label="Menu">
        {navMobile(role).map((item) => (
          <button key={item.id} onClick={() => cliqueMobile(item)}
            aria-current={!item.acao && atual(item.tela) && !item.params}>
            <Icon nome={item.icone} />
            {item.rotulo}
          </button>
        ))}
      </nav>

      <button className="fab" aria-label="Abrir o Assistente" onClick={() => setAssistente(true)}>
        <Icon nome="assistente" tamanho={24} />
      </button>

      <Gaveta aberta={menuMobile} titulo="Menu" onFechar={() => setMenuMobile(false)}>
        <div className="stack-1">
          {menu.flatMap((i) => (i.filhos ? i.filhos.map((f) => ({ ...f, grupo: i.rotulo })) : [i])).map((i) => (
            <button key={i.id} className="btn btn-secondary" style={{ justifyContent: 'flex-start' }} onClick={() => goto(i.tela)}>
              {i.grupo ? `${i.grupo} › ${i.rotulo}` : i.rotulo}
            </button>
          ))}
          {temCadastros && <Botao className="btn btn-secondary" style={{ justifyContent: 'flex-start' }} onClick={() => goto('cadastros')}>Cadastros</Botao>}
        </div>
      </Gaveta>

      {assistente && <Suspense fallback={null}><Assistente aberto={assistente} onFechar={() => setAssistente(false)} goto={goto} /></Suspense>}
    </div>
  )
}
