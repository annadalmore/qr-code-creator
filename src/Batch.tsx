import { useState } from 'react'
import { drawQrCanvas, type QrOptions } from './lib/qr'
import { zipSync } from 'fflate'

export function Batch({
  opts,
  logo,
}: {
  opts: QrOptions
  logo: HTMLImageElement | null
}) {
  const [input, set] = useState('')
  const [busy, lock] = useState(false)
  const [message, tell] = useState('')
  const lines = input
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
  async function generate() {
    lock(true)
    const files: Record<string, Uint8Array> = {}
    let i = 0
    try {
      const canvas = document.createElement('canvas')
      for (const line of lines) {
        i++
        tell('Gerando ' + i + ' de ' + lines.length)
        await drawQrCanvas(canvas, line, opts, logo)
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject())),
        )
        files['qr-' + String(i).padStart(3, '0') + '.png'] = new Uint8Array(
          await blob.arrayBuffer(),
        )
      }
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(zipSync(files, { level: 0 }))], {
          type: 'application/zip',
        }),
      )
      const a = document.createElement('a')
      a.href = url
      a.download = 'qr-codes.zip'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
      tell('ZIP gerado com ' + i + ' imagens.')
    } catch {
      tell(
        'Falha no item ' +
          i +
          '. Confira o tamanho do conteúdo e tente novamente.',
      )
    } finally {
      lock(false)
    }
  }
  return (
    <div className="qrtools">
      <label className="field">
        Um link ou texto por linha
        <textarea
          rows={5}
          disabled={busy}
          placeholder="https://exemplo.com"
          value={input}
          onChange={(e) => {
            set(e.target.value)
            tell('')
          }}
        />
      </label>
      <small>
        Usa as cores, o tamanho e o logo do gerador. Até 100 imagens PNG por
        arquivo.
      </small>
      <div className="qrrow">
        <button
          disabled={busy || !lines.length || lines.length > 100}
          className="btn primary"
          onClick={generate}
        >
          Baixar ZIP ({lines.length})
        </button>
        <span role="status">{message}</span>
      </div>
    </div>
  )
}
