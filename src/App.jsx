// Checa o login e o perfil e mostra a tela certa:
// sem login → Login · perfil Pendente → aguardando liberação · demais → Shell.
import { useEffect, useState } from 'react'
import { obterSessao, sair } from './lib/dados'
import { SessaoProvider } from './lib/SessaoContext'
import Login from './pages/Login'
import Pendente from './pages/Pendente'
import Shell from './pages/Shell'

export default function App() {
  const [carregando, setCarregando] = useState(true)
  const [profile, setProfile] = useState(null)

  useEffect(() => {
    obterSessao().then(({ data }) => {
      setProfile(data)
      setCarregando(false)
    })
  }, [])

  const onSair = async () => {
    await sair()
    setProfile(null)
  }

  if (carregando) return <div className="app login" aria-busy="true" />
  if (!profile) return <Login onEntrou={setProfile} />
  if (profile.role === 'Pendente' || !profile.ativo) return <Pendente onSair={onSair} />

  return (
    <SessaoProvider profile={profile} onSair={onSair}>
      <Shell key={profile.id} />
    </SessaoProvider>
  )
}
