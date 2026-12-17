import { Logo } from '../components'

export default function Pendente({ onSair }) {
  return (
    <div className="app login">
      <div className="card stack-3">
        <Logo altura={56} />
        <h1 style={{ fontSize: 20 }}>Conta aguardando liberação</h1>
        <p>
          Sua conta foi criada e está aguardando liberação do administrador. Você receberá acesso
          assim que ele definir seu perfil.
        </p>
        <button className="btn btn-secondary" onClick={onSair}>Sair</button>
      </div>
    </div>
  )
}
