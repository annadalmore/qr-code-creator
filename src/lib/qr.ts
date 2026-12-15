import QRCode from 'qrcode'

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H'

export interface QrOptions {
  fgColor: string
  bgColor: string
  size: number
  errorCorrectionLevel: ErrorCorrectionLevel
  margin: number
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawLogo(ctx: CanvasRenderingContext2D, logo: HTMLImageElement, size: number) {
  const logoSize = size * 0.22
  const pad = size * 0.03
  const box = logoSize + pad * 2
  const x = (size - box) / 2
  const y = (size - box) / 2
  ctx.fillStyle = '#ffffff'
  drawRoundedRect(ctx, x, y, box, box, box * 0.18)
  ctx.fill()
  ctx.drawImage(logo, x + pad, y + pad, logoSize, logoSize)
}

/** Desenha o QR (com logo opcional) em um canvas do tamanho escolhido. */
export async function drawQrCanvas(
  canvas: HTMLCanvasElement,
  payload: string,
  opts: QrOptions,
  logo: HTMLImageElement | null,
): Promise<void> {
  canvas.width = opts.size
  canvas.height = opts.size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas não suportado neste navegador.')
  ctx.fillStyle = opts.bgColor
  ctx.fillRect(0, 0, opts.size, opts.size)
  await QRCode.toCanvas(canvas, payload, {
    errorCorrectionLevel: opts.errorCorrectionLevel,
    margin: opts.margin,
    width: opts.size,
    color: { dark: opts.fgColor, light: opts.bgColor },
  })
  if (logo) drawLogo(ctx, logo, opts.size)
}

export function downloadCanvasPng(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }, 'image/png')
}

/** Gera o SVG do QR; se houver logo, embute como imagem central com fundo branco. */
export async function generateSvg(
  payload: string,
  opts: QrOptions,
  logoDataUrl: string | null,
): Promise<string> {
  let svg = await QRCode.toString(payload, {
    type: 'svg',
    errorCorrectionLevel: opts.errorCorrectionLevel,
    margin: opts.margin,
    width: opts.size,
    color: { dark: opts.fgColor, light: opts.bgColor },
  })
  if (logoDataUrl) {
    const viewBox = svg.match(/viewBox="0 0 (\d+) (\d+)"/)
    const modules = viewBox ? Number(viewBox[1]) : 0
    if (modules > 0) {
      const logoSize = modules * 0.22
      const pad = modules * 0.03
      const box = logoSize + pad * 2
      const x = (modules - box) / 2
      const y = (modules - box) / 2
      const overlay =
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${box.toFixed(2)}" height="${box.toFixed(2)}" rx="${(box * 0.18).toFixed(2)}" fill="#ffffff"/>` +
        `<image href="${logoDataUrl}" x="${(x + pad).toFixed(2)}" y="${(y + pad).toFixed(2)}" width="${logoSize.toFixed(2)}" height="${logoSize.toFixed(2)}" preserveAspectRatio="xMidYMid meet"/>`
      svg = svg.replace('</svg>', `${overlay}</svg>`)
    }
  }
  return svg
}

export function downloadTextFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result)
      const img = new Image()
      img.onload = () => resolve({ img, dataUrl })
      img.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
      img.src = dataUrl
    }
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'))
    reader.readAsDataURL(file)
  })
}
