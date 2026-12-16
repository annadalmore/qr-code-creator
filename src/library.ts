import { useState } from 'react'
import { emptyForm, type ContentForm, type ContentType } from './lib/payloads'
import type { QrOptions } from './lib/qr'

const key = 'qr.library.v1'
type Item = {
  type: ContentType
  data: Partial<ContentForm>
  opts: QrOptions
  star: boolean
  title: string
}
function read(): Item[] {
  try {
    const items = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(items)
      ? items.filter((x) => x?.data && x?.opts && typeof x.title === 'string')
      : []
  } catch {
    return []
  }
}
export function useLibrary() {
  const [items, update] = useState(read)
  const [notice, tell] = useState('')
  function save(next: Item[]) {
    update(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
      tell('')
    } catch {
      tell('Armazenamento indisponível. Alterações válidas apenas nesta aba.')
    }
  }
  function remember(
    type: ContentType,
    form: ContentForm,
    opts: QrOptions,
    star = false,
  ) {
    const prefix =
      type === 'whatsapp' ? 'wa' : type === 'bitcoin' ? 'btc' : type
    const data = Object.fromEntries(
      Object.entries(form).filter(
        ([k]) => k.startsWith(prefix) && k !== 'wifiPassword',
      ),
    )
    if (type === 'geo' && form.geoAddress.trim()) {
      delete data.geoLat
      delete data.geoLon
    }
    const title = String(
      Object.values(data).find(
        (v) => typeof v === 'string' && v.trim() && v !== form.pixKeyType,
      ) || type,
    ).slice(0, 60)
    const same = (x: Item) =>
      x.type === type &&
      JSON.stringify(x.data) === JSON.stringify(data) &&
      JSON.stringify(x.opts) === JSON.stringify(opts)
    let n = 0
    save(
      [
        { type, data, opts, title, star: star || !!items.find(same)?.star },
        ...items.filter((x) => !same(x)),
      ].filter((x) => x.star || ++n <= 30),
    )
  }
  return { items, save, remember, notice }
}
export function restore(data: Partial<ContentForm>) {
  return { ...emptyForm, ...data, wifiPassword: '' }
}
