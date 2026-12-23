import { useState, useRef, useEffect } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  ChartNoAxesColumn,
  Clock3,
  House,
  QrCode,
  Link2,
  Files,
  LockKeyhole,
  Send,
  Moon,
  Sun,
  LogOut,
  Ellipsis,
  Download,
  X,
  ScanLine,
  Plus,
  CalendarClock,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react'
import type { Tab, RecordRow } from './Dashboard'
import { db } from './db'
import { Brand } from './main'
const menu = {
  home: House,
  qr: QrCode,
  link: Link2,
  file: Files,
  secret: LockKeyhole,
  mail: Send,
  stats: ChartNoAxesColumn,
}
const names = {
  home: 'Início',
  qr: 'Criar QR Code',
  link: 'QR dinâmico',
  file: 'Arquivos',
  secret: 'Mensagem secreta',
  mail: 'Cápsula do tempo',
  stats: 'Estatísticas',
}
type Go = (tab: Tab) => void
type Prompt = Event & { prompt: () => Promise<void> }
let promptEvent: Prompt | undefined
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  promptEvent = e as Prompt
})
export function Install() {
  const ref = useRef<HTMLDialogElement>(null)
  const [hidden, set] = useState(
    matchMedia('(display-mode: standalone)').matches,
  )
  useEffect(() => {
    function done() {
      set(true)
    }
    window.addEventListener('appinstalled', done)
    return () => window.removeEventListener('appinstalled', done)
  }, [])
  if (hidden) return null
  return (
    <>
      <button
        className="install"
        type="button"
        onClick={async () => {
          if (promptEvent) {
            const e = promptEvent
            promptEvent = undefined
            await e.prompt()
          } else ref.current?.showModal()
        }}
      >
        <Download />
        Instalar app
      </button>
      <dialog ref={ref}>
        <button
          type="button"
          className="iconBtn"
          aria-label="Fechar"
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>
        <h2>Instalar Alvim Tools</h2>
        <b>iPhone ou iPad</b>
        <p>
          No Safari, toque em Compartilhar e depois em Adicionar à Tela de
          Início.
        </p>
        <b>Android ou computador</b>
        <p>
          No menu do Chrome, escolha Instalar app ou Adicionar à tela inicial.
          Se o app já estiver instalado, abra pelo ícone.
        </p>
        <small>É preciso estar online para acessar os dados.</small>
      </dialog>
    </>
  )
}
export function Sidebar({
  tab,
  go,
  busy,
}: {
  tab: Tab
  go: Go
  busy: boolean
}) {
  const [dark, toggle] = useState(
    document.documentElement.classList.contains('dark'),
  )
  const ref = useRef<HTMLDialogElement>(null)
  function item(k: Tab, label = names[k]) {
    const Icon = menu[k]
    return (
      <button
        key={k}
        disabled={busy}
        aria-current={tab === k ? 'page' : undefined}
        className={tab === k ? 'chosen' : ''}
        onClick={() => {
          ref.current?.close()
          go(k)
        }}
      >
        <Icon />
        {label}
      </button>
    )
  }
  const controls = (
    <>
      <Install />
      <button
        onClick={() => {
          toggle(!dark)
          document.documentElement.classList.toggle('dark', !dark)
          localStorage.setItem('theme', dark ? 'light' : 'dark')
        }}
      >
        {dark ? <Sun /> : <Moon />}Tema {dark ? 'claro' : 'escuro'}
      </button>
      <button onClick={() => db.auth.signOut({ scope: 'local' })}>
        <LogOut />
        Sair
      </button>
    </>
  )
  return (
    <>
      <nav className="rail">
        <Brand />
        <small>MENU</small>
        {(
          ['home', 'qr', 'link', 'file', 'secret', 'mail', 'stats'] as Tab[]
        ).map((k) => item(k))}
        <div className="bottom">{controls}</div>
      </nav>
      <header className="phone">
        <Brand />
        <ShieldCheck />
      </header>
      <nav className="dock">
        {item('home')}
        {item('qr', 'Criar')}
        {item('link', 'Dinâmico')}
        {item('stats', 'Dados')}
        <button
          className={['file', 'secret', 'mail'].includes(tab) ? 'chosen' : ''}
          onClick={() => ref.current?.showModal()}
        >
          <Ellipsis />
          Mais
        </button>
      </nav>
      <dialog className="sheet" ref={ref}>
        <button
          className="iconBtn"
          aria-label="Fechar"
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>
        <h2>Mais ferramentas</h2>
        {item('file')}
        {item('secret')}
        {item('mail')}
        {controls}
      </dialog>
    </>
  )
}
const zone = 'America/Sao_Paulo'
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: zone })
const time = (s: string) =>
  new Date(s).toLocaleString('pt-BR', { timeZone: zone })
function days(n: number) {
  return Array.from({ length: n }, (_, i) =>
    day.format(new Date(Date.now() - (n - i - 1) * 86400000)),
  )
}
function Chart({ links, n }: { links: RecordRow[]; n: number }) {
  const [focus, set] = useState('')
  const data = days(n).map((d) => ({
    d,
    h: links.reduce((a, r) => a + (r.daily[d] || 0), 0),
  }))
  const max = Math.max(1, ...data.map((x) => x.h))
  const current = data.find((x) => x.d === focus)
  return (
    <>
      <div className="chartNum">
        <strong>{data.reduce((a, b) => a + b.h, 0)}</strong>
        <span>acessos</span>
        <small aria-live="polite">
          {current
            ? current.d.split('-').reverse().join('/') + ' · ' + current.h
            : 'Últimos ' + n + ' dias'}
        </small>
      </div>
      <div className="bars">
        {data.map(({ d, h }, i) => (
          <button
            key={d}
            aria-label={d + ': ' + h}
            onClick={() => set(d)}
            onFocus={() => set(d)}
            onPointerEnter={() => set(d)}
            className={focus === d ? 'over' : ''}
          >
            <i style={{ height: Math.max(3, (h * 100) / max) + '%' }} />
            {(n === 7 || i % 5 === 0) && <span>{d.slice(-2)}</span>}
          </button>
        ))}
      </div>
    </>
  )
}
export function Home({ go, list }: { go: Go; list: RecordRow[] }) {
  const next = list
    .filter((r) => r.kind === 'mail')
    .sort((a, b) => a.due.localeCompare(b.due))[0]
  const links = list.filter((r) => r.kind === 'link' || r.kind === 'file')
  return (
    <>
      <section className="hero">
        <div>
          <small>
            <ScanLine /> QR CODE
          </small>
          <h2>
            Crie. Compartilhe.
            <br />
            <em>Acompanhe.</em>
          </h2>
          <div className="heroActions">
            <button onClick={() => go('qr')}>
              <Plus />
              Criar QR Code
            </button>
            <button onClick={() => go('link')}>
              QR dinâmico <ArrowUpRight />
            </button>
          </div>
        </div>
        <img alt="" src="/knot.png" />
      </section>
      <h2 className="sub">Ferramentas</h2>
      <div className="tiles">
        {(
          [
            ['link', 'Edite o destino sem reimprimir.'],
            ['file', 'Compartilhe por link ou QR.'],
            ['secret', 'Envie para uma única leitura.'],
            ['mail', 'Agende uma mensagem.'],
          ] as const
        ).map(([k, h]) => {
          const Icon = menu[k]
          return (
            <button className={'tile ' + k} key={k} onClick={() => go(k)}>
              <span>
                <i>
                  <Icon />
                </i>
                <ArrowUpRight />
              </span>
              <b>{names[k]}</b>
              <small>{h}</small>
            </button>
          )
        })}
      </div>
      <div className="dual">
        <section className="box">
          <div className="spread">
            <h2>Acessos</h2>
            <button className="arrow" onClick={() => go('stats')}>
              Ver dados <ArrowRight />
            </button>
          </div>
          <Chart links={links} n={7} />
        </section>
        <section className="box">
          <h2>Próxima cápsula</h2>
          <div className="upcoming">
            <CalendarClock />
            <div>
              <b>{next?.title || 'Nenhuma cápsula agendada'}</b>
              <small>
                {next
                  ? time(next.due) + ' · Brasília'
                  : 'Escolha uma data para enviar um e-mail.'}
              </small>
            </div>
          </div>
          <button className="soft" onClick={() => go('mail')}>
            {next ? 'Gerenciar cápsulas' : 'Agendar cápsula'}
            <ChevronRight />
          </button>
        </section>
      </div>
    </>
  )
}
export function Stats({ links }: { links: RecordRow[] }) {
  const [id, choose] = useState(''),
    [n, range] = useState(7)
  const filtered = links.filter((r) => !id || r.id === id)
  const events = filtered
    .flatMap((r) =>
      (r.recent?.length ? r.recent : r.last_hit ? [r.last_hit] : []).map(
        (s) => ({ s, r }),
      ),
    )
    .sort((a, b) => Date.parse(b.s) - Date.parse(a.s))
    .slice(0, 100)
  return (
    <>
      <section className="box stack">
        <div className="spread">
          <select
            aria-label="Filtrar por item"
            value={id}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Todos os links e arquivos</option>
            {links.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
          <div className="seg" data-long={n === 30}>
            {[7, 30].map((v) => (
              <button key={v} aria-pressed={v === n} onClick={() => range(v)}>
                {v} dias
              </button>
            ))}
          </div>
        </div>
        <Chart links={filtered} n={n} />
        <small>
          Conta cada liberação após tocar em Continuar, inclusive repetições. QR
          estático e leituras pela câmera não entram. Os horários seguem
          Brasília.
        </small>
      </section>
      <section className="box stack">
        <h2>Total por item</h2>
        {!filtered.length && (
          <p>Crie um QR dinâmico ou compartilhe um arquivo para começar.</p>
        )}
        {filtered.map((r) => (
          <div className="spread line" key={r.id}>
            <div>
              <b>{r.title}</b>
              <small>
                {r.kind === 'link' ? 'QR dinâmico' : 'Arquivo'} ·{' '}
                {r.last_hit
                  ? 'Último acesso em ' + time(r.last_hit)
                  : 'Sem acessos'}
              </small>
            </div>
            <strong>{r.hits}</strong>
          </div>
        ))}
      </section>
      <section className="box stack">
        <h2>
          <Clock3 /> Acessos recentes
        </h2>
        <small>
          Até 100 horários por item, sem IP ou localização. O histórico de
          horários começa com esta versão.
        </small>
        {!events.length && <p>Nenhum acesso registrado.</p>}
        {events.map(({ s, r }, i) => (
          <div className="spread line" key={i}>
            <b>{r.title}</b>
            <time>{time(s)}</time>
          </div>
        ))}
      </section>
    </>
  )
}
