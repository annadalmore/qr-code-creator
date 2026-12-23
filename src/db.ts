import { createClient } from '@supabase/supabase-js'
export const db = createClient(
  'https://ngnsalxxdapamkmensxa.supabase.co',
  'sb_publishable_3SFZ4ORBmG1TP9CEx5OOfw_1junXcCG',
  {
    auth: {
      detectSessionInUrl: location.pathname === '/reset',
      flowType: 'pkce',
    },
  },
)
export const rows = () => db.from('tools')
export const b64 = (bytes: Uint8Array) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 8192)
    s += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(s)
}
const bytes = (s: string) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0))
export async function seal(value: string) {
  const key = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt'],
  )
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(value),
  )
  return { data: b64(iv) + b64(new Uint8Array(encrypted)), hash: b64(raw) }
}
export async function unseal(data: string, hash: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    bytes(hash),
    'AES-GCM',
    false,
    ['decrypt'],
  )
  return new TextDecoder().decode(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes(data.slice(0, 16)) },
      key,
      bytes(data.slice(16)),
    ),
  )
}
