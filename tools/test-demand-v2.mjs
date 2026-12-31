import test from 'node:test'
import assert from 'node:assert/strict'
import {replay} from './replay-demand.mjs'
const {inspect,group}=globalThis.GTDemand
const one=(summary,veoPrompt=summary,extra={})=>({totalDurationSec:6,shots:[{index:1,durationSec:6,camera:'中景',dialogue:[],sfx:[],summary,veoPrompt,...extra}]})
const plan=(s,t,p=t,req='',extra={})=>inspect(s,req,one(t,p,extra))
test('角色对调，摘要正确但英文执行指令错误仍建议送审',()=>{
 const s='穿红衣的选手挥手，穿蓝衣的选手鼓掌。'
 const p=plan(s,s,'The blue competitor waves. The red competitor claps.')
 assert.equal(p.risk,'high')
 assert.equal(p.proposed,group)
 assert(p.items.some(i=>i.text.includes('视频指令')))
 assert.equal(plan(s,s,'The red competitor waves. The blue competitor claps.').proposed,'skip')
})
test('不依赖衣服或饰品区分明确的不同职业',()=>{
 const s='医生签字，护士盖章。'
 assert.equal(plan(s,s,'The nurse signs. The doctor stamps the form.').proposed,group)
 assert.equal(plan(s,s,'The doctor signs. The nurse stamps the form.').proposed,'skip')
})
test('物品去向，前后两种颜色均出现不能代表选对',()=>{
 const s='左侧是蓝色文件夹，右侧是绿色文件夹。职员拿走绿色文件夹，蓝色文件夹留在桌上。'
 const bad='职员拿走蓝色文件夹，绿色文件夹留在桌上。'
 assert.equal(plan(s,bad).risk,'high')
 assert.equal(plan(s,s).proposed,'skip')
})
test('不同类型的物体各有一种颜色，不能把衣服颜色匹配给信封',()=>{
 const s='穿红衣的学生把蓝色信封放入纸袋。'
 assert.equal(plan(s,s).proposed,'skip')
})
test('强制步骤在摘要但执行指令中缺失，给未核实提示',()=>{
 const s='操作员插入卡片，按下按钮，拔出卡片。'
 const p=plan(s,s,'The operator inserts the card and removes it.','必须按下按钮。')
 assert.equal(p.risk,'medium')
 assert.equal(p.proposed,group)
 assert.equal(plan(s,s,'The operator inserts the card, presses the button and removes the card.','必须按下按钮。').proposed,'skip')
})
test('强制动作顺序颠倒，转身离开不能当作旋转部件',()=>{
 const s='工人插入钥匙，转动旋钮，随后拔出钥匙。'
 for(const text of ['The worker inserts a key, removes the key, turns around and walks out.','The worker inserts the key, removes it, then turns the knob.']){
  assert.equal(plan(s,s,text,'必须转动旋钮').proposed,group)
 }
 assert.equal(plan(s,s,'The worker inserts the key, turns the knob, then removes the key.','必须转动旋钮').proposed,'skip')
})
test('无法确认强制操作时保守送审，不写成已证实的冲突',()=>{
 const p=plan('驾驶员检查仪表。','拍摄仪表特写。',undefined,'必须清楚显示指针回零。')
 assert.equal(p.risk,'medium')
 assert.equal(p.items[0].level,'uncertain')
})
test('核对双向交接中的物品和顺序，保留正确交接',()=>{
 const s='老师把书本交给学生，学生把报告交给老师。'
 const correct='The teacher hands the book to the student. The student hands the report to the teacher.'
 assert.equal(plan(s,s,correct).proposed,'skip')
 assert.equal(plan(s,s,correct.replace('report','book')).proposed,group)
 assert.equal(plan(s,s,'The student hands the report to the teacher. The teacher hands the book to the student.').proposed,group)
})
test('余量要求与收尾不符时送审',()=>{
 const s='最初有五只纸船，取走两只，剩下三只。'
 assert.equal(plan(s,s,'Four paper boats remain.').proposed,group)
 assert.equal(plan(s,s,'Three paper boats remain.').proposed,'skip')
})
test('一般镜头冲突只提醒，明确提出的机位约束可升级',()=>{
 const s='镜头拍摄桌上的书。'
 const p=plan(s,s,'Static camera with a slow push-in. Deep focus and shallow depth of field.')
 assert.equal(p.proposed,'skip')
 assert.equal(p.items.filter(x=>x.level==='note').length,2)
 assert.equal(plan(s,s,'Static camera with a slow push-in.','固定机位').proposed,group)
 assert.equal(plan(s,s,'Static camera, then push in.').items.length,0)
})
test('元数据、案例编号和参考答案不能改变建议，保留结构拦截',()=>{
 const s='窗外飘起小雨。',d=one(s)
 assert.deepEqual(inspect(s,'',d),inspect(s,'',{...d,code:'K01',answer:'send',fail:[1],severe:true}))
 d.totalDurationSec=999
 assert.equal(inspect(s,'',d).proposed,null)
})
test('历史初稿哈希、同稿回执、V1 与 V2 配对结果',()=>{
 const a=replay(),{recent,older,natural}=a.results
 assert.equal(a.actualCalls,0)
 assert.equal(recent.full.tokens,54240)
 assert.equal(recent.full.passed,9)
 assert.equal(recent.v1.passed,6)
 assert.deepEqual(recent.v1.sent,[])
 assert.deepEqual(recent.v2.sent,['K01','K02','K03'])
 assert.equal(recent.v2.tokens,6689)
 assert.equal(recent.v2.passed,9)
 assert.equal(recent.v2.severeMiss.length,0)
 assert.equal(natural.v2.passed,5)
 assert.deepEqual(natural.v2.notes,['H03','H06','H07'])
 assert.deepEqual(natural.v2.notes,natural.v2.missed)
 assert.equal(older.v2.receipts,4)
 assert(!('passed' in older.v2))
 assert.deepEqual(older.v2.sent,older.v1.sent)
 assert.deepEqual(older.v2.falsePositives,['N05'])
})
