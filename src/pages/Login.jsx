import { useState } from 'react'
import { entrarComSenha, entrarComoDemo, criarConta, pedirNovaSenha, trocarSenha, avisoDoLinkDoEmail, usuariosDemo, SENHA_MINIMA, USAR_MOCK } from '../lib/dados'
import { Campo, Logo } from '../components'

const TITULO = { entrar: 'Entrar', criar: 'Criar conta', esqueci: 'Esqueci a senha', nova: 'Criar nova senha' }
const BOTAO = { entrar: 'Entrar', criar: 'Criar conta', esqueci: 'Enviar link', nova: 'Salvar nova senha' }

// modoInicial 'nova': a pessoa voltou pelo link do e-mail de "esqueci a senha".
export default function Login({ onEntrou, onDesistir, modoInicial = 'entrar' }) {
  const [modo, setModo] = useState(modoInicial) // entrar | criar | esqueci | nova
  const [form, setForm] = useState({ nome: '', email: '', senha: '' })
  const [erro, setErro] = useState(avisoDoLinkDoEmail)
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function enviar(e) {
    e.preventDefault()
    setErro(''); setAviso('')
    setEnviando(true)
    if (modo === 'esqueci') {
      const r = await pedirNovaSenha(form.email)
      setEnviando(false)
      if (r.erro) return setErro(r.erro)
      setAviso('Se este e-mail tiver conta, você vai receber um link para criar uma nova senha.')
      return
    }
    const r = modo === 'entrar' ? await entrarComSenha(form.email, form.senha)
      : modo === 'nova' ? await trocarSenha(form.senha)
      : await criarConta(form)
    setEnviando(false)
    if (r.erro) return setErro(r.erro)
    onEntrou(r.data)
  }

  async function demo(id) {
    const r = await entrarComoDemo(id)
    if (!r.erro) onEntrou(r.data)
  }

  return (
    <div className="app login">
      <div className="stack-3" style={{ width: 'min(420px, 100%)' }}>
        <form className="card stack-3" onSubmit={enviar} noValidate>
          <Logo altura={56} />
          <div>
            <h1 style={{ fontSize: 20 }}>
              {TITULO[modo]}
            </h1>
            <p className="t-caption">Gestão de Obras ABCON</p>
          </div>

          {modo === 'criar' && (
            <Campo id="nome" rotulo="Nome">
              <input id="nome" className="ipt" value={form.nome} onChange={set('nome')} autoComplete="name" />
            </Campo>
          )}
          {modo !== 'nova' && (
            <Campo id="email" rotulo="E-mail">
              <input id="email" type="email" className="ipt" value={form.email} onChange={set('email')} autoComplete="email" />
            </Campo>
          )}
          {modo !== 'esqueci' && (
            <Campo id="senha" rotulo={modo === 'nova' ? 'Nova senha' : 'Senha'} ajuda={modo === 'entrar' ? undefined : `Pelo menos ${SENHA_MINIMA} caracteres.`}>
              <input id="senha" type="password" className="ipt" value={form.senha} onChange={set('senha')}
                autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} />
            </Campo>
          )}

          {erro && <div className="aviso danger" role="alert">{erro}</div>}
          {aviso && <div className="aviso info" role="status">{aviso}</div>}

          <button className="btn btn-primary" type="submit" disabled={enviando}>
            {enviando ? 'Aguarde…' : BOTAO[modo]}
          </button>

          <div className="row-between">
            {modo === 'entrar' ? (
              <>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModo('criar')}>Criar conta</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModo('esqueci')}>Esqueci a senha</button>
              </>
            ) : (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => (modo === 'nova' ? onDesistir() : setModo('entrar'))}>Voltar para Entrar</button>
            )}
          </div>
        </form>

        {USAR_MOCK && (
          <div className="card stack-2">
            <p className="t-micro">Modo demonstração — entrar como</p>
            <div className="row-flex" style={{ gap: 8 }}>
              {usuariosDemo().map((u) => (
                <button key={u.id} className="btn btn-secondary btn-sm" onClick={() => demo(u.id)}>
                  {u.nome} · {u.role}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
