import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createLab} from '../projects/local-lab/engine.mjs';
import {reviewV2} from '../projects/local-lab/fidelity-v21.mjs';
const {inspect,group,version}=globalThis.GTDemand;
const shell=await readFile(new URL('../projects/local-lab/studio.html',import.meta.url),'utf8');
const get=id=>JSON.parse(shell.split('id="'+id+'">')[1].split('</script>')[0]);
const meta=get('v2-drafts'),rows=get('round-snapshot').cases;
function input(code){
 const d=rows.find(x=>x.code===code);
 return {id:randomUUID(),script:d.script,requirement:d.requirement,draft:{...meta[d.code],shots:structuredClone(d.runs[0].shots)}};
}
async function setup(t,code,change=x=>x,live=false){
 const root=await mkdtemp(join(tmpdir(),'gt-demand-')),calls=[],fx=input(code);
 t.after(()=>rm(root,{recursive:true,force:true}));
 const lab=createLab(root,{live,transport:async(_,o)=>{
  calls.push(JSON.parse(o.body));
  return Response.json({model:'deepseek-v4-pro',choices:[{finish_reason:'stop',message:{content:JSON.stringify(change(structuredClone(fx.draft)))}}]});
 }});
 await lab.generate(fx);
 const e=await lab.freeze(fx.id);
 const body={id:fx.id,version,expected:e.plan.proposed,choice:'auto'};
 return {lab,e,body,calls,fx};
}
test('12 份原始快照的决策只读取剧本、要求和初稿，哈希不变',async t=>{
 const decisions=[],miss=[];
 for(const row of rows){
  const {lab,e,body,calls}=await setup(t,row.code);
  assert.equal(e.frozen.D,row.frozen);
  const x=await lab.demand(body);
  assert.deepEqual(x.generation.draft,e.generation.draft);
  assert.equal(x.demand.addedRequests,0);
  assert.equal(x.demand.selected,e.plan.proposed);
  assert.equal(x.demand.D,row.frozen);
  assert.equal(x.runs.skip.status,'complete');
  if(x.demand.selected===group){
   decisions.push(row.code);
   assert.equal(calls.length,1);
   assert.equal(calls[0].reasoning_effort,'low');assert.equal(calls[0].max_tokens,16000);
   assert.equal(calls[0].messages[0].content,reviewV2);
   const p=JSON.parse(calls[0].messages[1].content);
   assert.deepEqual(p.storyboard,e.generation.draft);
   assert.equal(p.constraints.maxSecondsPerShot,8);
   assert.equal(p.constraints.lockedTotalSeconds,p.storyboard.totalDurationSec);
   assert.equal(p.script,e.script);
   assert.equal(p.creativeRequirements,e.requirement);
   assert.equal(x.runs[group].policy,'source-fidelity-v2.1-low')
  }else{
   assert.equal(calls.length,0);
   if(row.runs[0].fail.length)miss.push(row.code);
  }
 }
 assert.deepEqual(decisions,['N03','N05','N08','C01','C02','C03']);
 assert.deepEqual(miss,[]);
});
test('手动保留有问题的稿件，后补全量对照不覆盖初始决定',async t=>{
 const {lab,body,calls}=await setup(t,'C03');
 const x=await lab.demand({...body,choice:'skip',expected:'skip'});
 assert.equal(x.demand.selected,'skip');
 assert.equal(x.demand.plan.proposed,group);
 assert.equal(calls.length,0);
 const y=await lab.run(body.id,group);
 assert.deepEqual(x.demand,y.demand);assert.equal(calls.length,1);
 await assert.rejects(lab.demand(body),/已有按需决定/);
 await assert.rejects(lab.run(body.id,group),/不能重复/);
});
test('手动送审复用已有全量记录，标准版回执不误当低推理版',async t=>{
 const {lab,body,calls}=await setup(t,'N01');
 await lab.run(body.id,'fidelityV21');await lab.run(body.id,group);
 const x=await lab.demand({...body,choice:'audit',expected:group});
 assert.equal(calls.length,2);assert.equal(x.demand.reused,true);
 assert.deepEqual({...calls[0],reasoning_effort:'low'},calls[1]);
});
test('付费路径无确认会拦截，拒绝过期或伪造的免费计划',async t=>{
 const {lab,body,calls}=await setup(t,'C02',undefined,true);
 await assert.rejects(lab.demand(body),/单独确认/);
 await assert.rejects(lab.demand({...body,expected:'skip'}),/已变化/);
 await assert.rejects(lab.demand({...body,version:'old'}),/已变化/);
 const x=await lab.demand({...body,choice:'skip',expected:'skip'});
 assert.equal(x.demand.addedRequests,0);assert.equal(calls.length,0);
});
test('并发双击只发送一次，逐镜时长漂移时保留初稿',async t=>{
 const {lab,body,calls}=await setup(t,'C03',d=>{d.shots[0].durationSec+=2;d.totalDurationSec+=2;return d});
 const out=await Promise.allSettled([lab.demand(body),lab.demand({...body,choice:'skip',expected:'skip'})]);
 assert.equal(out[1].status,'rejected');assert.equal(calls.length,1);
 const x=await lab.get(body.id);
 assert.equal(x.demand.status,'failed');assert.equal(x.runs[group].failure,'v2_needs_review');
 assert.deepEqual(x.runs[group].F,x.runs.skip.F);assert.equal(x.runs[group].adopted,false);
});
test('错误的响应外层不自动重发，保留初稿',async t=>{
 const {lab,body,calls}=await setup(t,'N03',d=>({storyboard:d}));
 const x=await lab.demand(body);
 assert.equal(calls.length,1);
 assert.equal(x.runs[group].failure,'review_parse_failed');
 assert.equal(x.runs[group].finalSource,'draft');
});
test('单项提醒不发请求，不同类型疑点合并；同一疑点重复不累加',()=>{
 const d=input('C04').draft;
 d.shots[0].summary='西门等候。';d.shots[1].summary='仍在西门。';
 assert.equal(inspect('原定东门等候。','',d).proposed,'skip');
 d.shots[1].summary='四点在西门等候。';
 assert.equal(inspect('原定三点在东门等候。','',d).proposed,group);
 d.totalDurationSec=999;assert.equal(inspect('原文','',d).proposed,null);
});
test('已匹配原文的对白可以本地补齐字幕，缺失的提示词不直接计费',async t=>{
 const {lab,calls}=await setup(t,'C04'),fx=input('N03');
 fx.draft.shots[0].subtitle='';fx.draft.shots[0].veoPrompt='Put the pen down first.';
 await lab.generate(fx);const e=await lab.freeze(fx.id);
 assert.equal(e.plan.proposed,'skip');assert.equal(e.plan.items.filter(x=>x.level==='local').length,2);
 const x=await lab.demand({id:fx.id,choice:'auto',expected:'skip',version});
 const f=x.runs.skip.F.shots[0];
 assert.equal(f.subtitle,f.dialogue[0].line);assert.ok(f.veoPrompt.includes(f.subtitle));assert.equal(calls.length,0);
});
test('新写的规则边界样例，检查同物异色、否定语句和动后定格',()=>{
 const d=input('C04').draft,s=d.shots[0],last=d.shots[1];
 s.summary='桌边摆着一只红色杯子和蓝色花瓶。';s.veoPrompt='A red cup, a blue vase. No music. No people.';
 assert.equal(inspect('红色杯子。无人物出镜，无配乐。','',d).proposed,'skip');
 s.veoPrompt='The blue cup stands next to a red book.';
 assert.equal(inspect('红色杯子。','',d).proposed,group);
 s.summary='阿岚把画册递给小周。';s.veoPrompt='Close up.';
 assert.equal(inspect('小周把画册递给阿岚。','',d).proposed,group);
 last.camera='Slow pull-back, then stop and hold the final frame.';last.veoPrompt=last.camera;
 assert.equal(inspect('最后定格。','',d).proposed,'skip');
 s.veoPrompt='A man walks on stage.';assert.equal(inspect('不出现人物。','',d).proposed,group);
});



test('8 个自编单镜样例，区分静音、无对白、画面文字和台词等边界',()=>{
const cases=[
 ['清晨，母亲把围巾递给女儿。','女儿把围巾递给母亲。',true],
 ['全程无对白。桌面上有蓝色盒子。','窗台边，桌上摆着白色盒子。',true],
 ['医生说：“明天请带好报告。”','医生嘱咐患者。',true],
 ['窗外灯光熄灭，最后定格在天台。','天台空镜。',true,'slow zoom in'],
 ['全程无对白。','窗外雨声渐大。',false,'fixed',['rain']],
 ['街道无人物出镜。','空镜。No people, no text or clocks.',false],
 ['贴纸写着“欢迎回来”。','镜头拍摄写着“欢迎回来”的贴纸。',false],
 ['镜头拉远，最后定格在蓝色花瓶上。','花瓶特写。',false,'slow pull-back, then hold the final frame']
]
for(const [script,summary,bad,camera='fixed',sfx=[]] of cases){
const a=GTDemand.inspect(script,'',{shots:[{index:1,durationSec:4,summary,veoPrompt:summary,camera,sfx,dialogue:[]}],totalDurationSec:4})
assert.equal(a.proposed,bad?group:'skip',script)
}

});

test('默认推理与低强度独立记录，同一强度按需审核复用现有结果',async t=>{
 const {lab,body,calls}=await setup(t,'C01')
 const id=body.id
 await lab.run(id,'skip')
 await lab.run(id,'fidelityV21')
 const req={...body,effort:'default',choice:'audit',expected:'fidelityV21'}
 await assert.rejects(lab.demand({...req,effort:'invalid'}),/未知推理强度/)
 await assert.rejects(lab.demand({...req,expected:group}),/审核计划已变化/)
 const x=await lab.demand(req)
 assert.equal(x.demandDefault.reused,true)
 assert.equal(x.demandDefault.selected,'fidelityV21')
 assert.equal(calls.length,1)
 assert.ok(!Object.hasOwn(calls[0],'reasoning_effort'))
 const y=await lab.demand({...body,choice:'audit',expected:group})
 assert.equal(y.demand.selected,group)
 assert.equal(y.demandDefault.selected,'fidelityV21')
 assert.equal(calls[1].reasoning_effort,'low')
 await assert.rejects(lab.demand(req),/已有按需决定/)
 assert.equal(calls.length,2)
})
test('保留初稿时两种推理配置都不调用模型',async t=>{
 const {lab,body,calls}=await setup(t,'C01')
 for(const effort of ['default','low'])await lab.demand({...body,choice:'skip',expected:'skip',effort})
 assert.equal(calls.length,0)
})
