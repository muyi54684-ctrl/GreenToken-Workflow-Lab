// Local replay only. No transport, provider, credentials or model client.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {pathToFileURL} from 'node:url'
import '../projects/local-lab/demand.js'
const {inspect,legacy,group}=globalThis.GTDemand
const page=readFileSync(new URL('../projects/local-lab/studio.html',import.meta.url),'utf8')
const data=id=>JSON.parse(page.split('id="'+id+'">')[1].split('</script>')[0])
function canonical(v){
 if(v===null||typeof v!=='object')return JSON.stringify(v)
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']'
 return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'
}
const hash=d=>createHash('sha256').update(canonical(d)).digest('hex')
const sum=(a,f)=>a.reduce((s,x)=>s+Number(f(x)),0)
function replaySet(rows,meta,refs){
 return rows.map(d=>{
  const draft={...(d.meta||meta[d.code]),shots:d.runs[0].shots}
  assert.equal(hash(draft),d.frozen,d.code+' draft mismatch')
  const args=[d.script,d.requirement,draft]
  const t=performance.now(),p=inspect(...args),ms=performance.now()-t
  const old=legacy(...args),start=performance.now(),prev=globalThis.GTDemand.previous(...args),prevMs=performance.now()-start
  if(d.prior!==undefined)assert.equal(prev.proposed===group,d.prior,d.code+' V2.0 differs from locked suggestion')
  assert.equal(hash(draft),d.frozen)
  assert(p.proposed&&old.proposed)
  const ref=d.ref||refs[d.code]?.runs[1]
  return {code:d.code,name:d.name,hash:d.frozen,ms,initial:!d.runs[0].fail.length,severe:d.severe,
   v1:old.proposed===group,v2:prev.proposed===group,prevMs,prev,v21:p.proposed===group,plan:p,ref:ref&&{ok:ref.ok,severe:ref.severe,tokens:ref.tokens,sec:ref.sec,newSevere:ref.newSevere,genSec:ref.genSec,genTokens:ref.genTokens}}
 })
}
function score(rows,mode){
 const sent=x=>mode==='full'||mode==='v1'&&x.v1||mode==='v2'&&x.v2||mode==='v21'&&x.v21
 const list=rows.filter(sent),hasReceipts=rows.every(x=>x.ref)
 const missed=rows.filter(x=>!x.initial&&!sent(x))
 const codes=a=>a.map(x=>x.code)
 const stat={n:rows.length,sent:codes(list),missed:codes(missed),falsePositives:codes(list.filter(x=>x.initial)),notes:codes(rows.filter(x=>(mode==='v2'?x.prev:x.plan).items.some(i=>i.level==='note'))),receipts:rows.filter(x=>x.ref).length}
 if(!hasReceipts)return stat
 const local=mode==='v21'?sum(rows,x=>x.ms)/1000:mode==='v2'?sum(rows,x=>x.prevMs)/1000:0
 const seconds=sum(list,x=>x.ref.sec),tokens=sum(list,x=>x.ref.tokens)
 const totalGenTime=sum(rows,x=>x.ref.genSec)
 return {...stat,passed:sum(rows,x=>sent(x)?x.ref.ok:x.initial),severeMiss:codes(missed.filter(x=>x.severe)),severeFinal:codes(rows.filter(x=>sent(x)?x.ref.severe:x.severe)),newSevere:codes(list.filter(x=>x.ref.newSevere)),tokens,modelSeconds:seconds,localSeconds:local,meanWaitSeconds:(seconds+local)/rows.length,meanIncludingGeneration:rows.every(x=>x.ref.genSec)?(seconds+local+totalGenTime)/rows.length:null}
}
export function replay(){
 const recent=replaySet(data('route-regression'),{},{}),older=replaySet(data('round-snapshot').cases,data('v2-drafts'),data('regression-21').cases)
 assert.equal(new Set([...recent,...older].map(d=>d.hash)).size,24)
 const second=replaySet(data('route-second'),{},{})
 assert.equal(new Set([...recent,...older,...second].map(x=>x.hash)).size,46)
 const compare=a=>Object.fromEntries(['v1','v2','v21','full'].map(k=>[k,score(a,k)]))
 const results={second:compare(second),generated:compare(second.slice(0,10)),faults:compare(second.slice(10,16)),correct:compare(second.slice(16)),recent:compare(recent),natural:compare(recent.slice(0,8)),control:compare(recent.slice(8)),older:compare(older)}
 const {full,v21:v2}=results.second
 const change={requestsSaved:1-v2.sent.length/full.sent.length,tokensSaved:1-v2.tokens/full.tokens,waitSaved:1-v2.meanWaitSeconds/full.meanWaitSeconds,passDelta:v2.passed-full.passed}
 const meets=change.requestsSaved>=.3&&change.tokensSaved>=.25&&change.waitSaved>=.2&&change.passDelta>=-1&&!v2.severeMiss.length&&!v2.newSevere.length
 return {version:globalThis.GTDemand.version,actualCalls:0,change,meetsReplayThresholds:meets,results,second,recent,older}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const out=replay()
 if(process.argv.includes('--json'))console.log(JSON.stringify(out,null,2))
 else {
  console.table([...out.second,...out.recent,...out.older].map(x=>({code:x.code,initial:x.initial?'通过':'未过',V1:x.v1?'送审':'保留',V20:x.v2?'送审':'保留',V21:x.v21?'送审':'保留',risk:x.plan.risk,evidence:[...new Set(x.plan.items.map(t=>t.kind))].join('、')})))
  console.log('第二轮验证集，已用作开发回归。缺稿2份，未确认换镜按回退计。',out.results.second.v21,out.change)
  console.log('第一轮验证集，历史回执模拟，无新请求。',out.results.recent.v21)
  console.log('第二轮开发组，仅比较送审。',out.results.older.v21)
 }
}
