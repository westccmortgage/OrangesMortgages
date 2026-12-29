import assert from 'node:assert/strict'
import handler from './orange-form-to-crm.mjs'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
// Input must be the reviewed local copy of GRCRM lead-inbound.mjs. No CRM imports or credentials.
const source = readFileSync(process.argv[2], 'utf8')
const functions = ['resolveFields','buildContactFields'].map(n => {
  const start = source.indexOf('function '+n+'(')
  assert(start >= 0)
  return source.slice(start, source.indexOf('\n}', start)+2)
})
const map = runInNewContext(functions.join('\n')+'\nraw => buildContactFields(resolveFields(raw), "fixture")', {})
const settings = { SITE_ID:'49ee762a-1607-470b-a0cf-fc7499a9880e', CONTEXT:'production' }
globalThis.Netlify = {env:{get:key => settings[key]}}
let count = 0, payload, status = 200, receipt = {ok:true,contactId:'offline'}
globalThis.fetch = async (url, request) => {
  count++
  assert.equal(url,'https://grcrm.com/.netlify/functions/lead-inbound')
  assert.equal(request.headers['x-lead-token'],'0'.repeat(24))
  assert.equal(request.redirect,'error')
  assert.equal(request.method,'POST')
  payload = JSON.parse(request.body)
  assert(!request.body.includes('0'.repeat(24)))
  assert(!('token' in payload || 'ip' in payload || 'user_agent' in payload))
  return Response.json(receipt,{status})
}
const run = (data={},event={}) => handler.formSubmitted({formName:'ask-orange',data:{
  first:'Local',last:'Only',goal:'Buy a home',email:'offline@example.invalid',message:'',
  token:'untrusted', ip:'ignored',utm_source:'metricool',lead_event_id:'offline-event',...data
},...event})
await assert.rejects(run(),/unavailable/)
settings.WCCM_CRM_LEAD_TOKEN='invalid'
await assert.rejects(run(),/unavailable/)
settings.WCCM_CRM_LEAD_TOKEN='0'.repeat(24)
for (const [key,value] of [['CONTEXT','deploy-preview'],['SITE_ID','wrong']]) {
  const original=settings[key]
  settings[key]=value
  await run()
  settings[key]=original
}
await run({}, {formName:'other'})
await run({'bot-field':'bot'})
await run({}, {spam:true})
await assert.rejects(run({first:''}),/Incomplete/)
assert.equal(count,0)
for (const goal of ['Buy a home','Bank Statement vs Tax Returns','HELOC vs Cash-Out Refinance']) {
  const attrs = {utm_source:'metricool',utm_medium:'organic_social',utm_campaign:'orange_'+goal,utm_term:'comparison',utm_content:'en',gclid:'g',gbraid:'gb',wbraid:'wb'}
  const data = {goal,...attrs,landing_page:'https://orangesmortgages.com/?private=x',submission_page:'https://other.invalid/'}
  await Promise.all([run(data),run(data)])
  await run(data)
  assert.equal(payload.landing_page,'https://orangesmortgages.com/')
  assert(!('submission_page' in payload))
  for (const [k,v] of Object.entries(attrs)) assert.equal(payload[k],v)
  const result=map(payload)
  assert.equal(result.name,'Local Only')
  assert.equal(result.notes,'orangesmortgages.com / ask-orange\nGoal: '+goal)
  assert.equal(payload.utm_source,'metricool')
  assert.equal(payload.lead_event_id,'offline-event')
}
assert.equal(count,3)
for (status of [401,403,500]) await assert.rejects(run(),new RegExp('HTTP '+status))
status=200
receipt={ok:true}
await assert.rejects(run(),/did not confirm/)
status=200
receipt={ok:true, contactId:'fixture'}
await run()
assert.equal(count,8)
await run()
assert.equal(count,8)
await run({lead_event_id:'second-event'})
assert.equal(count,9)
const norm = source.match(/const normPhone = [^\n]+/)[0]
const lookup = source.match(/async function findDuplicateId[\s\S]*?\n}/)[0]
const find = runInNewContext(norm+'\n'+lookup+'\nfindDuplicateId', {
  matchContactIds:async()=>({byEmail:new Map([['offline@example.invalid','mail']]),byPhone:new Map([['3105550100','phone']])})
})
assert.equal(await find({},'user','OFFLINE@example.invalid','+1 310 555 0100'),'mail')
assert.equal(await find({},'user',null,'+1 310 555 0100'),'phone')
assert.equal(await find({},'user','other@example.invalid',''),null, 'unmatched')
console.log('PASS: email/phone lookup, same-instance retries, 5 UTMs, click IDs, 3 mappings, site/context/form/spam/input guards, missing auth, 401/403/500, incomplete receipt. All requests mocked.')
