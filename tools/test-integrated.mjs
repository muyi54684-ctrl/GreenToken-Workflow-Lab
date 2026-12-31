import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {createLab} from '../projects/local-lab/engine.mjs';
import {createServer} from '../projects/local-lab/server.mjs';
import {pilots} from '../projects/local-lab/pilots.mjs';
for(const fixture of pilots)test('导入与双策略 HTTP 集成 · '+fixture.name,async t=>{
 const root=await mkdtemp(join(tmpdir(),'gti-')),calls=[];
 const lab=createLab(root,{transport:async(_,init)=>{calls.push(JSON.parse(init.body));return Response.json({model:'deepseek-v4-pro',choices:[{message:{content:JSON.stringify(fixture.draft)},finish_reason:'stop'}]})}});
 const s=createServer(lab);await new Promise(ok=>s.listen(0,'127.0.0.1',ok));t.after(async()=>{s.close();await rm(root,{recursive:true,force:true})});
 const origin='http://127.0.0.1:'+s.address().port;
 const post=async(url,body)=>{const r=await fetch(origin+'/api/'+url,{method:'POST',headers:{'Content-Type':'application/json',origin},body:JSON.stringify(body)});const obj=await r.json();assert.equal(r.status,200,obj.error);return obj};
 const {id}=fixture;
 await post('generate',fixture);
 const f=await post('freeze',{id});
 await post('run',{id,group:'skip'});assert.equal(calls.length,0);
 await post('run',{id,group:'baseline'});
 for(const group of ['fidelity','fidelityV2','fidelityV2Low']){
   const res=await fetch(origin+'/api/run',{method:'POST',headers:{'Content-Type':'application/json',origin},body:JSON.stringify({id,group})});
   assert.equal(res.status,400);assert.equal(calls.length,1)
 }
 const x=await post('run',{id,group:'fidelityV21'});assert.equal(calls.length,2);
 assert.ok(!calls[0].messages[1].content.includes(fixture.requirement));
 assert.ok(calls[1].messages[1].content.includes(fixture.requirement));
 assert.ok(calls[1].messages[1].content.includes(fixture.script));
 assert.deepEqual({...calls[0],max_tokens:16000,messages:[]},{...calls[1],messages:[]});
 for(const r of Object.values(x.runs)){assert.equal(r.D,f.frozen.D);assert.equal(r.status,'complete')}
 await assert.rejects(lab.run(id,'fidelityV21'),/重复执行/);
 assert.equal(calls.length,2);
 const live=createLab(root+'-live',{live:true});
 await live.generate(fixture);await live.freeze(id);await assert.rejects(live.run(id,'fidelityV21'),/单独确认/);await rm(root+'-live',{recursive:true,force:true});
});
