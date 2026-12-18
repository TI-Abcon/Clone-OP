// Estado global pequeno: quem está logado e qual empresa está escolhida no topo.
// A empresa escolhida filtra tudo; a camada de dados recebe o empresaId daqui,
// as telas não passam o filtro na mão.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { listarEmpresas } from './dados'

const SessaoContext = createContext(null)

export function SessaoProvider({ profile, onSair, children }) {
  const [empresas, setEmpresas] = useState([])
  const [empresaId, setEmpresaId] = useState('') // '' = Todas

  // Devolve a promessa: quem cadastra empresa nova espera a lista voltar para escolhê-la.
  const recarregarEmpresas = useCallback(
    () => listarEmpresas({ profile, empresaId: '' }).then(({ data }) => setEmpresas(data ?? [])),
    [profile])
  useEffect(() => { recarregarEmpresas() }, [recarregarEmpresas])

  // ctx = o que a camada de dados precisa para recortar (perfil + empresa do topo).
  const ctx = useMemo(() => ({ profile, empresaId }), [profile, empresaId])

  return (
    <SessaoContext.Provider value={{ profile, empresas, recarregarEmpresas, empresaId, setEmpresaId, onSair, ctx }}>
      {children}
    </SessaoContext.Provider>
  )
}

export function useSessao() {
  return useContext(SessaoContext)
}
