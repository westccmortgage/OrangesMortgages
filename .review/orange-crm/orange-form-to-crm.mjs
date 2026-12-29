// Proposed Orange-only Netlify platform event. No HTTP entry point.
// Use only after the owner confirms a scoped source and no existing forwarder.
import { createHash } from 'node:crypto'

// Same-instance retries only. A durable receipt must be confirmed downstream.
const deliveries = new Map()
async function deliver(body, token) {
  const key = body.lead_event_id && createHash('sha256').update(JSON.stringify(body)).digest('hex')
  const now = Date.now()
  for (const [id, entry] of deliveries) if (entry.until < now) deliveries.delete(id)
  if (key && deliveries.has(key)) return deliveries.get(key).promise
  const promise = send(body, token)
  if (key) {
    if (deliveries.size >= 256) deliveries.delete(deliveries.keys().next().value)
    deliveries.set(key, {promise, until: now + 300000})
    promise.catch(() => { if (deliveries.get(key)?.promise === promise) deliveries.delete(key) })
  }
  return promise
}

const site = '49ee762a-1607-470b-a0cf-fc7499a9880e'
const endpoint = 'https://grcrm.com/.netlify/functions/lead-inbound'
const clean = (v, n = 120) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n) : ''

export default {
  async formSubmitted(event) {
    const env = Netlify.env
    if (env.get('SITE_ID') !== site || env.get('CONTEXT') !== 'production') return
    const d = event?.data
    if (!d || (event.formName || event.form_name || d['form-name']) !== 'ask-orange') return
    if (d['form-name'] && d['form-name'] !== 'ask-orange') return
    if (d['bot-field'] || event.spam || event.isSpam) return
    const first_name = clean(d.first, 60), last_name = clean(d.last, 60)
    const email = clean(d.email, 255), goal = clean(d.goal)
    if (!first_name || !last_name || !goal || !/^[^\s@]+@[^\s@]+$/.test(email)) throw Error('Incomplete Orange form')
    const token = env.get('WCCM_CRM_LEAD_TOKEN')
    if (!/^[a-f0-9]{24}$/i.test(token || '')) throw Error('Orange CRM source unavailable')
    const message = ['orangesmortgages.com / ask-orange', 'Goal: ' + goal, clean(d.message, 1500)].filter(Boolean).join('\n')
    const body = { first_name, last_name, email, phone: clean(d.phone, 40), goal, message, 'form-name': 'ask-orange' }
    for (const k of ['gclid','gbraid','wbraid','utm_source','utm_medium','utm_campaign','utm_term','utm_content','lead_event_id']) {
      if (clean(d[k], 512)) body[k] = clean(d[k], 512)
    }
    // Do not forward arbitrary query strings, IPs, or browser metadata.
    for (const k of ['landing_page','submission_page']) {
      if (!d[k]) continue
      try {
        const u = new URL(d[k])
        if (u.origin === 'https://orangesmortgages.com') body[k] = u.origin + u.pathname
      } catch { /* optional attribution */ }
    }
    return deliver(body, token)
  }
}

async function send(body, token) {
    const res = await fetch(endpoint, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { 'content-type': 'application/json', 'x-lead-token': token },
      body: JSON.stringify(body)
    })
    if (!res.ok) throw Error('Orange CRM returned HTTP ' + res.status)
    const ack = await res.json()
    if (ack.ok !== true || !ack.contactId) throw Error('CRM did not confirm a contact')
}
