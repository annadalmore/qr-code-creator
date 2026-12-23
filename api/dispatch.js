import { createClient } from '@supabase/supabase-js'
const db = createClient(
  'https://ngnsalxxdapamkmensxa.supabase.co',
  'sb_publishable_3SFZ4ORBmG1TP9CEx5OOfw_1junXcCG',
  { auth: { persistSession: false } },
)
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST' || !process.env.RESEND_API_KEY)
    return res.status(403).end()
  const ticket = req.body?.ticket
  if (typeof ticket !== 'string' || !/^[a-f0-9-]{36}$/.test(ticket))
    return res.status(400).end()
  const { data: job } = await db.rpc('tools_claim', { ticket })
  if (!job?.id) return res.status(404).end()
  const { email, text, image } = JSON.parse(job.data)
  if (!/^[^\s,;<>@]+@[^\s,;<>@]+$/.test(email)) return res.status(422).end()
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
      'Content-Type': 'application/json',
      'Idempotency-Key': 'capsule/' + job.id,
    },
    body: JSON.stringify({
      from: 'Alvim Tools <capsulas@tools.aptuslab.cloud>',
      to: [email],
      subject: job.title,
      text,
      attachments: image
        ? [
            {
              filename: 'imagem.' + image.split(';')[0].split('/')[1],
              content: image.split(',')[1],
            },
          ]
        : undefined,
    }),
  })
  if (!response.ok || !(await response.json()).id) return res.status(502).end()
  const { error } = await db.rpc('tools_finish', { ticket })
  return res.status(error ? 500 : 204).end()
}
