// Estado global pequeno: quem está logado e qual empresa está escolhida no topo.
// A empresa escolhida filtra tudo; a camada de dados recebe o empresaId daqui,
// as telas não passam o filtro na mão.
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { listarEmpresas } from './dados'

const SessaoContext = createContext(null)

export function SessaoProvider({ profile, onSair, children }) {
  const [empresas, setEmpresas] = useState([])
  const [empresaId, setEmpresaId] = useState('') // '' = Todas

  useEffect(() => {
    listarEmpresas({ profile, empresaId: '' }).then(({ data }) => setEmpresas(data ?? []))
  }, [profile])

  // ctx = o que a camada de dados precisa para recortar (perfil + empresa do topo).
  const ctx = useMemo(() => ({ profile, empresaId }), [profile, empresaId])

  return (
    <SessaoContext.Provider value={{ profile, empresas, empresaId, setEmpresaId, onSair, ctx }}>
      {children}
    </SessaoContext.Provider>
  )
}

export function useSessao() {
  return useContext(SessaoContext)
}
