import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'

function decode(source: CanvasImageSource, w: number, h: number) {
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 1600 / Math.max(w, h))
  canvas.width = w * scale
  canvas.height = h * scale
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return jsQR(
    ctx.getImageData(0, 0, canvas.width, canvas.height).data,
    canvas.width,
    canvas.height,
  )?.data
}

export function Reader() {
  const video = useRef<HTMLVideoElement>(null)
  const [on, start] = useState(false)
  const [value, set] = useState('')
  const [msg, tell] = useState('')
  useEffect(() => {
    if (!on) return
    let closed = false
    let stream: MediaStream | undefined
    let timer = 0
    async function run() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
        })
        if (closed) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        const v = video.current!
        v.srcObject = stream
        await v.play()
        if (closed) return
        timer = window.setInterval(() => {
          if (v.readyState < 2) return
          const data = decode(v, v.videoWidth, v.videoHeight)
          if (data) {
            set(data)
            start(false)
          }
        }, 300)
      } catch {
        if (!closed) {
          tell(
            'Câmera indisponível. Confira a permissão ou selecione uma imagem.',
          )
          start(false)
        }
      }
    }
    void run()
    return () => {
      closed = true
      clearInterval(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [on])
  return (
    <div className="qrtools">
      <div className="qrrow">
        <button
          className="btn primary"
          onClick={() => {
            set('')
            tell('')
            start(!on)
          }}
        >
          {on ? 'Desligar câmera' : 'Usar câmera'}
        </button>
        {!on && (
          <label className="upload-btn">
            Escolher imagem
            <input
              hidden
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                e.target.value = ''
                tell('')
                set('')
                try {
                  const bitmap = await createImageBitmap(file)
                  try {
                    const data = decode(bitmap, bitmap.width, bitmap.height)
                    if (data) set(data)
                    else
                      tell(
                        'Nenhum QR encontrado. Tente uma imagem mais nítida.',
                      )
                  } finally {
                    bitmap.close()
                  }
                } catch {
                  tell('Não foi possível ler a imagem. Tente PNG ou JPG.')
                }
              }}
            />
          </label>
        )}
      </div>
      {on && (
        <video
          muted
          playsInline
          ref={video}
          style={{ width: '100%', maxHeight: 340 }}
        />
      )}
      {value && (
        <>
          <label className="field">
            Conteúdo lido
            <textarea readOnly rows={4} value={value} />
          </label>
          <button
            className="btn ghost"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(value)
                tell('Copiado.')
              } catch {
                tell('Selecione o texto para copiar.')
              }
            }}
          >
            Copiar conteúdo
          </button>
        </>
      )}
      <small role="status">
        {msg || 'A leitura é local. Links não abrem automaticamente.'}
      </small>
    </div>
  )
}
