import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {replay} from './replay-demand.mjs'
import {createLab} from '../projects/local-lab/engine.mjs'
import {createServer} from '../projects/local-lab/server.mjs'
const {inspect,group,version}=globalThis.GTDemand
const page=await readFile(new URL('../projects/local-lab/studio.html',import.meta.url),'utf8')
const frozen=JSON.parse(page.split('id="route-second">')[1].split('</script>')[0])
const make=r=>({...r.meta,shots:structuredClone(r.runs[0].shots)})
const row=code=>frozen.find(x=>x.code===code)
function check(script,summary,p=summary,extras={}){
  return inspect(script,'',{totalDurationSec:4,shots:[{index:1,summary,durationSec:4,veoPrompt:p,sfx:[],dialogue:[],camera:'中景',...extras}]})
}
test('46 份不同哈希，22 份复现冻结的 V2.0 决策，三组分开核算',()=>{
 const r=replay(),s=r.results
 assert.equal(r.actualCalls,0)
 assert.equal(s.second.v2.passed,15)
 assert.equal(s.second.v2.tokens,38547)
 assert.equal(s.second.full.tokens,100944)
 assert.equal(s.second.v21.passed,18)
 assert.deepEqual(s.second.v21.severeMiss,[])
 assert.deepEqual(s.second.v21.severeFinal,['B06'])
 assert.deepEqual(s.second.v21.missed,['A02','A06'])
 assert.equal(s.faults.v21.sent.length,6)
 assert.equal(s.correct.v21.sent.length,0)
 assert.equal(s.recent.v21.passed,s.recent.v2.passed)
 assert.equal(s.older.v21.receipts,4)
 assert.equal(s.older.v21.passed,undefined)
})
test('对白识别与同镜时序分别检查，正确的跨镜动作不误报',()=>{
 const x=row('A05')
 for(const verb of ['问小陶','问道','询问']){
   const p=inspect(x.script.replace('问小陶',verb),x.requirement,make(x))
   assert.deepEqual(p.items.map(i=>[i.kind,i.shot]),[['动作时序',3]])
 }
 const z=row('A12')
 assert.equal(inspect(z.script,z.requirement,make(z)).proposed,'skip')
})
test('导演、主持人与裁判，交换动作只在执行字段中出现',()=>{
 for(const [a,b,u,v] of [['导演','助理','director','assistant'],['主持人','嘉宾','host','guest'],['裁判','选手','referee','competitor']]){
   const s=a+'举手，'+b+'点头。',en=(x,y)=>'The '+x+' raises a hand. The '+y+' nods.'
   assert.equal(check(s,s,en(u,v)).proposed,'skip')
   assert.equal(check(s,s,en(v,u)).risk,'high')
 }
})
test('图案、数字及字母标识，已核实和无法核实时分级处理',()=>{
 for(const [a,b] of [['月亮','星星'],['玫瑰','雪花'],['A','B'],['12','13']]){
  const s=(u,v)=>'把印有'+u+'的袋子送到柜台，印有'+v+'的袋子留在原处。'
  assert.equal(check(s(a,b),s(a,b)).proposed,'skip')
  assert.equal(check(s(a,b),s(a,b),s(b,a)).risk,'high')
  assert.equal(check(s(a,b),s(a,b),'A package is visible.').risk,'medium')
 }
})
test('余量支持多种量词、两位数和英文，区分时长与数量',()=>{
 for(const unit of ['颗','粒','张','根','枚','块']){
   const s='拿走两'+unit+'，剩下十二'+unit+'。'
   assert.equal(check(s,s,'Twelve remaining buttons. 4 seconds.').proposed,'skip')
   assert.equal(check(s,s,'Eleven remaining buttons. 4 seconds.').risk,'high')
   assert.equal(check(s,s,'只剩下11'+unit+'。').risk,'high')
 }
})
test('运镜和声画冲突仅提示，分段运镜、无对白、局部静音不误报',()=>{
 for(const p of ['Camera is locked. Slow pull-back.','机位锁定，缓慢后拉。']){
  const a=check('室内。','室内。',p)
  assert.equal(a.proposed,'skip');assert.equal(a.items[0].kind,'运镜冲突')
 }
 for(const p of ['Static shot then pull back.','The audio is silent after speech.','No dialogue.','No music.']){
  assert.equal(check('清晨。','清晨。',p,{sfx:['birdsong']}).items.length,0)
 }
 assert.equal(check('清晨。','清晨。','The audio is silent.',{sfx:['birds']}).items[0].level,'note')
})
async function fixture(t,mutate=()=>{}){
 const x=row('B06'),id=randomUUID(),root=await mkdtemp(join(tmpdir(),'gt-order-')),candidate=structuredClone(x.orderExample.candidate)
 let requests=0
 mutate(candidate)
 const lab=createLab(root,{transport:async()=>{
   requests++
   return Response.json({model:'deepseek-v4-pro',choices:[{finish_reason:'stop',message:{content:JSON.stringify(candidate)}}]})
 }})
 const server=createServer(lab)
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 t.after(async()=>{server.close();await rm(root,{recursive:true,force:true})})
 const origin='http://127.0.0.1:'+server.address().port
 const post=(body)=>fetch(origin+'/api/confirm-order',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({id,...body})})
 await lab.generate({id,script:x.script,requirement:x.requirement,draft:make(x)})
 await lab.freeze(id)
 const task=await lab.demand({id,choice:'auto',version,expected:group})
 return {task,post,read:()=>lab.get(id),calls:()=>requests}
}
for(const choice of ['keep','accept'])test('换镜确认 · '+choice+' · 重复提交、过期请求、刷新与原始回执',async t=>{
 const f=await fixture(t),{task,post}=f
 assert.deepEqual(task.order.positions,[2,3])
 assert.equal(task.delivery.shots[1].subtitle,'可以了。')
 assert.equal((await post({choice,token:'outdated'})).status,409)
 const results=await Promise.all([1,2].map(()=>post({choice,token:task.order.token})))
 assert.deepEqual(results.map(x=>x.status).sort(),[200,409])
 const saved=await f.read()
 assert.equal(saved.order.decision.choice,choice)
 assert.equal(saved.delivery.shots[choice==='accept'?2:1].subtitle,'可以了。')
 assert.deepEqual(saved.order.decision.F,saved.delivery)
 assert.equal(saved.delivery.shots[choice==='accept'?1:2].summary,task.generation.draft.shots[2].summary)
 assert.deepEqual(saved.runs,task.runs)
 assert.deepEqual(saved.generation,task.generation)
 assert.equal(f.calls(),1)
})
test('改动时长、字幕、说话人及新增冲突的候选不能确认换镜',async t=>{
 for(const mutate of [c=>{c.shots[0].durationSec+=2;c.totalDurationSec+=2},c=>c.shots[2].subtitle='不对。',c=>c.shots[2].dialogue[0].speaker='小禾',c=>c.reviewConflict='约束冲突']){
  const f=await fixture(t,mutate)
  assert.equal(f.task.order,undefined)
  assert.equal((await f.post({choice:'accept'})).status,409)
 }
})

test('只在唯一、同单位的减法场景核对未写明的余量',()=>{
 const s='盘里有九颗纽扣，取走三颗。最后展示盘中余量。'
 assert.equal(check(s,'剩下六颗纽扣。','Six buttons remain.').proposed,'skip')
 assert.equal(check(s,'剩下五颗纽扣。','Five buttons remain.').proposed,group)
 assert.equal(check(s.replace('三颗','三袋'),'剩下六颗。','Five buttons remain.').proposed,'skip')
})
test('对白之间要求的动作出现在答话之后，应直接定位到错误镜头',()=>{
 const x=row('B06'),p=inspect(x.script,x.requirement,make(x))
 assert(p.items.some(i=>i.kind==='对白间动作'&&i.level==='high'&&i.shot===3))
})
