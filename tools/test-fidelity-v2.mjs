import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLab} from '../projects/local-lab/engine.mjs';
import {guardV2,reviewV2} from '../projects/local-lab/fidelity-v2.mjs';
import {publicReplay} from '../projects/local-lab/replay.mjs';
import {pilots} from '../projects/local-lab/pilots.mjs';

const shell=await readFile(new URL('../projects/local-lab/studio.html',import.meta.url),'utf8');
const get=id=>JSON.parse(shell.split('id="'+id+'">')[1].split('</script>')[0]);
const rows=get('round-snapshot').cases,meta=get('v2-drafts');
const fixture=(d,i=0)=>({id:'dd210001-1229-4971-a400-000000000001',script:d.script,requirement:d.requirement,
 draft:{...meta[d.code],shots:d.runs[i].shots,totalDurationSec:d.runs[i].dur}});
async function setup(t,fx,fn){
 const root=await mkdtemp(join(tmpdir(),'gt-v2-')),sent=[];
 const lab=createLab(root,{transport:async(_,o)=>{
  sent.push(JSON.parse(o.body));
  return Response.json({model:'deepseek-v4-pro',choices:[{finish_reason:'stop',message:{content:JSON.stringify(fn?fn(structuredClone(fx.draft)):fx.draft)}}]});
 }});
 t.after(()=>rm(root,{recursive:true,force:true}));
 await lab.generate(fx);const exp=await lab.freeze(fx.id);
 await lab.run(fx.id,'skip');assert.equal(sent.length,0);
 return {lab,sent,exp,id:fx.id};
}
test('12 份历史快照匹配原始哈希，两档 V2 的输入和行为开关隔离',async t=>{
 assert.equal(rows.length,12);
 for(const d of rows){
  const {exp,lab,id,sent}=await setup(t,fixture(d));assert.equal(exp.frozen.D,d.frozen,d.code);
  await lab.run(id,'fidelityV2');
  const end=await lab.run(id,'fidelityV2Low');
  assert.equal(sent.length,2);assert.deepEqual({...sent[0],reasoning_effort:'low'},sent[1]);
  assert.equal(sent[0].messages[0].content,reviewV2);
  assert.doesNotMatch(reviewV2,/0\.3s|add organic in-scene props|reject uniform durations/i);
  const input=JSON.parse(sent[0].messages[1].content);
  assert.equal(input.script,d.script);assert.equal(input.creativeRequirements,d.requirement);
  assert.deepEqual(input.storyboard,exp.generation.draft);
  for(const k of ['fidelityV2','fidelityV2Low']){
   const r=end.runs[k];assert.equal(r.status,'complete');assert.equal(r.record.realRequests,0);
   assert.equal(r.D,exp.frozen.D);assert.deepEqual(r.F,end.runs.skip.F);
  }
  await assert.rejects(lab.run(id,'fidelityV2'),/重复执行/);assert.equal(sent.length,2);
 }
});
test('历史回放检出全部时长变化和 N04 等时加镜，不把结构通过当语义合格',()=>{
 let n=0,seconds=0;
 for(const d of rows){
  const e={script:d.script,generation:{draft:fixture(d).draft}};
  for(const [i,r] of d.runs.entries()){
   const issues=guardV2(e,fixture(d,i).draft);
   assert.equal(r.delta,r.dur-d.runs[0].dur);
   assert.equal(Boolean(issues.length),JSON.stringify(d.runs[0].shots.map(s=>s.durationSec))!==JSON.stringify(r.shots.map(s=>s.durationSec)));
   if(r.delta!==0){seconds++;assert.match(issues.join(' '),/总时长/)}
   if(d.code==='N04'&&i===4)assert.match(issues.join(' '),/镜头数/);
   if(issues.length)n++;
  }
 }
 assert.equal(seconds,15);assert.equal(n,20);
});
for(const [label,mutate] of [
 ['总时长不变但交换每镜时长',d=>{[d.shots[0].durationSec,d.shots[1].durationSec]=[d.shots[1].durationSec,d.shots[0].durationSec]}],
 ['同一摘要被挪到别的镜头',d=>{[d.shots[0].summary,d.shots[1].summary]=[d.shots[1].summary,d.shots[0].summary]}],
 ['显式冲突报告',d=>{d.reviewConflict='必须额外加一镜'}],
 ['擅改已正确的台词',d=>{d.shots[0].dialogue[0].line='后天见。'}]
])test('不采用、保留证据、回退到本地参照 · '+label,async t=>{
 const fx=fixture(rows.find(d=>d.code==='C02'),3);
 const {lab,id}=await setup(t,fx,d=>{mutate(d);return d});
 const state=await lab.run(id,'fidelityV2'),r=state.runs.fidelityV2;
 assert.equal(r.failure,'v2_needs_review');assert(!r.adopted&&r.R);assert.equal(r.finalSource,'draft');
 assert.deepEqual(r.F,state.runs.skip.F);assert(r.review.issues.length);
 assert.deepEqual(publicReplay(state).runs.fidelityV2.review,r.review);
});
test('创作要求可选，原稿错误可修复，说明只写进审核记录',async t=>{
 const fx={...pilots[1],requirement:''};
 const {lab,id,sent}=await setup(t,fx,d=>{d=JSON.parse(JSON.stringify(d).replaceAll('四点','三点'));d.reviewReason='第 1 镜改回三点';return d});
 await assert.rejects(lab.run(id,'fidelity'),/需要提供/);
 const r=(await lab.run(id,'fidelityV2')).runs.fidelityV2;
 assert.equal(sent.length,1);assert.equal(JSON.parse(sent[0].messages[1].content).creativeRequirements,'');
 assert(r.adopted);assert.match(r.review.reason,/三点/);assert(!('reviewReason' in r.F));
 assert.doesNotMatch(JSON.stringify(r.F),/四点/);
});
test('导入初稿不付费，V2 实跑仍需逐次授权',async t=>{
 const root=await mkdtemp(join(tmpdir(),'gt-gate-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const lab=createLab(root,{live:true,transport:()=>{throw Error('unexpected request')}});
 await lab.generate(pilots[0]);await lab.freeze(pilots[0].id);
 for(const group of ['fidelityV2','fidelityV2Low'])await assert.rejects(lab.run(pilots[0].id,group),/单独确认/);
});
test('修正对白但旧引语仍在提示词中时，不让公共处理把新旧时间拼到一起',async t=>{
 const {lab,id}=await setup(t,pilots[1],d=>{
   d.shots[0].dialogue[0].line='明天下午三点，在东门集合。';
   return d;
 });
 const r=(await lab.run(id,'fidelityV2Low')).runs.fidelityV2Low;
 assert.equal(r.failure,'v2_needs_review');assert.match(r.review.issues.join(' '),/旧台词/);
 assert.equal(r.finalSource,'draft');assert(r.R);
});
