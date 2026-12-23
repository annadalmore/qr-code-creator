import { useEffect, useRef, useState } from 'react'
import { emptyForm, type ContentForm, type ContentType } from './lib/payloads'
import type { QrOptions } from './lib/qr'

import { rows } from './db'
type Item = {
  type: ContentType
  data: Partial<ContentForm>
  opts: QrOptions
  star: boolean
  title: string
}
export function useLibrary() {
  const [items, update] = useState<Item[]>([])
  const [notice, tell] = useState('Sincronizando…')
  const loaded = useRef(false)
  const queue = useRef(Promise.resolve())
  useEffect(() => {
    let active = true
    rows()
      .select('data')
      .eq('kind', 'library')
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          tell('Biblioteca indisponível. Reabra o gerador.')
          return
        }
        update(JSON.parse(data?.data || '[]'))
        loaded.current = true
        tell('')
      })
    return () => {
      active = false
    }
  }, [])
  function save(next: Item[]) {
    if (!loaded.current) return
    update(next)
    queue.current = queue.current.then(async () => {
      const { error } = await rows().upsert({
        id: '00000000-0000-4000-8000-000000000001',
        kind: 'library',
        data: JSON.stringify(next),
      })
      tell(error ? 'Não foi possível sincronizar a biblioteca.' : '')
    })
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
