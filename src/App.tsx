import { useEffect, useMemo, useRef, useState } from 'react'
import {
  buildPayload,
  byteLength,
  emptyForm,
  MAX_BYTES,
  type ContentForm,
  type ContentType,
} from './lib/payloads'
import {
  downloadCanvasPng,
  downloadTextFile,
  drawQrCanvas,
  generateSvg,
  loadImageFromFile,
  type ErrorCorrectionLevel,
  type QrOptions,
} from './lib/qr'
import './App.css'

const TYPES: { id: ContentType; label: string; hint: string }[] = [
  { id: 'url', label: 'URL', hint: 'Link para um site' },
  { id: 'text', label: 'Texto', hint: 'Texto livre' },
  { id: 'wifi', label: 'Wi-Fi', hint: 'Senha da rede' },
  { id: 'vcard', label: 'Contato', hint: 'Cartão vCard' },
  { id: 'email', label: 'E-mail', hint: 'Mensagem pronta' },
  { id: 'sms', label: 'SMS', hint: 'Mensagem de texto' },
  { id: 'phone', label: 'Telefone', hint: 'Ligação direta' },
  { id: 'whatsapp', label: 'WhatsApp', hint: 'Conversa direta' },
  { id: 'geo', label: 'Localização', hint: 'Abre o ponto no Google Maps' },
  { id: 'event', label: 'Evento', hint: 'Adicionar ao calendário' },
  { id: 'pix', label: 'Pix', hint: 'Pagamento via Pix' },
  { id: 'bitcoin', label: 'Bitcoin', hint: 'Pagamento em BTC' },
]

function Field({
  label,
  children,
  hint,
}: {
  label: string
  children: React.ReactNode
  hint?: string
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  )
}

export default function App() {
  const [type, setType] = useState<ContentType>('url')
  const [form, setForm] = useState<ContentForm>(emptyForm)
  const [fgColor, setFgColor] = useState('#000000')
  const [bgColor, setBgColor] = useState('#ffffff')
  const [size, setSize] = useState(256)
  const [level, setLevel] = useState<ErrorCorrectionLevel>('M')
  const [margin, setMargin] = useState(2)
  const [logo, setLogo] = useState<{ img: HTMLImageElement; dataUrl: string } | null>(null)
  const [logoError, setLogoError] = useState('')
  const [qrError, setQrError] = useState('')
  const [exporting, setExporting] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const set = <K extends keyof ContentForm>(key: K, value: ContentForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const payload = useMemo(() => buildPayload(type, form), [type, form])
  const payloadBytes = useMemo(() => byteLength(payload), [payload])
  const maxBytes = MAX_BYTES[level]
  const tooBig = payload.trim().length > 0 && payloadBytes > maxBytes

  const opts: QrOptions = useMemo(
    () => ({ fgColor, bgColor, size, errorCorrectionLevel: level, margin }),
    [fgColor, bgColor, size, level, margin],
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (!payload.trim()) {
      setQrError('')
      const ctx = canvas.getContext('2d')
      if (ctx) {
        canvas.width = opts.size
        canvas.height = opts.size
        ctx.fillStyle = opts.bgColor
        ctx.fillRect(0, 0, opts.size, opts.size)
      }
      return
    }
    let cancelled = false
    drawQrCanvas(canvas, payload, opts, logo?.img ?? null)
      .then(() => {
        if (!cancelled) setQrError('')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const msg = err instanceof Error ? err.message : 'Não foi possível gerar o QR Code.'
        setQrError(
          /too big|amount of data/i.test(msg)
            ? 'Conteúdo grande demais para o QR Code. Reduza o texto ou use um nível de correção menor (L).'
            : msg,
        )
      })
    return () => {
      cancelled = true
    }
  }, [payload, opts, logo])

  const canExport = payload.trim().length > 0 && !qrError && !tooBig

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const loaded = await loadImageFromFile(file)
      setLogo(loaded)
      setLogoError('')
    } catch {
      setLogoError('Não foi possível carregar essa imagem. Tente um PNG ou JPG.')
    }
    e.target.value = ''
  }

  async function handleDownloadPng() {
    const canvas = canvasRef.current
    if (!canvas || !canExport) return
    downloadCanvasPng(canvas, 'qrcode.png')
  }

  async function handleDownloadSvg() {
    if (!canExport) return
    setExporting(true)
    try {
      const svg = await generateSvg(payload, opts, logo?.dataUrl ?? null)
      downloadTextFile(svg, 'qrcode.svg', 'image/svg+xml')
    } catch {
      setQrError('Não foi possível gerar o SVG.')
    } finally {
      setExporting(false)
    }
  }

  const activeHint = TYPES.find((t) => t.id === type)?.hint ?? ''

  return (
    <div className="app">
      <header className="header">
        <h1>Criador de QR Code</h1>
        <p>
          Gere QR Codes para links, Wi-Fi, Pix, contato e muito mais. Personalize as cores,
          adicione um logo e baixe em PNG ou SVG.
        </p>
      </header>

      <main className="layout">
        <section className="panel form-panel">
          <h2>O que o QR Code vai abrir?</h2>
          <div className="tabs" role="tablist" aria-label="Tipo de conteúdo">
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={type === t.id}
                className={type === t.id ? 'tab active' : 'tab'}
                onClick={() => setType(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="type-hint">{activeHint}</p>

          <div className="form">
            {type === 'url' && (
              <Field label="URL">
                <input
                  type="url"
                  value={form.url}
                  onChange={(e) => set('url', e.target.value)}
                  placeholder="https://exemplo.com"
                />
              </Field>
            )}

            {type === 'text' && (
              <Field label="Texto livre">
                <textarea
                  rows={4}
                  value={form.text}
                  onChange={(e) => set('text', e.target.value)}
                  placeholder="Digite qualquer texto..."
                />
              </Field>
            )}

            {type === 'wifi' && (
              <>
                <Field label="Nome da rede (SSID)">
                  <input
                    value={form.wifiSsid}
                    onChange={(e) => set('wifiSsid', e.target.value)}
                    placeholder="MinhaRede"
                  />
                </Field>
                <Field label="Segurança">
                  <select
                    value={form.wifiSecurity}
                    onChange={(e) =>
                      set('wifiSecurity', e.target.value as ContentForm['wifiSecurity'])
                    }
                  >
                    <option value="WPA">WPA / WPA2</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">Aberta (sem senha)</option>
                  </select>
                </Field>
                {form.wifiSecurity !== 'nopass' && (
                  <Field label="Senha">
                    <input
                      type="password"
                      value={form.wifiPassword}
                      onChange={(e) => set('wifiPassword', e.target.value)}
                      placeholder="Senha da rede"
                    />
                  </Field>
                )}
                <label className="check">
                  <input
                    type="checkbox"
                    checked={form.wifiHidden}
                    onChange={(e) => set('wifiHidden', e.target.checked)}
                  />
                  Rede oculta
                </label>
              </>
            )}

            {type === 'vcard' && (
              <>
                <Field label="Nome completo">
                  <input
                    value={form.vcardName}
                    onChange={(e) => set('vcardName', e.target.value)}
                    placeholder="Ana Silva"
                  />
                </Field>
                <Field label="Telefone">
                  <input
                    type="tel"
                    value={form.vcardPhone}
                    onChange={(e) => set('vcardPhone', e.target.value)}
                    placeholder="+55 61 99999-9999"
                  />
                </Field>
                <Field label="E-mail">
                  <input
                    type="email"
                    value={form.vcardEmail}
                    onChange={(e) => set('vcardEmail', e.target.value)}
                    placeholder="ana@exemplo.com"
                  />
                </Field>
                <Field label="Empresa">
                  <input
                    value={form.vcardCompany}
                    onChange={(e) => set('vcardCompany', e.target.value)}
                    placeholder="Empresa (opcional)"
                  />
                </Field>
                <Field label="Site">
                  <input
                    type="url"
                    value={form.vcardSite}
                    onChange={(e) => set('vcardSite', e.target.value)}
                    placeholder="https://exemplo.com (opcional)"
                  />
                </Field>
              </>
            )}

            {type === 'email' && (
              <>
                <Field label="Para">
                  <input
                    type="email"
                    value={form.emailTo}
                    onChange={(e) => set('emailTo', e.target.value)}
                    placeholder="destino@exemplo.com"
                  />
                </Field>
                <Field label="Assunto">
                  <input
                    value={form.emailSubject}
                    onChange={(e) => set('emailSubject', e.target.value)}
                    placeholder="Assunto (opcional)"
                  />
                </Field>
                <Field label="Corpo da mensagem">
                  <textarea
                    rows={3}
                    value={form.emailBody}
                    onChange={(e) => set('emailBody', e.target.value)}
                    placeholder="Mensagem (opcional)"
                  />
                </Field>
              </>
            )}

            {type === 'sms' && (
              <>
                <Field label="Número">
                  <input
                    type="tel"
                    value={form.smsNumber}
                    onChange={(e) => set('smsNumber', e.target.value)}
                    placeholder="+55 61 99999-9999"
                  />
                </Field>
                <Field label="Mensagem">
                  <textarea
                    rows={3}
                    value={form.smsMessage}
                    onChange={(e) => set('smsMessage', e.target.value)}
                    placeholder="Mensagem do SMS"
                  />
                </Field>
              </>
            )}

            {type === 'phone' && (
              <Field label="Número de telefone">
                <input
                  type="tel"
                  value={form.phoneNumber}
                  onChange={(e) => set('phoneNumber', e.target.value)}
                  placeholder="+55 61 99999-9999"
                />
              </Field>
            )}

            {type === 'whatsapp' && (
              <>
                <Field
                  label="Número com DDD"
                  hint="Somente números, com código do país. Ex.: 5561999999999"
                >
                  <input
                    type="tel"
                    value={form.waNumber}
                    onChange={(e) => set('waNumber', e.target.value)}
                    placeholder="5561999999999"
                  />
                </Field>
                <Field label="Mensagem inicial (opcional)">
                  <textarea
                    rows={3}
                    value={form.waMessage}
                    onChange={(e) => set('waMessage', e.target.value)}
                    placeholder="Olá! Vim pelo QR Code."
                  />
                </Field>
              </>
            )}

            {type === 'geo' && (
              <>
                <Field label="Latitude" hint="Ex.: -15.7801 (Brasília)">
                  <input
                    inputMode="decimal"
                    value={form.geoLat}
                    onChange={(e) => set('geoLat', e.target.value)}
                    placeholder="-15.7801"
                  />
                </Field>
                <Field label="Longitude" hint="Ex.: -47.9292 (Brasília)">
                  <input
                    inputMode="decimal"
                    value={form.geoLon}
                    onChange={(e) => set('geoLon', e.target.value)}
                    placeholder="-47.9292"
                  />
                </Field>
              </>
            )}

            {type === 'event' && (
              <>
                <Field label="Título do evento">
                  <input
                    value={form.eventTitle}
                    onChange={(e) => set('eventTitle', e.target.value)}
                    placeholder="Aniversário da Ana"
                  />
                </Field>
                <Field label="Início">
                  <input
                    type="datetime-local"
                    value={form.eventStart}
                    onChange={(e) => set('eventStart', e.target.value)}
                  />
                </Field>
                <Field label="Fim">
                  <input
                    type="datetime-local"
                    value={form.eventEnd}
                    onChange={(e) => set('eventEnd', e.target.value)}
                  />
                </Field>
                <Field label="Local">
                  <input
                    value={form.eventLocation}
                    onChange={(e) => set('eventLocation', e.target.value)}
                    placeholder="Local (opcional)"
                  />
                </Field>
                <Field label="Descrição">
                  <textarea
                    rows={3}
                    value={form.eventDescription}
                    onChange={(e) => set('eventDescription', e.target.value)}
                    placeholder="Descrição (opcional)"
                  />
                </Field>
              </>
            )}

            {type === 'pix' && (
              <>
                <Field label="Tipo de chave">
                  <select
                    value={form.pixKeyType}
                    onChange={(e) =>
                      set('pixKeyType', e.target.value as ContentForm['pixKeyType'])
                    }
                  >
                    <option value="email">E-mail</option>
                    <option value="cpf">CPF</option>
                    <option value="cnpj">CNPJ</option>
                    <option value="phone">Telefone</option>
                    <option value="random">Chave aleatória</option>
                  </select>
                </Field>
                <Field
                  label="Chave Pix"
                  hint="Pode digitar com pontos, traços e parênteses, que o formato é ajustado sozinho."
                >
                  <input
                    value={form.pixKey}
                    onChange={(e) => set('pixKey', e.target.value)}
                    placeholder={
                      form.pixKeyType === 'email'
                        ? 'chave@exemplo.com'
                        : form.pixKeyType === 'cpf'
                          ? '123.456.789-09'
                          : form.pixKeyType === 'cnpj'
                            ? '12.345.678/0001-90'
                            : form.pixKeyType === 'phone'
                              ? '(61) 99999-9999'
                              : 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'
                    }
                  />
                </Field>
                <Field label="Nome do recebedor" hint="Máx. 25 caracteres">
                  <input
                    value={form.pixName}
                    onChange={(e) => set('pixName', e.target.value)}
                    placeholder="Ana Silva"
                  />
                </Field>
                <Field label="Cidade" hint="Máx. 15 caracteres">
                  <input
                    value={form.pixCity}
                    onChange={(e) => set('pixCity', e.target.value)}
                    placeholder="Brasília"
                  />
                </Field>
                <Field label="Valor (R$) — opcional" hint="Deixe em branco para valor livre">
                  <input
                    inputMode="decimal"
                    value={form.pixAmount}
                    onChange={(e) => set('pixAmount', e.target.value)}
                    placeholder="10,00"
                  />
                </Field>
                <Field
                  label="Identificador (txid) — opcional"
                  hint="Sem ele, usamos *** (padrão do Pix estático)"
                >
                  <input
                    value={form.pixTxid}
                    onChange={(e) => set('pixTxid', e.target.value)}
                    placeholder="pedido123"
                  />
                </Field>
              </>
            )}

            {type === 'bitcoin' && (
              <>
                <Field label="Endereço Bitcoin">
                  <input
                    value={form.btcAddress}
                    onChange={(e) => set('btcAddress', e.target.value)}
                    placeholder="bc1q..."
                  />
                </Field>
                <Field label="Valor (BTC) — opcional">
                  <input
                    inputMode="decimal"
                    value={form.btcAmount}
                    onChange={(e) => set('btcAmount', e.target.value)}
                    placeholder="0.001"
                  />
                </Field>
                <Field label="Mensagem — opcional">
                  <input
                    value={form.btcMessage}
                    onChange={(e) => set('btcMessage', e.target.value)}
                    placeholder="Pagamento do pedido"
                  />
                </Field>
              </>
            )}
          </div>
        </section>

        <section className="panel preview-panel">
          <h2>Pré-visualização</h2>
          <div className="preview-box">
            {payload.trim() ? (
              <canvas ref={canvasRef} className="qr-canvas" aria-label="QR Code gerado" />
            ) : (
              <div className="preview-empty">Preencha o formulário para gerar o QR Code.</div>
            )}
          </div>
          {qrError && <p className="error">{qrError}</p>}
          {tooBig && !qrError && (
            <p className="error">
              Conteúdo grande demais para o nível {level} (máx. {maxBytes} bytes). Reduza o
              conteúdo ou escolha o nível L.
            </p>
          )}
          <p className="size-info">
            {payload.trim()
              ? `Payload: ${payloadBytes} bytes (limite do nível ${level}: ${maxBytes} bytes)`
              : 'Nenhum conteúdo ainda.'}
          </p>

          <details className="payload-details">
            <summary>Ver o conteúdo do QR Code</summary>
            <textarea readOnly value={payload} rows={5} aria-label="Conteúdo do QR Code" />
          </details>

          <h2 className="section-title">Personalizar</h2>
          <div className="custom-grid">
            <Field label="Cor do QR">
              <input
                type="color"
                value={fgColor}
                onChange={(e) => setFgColor(e.target.value)}
              />
            </Field>
            <Field label="Cor de fundo">
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
              />
            </Field>
            <Field label="Tamanho (px)">
              <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
                <option value={256}>256 px</option>
                <option value={512}>512 px</option>
                <option value={1024}>1024 px</option>
                <option value={2048}>2048 px</option>
              </select>
            </Field>
            <Field label="Correção de erro" hint="H é mais resistente a danos">
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as ErrorCorrectionLevel)}
              >
                <option value="L">L (baixo, mais dados)</option>
                <option value="M">M (médio)</option>
                <option value="Q">Q (alto)</option>
                <option value="H">H (máximo)</option>
              </select>
            </Field>
            <Field label="Margem">
              <select value={margin} onChange={(e) => setMargin(Number(e.target.value))}>
                <option value={0}>0 (sem margem)</option>
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={4}>4 (padrão)</option>
              </select>
            </Field>
          </div>

          <h2 className="section-title">Logo no centro (opcional)</h2>
          <p className="type-hint">
            Use o nível Q ou H quando adicionar um logo, para o QR continuar legível.
          </p>
          <div className="logo-row">
            <label className="upload-btn">
              Escolher imagem
              <input type="file" accept="image/*" onChange={handleLogoChange} hidden />
            </label>
            {logo && (
              <>
                <img src={logo.dataUrl} alt="Logo escolhido" className="logo-thumb" />
                <button type="button" className="btn ghost" onClick={() => setLogo(null)}>
                  Remover logo
                </button>
              </>
            )}
          </div>
          {logoError && <p className="error">{logoError}</p>}

          <h2 className="section-title">Exportar</h2>
          <div className="export-row">
            <button
              type="button"
              className="btn primary"
              onClick={handleDownloadPng}
              disabled={!canExport}
            >
              Baixar PNG
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={handleDownloadSvg}
              disabled={!canExport || exporting}
            >
              {exporting ? 'Gerando...' : 'Baixar SVG'}
            </button>
          </div>
          <p className="type-hint">
            O PNG sai no tamanho escolhido ({size} px), com o logo se houver. O SVG é vetorial
            e também inclui o logo.
          </p>
        </section>
      </main>

      <footer className="footer">
        Tudo é processado no seu navegador. Nenhum dado sai do seu aparelho.
      </footer>
    </div>
  )
}
