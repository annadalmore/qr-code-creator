import { useState, useEffect } from 'react'
import QRCode from 'qrcode'
import { rows, b64, seal } from './db'
import { Home, Stats, Sidebar } from './Studio'
import { lazy, Suspense } from 'react'
const App = lazy(() => import('./App'))
const titles = {
  home: 'Visão geral',
  qr: 'Criar QR Code',
  link: 'QR dinâmico',
  file: 'Arquivos',
  secret: 'Mensagem secreta',
  mail: 'Cápsula do tempo',
  stats: 'Estatísticas',
}
export type Tab = keyof typeof titles
type Kind = 'link' | 'file' | 'secret' | 'mail'
export type RecordRow = {
  recent?: string[]
  created_at: string
  id: string
  kind: Kind
  title: string
  active: boolean
  hits: number
  cap: number
  due: string
  expires: string
  daily: Record<string, number>
  last_hit: string
  lease: string
}
const path = { link: 'q', secret: 'm', file: 'f', mail: '' }
const url = (r: Pick<RecordRow, 'id' | 'kind'>) =>
  location.origin + '/' + path[r.kind] + '/' + r.id
const date = (v: string) => new Date(v).toLocaleString('pt-BR')
const local = (d: Date) =>
  new Date(d.getTime() - 60000 * d.getTimezoneOffset())
    .toISOString()
    .slice(0, 16)
const now = new Date(),
  tomorrow = new Date(now),
  limit = new Date(now)
tomorrow.setDate(now.getDate() + 1)
tomorrow.setHours(0, 0, 0, 0)
limit.setFullYear(now.getFullYear() + 10)
function Share({ value }: { value: string }) {
  const [png, set] = useState(''),
    [msg, tell] = useState('')
  useEffect(() => {
    QRCode.toDataURL(value, { width: 360 }).then(set)
  }, [value])
  return (
    <div className="box stack">
      <h2>Compartilhar</h2>
      {value.includes('#') && (
        <small>
          Copie agora. A chave de leitura não fica salva na sua conta.
        </small>
      )}
      {png && <img width="180" src={png} alt="QR Code para compartilhar" />}
      <input readOnly value={value} onFocus={(e) => e.target.select()} />
      <div className="actions">
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value)
              tell('Copiado')
            } catch {
              tell('Selecione e copie o link acima.')
            }
          }}
        >
          {msg || 'Copiar link'}
        </button>
        <a download="alvim-qr.png" href={png}>
          Baixar QR Code
        </a>
      </div>
    </div>
  )
}
export default function Dashboard() {
  const [tab, select] = useState<Tab>('home'),
    [list, set] = useState<RecordRow[]>([]),
    [share, show] = useState(''),
    [busy, wait] = useState(false),
    [msg, tell] = useState('')
  const [edit, choose] = useState<RecordRow>(),
    [initial, fill] = useState({ text: '', email: '', image: '' })
  const [version, bump] = useState(0)
  async function refresh() {
    const { data, error } = await rows()
      .select(
        'id,kind,created_at,title,active,hits,cap,due,expires,daily,last_hit,lease,recent',
      )
      .neq('kind', 'library')
      .order('created_at', { ascending: false })
    if (error) tell('Falha ao atualizar a lista.')
    else set(data)
  }
  useEffect(() => {
    queueMicrotask(refresh)
    const t = setInterval(refresh, 60000)
    return () => clearInterval(t)
  }, [])
  function go(t: Tab) {
    window.scrollTo(0, 0)
    select(t)
    choose(undefined)
    fill({ text: '', email: '', image: '' })
    tell('')
    show('')
    bump((v) => v + 1)
  }
  async function run(fn: () => Promise<void>) {
    wait(true)
    tell('')
    try {
      await fn()
      await refresh()
    } catch (e) {
      tell(
        e instanceof Error
          ? e.message
          : 'Operação não concluída. Atualize e tente novamente.',
      )
    } finally {
      wait(false)
    }
  }
  function available() {
    return 'lease.is.null,lease.lt.' + new Date().toISOString()
  }
  async function save(form: FormData) {
    const kind = tab as Kind
    const get = (name: string) => String(form.get(name) ?? '').trim()
    const file = form.get('file') as File | null
    if (file && file.size > (kind === 'file' ? 3000000 : 1500000))
      throw Error('Arquivo acima do limite.')
    const content = file?.size
      ? b64(new Uint8Array(await file.arrayBuffer()))
      : ''
    if (
      kind !== 'file' &&
      content &&
      !['image/jpeg', 'image/png', 'image/webp'].includes(file!.type)
    )
      throw Error('Use PNG, JPG ou WebP.')
    const image = content
      ? 'data:' + file!.type + ';base64,' + content
      : form.has('remove')
        ? ''
        : initial.image
    const data: Record<string, unknown> = {
      kind,
      title: get('title') || titles[kind],
    }
    let hash = ''
    if (kind === 'secret') {
      const secret = await seal(JSON.stringify({ text: get('text'), image }))
      data.data = secret.data
      hash = '#' + secret.hash
      data.expires = new Date(
        Date.now() + Number(get('minutes')) * 60000,
      ).toISOString()
    } else if (kind === 'mail') {
      data.data = JSON.stringify({
        text: get('text'),
        email: get('email'),
        image,
      })
      data.due = new Date(get('due')).toISOString()
    } else {
      if (kind === 'link') {
        const dest = new URL(get('text'))
        if (!['http:', 'https:'].includes(dest.protocol))
          throw Error('Use um destino HTTP ou HTTPS.')
        data.data = dest.href
      } else if (content)
        data.data = JSON.stringify({ name: file!.name, content })
      else if (!edit) throw Error('Selecione um arquivo.')
      if (get('pass')) data.pass = get('pass')
      else if (form.has('clear')) data.pass = null
      data.cap = Number(get('cap')) || null
      data.expires = get('expires')
        ? new Date(get('expires')).toISOString()
        : null
    }
    const query = edit
      ? rows().update(data).eq('id', edit.id).or(available())
      : rows().insert(data)
    const { data: item, error } = await query.select('id,kind').single()
    if (error) throw error
    go(tab)
    if (kind !== 'mail') show(url(item) + hash)
    tell(kind === 'mail' ? 'Cápsula agendada.' : 'Salvo.')
  }
  const links = list.filter((r) => ['link', 'file'].includes(r.kind))
  const filtered = list.filter((r) => r.kind === tab)
  return (
    <div className="shell">
      <Sidebar tab={tab} busy={busy} go={go} />
      <section className="desk">
        <header className="deskHead">
          <h1>{titles[tab]}</h1>
          <span>
            <i /> Área privada
          </span>
        </header>
        <div className="page" key={tab}>
          {tab === 'qr' ? (
            <Suspense fallback={<p>Carregando...</p>}>
              <App />
            </Suspense>
          ) : (
            <>
              {msg && <p role="status">{msg}</p>}
              {tab === 'home' ? (
                <Home list={list} go={go} />
              ) : tab === 'stats' ? (
                <Stats links={links} />
              ) : (
                <>
                  {share && <Share key={share} value={share} />}
                  <form
                    className="box stack"
                    key={version}
                    onSubmit={(e) => {
                      e.preventDefault()
                      const form = new FormData(e.currentTarget)
                      void run(() => save(form))
                    }}
                  >
                    {tab !== 'secret' && (
                      <label>
                        {tab === 'mail' ? 'Assunto' : 'Nome'}
                        <input
                          name="title"
                          required
                          maxLength={120}
                          defaultValue={edit?.title}
                        />
                      </label>
                    )}
                    {tab === 'mail' && (
                      <>
                        <label>
                          Destinatário
                          <input
                            type="email"
                            name="email"
                            required
                            defaultValue={initial.email}
                          />
                        </label>
                        <label>
                          Data e hora local
                          <input
                            type="datetime-local"
                            name="due"
                            required
                            min={local(tomorrow)}
                            max={local(limit)}
                            defaultValue={edit ? local(new Date(edit.due)) : ''}
                          />
                        </label>
                        <small>
                          O servidor guarda o conteúdo até o provedor aceitar o
                          envio. A entrega pode levar alguns minutos.
                        </small>
                      </>
                    )}
                    {tab === 'link' && (
                      <label>
                        Destino
                        <input
                          name="text"
                          required
                          type="url"
                          placeholder="https://"
                          defaultValue={initial.text}
                        />
                      </label>
                    )}
                    {(tab === 'mail' || tab === 'secret') && (
                      <label>
                        Mensagem
                        <textarea
                          rows={5}
                          required
                          name="text"
                          maxLength={20000}
                          defaultValue={initial.text}
                        />
                      </label>
                    )}
                    {tab === 'secret' && (
                      <label>
                        Validade após selar
                        <select name="minutes" defaultValue="1440">
                          {[
                            [30, '30 minutos'],
                            [60, '1 hora'],
                            [1440, '1 dia'],
                            [10080, '7 dias'],
                            [43200, '30 dias'],
                          ].map(([v, s]) => (
                            <option key={v} value={v}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <small>
                          Leitura única. O destinatário ainda pode salvar uma
                          cópia.
                        </small>
                      </label>
                    )}
                    {tab !== 'link' && (
                      <label>
                        {tab === 'file'
                          ? 'Arquivo até 3 MB'
                          : 'Imagem opcional até 1,5 MB'}
                        <input
                          type="file"
                          name="file"
                          required={tab === 'file' && !edit}
                          accept={
                            tab === 'file'
                              ? undefined
                              : 'image/png,image/jpeg,image/webp'
                          }
                        />
                      </label>
                    )}
                    {initial.image && (
                      <label>
                        <input type="checkbox" name="remove" /> Remover imagem
                        atual
                      </label>
                    )}
                    {(tab === 'file' || tab === 'link') && (
                      <>
                        <label>
                          Limite total de acessos (opcional)
                          <input
                            type="number"
                            name="cap"
                            min="1"
                            defaultValue={edit?.cap ?? ''}
                          />
                        </label>
                        <label>
                          Expiração (opcional)
                          <input
                            name="expires"
                            type="datetime-local"
                            defaultValue={
                              edit?.expires ? local(new Date(edit.expires)) : ''
                            }
                          />
                        </label>
                        <label>
                          Senha opcional{' '}
                          {edit && '· deixe em branco para manter'}
                          <input
                            type="password"
                            autoComplete="new-password"
                            name="pass"
                            maxLength={18}
                          />
                        </label>
                        {edit && (
                          <label>
                            <input type="checkbox" name="clear" /> Retirar senha
                          </label>
                        )}
                      </>
                    )}
                    <div className="actions">
                      <button disabled={busy}>
                        {edit
                          ? 'Salvar alterações'
                          : tab === 'secret'
                            ? 'Selar e gerar link'
                            : tab === 'mail'
                              ? 'Agendar envio'
                              : 'Gerar link e QR Code'}
                      </button>
                      {edit && (
                        <button
                          type="button"
                          className="soft"
                          onClick={() => go(tab)}
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </form>
                  <h2>Minha lista · {filtered.length}</h2>
                  {filtered.map((r) => (
                    <article className="box stack" key={r.id}>
                      <strong>{r.title}</strong>
                      <small>
                        {date(r.created_at)}{' '}
                        {r.due
                          ? ' · Envio ' + date(r.due)
                          : r.expires
                            ? ' · Expira ' + date(r.expires)
                            : ''}{' '}
                        {r.lease
                          ? ' · Em processamento ou aguardando nova tentativa'
                          : ''}
                      </small>
                      <div className="actions">
                        {tab !== 'secret' && (
                          <button
                            className="soft"
                            disabled={busy}
                            onClick={() =>
                              run(async () => {
                                const { data, error } = await rows()
                                  .select('data')
                                  .eq('id', r.id)
                                  .single()
                                if (error) throw error
                                go(tab)
                                choose(r)
                                fill(
                                  tab === 'mail'
                                    ? JSON.parse(data.data)
                                    : {
                                        text: tab === 'link' ? data.data : '',
                                        email: '',
                                        image: '',
                                      },
                                )
                                window.scrollTo(0, 0)
                              })
                            }
                          >
                            Editar
                          </button>
                        )}
                        {links.includes(r) && (
                          <>
                            <button
                              className="soft"
                              onClick={() => {
                                show(url(r))
                                window.scrollTo(0, 0)
                              }}
                            >
                              Compartilhar
                            </button>
                            <button
                              className="soft"
                              onClick={() =>
                                run(async () => {
                                  await rows()
                                    .update({ active: !r.active })
                                    .eq('id', r.id)
                                    .throwOnError()
                                })
                              }
                            >
                              {r.active ? 'Pausar' : 'Reativar'}
                            </button>
                            <small>{r.hits} acessos</small>
                          </>
                        )}
                        {tab === 'mail' && (
                          <button
                            disabled={busy}
                            onClick={() => {
                              if (confirm('Antecipar o envio desta cápsula?'))
                                void run(async () => {
                                  await rows()
                                    .update({ due: new Date().toISOString() })
                                    .eq('id', r.id)
                                    .or(available())
                                    .select()
                                    .single()
                                    .throwOnError()
                                })
                            }}
                          >
                            Enviar agora
                          </button>
                        )}
                        <button
                          className="soft"
                          disabled={busy}
                          onClick={() => {
                            if (confirm('Excluir permanentemente este item?'))
                              void run(async () => {
                                await rows()
                                  .delete()
                                  .eq('id', r.id)
                                  .or(available())
                                  .select('id')
                                  .single()
                                  .throwOnError()
                                go(tab)
                              })
                          }}
                        >
                          Excluir
                        </button>
                      </div>
                    </article>
                  ))}
                </>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  )
}
