import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import vm from 'node:vm'
import '../projects/local-lab/demand.js'

const file=name=>readFile(new URL('../'+name,import.meta.url),'utf8')
const [examples,workbench,offline]=await Promise.all(['projects/local-lab/examples.js','projects/local-lab/workbench.js','demo/GreenToken-offline.html'].map(file))
const cases=vm.runInNewContext(examples+'\ngtExamples')
const full=globalThis.GTDemand.group, demand='onDemand'
const ui=vm.runInNewContext(workbench.replace('return {home,restore','return {setupQuality,splitRules,qualityReport,usageSummary,counts,maxReviews,markup,variant,home,restore').replace(/Work.start\(\)\s*$/,'' )+'\nWork',{
 GTDemand:globalThis.GTDemand,allGroups:['skip',full,'baseline'],html:s=>String(s).replaceAll('<','&lt;'),good:r=>r?.status==='complete'
})
test('core strategies share a single review, old comparison adds one request',()=>{
 assert.equal(ui.maxReviews([full,demand]),1)
 assert.equal(ui.maxReviews([demand]),1)
 assert.equal(ui.maxReviews([demand,'baseline',full]),2)
})
test('H3 snapshots retain the frozen on-demand decisions and model usage',()=>{
 assert.equal(cases.length,3)
 for(const x of cases){
  const plan=globalThis.GTDemand.inspect(x.script,x.requirement,x.generation.draft)
  assert.equal(x.demand.selected,plan.proposed)
  const v=ui.variant(x,demand)
  assert.equal(v.tokens,plan.proposed==='skip'?0:x.runs[full].record.total_tokens)
  assert.equal(v.board,x.runs[plan.proposed].F)
 }
})
test('B02 only changes shot 2 video instructions, highlights words and escapes input',()=>{
 const v=ui.variant(cases[0],full)
 assert.equal(v.ids.join(), '1')
 assert.equal(v.changed[1].join(),'veoPrompt')
 assert.equal(v.tokens,1908)
 const [a,b]=ui.markup('<月亮 sun','<月亮 moon')
 assert.equal(a,'&lt;月亮 <del>sun</del>')
 assert.equal(b,'&lt;月亮 <ins>moon</ins>')
})
test('A03 skip does not consume a full review, B04 fallback delivers original shots',()=>{
 assert.equal(ui.variant(cases[1],demand).tokens,0)
 const x=cases[2],v=ui.variant(x,demand)
 assert.equal(v.status,'已回退初稿')
 assert.equal(v.ids.length,0)
 assert.deepEqual(v.board.shots,x.runs.skip.F.shots)
 assert.ok(v.tokens>0)
})
test('standalone demo has matching local scripts, no network dependencies or private receipts',()=>{
 assert.ok(offline.includes("connect-src 'none'"))
 assert.ok(!/<script[^>]+src\s*=/i.test(offline))
 for(const s of [workbench,examples])assert.ok(offline.includes(s))
 assert.doesNotMatch(offline,/(?:sk-[\w-]{16,}|Bearer\s+[\w.-]{12,}|C:[/\\]Users[/\\])/i)
 assert.doesNotMatch(examples,/raw_response|promptHash|call_id|authorization/i)
})

test('两档推理分别计数，按需与保真同档复用',()=>{
 const ks=['baseline','low','onDemandDefault','onDemand','fidelityV21','fidelityV21Low']
 assert.equal(ui.maxReviews(ks),4)
 assert.equal(ui.maxReviews(['onDemandDefault','fidelityV21']),1)
 assert.equal(ui.maxReviews(['onDemandDefault','fidelityV21Low']),2)
 assert.equal(ui.maxReviews([]),0)
})
test('内置批次保留原始按需决定，缺失初稿不能记成零用量成功',()=>{
 const past=JSON.parse(offline.match(/<script id="past-data" type="application\/json">(.*?)<\/script>/)[1])
 assert.equal(past.length,84)
 assert.deepEqual(past.filter(x=>!x.runs.skip).map(x=>x.example).sort(),['A09','A10'])
 for(const x of past.filter(x=>x.demand)){
   for(const [k,d] of [['onDemand',x.demand],['routeOld',x.routeOld]]){
    if(!d)continue
    const v=ui.variant(x,k)
    assert.equal(v.real,d.plan.proposed)
    assert.deepEqual(v.board,x.runs[d.plan.proposed].F)
    assert.equal(v.tokens,v.real==='skip'?0:x.runs[v.real].record.total_tokens)
   }
 }
})


test('总时长校验只读明确的全片目标，单镜上限不作整片上限',async()=>{
 await import('../projects/local-lab/duration.js')
 const {parse,audit}=globalThis.GTDuration
 const goal=parse('每个镜头时长为4秒、6秒或8秒，总时长控制在30至40秒。')
 assert.equal(goal.min,30);assert.equal(goal.max,40)
 assert.equal(parse('最后一镜固定4秒。单镜时长6秒。'),null)
 assert.equal(parse('总时长约40秒'),null)
 assert.equal(parse('总时长 30s–40s').max,40)
 assert.equal(parse('全片时长不超过1分钟').max,60)
 assert.equal(parse('总时长为35秒').feasible,false)
 assert.equal(parse('总时长 40 至 30 秒').feasible,false)
 const check=n=>audit({totalDurationSec:36,shots:Array.from({length:n},()=>({durationSec:4}))},goal)
 assert.equal(check(12).message,'超出上限 8 秒')
 assert.equal(check(7).message,'低于下限 2 秒')
 assert.equal(check(10).pass,true)
})
test('多个相隔较远的提示词差异同时保留，未发生变化的上下文可省略',()=>{
 const gap=' unmodified context '.repeat(29)
 const [a,b]=ui.markup('audio only'+gap+'speak immediately'+gap+'push', 'paper rustle'+gap+'pause before speech'+gap+'static',true)
 assert.match(a,/immediately/);assert.match(b,/pause/);assert.match(b,/static/);assert.ok(b.length<550)
})
test('创作要求参与生成，默认审核保留时序，理由与交付分镜分开', async t=>{
 const {createLab}=await import('../projects/local-lab/engine.mjs')
 const {mkdtemp,rm}=await import('node:fs/promises')
 const {tmpdir}=await import('node:os')
 const {randomUUID}=await import('node:crypto')
 const dir=await mkdtemp(tmpdir()+'/gt-p0-')
 t.after(()=>rm(dir,{recursive:true,force:true}))
 const draft=cases[0].generation.draft,calls=[],id=randomUUID()
 const lab=createLab(dir,{transport:async(_,o)=>{
   calls.push(JSON.parse(o.body))
   const output=calls.length===1?draft:{...draft,reviewReason:'第 1 镜，检查固定机位。'}
   return Response.json({model:'deepseek-v4-pro',choices:[{finish_reason:'stop',message:{content:JSON.stringify(output)}}]})
 }})
 const requirement='先举手再说话。\n最后固定空镜。总时长控制在30至40秒。'
 await assert.rejects(lab.generate({id,script:'样例',requirement:'总时长35秒'}),/无法由/)
 assert.equal(calls.length,0)
 const title='测试名称仅展示'
 await assert.rejects(lab.generate({id,script:'样例',title:'长'.repeat(61)}),/实验名称/)
 const g=await lab.generate({id,script:'主角打招呼。',requirement,title})
 assert.equal(g.title,title)
 assert.equal((await lab.list()).find(e=>e.id===id).title,title)
 assert.equal(g.timing.initial.pass,false)
 await lab.freeze(id);await lab.run(id,'skip')
 const x=await lab.run(id,'baseline')
 assert.equal(calls.length,2)
 assert.ok(!JSON.stringify(calls).includes(title))
 assert.ok(calls[0].messages[1].content.includes(requirement))
 for(const c of calls){
   assert.doesNotMatch(c.messages[0].content,/within 0\.3s|no opening pause|talking immediately/)
   assert.match(c.messages[1].content,/"maximum":40/)
 }
 assert.ok(!calls[1].messages[1].content.includes(requirement))
 assert.equal(x.runs.baseline.review.reason,'第 1 镜，检查固定机位。')
 assert.ok(!('reviewReason' in x.runs.baseline.F))
 assert.equal(x.timing.results.baseline.pass,false)
})

test('创作清单保留前言、续行、编号和小数文本，空要求不计分',()=>{
 const q=ui.splitRules('写实风格。\n1. 交出信封\n然后说话\n（2）不增加旁白\n3、只用环境声')
 assert.equal(q.context,'写实风格。')
 assert.deepEqual([...q.items],['交出信封 然后说话','不增加旁白','只用环境声'])
 assert.deepEqual([...ui.splitRules('2.5 秒后转场\n保持固定镜头').items],['2.5 秒后转场','保持固定镜头'])
 assert.equal(ui.counts([]).complete,false)
})
test('完全相同的分镜共用人工评测，待确认不计满足率，逐条记录对初稿的得失',()=>{
 const base={k:'skip',real:'skip',board:{shots:[{summary:'近景'}]}}
 const other={k:'baseline',real:'baseline',board:{shots:[{summary:'远景'}]}}
 const s={x:{requirement:'1.固定镜头\n2.保留对白'},base,usable:[base,other,{...base,k:full,real:full}]}
 ui.setupQuality(s,{entries:{skip:[{grade:'满足'},{grade:'不满足'}],baseline:[{grade:'部分满足'},{grade:'待确认'}]}})
 const r=ui.qualityReport(s)
 assert.equal(r.boards.length,2)
 assert.equal(r.boards[0].metRate,.5)
 assert.equal(r.boards[1].metRate,null)
 assert.equal(r.boards[1].changesFromInitial,null)
 other.sheet.rows[1].grade='满足'
 const d=ui.qualityReport(s).boards[1]
 assert.equal(d.metRate,.5)
 assert.deepEqual([...d.changesFromInitial.gained],[2])
 assert.deepEqual([...d.changesFromInitial.lost],[1])
})
test('相同结果的不同请求单独计量，共用回执只计一次，缺失用量不记 0',()=>{
 const rec={record:{total_tokens:21,latency_ms:54}}
 const s={generation:{source:'import'},runs:{skip:{},baseline:rec,[full]:rec},demand:{selected:full}}
 assert.equal(ui.usageSummary(s).reviewTokens,42)
 assert.equal(ui.usageSummary(s).reviewWaitMs,108)
 s.runs.baseline={}
 assert.equal(ui.usageSummary(s).reviewTokens,null)
})
