import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import '../projects/local-lab/demand.js'

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
const site=read('site/index.html')
const fixtures=vm.runInNewContext(read('projects/local-lab/examples.js')+'\ngtExamples')
const ui=read('projects/browser/trial.js')
function mount(){
 const env={structuredClone,gtExamples:fixtures,GTDemand:globalThis.GTDemand}
 vm.runInNewContext(ui.replace('return {init:a=>app=a','return {state,runSample,runCustom,split,init:a=>app=a'),env)
 const api=env.GTTrial
 api.init({result:x=>{api.value=x}})
 return api
}
test('Browser version has built-in UI and disallows external connections',()=>{
 assert.ok(site.includes(ui))
 assert.ok(site.includes(read('projects/browser/trial.css')))
 assert.ok(site.includes("connect-src 'none'"))
 assert.doesNotMatch(site,/<(?:script|iframe|img)\b[^>]*\bsrc\s*=\s*['"](?:http|\/\/)/i)
 assert.doesNotMatch(site,/(?:sk-[\w-]{16,}|Bearer\s+[\w.-]{12,}|C:[/\\]Users[/\\])/i)
})
test('12 replay configurations use only selected historical receipts and preserve H3',()=>{
 const a=mount(),original=JSON.stringify(fixtures)
 for(let i=0;i<3;i++)for(const full of [true,false])for(const demand of [true,false]){
  Object.assign(a.state,{i,full,demand})
  a.runSample()
  const x=a.value
  assert.equal(x.mode,'replay')
  assert.equal(!!x.demand,demand)
  assert.equal(x.requested.length,Number(full)+Number(demand))
  const audit=x.runs.fidelityV21Low
  assert.equal(!!audit,full||(demand&&i!==1))
  if(audit)assert.equal(audit.record.total_tokens,[1908,7203,3380][i])
  assert.equal(Object.keys(x.runs).length,1+Number(!!audit))
 }
 assert.equal(JSON.stringify(fixtures),original)
})
test('Custom drafts use local routing and record no model reviews',()=>{
 const a=mount()
 assert.equal(a.split('她说：“请留步。”门开了。灯亮了。').length,2)
 const script='空镜。固定机位，镜头缓慢推进。',lines=a.split(script)
 const d={script,req:'最后一个镜头固定机位，不推拉。',draft:lines.map(text=>({text,duration:4}))}
 a.runCustom(d,lines)
 assert.equal(a.value.plan.risk,'high')
 assert.equal(a.value.runs.edited,undefined)
 d.draft[1]={text:'固定机位，空长椅。',duration:6}
 a.runCustom(d,lines)
 assert.equal(a.value.editedPlan.risk,'low')
 assert.equal(a.value.runs.edited.F.totalDurationSec,10)
 assert.equal(a.value.mode,'offline')
 assert.equal(a.value.runs.edited.record,undefined)
})
