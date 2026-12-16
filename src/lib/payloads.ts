// Construtores de payload para cada tipo de conteúdo de QR Code.

export type ContentType =
  | 'url'
  | 'text'
  | 'wifi'
  | 'vcard'
  | 'email'
  | 'sms'
  | 'phone'
  | 'whatsapp'
  | 'geo'
  | 'event'
  | 'pix'
  | 'bitcoin'

export interface ContentForm {
  url: string
  text: string
  wifiSsid: string
  wifiPassword: string
  wifiSecurity: 'WPA' | 'WEP' | 'nopass'
  wifiHidden: boolean
  vcardName: string
  vcardPhone: string
  vcardEmail: string
  vcardCompany: string
  vcardSite: string
  emailTo: string
  emailSubject: string
  emailBody: string
  smsNumber: string
  smsMessage: string
  phoneNumber: string
  waNumber: string
  waMessage: string
  geoAddress: string
  geoLat: string
  geoLon: string
  eventTitle: string
  eventStart: string
  eventEnd: string
  eventLocation: string
  eventDescription: string
  pixKey: string
  pixKeyType: 'email' | 'cpf' | 'cnpj' | 'phone' | 'random'
  pixName: string
  pixCity: string
  pixAmount: string
  pixTxid: string
  btcAddress: string
  btcAmount: string
  btcMessage: string
}

export const emptyForm: ContentForm = {
  url: 'https://',
  text: '',
  wifiSsid: '',
  wifiPassword: '',
  wifiSecurity: 'WPA',
  wifiHidden: false,
  vcardName: '',
  vcardPhone: '',
  vcardEmail: '',
  vcardCompany: '',
  vcardSite: '',
  emailTo: '',
  emailSubject: '',
  emailBody: '',
  smsNumber: '',
  smsMessage: '',
  phoneNumber: '',
  waNumber: '',
  waMessage: '',
  geoAddress: '',
  geoLat: '',
  geoLon: '',
  eventTitle: '',
  eventStart: '',
  eventEnd: '',
  eventLocation: '',
  eventDescription: '',
  pixKey: '',
  pixKeyType: 'email',
  pixName: '',
  pixCity: '',
  pixAmount: '',
  pixTxid: '',
  btcAddress: '',
  btcAmount: '',
  btcMessage: '',
}

function escapeWifi(value: string): string {
  return value.replace(/([\\;:,"])/g, '\\$1')
}

function toIcalDate(value: string): string {
  // "2026-12-15T16:30" -> "20261215T163000"
  const d = value.replace(/[-:]/g, '')
  return d.length === 13 ? `${d}00` : d
}

/** CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), usado pelo Pix. */
export function crc16Ccitt(input: string): string {
  let crc = 0xffff
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

function emvField(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, '0')}${value}`
}

/** Normaliza a chave Pix conforme o tipo: tira pontos, traços e parênteses do CPF/CNPJ e põe o +55 no telefone. */
export function normalizePixKey(raw: string, type: ContentForm['pixKeyType']): string {
  const value = raw.trim()
  if (!value) return ''
  if (type === 'email' || type === 'random') return value
  const digits = value.replace(/\D/g, '')
  if (type === 'phone') {
    if (value.startsWith('+')) return `+${digits}`
    return `+55${digits}`
  }
  return digits // CPF (11 dígitos) ou CNPJ (14 dígitos)
}

/** Monta um payload Pix (BR Code EMV) válido. */
export function buildPixPayload(form: ContentForm): string {
  const key = normalizePixKey(form.pixKey, form.pixKeyType)
  const name = form.pixName.trim().slice(0, 25)
  const city = form.pixCity.trim().slice(0, 15)
  const txid = (form.pixTxid.trim() || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'

  const gui = emvField('00', 'br.gov.bcb.pix')
  const merchantAccount = emvField('26', gui + emvField('01', key))

  let payload = ''
  payload += emvField('00', '01') // Payload Format Indicator
  payload += merchantAccount
  payload += emvField('52', '0000') // Merchant Category Code
  payload += emvField('53', '986') // Moeda: BRL
  const amount = form.pixAmount.trim().replace(',', '.')
  if (amount && !Number.isNaN(Number(amount)) && Number(amount) > 0) {
    payload += emvField('54', Number(amount).toFixed(2))
  }
  payload += emvField('58', 'BR')
  payload += emvField('59', name || 'RECEBEDOR')
  payload += emvField('60', city || 'BRASIL')
  payload += emvField('62', emvField('05', txid)) // Additional Data (txid)
  payload += '6304'
  payload += crc16Ccitt(payload)
  return payload
}

export function buildPayload(type: ContentType, f: ContentForm): string {
  if (validationError(type, f)) return ''
  switch (type) {
    case 'url':
      return f.url.trim()
    case 'text':
      return f.text
    case 'wifi': {
      const sec = f.wifiSecurity
      const parts = [`T:${sec}`, `S:${escapeWifi(f.wifiSsid)}`]
      if (sec !== 'nopass') parts.push(`P:${escapeWifi(f.wifiPassword)}`)
      if (f.wifiHidden) parts.push('H:true')
      return `WIFI:${parts.join(';')};;`
    }
    case 'vcard': {
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${f.vcardName.trim()}`,
      ]
      if (f.vcardCompany.trim()) lines.push(`ORG:${f.vcardCompany.trim()}`)
      if (f.vcardPhone.trim()) lines.push(`TEL;TYPE=CELL:${f.vcardPhone.trim()}`)
      if (f.vcardEmail.trim()) lines.push(`EMAIL:${f.vcardEmail.trim()}`)
      if (f.vcardSite.trim()) lines.push(`URL:${f.vcardSite.trim()}`)
      lines.push('END:VCARD')
      return lines.join('\n')
    }
    case 'email': {
      const params = new URLSearchParams()
      if (f.emailSubject.trim()) params.set('subject', f.emailSubject.trim())
      if (f.emailBody.trim()) params.set('body', f.emailBody.trim())
      const query = params.toString()
      return `mailto:${f.emailTo.trim()}${query ? `?${query}` : ''}`
    }
    case 'sms':
      return `SMSTO:${f.smsNumber.trim()}:${f.smsMessage}`
    case 'phone':
      return `tel:${f.phoneNumber.trim()}`
    case 'whatsapp': {
      const digits = f.waNumber.replace(/\D/g, '')
      const text = f.waMessage.trim()
      return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
    }
    case 'geo': {
      const query = f.geoAddress.trim() || [f.geoLat, f.geoLon].map(decimal).join(',')
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query)
  }
    case 'event': {
      const lines = [
        'BEGIN:VEVENT',
        `SUMMARY:${f.eventTitle.trim()}`,
      ]
      if (f.eventStart) lines.push(`DTSTART:${toIcalDate(f.eventStart)}`)
      if (f.eventEnd) lines.push(`DTEND:${toIcalDate(f.eventEnd)}`)
      if (f.eventLocation.trim()) lines.push(`LOCATION:${f.eventLocation.trim()}`)
      if (f.eventDescription.trim()) lines.push(`DESCRIPTION:${f.eventDescription.trim()}`)
      lines.push('END:VEVENT')
      return lines.join('\n')
    }
    case 'pix':
      return buildPixPayload(f)
    case 'bitcoin': {
      const params = new URLSearchParams()
      const amount = f.btcAmount.trim().replace(',', '.')
      if (amount && !Number.isNaN(Number(amount)) && Number(amount) > 0) {
        params.set('amount', amount)
      }
      if (f.btcMessage.trim()) params.set('message', f.btcMessage.trim())
      const query = params.toString()
      return `bitcoin:${f.btcAddress.trim()}${query ? `?${query}` : ''}`
    }
  }
}

/** Capacidade máxima aproximada (bytes, modo byte) por nível de correção de erro. */
export const MAX_BYTES: Record<string, number> = {
  L: 2953,
  M: 2331,
  Q: 1663,
  H: 1273,
}

export function byteLength(s: string): number {
  return new TextEncoder().encode(s).length
}

function decimal(value: string) {
  return value.trim().replace(',', '.')
}

export function validationError(type: ContentType, f: ContentForm): string {
  switch (type) {
    case 'wifi':
      if (!f.wifiSsid.trim() || byteLength(f.wifiSsid) > 32) return 'Informe o nome da rede (até 32 bytes).'
      if (f.wifiSecurity !== 'nopass' && !f.wifiPassword) return 'Informe a senha ou escolha uma rede aberta.'
      break
    case 'geo': {
      if (f.geoAddress.trim()) break
  const valid = (s: string, max: number) => /^[+-]?\d+(\.\d+)?$/.test(decimal(s)) && Math.abs(Number(decimal(s))) <= max
      if (!valid(f.geoLat, 90) || !valid(f.geoLon, 180)) return 'Digite um endereço ou informe latitude de -90 a 90 e longitude de -180 a 180.'
      break
    }
    case 'url':
      if (!/^https?:\/\//i.test(f.url.trim()) || !URL.canParse(f.url.trim())) return 'Informe um link completo com http:// ou https://.'
      break
    case 'pix': if (!f.pixKey.trim()) return 'Informe a chave Pix.'
      break
    case 'event':
      if (!f.eventTitle.trim() || !f.eventStart) return 'Informe título e início do evento.'
      if (f.eventEnd && f.eventEnd <= f.eventStart) return 'O fim deve ser depois do início.'
      break
    case 'vcard': if (!f.vcardName.trim()) return 'Informe o nome do contato.'
      break
    case 'email': if (!f.emailTo.trim()) return 'Informe o destinatário.'
      break
    case 'sms': if (!/\d/.test(f.smsNumber)) return 'Informe o número.'
      break
    case 'phone': if (!/\d/.test(f.phoneNumber)) return 'Informe o telefone.'
      break
    case 'whatsapp': if (!/\d/.test(f.waNumber)) return 'Informe o número com DDI.'
      break
  case 'bitcoin': if (!f.btcAddress.trim()) return 'Informe o endereço Bitcoin.'
  }
  return ''
}
