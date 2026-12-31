import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createLab} from '../projects/local-lab/engine.mjs'
import {pilots} from '../projects/local-lab/pilots.mjs'
import {publicReplay} from '../projects/local-lab/replay.mjs'

// No network, even when the machine running these tests has real API credentials.
const models={paratera:'DeepSeek-V4-Pro-0813',deepseek:'deepseek-v4-pro'}
const fake={PARATERA_API_KEY:'FAKE_PARATERA_FOR_OFFLINE_TESTS',DEEPSEEK_API_KEY:'FAKE_DS_FOR_OFFLINE_TESTS'}
async function setup(t){
 const dir=await mkdtemp(join(tmpdir(),'gt-platforms-')),calls=[],origFetch=globalThis.fetch
 const saved=Object.fromEntries(Object.keys(fake).map(k=>[k,process.env[k]]))
 Object.assign(process.env,fake)
 t.after(async()=>{
  globalThis.fetch=origFetch
  for(const [k,v] of Object.entries(saved))if(v===undefined)delete process.env[k];else process.env[k]=v
  await rm(dir,{recursive:true,force:true})
 })
 globalThis.fetch=async(url,init)=>{
  const payload=JSON.parse(init.body)
  calls.push({url,headers:init.headers,payload,redirect:init.redirect})
  return Response.json({model:payload.model,choices:[{finish_reason:'stop',message:{content:JSON.stringify(pilots[0].draft)}}],usage:{prompt_tokens:20,completion_tokens:11,completion_tokens_details:{reasoning_tokens:3},total_tokens:31}})
 }
 return {lab:createLab(dir,{live:true}),dir,calls}
}
for(const provider of ['paratera','deepseek'])test('generation, review and demand share the selected provider: '+provider,async t=>{
 const {lab,calls}=await setup(t),id=randomUUID(),confirmation=models[provider],para=provider==='paratera'
 const x=await lab.generate({id,provider,confirmation,script:pilots[0].script,requirement:pilots[0].requirement})
 assert.equal(x.generation.status,'ready')
 const e=await lab.freeze(id)
 await assert.rejects(lab.run(id,'fidelityV21Low',para?models.deepseek:models.paratera),/单独确认/)
 assert.equal(calls.length,1)
 await lab.run(id,'fidelityV21Low',confirmation)
 const y=await lab.demand({id,choice:'audit',expected:'fidelityV21Low',version:e.plan.version})
 assert.equal(y.demand.reused,true)
 assert.equal(calls.length,2)
 for(const c of calls){
  assert.equal(c.url,para?'https://llmapi.paratera.com/v1/chat/completions':'https://api.deepseek.com/chat/completions')
  assert.equal(c.headers.Authorization,'Bearer '+(para?fake.PARATERA_API_KEY:fake.DEEPSEEK_API_KEY))
  assert.equal(c.payload.model,confirmation)
  assert.equal(c.redirect,'error')
  assert.equal(c.payload.response_format.type,'json_object')
 }
 assert.equal(calls[1].payload.reasoning_effort,'low')
 assert.equal(calls[1].payload.max_tokens,16000)
 const run=y.runs.fidelityV21Low
 assert.equal(run.record.provider,provider)
 assert.equal(run.record.settings.model,confirmation)
 assert.equal(run.record.total_tokens,31)
 assert.equal(run.record.realRequests,1)
 assert.equal(run.status,'complete')
 assert.equal(run.record.reference_cost_usd,undefined)
 assert.equal(publicReplay(y).provider,provider)
 assert.equal((await lab.list())[0].provider,provider)
 assert.doesNotMatch(JSON.stringify([y,lab.providerInfo(),publicReplay(y)]),/FAKE_/)
})
test('unknown service, missing key, unconfirmed or mismatched service cannot send',async t=>{
 const {lab,calls,dir}=await setup(t),id=randomUUID(),provider='paratera'
 await assert.rejects(lab.generate({...pilots[0],id,provider:'other'}),/不支持/)
 const e=await lab.generate({...pilots[0],id,provider});await lab.freeze(id)
 await assert.rejects(lab.run(id,'low'),/单独确认/)
 delete process.env.PARATERA_API_KEY
 await assert.rejects(lab.run(id,'low',e.model),/密钥不可用/)
 assert.equal(lab.providerInfo().providers.find(p=>p.id===provider).configured,false)
 assert.equal((await lab.run(id,'skip')).runs.skip.status,'complete')
 process.env.PARATERA_API_KEY=fake.DEEPSEEK_API_KEY
 await assert.rejects(lab.run(id,'low',e.model),/密钥不可用/)
 Object.assign(process.env,fake)
 const file=join(dir,id,'experiment.json'),record=JSON.parse(await readFile(file))
 await writeFile(file,JSON.stringify({...record,provider:'deepseek'}))
 await assert.rejects(lab.run(id,'low',models.deepseek),/不匹配/)
 assert.equal(calls.length,0)
})
test('no silent retry or other provider on HTTP failure',async t=>{
 const {lab}=await setup(t),id=randomUUID()
 const x=await lab.generate({...pilots[0],id,provider:'paratera'});await lab.freeze(id)
 const urls=[]
 globalThis.fetch=async url=>{urls.push(url);return Response.json({message:fake.PARATERA_API_KEY},{status:429})}
 const y=await lab.run(id,'fidelityV21Low',x.model)
 const r=y.runs.fidelityV21Low
 assert.equal(r.failure,'http_error')
 assert.equal(r.finalSource,'draft')
 assert.doesNotMatch(JSON.stringify(r),/FAKE_/)
 await assert.rejects(lab.run(id,'fidelityV21Low',x.model),/重复执行/)
 assert.deepEqual(urls,['https://llmapi.paratera.com/v1/chat/completions'])
})
test('legacy record without provider stays bound to the official service',async t=>{
 const {lab,dir,calls}=await setup(t),id=randomUUID()
 await lab.generate({...pilots[0],id});await lab.freeze(id)
 const file=join(dir,id,'experiment.json'),record=JSON.parse(await readFile(file))
 delete record.provider;await writeFile(file,JSON.stringify(record))
 assert.equal((await lab.get(id)).provider,'deepseek')
 await assert.rejects(lab.run(id,'low',models.paratera),/单独确认/)
 await lab.run(id,'low',models.deepseek)
 assert.equal(calls.length,1);assert.equal(calls[0].url,'https://api.deepseek.com/chat/completions')
})
