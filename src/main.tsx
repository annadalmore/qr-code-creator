import { createRoot } from 'react-dom/client'
import { useState, useEffect } from 'react'
import { db, unseal } from './db'
import Dashboard from './Dashboard'
import './index.css'
import './portal.css'

function Login() {
  const [owner, set] = useState(false)
  const [reset, change] = useState(location.pathname === '/reset')
  const [info, tell] = useState('Verificando sessão…')
  const [busy, wait] = useState(false)
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') change(true)
      if (!session) {
        set(false)
        tell('')
        return
      }
      setTimeout(async () => {
        const { data } = await db.from('tools_owner').select('id').single()
        set(data?.id === session.user.id)
        tell(data ? '' : 'Acesso restrito ao administrador.')
      }, 0)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  if (owner && !reset) return <Dashboard />
  return (
    <main className="center">
      <form
        className="box stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          const email = String(form.get('email')),
            password = String(form.get('password'))
          wait(true)
          const forgot =
            (e.nativeEvent as SubmitEvent).submitter?.id === 'forgot'
          try {
            if (reset && owner) {
              const { error } = await db.auth.updateUser({ password })
              if (error) throw error
              history.replaceState(null, '', '/')
              change(false)
            } else if (forgot) {
              const { error } = await db.auth.resetPasswordForEmail(email, {
                redirectTo: location.origin + '/reset',
              })
              if (error) throw error
              tell('Confira o e-mail e abra o link neste navegador.')
            } else {
              const { error } = await db.auth.signInWithPassword({
                email,
                password,
              })
              if (error) throw error
            }
          } catch {
            tell(
              'Não foi possível concluir. Confira os dados e tente novamente.',
            )
          } finally {
            wait(false)
          }
        }}
      >
        <Brand />
        <h1>{reset && owner ? 'Nova senha' : 'Área privada'}</h1>
        {!(reset && owner) && (
          <label>
            E-mail
            <input type="email" name="email" autoComplete="username" required />
          </label>
        )}
        <label>
          Senha
          <input
            type="password"
            name="password"
            autoComplete={reset ? 'new-password' : 'current-password'}
            required
            minLength={reset ? 10 : 1}
          />
        </label>
        <button disabled={busy}>
          {reset && owner ? 'Salvar senha' : 'Entrar'}
        </button>
        {!reset && (
          <button className="soft" id="forgot" formNoValidate disabled={busy}>
            Esqueci a senha
          </button>
        )}
        <p role="status">{info}</p>
      </form>
    </main>
  )
}
export function Brand() {
  return (
    <strong className="brand">
      <b>A</b> Alvim Tools
    </strong>
  )
}
function Public({ mode, id }: { mode: string; id: string }) {
  const [pin, set] = useState(''),
    [info, tell] = useState(''),
    [busy, wait] = useState(false)
  const [result, show] = useState<{
    text?: string
    image?: string
    name?: string
    url?: string
  }>()
  const secret = mode === 'secret'
  async function reveal() {
    wait(true)
    try {
      const hash = location.hash.slice(1)
      if (secret && !/^[A-Za-z0-9+/]{43}=$/.test(hash)) throw Error()
      const { data, error } = await db.rpc('tools_open', {
        code: id,
        mode,
        pin: pin || null,
      })
      if (error || !data) throw Error()
      if (secret) {
        history.replaceState(null, '', location.pathname)
        show(JSON.parse(await unseal(data, hash)))
      } else if (mode === 'link') {
        const url = new URL(data)
        if (!['http:', 'https:'].includes(url.protocol)) throw Error()
        location.replace(url.href)
      } else {
        const file = JSON.parse(data)
        show({
          name: file.name,
          url: URL.createObjectURL(
            new Blob(
              [Uint8Array.from(atob(file.content), (x) => x.charCodeAt(0))],
              { type: 'application/octet-stream' },
            ),
          ),
        })
      }
    } catch {
      tell('Link indisponível, expirado ou senha incorreta.')
    } finally {
      wait(false)
    }
  }
  return (
    <main className="center">
      <div className="box stack">
        <Brand />
        <h1>
          {secret
            ? 'Mensagem secreta'
            : mode === 'link'
              ? 'Abrir link'
              : 'Arquivo compartilhado'}
        </h1>
        {result ? (
          <>
            {result.text && (
              <p style={{ whiteSpace: 'pre-wrap' }}>{result.text}</p>
            )}
            {result.image && <img src={result.image} alt="Anexo" />}
            {result.url && (
              <a href={result.url} download={result.name}>
                Baixar {result.name}
              </a>
            )}
            {secret && (
              <button onClick={() => location.reload()}>Fechar mensagem</button>
            )}
          </>
        ) : (
          <>
            {secret ? (
              <p>
                Você poderá abrir esta mensagem uma única vez. Ao revelar, ela
                será removida do servidor.
              </p>
            ) : (
              <label>
                Senha, se solicitada
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => set(e.target.value)}
                />
              </label>
            )}
            <button disabled={busy} onClick={reveal}>
              {secret ? 'Revelar mensagem' : 'Continuar'}
            </button>
            <span role="status">{info}</span>
          </>
        )}
      </div>
    </main>
  )
}
const match = location.pathname.match(/^\/(m|q|f)\/([a-f0-9-]{36})$/)
document.documentElement.classList.toggle(
  'dark',
  localStorage.getItem('theme') === 'dark',
)
createRoot(document.getElementById('root')!).render(
  match ? (
    <Public
      mode={match[1] === 'm' ? 'secret' : match[1] === 'q' ? 'link' : 'file'}
      id={match[2]}
    />
  ) : (
    <Login />
  ),
)
