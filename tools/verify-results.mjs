// Recompute the published metrics locally. No model calls or automatic re-grading.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const load = path => readFileSync(new URL('../'+path,import.meta.url),'utf8')
const html = load('projects/local-lab/studio.html')
const archive = JSON.parse(html.split('<script id="past-data" type="application/json">')[1].split('</script>')[0])
const sum = (rows,f) => rows.reduce((n,r)=>n+Number(f(r)),0)
const summary = rows => [rows.length,...['skip','full','sent','routed'].map(k=>sum(rows,x=>x[k]))]
const benchmark = {H1:[12,6,9,0,6], H2:[22,12,18,8,15], H3:[20,10,15,9,13]}
function grade(row,field) {
  const grades = row.checks.map(x=>x[field])
  for (const g of grades) {
    assert.ok(['通过','已覆盖','违反'].includes(g.result),row.id)
    assert.ok(['一般','严重','按影响'].includes(g.severity),row.id)
    assert.ok(g.reason?.trim(),row.id)
  }
  const failed = grades.filter(g=>g.result==='违反')
  return {pass:failed.length===0,severe:failed.some(g=>g.severity==='严重')}
}
const all = []
console.log('批次  可比稿  跳过合格  全量合格  按需送审  按需合格')
for (const batch of Object.keys(benchmark)) {
  const rows = JSON.parse(load('evidence/'+batch+'.json'))
  const source = archive.filter(x=>x.batch==='独立验证 '+batch)
  const id = x=>batch+'-'+x.example
  const records = new Map(source.filter(x=>x.runs.skip).map(x=>[id(x),x]))
  assert.deepEqual(source.filter(x=>!x.runs.skip).map(id).sort(),batch==='H2'?['H2-A09','H2-A10']:[])
  assert.deepEqual(rows.map(x=>x.id).sort(), [...records.keys()].sort())
  const checked = rows.map(row=>{
    const entry = records.get(row.id)
    const audit = entry.runs.fidelityV21Low.record
    assert.equal(audit.realRequests,1,row.id)
    assert.ok(audit.total_tokens>0 && audit.latency_ms>0 && Number.isFinite(row.screeningMs) && row.screeningMs>=0,row.id)
    assert.equal(entry.demand.selected,row.sent?'fidelityV21Low':'skip',row.id)
    assert.ok(['自然','预制'].includes(row.source),row.id)
    const items = new Set(row.checks.map(x=>x.item))
    assert.equal(items.size,row.checks.length,row.id)
    assert.ok(['G1','G2','G3'].every(i=>items.has(i)),row.id)
    const initial = grade(row,'initial'), full = grade(row,'full')
    return {...row,skip:initial.pass,full:full.pass,routed:row.sent?full.pass:initial.pass,
      miss:!row.sent&&initial.severe, newSevere:row.sent&&!initial.severe&&full.severe,
      fullSevere:full.severe, finalSevere:row.sent?full.severe:initial.severe,
      tokens:audit.total_tokens, ms:audit.latency_ms}
  })
  assert.deepEqual(summary(checked),benchmark[batch])
  console.log(batch, ' ',summary(checked).join('       '))
  all.push(...checked)
}
assert.equal(sum(all,x=>x.checks.length),432)
for(const [type,expected] of [['自然',[30,17,20]],['预制',[24,11,22]]]){
 const values=summary(all.filter(x=>x.source===type)).slice(0,3)
 assert.deepEqual(values,expected)
 console.log(type+'初稿 / 跳过合格 / 全量合格',values.join(' / '))
}
const h=all.filter(x=>x.id.startsWith('H3-'))
const fullTokens=sum(h,x=>x.tokens),routedTokens=sum(h,x=>x.sent?x.tokens:0)
const fullWait=sum(h,x=>x.ms)/1000/h.length
const routedWait=sum(h,x=>x.screeningMs+(x.sent?x.ms:0))/1000/h.length
assert.deepEqual([fullTokens,routedTokens,fullWait.toFixed(2),routedWait.toFixed(2)],[97797,37279,'45.36','15.79'])
assert.deepEqual([sum(h,x=>x.miss),sum(h,x=>x.newSevere),sum(h,x=>x.fullSevere),sum(h,x=>x.finalSevere)],[4,0,2,5])
console.log('54 份可比初稿，432 条配对检查。以下仅统计 H3，按需复用同稿回执，不含生成。')
const pct=(x,y)=>((1-y/x)*100).toFixed(1)+'%'
console.log('全量与按需审核 Token',fullTokens,routedTokens,'降幅',pct(fullTokens,routedTokens))
console.log('每稿平均等待（秒）',fullWait.toFixed(2),routedWait.toFixed(2),'降幅',pct(fullWait,routedWait))
console.log('严重漏审',h.filter(x=>x.miss).map(x=>x.id).join('、'))
console.log('与报告一致。按需审核的合格稿数与严重漏审两项未达标。')
