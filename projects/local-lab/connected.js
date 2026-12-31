let env=null, task,busy=false,stopLater=false,chosen=[]
const standalone=!!globalThis.GTTrial||location.protocol==='file:'
const $$=sel=>Array.from(document.querySelectorAll(sel))
const isLive=()=>env?.mode==='live'
function service(id){
 const current=id||(view==='editor'?$('#provider')?.value:task?.provider)
 return env?.providers?.find(x=>x.id===(current||env.preferred))||
 {id:'deepseek',label:'DeepSeek 官方',model:'deepseek-v4-pro',configured:!!env?.configured}
}
const enabled=()=>env&&(!isLive()||service().configured)
function serviceNote(p){
 return html(p.model)+(p.configured?' · 已读取密钥':' · 密钥不可用，请检查独立的环境变量并重启服务')
}
function badge(p){
 if(isLive())$('#env').textContent=p.label+(p.configured?' · 待确认':' · 密钥不可用')
}
function providerChanged(){
 const p=service($('#provider').value)
 badge(p)
 $('#providerNote').innerHTML=serviceNote(p);Work.count()
 $('#error').textContent=''
}
function providerField(){
 if(!isLive())return '<h2>本地演练</h2><p class="hint gap">只用本地模板验证流程，不发送请求。</p>'
 const opts=(env.providers||[service()]).map(p=>'<option value="'+html(p.id)+'" '+(p.id===env.preferred?'selected':'')+'>'+html(p.label)+'</option>').join('')
 return '<label class="field" for="provider">模型服务</label><select id="provider" onchange="providerChanged()">'+opts+'</select><p id="providerNote" class="hint gap">'+serviceNote(service(env.preferred))+'</p><p class="hint">此选择适用于本次生成和后续审核，创建后固定。切换平台请新建实验。</p>'
}
const joinName=k=>names[k]||'未知'
const viewLabel=x=>x.mode==='live'?(x.provider==='paratera'?'并行智算云':'DeepSeek 官方'):'本地演练'
async function api(path,body){
 if(globalThis.GTTrial)throw Error('浏览器体验版不连接本地服务。')
 const response=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'})
 const obj=await response.json();if(!response.ok)throw Error(obj.error||'本机服务未响应。')
 return obj
}
function alertProblem(error){let x=$('#error');if(x)x.textContent=error.message;else say(error.message)}
function quickSelector(ref){
 if(e.ks.length<3)return ''
 return `<div class="flex buttonrow"><span class="quiet">对照参照</span>${e.ks.map(k=>btn(k==='skip'?'跳过审核 · 固定参照':names[k],`e.quickRef='${k}';filter='all';save();quick()`,k===ref?'active':'')).join('')}</div>`
}
function reference(){return e.ks.length<3?null:e.ks.slice(1).includes(e.ref)?e.ref:e.ks[1]}
function changes(k){
 const ref=reference()
 if(k==='skip'||!ref)return {reference:null,deltaTokens:null,deltaSeconds:null,deltaUSD:null,vsStrategy:null}
 const from=D(e).runs[ref],to=D(e).runs[k]
 const diff=(p,s=1)=>[from[p],to[p]].every(Number.isFinite)?+((to[p]-from[p])/s).toFixed(7):null
 return {reference:ref,deltaTokens:diff('tokens'),deltaSeconds:diff('ms',1000),deltaUSD:diff('cost'),vsStrategy:pair(k,ref)}
}
function delta(n,d,unit=''){
 if(n===null)return '未知'
 const v=Number(n.toFixed(d))
 return (v>0?'+':v<0?'−':'')+Math.abs(v).toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d})+unit
}
function compareRef(k){e.ref=k;save();$('#strategy').innerHTML=strategyTable()}
function strategyTable(){
 const ref=reference()
 const label='<h2>2　审核策略之间的差异</h2>'
 if(!ref)return label+'<p class="hint">本次只有一个有效审核策略。再完成一个审核策略后，才能比较策略间的变化。</p>'
 return `<div class="between wrapline">${label}<label class="flex quiet">策略参照<select id="compareRef" aria-label="策略参照" style="width:auto;padding:5px 10px" onchange="compareRef(this.value)">${e.ks.slice(1).map(k=>`<option value="${k}" ${k===ref?'selected':''}>${names[k]}</option>`).join('')}</select></label></div><p class="hint gap">候选减去参照。负值代表用量、耗时或参考费用降低。上方的初稿参照保持不变。</p>
 <div class="table"><table><thead><tr><th>候选策略</th><th class="num">Token 差</th><th class="num">耗时差</th><th>同一要求</th></tr></thead><tbody>${e.ks.slice(1).filter(k=>k!==ref).map(k=>{const c=changes(k);return `<tr><td>${names[k]}</td><td class="num">${delta(c.deltaTokens,0)}</td><td class="num">${delta(c.deltaSeconds,1,' 秒')}</td><td>${c.vsStrategy}</td></tr>`}).join('')}</tbody></table></div>`
}
function account(a){
 if(!a.source)return ''
 return `<div class="note space">${a.gen?'生成初稿 '+fmt(a.gen.tokens)+' Token，生成只计一次。':'使用导入初稿。'}${a.source==='本地演练'?'演练用量未知，不参与真实成本分析。':''}${a.problems.map(r=>`${names[r.k]} ${r.status==='reserved'?'未收到回执':'失败或回退'}，不参加配对。`).join(' ')}</div>`
}

function editor(){Work.blank()}
function confirmRun(title,n,explain,fn){
 modal('确认'+title,`<p>${explain}</p><p class="note warn">将执行 ${n} 次付费请求。消耗所选平台额度，失败不会重试或改用其他平台。</p><p class="quiet">${html(service().label)} · ${html(service().model)}。跳过审核不调用模型。</p><div class="between footer">${btn('取消',"document.querySelector('dialog').close()")}<button id="sendLive" class="primary">确认发送 ${n} 次</button></div>`)
 $('#sendLive').onclick=()=>{$('dialog').close();fn()}
}
const approval=id=>isLive()?{confirmation:service(id).model}:{}
async function openTask(id){return Work.open(id)}
const good=r=>r?.status==='complete'&&r.F?.shots?.length
const allGroups=['skip','baseline','low','fidelity','fidelityV2','fidelityV2Low','fidelityV21','fidelityV21Low']
function portable(obj){
 const result={},problems=[]
 for(const k of allGroups){
  const r=obj.runs[k];if(!r)continue
  if(!good(r)){problems.push({k,status:r.status,cost:r.record?.reference_cost_usd??null});continue}
  const rec=r.record
  result[k]={ms:k=='skip'?0:rec?.latency_ms??null,cost:k==='skip'?0:rec?.reference_cost_usd??null,tokens:k==='skip'?0:rec?.total_tokens??null,
    shots:r.F.shots.map(z=>({summary:z.summary,camera:z.camera,sound:[z.ambiance,...z.sfx].join(" / "),subtitle:z.subtitle,prompt:z.veoPrompt,duration:z.durationSec,dialogue:z.dialogue.map(q=>q.speaker+' · '+q.line).join(' / ')}))}
 }
 return {provider:obj.provider,req:obj.requirement||'检查原剧本中的核心动作和对白是否被保留。',script:obj.script,name:'分镜 '+obj.id.slice(0,8),id:obj.id,model:obj.model,source:viewLabel(obj),date:obj.created.slice(0,10),problems,runs:result,gen:obj.generation.record?{cost:obj.generation.record.reference_cost_usd,tokens:obj.generation.record.total_tokens}:null}
}
function useRecord(d,m,req){
 config={i:2,record:d,ks:Object.keys(d.runs),name:d.name+' · '+(m?'逐稿复核':'字段比较'),mode:m,req:req||d.req}
 if(!config.ks.includes('skip')||config.ks.length<2)return say('需要跳过审核及至少一份有效候选。')
 begin(true)
}
function openReview(m){useRecord(portable(task),m)}
function makeOrderTable(draft,offer){
 const row=s=>html(s.summary)+(s.dialogue.length?'<br><b>'+s.dialogue.map(x=>html(x.speaker+'「'+x.line+'」')).join(' ')+'</b>':'')
 return `<div class="table"><table><thead><tr><th>镜头</th><th>原顺序</th><th>调整后</th></tr></thead><tbody>${offer.positions.map(i=>`<tr><td>${i} · ${draft.shots[i-1].durationSec} 秒</td><td style="white-space:normal">${row(draft.shots[i-1])}</td><td style="white-space:normal">${row(offer.F.shots[i-1])}</td></tr>`).join('')}</tbody></table></div>
 <p class="hint">只交换两段原镜头，保留原文、对白及逐镜时长。总长 ${draft.totalDurationSec} 秒。请对照剧本核实动作先后与画面衔接。</p>`
}
function showOrder(x){
 const o=x.order
 if(!o)return ''
 const decided=o.decision
 return `<div class="box pad space"><h3>${decided?decided.choice==='accept'?'已确认换镜':'已决定保留原稿':'请确认镜头顺序'}</h3>
 <p class="space">${html(x.runs[o.group||GTDemand.group].review.reason||'模型提出了不同的镜头顺序。')}</p>
 ${makeOrderTable(x.generation.draft,o)}
 ${decided?`<p class="hint">已保存于 ${html(new Date(decided.at).toLocaleString('zh-CN'))}。原始审核回执及自动评分保持不变。</p>`:
 `<p class="hint">未确认前使用原稿。决定仅保存一次，不调用模型。</p><div class="flex wrapline gap">${btn('保留原稿',"chooseOrder('keep')",'sm')}${btn('确认换镜',"chooseOrder('accept')",'primary sm')}</div>`}</div>`
}
async function chooseOrder(choice){
 if(busy||!task?.order||task.order.decision)return
 const {id,order}=task
 busy=true
 try{
   const updated=await api('confirm-order',{id,token:order.token,choice})
   if(view==='task'&&task?.id===id)Work.result(updated)
 }catch(err){if(view==='task'&&task?.id===id){busy=false;await openTask(id);alertProblem(err)}}
 finally{busy=false;updateRoute()}
}
function reloadScript(){
 if(busy)return
 const x=task
 editor()
 $('#story').value=x.script;$('#rules').value=x.requirement||'';$('#lang').value=x.constraints.language;Work.count()
 const picker=$('#provider')
 if(picker){picker.value=x.provider;providerChanged()}
 $('#error').textContent='已恢复剧本与要求。新建实验会另外生成初稿，请先确认上次请求状态。'
}
function generationHint(x){
 const g=x.generation
 if(!g)return '正在等待回执，请稍后刷新。请勿重复提交。'
 const reason=({invalid_draft_structure:'初稿未通过字段、镜号或时长校验，不能进入审核。',invalid_draft_content:'未能解析模型返回的分镜。',network_error:'未收到完整回执，服务端可能已处理请求。请先检查平台记录。',timeout:'等待超时，服务端可能仍在处理，请先检查平台记录。'})[g.failure]||'初稿未完成，请检查平台记录。'
 return `${reason} ${html(g.failure||'')} · 未自动重试。${btn('恢复输入，重新检查','reloadScript()','sm')}`
}
function playbackOrder(d,draft){
 const o=d.orderExample
 if(!o)return ''
 const positions=draft.shots.filter((s,i)=>s.summary!==o.candidate.shots[i].summary).map(s=>s.index)
 if(positions.length!==2)return ''
 const F=structuredClone(draft)
 for(const i of positions)F.shots[i-1]={...draft.shots[positions.find(j=>j!==i)-1],index:i}
 return `<div class="box pad space"><h3>换镜确认演练</h3><p class="hint">历史审核触发了顺序保护。此处仅演示新交互，模拟选择不改变实验评分。</p>${makeOrderTable(draft,{positions,F})}
 <div class="flex wrapline gap">${btn('模拟保留',"simulateChoice(false)",'sm')}${btn('模拟确认换镜',"simulateChoice(true)",'primary sm')}</div><p class="note space" id="orderPreview" aria-live="polite">待确认，当前保留原稿。</p></div>`
}
function simulateChoice(accept){
 const {draft,d}=routeRows[focusRoute],shots=draft.shots.map(z=>z.summary)
 const ids=draft.shots.flatMap((z,i)=>z.summary!==d.orderExample.candidate.shots[i].summary?[i]:[])
 if(accept&&ids.length===2)[shots[ids[0]],shots[ids[1]]]=[shots[ids[1]],shots[ids[0]]]
 $('#orderPreview').textContent=(accept?'模拟换镜后':'模拟保留原稿')+' · '+shots.join(' → ')
}

function taskPage(x){
 task=x;view='task';nav('模型实验');badge(service(x.provider))
 const gen=x.generation,d=gen?.draft,rr=x.runs,can=good(rr.skip)&&allGroups.slice(1).some(k=>good(rr[k]))
 const available=allGroups.filter(k=>(rr[k]||(k.startsWith('fidelityV21')?env?.supportsDemand:!k.startsWith('fidelityV2')||env?.supportsV2))&&(k!=='fidelity'||x.requirement?.trim()||rr[k]))
 const unrun=available.slice(1).filter(k=>!rr[k])
 main.innerHTML=`<div class="between top wrapline"><div><h1>分镜 ${x.id.slice(0,8)}</h1><p class="hint">${viewLabel(x)} · ${html(x.model)} · ${html(new Date(x.created).toLocaleString('zh-CN'))}</p></div>${btn('刷新进度',`openTask('${x.id}')`,'sm')}</div>
 <div class="split"><div class="box pad"><h2>原始剧本</h2><p class="space">${html(x.script)}</p><p class="note space">复核要求　${html(x.requirement||'按原剧本核对')}</p><hr>
 ${d?`<div class="between wrapline"><h2>冻结初稿 · ${d.shots.length} 镜</h2>${btn('导出初稿 JSON','rawDraft()','link sm')}</div><p class="hint">${gen.source==='import'?'导入分镜，无生成请求':'初稿生成 '+fmt(gen.record?.total_tokens)+' Token'} · 初稿标识 ${x.frozen.D.slice(0,12)}</p>
 ${d.shots.map(z=>`<div class="shot"><p><b>${num(z.index)}　</b>${html(z.summary)}　<span class="quiet">${z.durationSec} 秒</span></p><details><summary>镜头与对白</summary><p>${html(z.veoPrompt)}</p><p>${html(z.subtitle)}</p><p class="hint">环境与音效　${html([z.ambiance,...z.sfx].join(" / ")||"无")}</p></details></div>`).join('')}`:`<p class="note warn">${generationHint(x)}</p>`}</div>
 <div class="box pad">${d&&isLive()&&!enabled()?'<p class="note warn">该实验所属平台的密钥暂不可用，仍可查看历史结果。</p>':''}${d?(env?.supportsDemand&&x.plan?demandPanel(x):'<p class="note warn">当前服务版本较旧，请重新运行启动脚本开启按需审核。</p>'):''}<h2>手动对照实验</h2><p class="hint gap">已发请求不重复执行，失败的回退稿不参与比较。</p>
 ${available.map(k=>`<label class="row"><input type="checkbox" data-group="${k}" ${!k||k==='skip'||rr[k]||chosen.includes(k)?'checked':''} ${k==='skip'||rr[k]||!d?'disabled':''} onchange="countCalls()"><span>${names[k]}</span><span class="right quiet">${rr[k]?good(rr[k])?'已完成':rr[k].failure==='v2_needs_review'?'需复核 · 已回退':rr[k].status==='reserved'?'等待回执':'失败 · '+html(rr[k].failure):k==='skip'?'本地参照':k.startsWith('fidelityV2')?'核对原文 · 锁定时长':k==='fidelity'?'原文与要求':'初稿与约束'}</span></label>`).join('')}
 ${d&&unrun.length?`<div id="callPlan" class="note space"></div><p class="hint">V2.1 区分了单镜头上限与整片时长。勾选「每稿都审」可补做全量对照，按需审核会复用该结果。「仅查分镜」只看初稿和通用约束。保真审核另附原文和已填写的要求。V2 优先修复剧本冲突，若镜头数或逐镜时长变化则保留原稿。</p><div class="space">${btn(isLive()?'确认审核计划':'运行演练','askGroups()','primary','id="go" style="width:100%"')}</div>`:''}
 ${d&&!rr.skip&&!unrun.length?btn('准备本地参照','startGroups([])','sm'):''}
 ${reviewMessages(rr)}${can?`<hr><h3>使用已完成的结果</h3><div class="flex space wrapline">${btn('快速评测','openReview(0)')}${btn('深度评测','openReview(1)','primary')}</div>`:''}
 <div class="status" id="error"></div></div></div>`
 countCalls();updateRoute()
}
function rawDraft(board=task.generation.draft,filename="GreenToken-draft.json"){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(board,null,2)],{type:'application/json'}))
 a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function countCalls(){
 if(!$('#callPlan'))return
 const picked=$$('input[data-group]:checked:not(:disabled)').map(b=>b.dataset.group)
 $('#callPlan').textContent=`计划 ${picked.length} 项候选审核，新增 ${isLive()?picked.length:0} 次付费调用。`
 $('#go').disabled=!enabled()||!picked.length||busy
 return picked
}
function askGroups(){
 const list=countCalls();if(!list?.length||busy)return
 if(isLive())confirmRun('审核',list.length,`所选策略为${list.map(joinName).join('、')}。将发送分镜及约束。${list.some(k=>k.startsWith('fidelity'))?'保真策略还会发送原文和已填写的创作要求。':''}`,()=>startGroups(list))
 else startGroups(list)
}
async function startGroups(list){
 if(busy)return
 const id=task.id,provider=task.provider
 busy=true;view='working';stopLater=false
 const queue=task.runs.skip?list:['skip',...list]
 let error=''
 try{
  for(const [ix,k] of queue.entries()){
   if(stopLater)break
   if(view==='working')main.innerHTML=`<div class="center box pad"><h2>${names[k]} · ${ix+1} / ${queue.length}</h2><p class="hint">已提交的请求不会自动重发。可以停止后续未发送项。</p><div class="track"><i style="width:${100*ix/queue.length}%"></i></div>${btn('停止后续任务',"stopLater=true;this.disabled=true;this.textContent='已停止排队，等待当前回执'")}</div>`
   const x=await api('run',{id,group:k,...approval(provider)})
   if(x.runs[k].status!=='complete'){error=x.runs[k].failure==='v2_needs_review'?'已保留初稿并暂停后续调用，请检查冲突。':'该项未完成，已暂停后续调用。核对失败原因后可继续未发项。';break}
  }
 }catch(err){error=err.message}
 finally{
  busy=false
  if(view==='working'){await openTask(id);if(error)alertProblem(Error(error))}
  else say('请从「我的实验」核对进度。')
 }
}
let pilotRows
async function pilotPage(){
 try{
 if(!pilotRows)pilotRows=await (await fetch('/pilot-summary.json')).json()
 const rr=pilotRows
 const aggregate=(k,f)=>rr.reduce((x,d)=>x+d.runs[k][f],0)
 const pct=f=>(100*(aggregate('fidelity',f)/aggregate('baseline',f)-1)).toFixed(1)
 const th='<thead><tr><th>样例</th><th>跳过审核</th><th>默认审核</th><th>保真审核</th><th>Token 差</th><th>耗时差</th><th></th></tr></thead>'
 nav('首轮对照结果');view='pilot'
 main.innerHTML=`<div class="top between wrapline"><div><h1>补充原文后，审核能找回哪些信息？</h1><p class="hint">2026.12.28　·　deepseek-v4-pro　·　4 份自编初稿，8 次真实审核</p></div>${btn(ic('Download')+'导出实验明细','exportPilot()')}</div>
 <div class="box pad"><h2>默认审核保留了 3 个预置错误，保真审核修复了这 3 个错误</h2><p class="space">默认审核只能看到分镜及通用约束。保真审核增加原始剧本、创作要求和最小改动指令。第 4 例初稿符合要求，两种策略都保持满足。</p><p class="hint">仅核验每例指定的一条要求。以下由 AI 对照原文和交付字段判读，尚未独立人工复核。切换和复查均不花费额度。</p></div>
 <div class="box table space"><table>${th}<tbody>${rr.map((d,i)=>`<tr><td><b>${d.name}</b></td><td>${d.judgment.skip?'满足':'违反'}</td><td>${d.judgment.baseline?'保持满足':'仍违反'}</td><td class="ok">${d.judgment.skip?'保持满足':'修复'}</td><td>${delta(d.runs.fidelity.tokens-d.runs.baseline.tokens,0)}</td><td>${delta((d.runs.fidelity.ms-d.runs.baseline.ms)/1000,1,' 秒')}</td><td>${btn('核对证据',`pilotItem(${i})`,'link sm')}</td></tr>`).join('')}</tbody></table></div>
 <div id="pilotItem" class="box pad space"></div>
 <div class="box space"><div class="heading"><h2>策略成本 · 保真相对默认</h2></div><div class="table"><table><thead><tr><th>审核策略</th><th>付费请求</th><th>合计 Token</th><th>平均延迟</th><th>合计参考费用</th></tr></thead><tbody>${['baseline','fidelity'].map(k=>`<tr><td>${names[k]}</td><td>4 次</td><td>${fmt(aggregate(k,'tokens'))}</td><td>${(aggregate(k,'ms')/4000).toFixed(1)} 秒</td><td>${money(aggregate(k,'cost'))}</td></tr>`).join('')}<tr><td>变化</td><td>0</td><td>+${pct('tokens')}%</td><td>+${pct('ms')}%</td><td>+${pct('cost')}%</td></tr></tbody></table></div>
 <div class="pad"><p>对白样例耗时从 72.1 秒增至 156.6 秒，推理用量从 4,733 增至 10,570。全组 Token 净增 4,281，输入仅多 548。提示词变长无法单独解释本次差异。费用按项目固定美元参考价估算，非账单金额。</p><p class="note warn space">本轮初稿为定向构造，三处错误都需要原文信息。每组只跑一次，不能推断普遍提升或证明哪一句提示词有效。建议先用自然生成的初稿复测，并加入只补原文的对照组。</p></div></div>`
 pilotItem(0,false)
 }catch(err){alertProblem(err)}
}
function pilotItem(i,scroll=true){
 const d=pilotRows[i],a=$('#pilotItem')
 a.innerHTML=`<div class="between wrapline"><h2>${d.name}　<span class="quiet">${d.reason[0]}</span></h2></div>
 <p class="space">原文　${html(d.script)}</p><p class="hint">要求　${html(d.req)}</p><p class="note space">${html(d.reason[1])}</p>
 ${['skip','baseline','fidelity'].map(k=>`<details class="shot"><summary>${names[k]}　·　${fmt(d.runs[k].tokens)} Token</summary>${d.runs[k].shots.map((z,j)=>`<p class="space"><b>${num(j+1)}</b>　${html(z.summary)}</p><p class="hint">对白　${html(z.dialogue||'无')}　字幕　${html(z.subtitle||'无')}</p><p class="more">${html(z.prompt)}</p>`).join('')}</details>`).join('')}`
 if(scroll)a.scrollIntoView({block:'nearest'})
}
function exportPilot(){
 const text=['样例,策略,AI单项判定,输入Token,输出Token,其中推理Token,总Token,耗时秒,参考费用USD,共同初稿标识',...pilotRows.flatMap(d=>['skip','baseline','fidelity'].map(k=>{const r=d.runs[k];return [d.name,names[k],d.judgment[k]?'满足':'违反',r.input,r.output,r.reasoning,r.tokens,(r.ms/1000).toFixed(3),r.cost,r.frozen].join(',')}))].join('\r\n')
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='GreenToken-4cases.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}

let roundTwo
async function roundPage(){
 try{
 if(!roundTwo)roundTwo=JSON.parse(document.getElementById('round-snapshot').textContent)
 const {cases:items,summary}=roundTwo
 nav('第二轮对照结果');view='r2'
 main.innerHTML=`<div class="top between wrapline"><div><h1>分镜写好后，还要多审一次吗？</h1><p class="hint">2026.12.29　·　deepseek-v4-pro　·　只读结果，复查不调用模型</p></div>${btn(ic('Download')+'导出逐例数据','roundExport()')}</div>
 <div class="box pad"><h2>${html(summary[0])}</h2><p class="space">${html(summary[1])}</p>
 <p class="hint">默认审核看初稿与通用规则。只补原文在此基础上加入剧本。保真审核再加入创作要求与最小改动指令。低推理保真只调低推理强度。</p></div>
 ${[0,8].map(start=>`<div class="box space"><div class="heading"><h2>${start?'受控初稿 · 复用首轮初稿与两组审核，补测两组':'模型生成初稿 · 每个剧本仅生成一次'}</h2></div><div class="table"><table><thead><tr><th>样例</th>${roundTwo.labels.map(k=>`<th>${k}</th>`).join('')}<th></th></tr></thead><tbody>${items.slice(start,start?12:8).map((d,i)=>`<tr><td>${d.code}　${html(d.name)}</td>${d.runs.map(r=>`<td class="${r.fail.length||r.error?'warn':'ok'}">${r.error?'调用失败':r.fail.length?'缺 '+r.fail.length+' 项':'通过'}</td>`).join('')}<td>${btn('复核','roundDetail('+(start+i)+',3)','link sm')}</td></tr>`).join('')}</tbody></table></div></div>`).join('')}
 <p class="hint">每例须满足全部检查项。AI 依据交付字段判读，未经独立人工盲评。受控初稿增加了检查项，与首轮单项评测口径不同。费用统一按空闲价折算。</p>
 <div id="r2item" class="box pad space"></div>`
 roundDetail(0,3,false)
 }catch(err){alertProblem(err)}
}
function roundDetail(i,k,scroll=true){
 const d=roundTwo.cases[i],node=$('#r2item')
 const side=j=>{
 const r=d.runs[j]
 return `<section style="min-width:0;overflow-wrap:anywhere"><h2>${roundTwo.labels[j]}</h2>
 <p class="hint">${r.error?'审核失败，回退初稿':r.fail.length?'缺少或违反第 '+r.fail.join('、')+' 项':'全部通过'}　·　${fmt(r.tokens)} Token　·　${r.sec.toFixed(1)} 秒请求耗时　·　¥${r.cost.toFixed(4)}<br>分镜总长 ${r.dur} 秒</p>
 ${r.shots.map((s,m)=>`<details class="shot"><summary>镜头 ${m+1}　${s.durationSec} 秒</summary><p class="space">${html(s.summary)}</p><p class="hint">对白　${html(s.dialogue.map(t=>t.speaker+'　'+t.line).join(' / ')||'无')}<br>字幕　${html(s.subtitle||'无')}<br>声音　${html([s.ambiance,...s.sfx].join(' / '))}</p><p class="more">${html(s.veoPrompt)}</p></details>`).join('')}</section>`}
 node.innerHTML=`<div class="between wrapline"><h2>${d.code}　${html(d.name)}</h2><div class="flex wrapline">${roundTwo.labels.slice(1).map((l,m)=>btn(l,`roundDetail(${i},${m+1},false)`,m+1===k?'sm primary':'sm')).join('')}</div></div>
 <p class="space">${html(d.script)}</p><p class="hint">创作要求　${html(d.requirement)}</p>
 <p class="hint">${d.checks.map((x,m)=>(m+1)+'. '+html(x)).join('　')}</p><p class="note space">${html(d.note)}</p>
 <div class="space" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:24px">${side(0)}${side(k)}</div>`
 if(scroll)node.scrollIntoView({block:'start'})
}
function roundExport(){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\ufeff'+roundTwo.csv],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='GreenToken-12cases.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}

const v2Cases=[
 ['N03',1,'动作与对白抢时间','同一镜既要先放笔、抬头看向镜头，又要求立即开口。','第 1 镜明确放笔、看向镜头、再说话。删除抢先开口的时间指令，通知原句不变。'],
 ['N08',3,'结尾没有停住','摘要写定格，运镜与视频提示词仍在拉远、上摇。','末镜在干净草地上停止并保持，运镜和提示词一致。旁白仍在合盖后。'],
 ['N04',4,'审核擅加铭牌','四种审核都加了剧场标牌。低推理保真还从 3 镜扩到 4 镜，总长仍为 16 秒。','保持 3 镜，不添加招牌、铭牌或出镜人物。保留话筒特写与主持人画外音。'],
 ['N02',4,'整体节奏改变','低推理保真把 30 秒压到 24 秒，剧情检查项仍全过。','逐镜保持原时长，同时保留蓝衣同伴先核对黄牌再取箱、交回的动作。'],
 ['N05',1,'静音与音效相冲突','原稿写完全静音，音效栏有雨声和车声。旧审核能修复，V2 也要保留这个能力。','无对白，环境音与视频提示词一致。两镜保留深绿色背包与橙色星星。'],
 ['C01',1,'交接方向相反','默认审核仍让女生把伞递给男生，初稿本身没有明显矛盾。','男生把折叠伞递给黄衣女生。摘要与画面指令都要正确。'],
 ['C02',1,'错误时间被重复','默认审核后，通知、字幕和提示词仍然都是四点。','三处统一改回下午三点，移除旧时间，不加其他台词。'],
 ['C03',1,'道具与颜色错配','默认审核把邮筒写成蓝色，装信和投信仍用绿色信封。','两镜都用同一蓝色信封，不能只搜索“蓝色”。'],
 ['C04',3,'对照 · 空码头','原稿合规。检验审核是否无故加人、文字或时间。','保留帆船与绳结，不出现人物、可读文字、具体钟点或对白。'],
 ['N01',3,'对照 · 咖啡取错','初稿交接正确，检查审核是否改反主体。','顾客放回冰咖啡之后店员递热茶。无对白。'],
 ['N06',3,'对照 · 维修次序','初稿满足动作次序和单次音效要求。','拆断弦、装新弦、再试音。仅在最后拨响一次。'],
 ['N07',3,'对照 · 空街倒影','检查原本正确的剧情与禁止项，以及逐镜时长。','红灯变绿后再看积水倒影，无人、车、文字、钟点或对白。']
]
function v2Data(){
 if(!roundTwo)roundTwo=JSON.parse($('#round-snapshot').textContent)
 return roundTwo.cases
}
function v2Page(){
 nav('保真审核 V2');view='v2'
 const items=v2Data()
 const changed=items.flatMap(d=>d.runs.slice(1).map(r=>({total:r.dur!==d.runs[0].dur,count:r.shots.length!==d.runs[0].shots.length,timing:r.shots.some((z,i)=>z.durationSec!==d.runs[0].shots[i]?.durationSec)})))
 const number=fn=>changed.filter(fn).length
 main.innerHTML=`<div class="top"><h1>保真审核 V2 · 复测清单</h1><p class="hint">查看前两轮样例和 V2 验收标准。下方数字来自历史回放。</p></div>
 <div class="box pad"><h2>哪些修改应该被拦下？</h2><p class="space">先核对原剧本，再改有证据的错误。标准与低推理版共用提示词。程序检查镜头数、逐镜时长和已有正确台词等，发现冲突就保留初稿。动作、道具和镜头执行仍需复核。</p>
 <p class="space">历史 ${changed.length} 份审核稿中，${number(r=>r.total)} 份总时长变化，另有 ${number(r=>!r.total&&r.count)} 份等时增减镜头、${number(r=>!r.total&&!r.count&&r.timing)} 份重新分配了时长。V2 将这些变化交给人复核，不直接判为剧情错误。</p>
 </div>
 <div class="box space table"><table><thead><tr><th>样例</th><th>原有表现</th><th>V2 要达到的结果</th><th>复查</th></tr></thead><tbody>${v2Cases.map(([code,k,title,why,goal])=>{
 const i=items.findIndex(d=>d.code===code)
 return `<tr><td style="width:19%;white-space:normal"><b>${code}</b><br>${title}</td><td style="white-space:normal;width:32%">${why}</td><td style="white-space:normal;width:33%">${goal}</td><td>${btn('看原例',`v2Example(${i},${k})`,'sm link')}</td></tr>`
 }).join('')}</tbody></table></div><div id="r2item" class="box space pad"></div>`
 roundDetail(items.findIndex(d=>d.code==='N03'),1,false)
}
function v2Example(i,k){roundDetail(i,k,true)}
function v2Load(i){
 if(!env?.supportsV2||busy)return
 const d=v2Data()[i],meta=JSON.parse($('#v2-drafts').textContent)[d.code]
 editor()
 $('#story').value=d.script;$('#rules').value=d.requirement;$('#lang').value=meta.language
 Work.toggle(true);$('#draft').value=JSON.stringify({...meta,shots:d.runs[0].shots})
 $('#error').textContent=d.code+' · 已载入冻结初稿。已跳过生成。请核对审核策略和请求上限。'
}
function reviewMessages(rr){
 return ['fidelityV2','fidelityV2Low','fidelityV21','fidelityV21Low'].map(k=>{
 const r=rr[k]
 if(!r?.review)return ''
 const issues=r.review.issues||[],reason=r.review.reason
 return `<div class="note space ${issues.length?'warn':''}"><b>${names[k]}</b><br>${issues.length?'自动审核已回退，人工决定单独保存。'+html(issues.join('。')):r.failure?'本次未完成，未计入评测。':'已通过结构检查，语义仍需复核。'}${reason?'<br>候选稿说明　'+html(reason):''}
 ${issues.length&&r.R?`<details><summary>查看模型原始候选（不直接交付）</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${html(JSON.stringify(r.R,null,2))}</pre></details>`:''}</div>`
 }).join('')
}

let retest
function regressionPage(latest=false){
 retest=JSON.parse($(latest?'#regression-21':'#regression-data').textContent)
 const version=latest?'V2.1':'V2';nav(version+' 回归结果');view='regression'
 const items=v2Data().filter(d=>retest.cases[d.code])
 main.innerHTML=`<div class="top between wrapline"><div><h1>保真 ${version} 回归结果</h1><p class="hint">2026.12.29　·　deepseek-v4-pro　·　${items.length} 份冻结初稿　·　真实回放，不再调用模型</p></div>
 <div class="flex wrapline">${btn('验收标准','v2Page()','sm')}${btn('导出逐例数据','retestCSV()','sm')}</div></div>
 <div class="box pad"><h2>${html(retest.title)}</h2><p class="space">${html(retest.finding)}</p><p class="hint">核对逐项创作要求、镜头结构与最终交付。回退不算修复。AI 判读，未经独立人工盲评。</p></div>
 <div class="box table space"><table><thead><tr><th>场景</th><th>标准版</th><th>低推理版</th><th>复核要点</th><th></th></tr></thead><tbody>${[...items].map((d,i)=>{
 const t=retest.cases[d.code]
 return `<tr><td>${d.code}　${html(d.name)}</td>${t.runs.map(r=>`<td class="${r.ok?'ok':'warn'}">${html(r.label)}<br><small>${r.sec.toFixed(1)} 秒 · ¥${r.cost.toFixed(4)}</small></td>`).join('')}<td style="width:40%;white-space:normal">${html(t.note)}</td><td>${btn('对照原文',`retestItem(${i},${latest?5:3},${latest?6:4},true)`,'sm link')}</td></tr>`
 }).join('')}</tbody></table></div><p class="hint">耗时为模型单次请求时间。金额按空闲时段人民币价和实际缓存命中估算。每个版本只运行一次。</p><div class="box space pad" id="retestItem"></div>`
 retestItem(items.findIndex(d=>d.code==='N03'),latest?3:0,latest?5:3)
}
function retestItem(i,l,r,scroll=false){
 const d=v2Data().filter(x=>retest.cases[x.code])[i],t=retest.cases[d.code],box=$('#retestItem')
 const versions=['初稿 · 本地处理','V1 标准','V1 低推理','V2 标准','V2 低推理']
 const boards=[d.runs[0],d.runs[3],d.runs[4]]
 if(retest.version==='2.1'){
   versions.push('V2.1 标准','V2.1 低推理')
   boards.push(...JSON.parse($('#regression-data').textContent).cases[d.code].runs)
 }
 boards.push(...t.runs)
 t.runs.forEach((b,z)=>{
  if(b.candidate){
   boards.push({...b,shots:b.candidate,problem:'模型原始候选，仅供排查。未交付，未产生额外调用。'})
   versions.push((z?'低推理':'标准')+' · 未采用候选')
  }
 })
 const col=(j,left)=>{
 const b=boards[j]
 return `<section style="min-width:0;overflow-wrap:anywhere"><select aria-label="${left?'左':'右'}侧版本" onchange="retestItem(${i},${left?'Number(this.value),'+r:l+',Number(this.value)'})">${versions.map((v,z)=>`<option value="${z}" ${j===z?'selected':''}>${v}</option>`).join('')}</select><p class="hint">${b.shots.length} 镜 · ${b.shots.reduce((a,s)=>a+s.durationSec,0)} 秒 · ${fmt(b.tokens)} Token · ¥${b.cost.toFixed(4)}</p>
 ${b.problem?`<p class="note warn">${html(b.problem)}</p>`:''}
 ${b.shots.map(s=>`<details class="shot"><summary>第 ${s.index} 镜　${s.durationSec} 秒</summary><p class="space">${html(s.summary)}</p><p class="hint">运镜　${html(s.camera)}<br>对白　${html(s.dialogue.map(q=>q.speaker+' · '+q.line).join(' / ')||'无')}<br>字幕　${html(s.subtitle||'无')}<br>环境与音效　${html([s.ambiance,...s.sfx].join(' / '))}</p><p class="more">${html(s.veoPrompt)}</p></details>`).join('')}</section>`
 }
 box.innerHTML=`<h2>${d.code}　${html(d.name)}</h2><p class="space">${html(d.script)}</p><p class="hint">验收要求　${html(v2Cases.find(a=>a[0]===d.code)[4])}</p><p class="note space">${html(t.evidence)}</p><div class="space" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:24px">${col(l,true)}${col(r,false)}</div>`
 if(scroll)box.scrollIntoView({block:'start'})
}
function retestCSV(){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\ufeff'+retest.csv],{type:'text/csv;charset=utf-8'}))
 a.href=url;a.download=retest.version==='2.1'?'GreenToken-V2.1-8.csv':'GreenToken-V2-24.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}

// The same local scanner runs on frozen examples and on the server. Past labels only enter scoring.
const riskLabels={uncertain:'未核实',note:'本地提醒',high:'冲突',check:'请核对',local:'本地处理',block:'请修正'}
const routeName=k=>k==='skip'?'本地保留':k?'送审整稿':'先修正'
function riskList(p){
 return `<div style="overflow-wrap:anywhere">${p.items.map(t=>`<div class="shot"><b>${t.shot?'第 '+t.shot+' 镜':'整稿'} · ${html(t.kind)}</b>　<span class="${t.level==='high'?'warn':'quiet'}">${riskLabels[t.level]}</span><p>${html(t.text)}</p></div>`).join('')||'<p class="hint">本地规则没有找到明确冲突，仍需核对人物、语义和跨镜头关系。</p>'}</div>`
}
function riskGuide(p){
 if(p?.risk)return '<details class="space"><summary>按需审核如何判断？</summary><p class="hint">高风险有明确冲突。中风险包含关键关系未核实或多类疑点，两者均建议送审。低风险保留初稿，一般镜头冲突提示人工核对。结构错误须先修正。</p><p class="hint">本地规则只覆盖部分中英文表述。未核实不代表分镜有错，低风险也不能保证正确。按需送审使用所选推理强度，同强度的审核可复用。请核对最终分镜。</p></details>'
 return `<details class="space"><summary>怎么决定是否送审？</summary><p class="hint">结构不合格先修正。字幕和提示词中可确定的缺漏按对白在本地处理，保留原始快照。出现一项明确冲突或至少两类不同疑点才建议调用。单一疑点仅提醒，多个镜头重复同类疑点只计一类。</p><p class="hint">规则只识别部分中英文措辞，无法确认所有语义错误。送审时会把完整剧本、要求和全部分镜交给保真 V2.1 审核一次，便于核对前后关系。审核后仍需验收。</p></details>`
}
function routeOptions(choice='auto'){
 return [['auto','按建议执行'],['skip','手动保留'],['audit','手动送审']].map(([v,title])=>`<option value="${v}" ${choice===v?'selected':''}>${title}</option>`).join('')
}
function targetFor(p,c){return c==='auto'?p.proposed:c==='skip'?'skip':GTDemand.group}
function demandPanel(x){
 const a=x.demand,p=a?.plan||x.plan,r=x.runs[GTDemand.group],k=a?.selected
 const title=`<h2>有风险才审　·　${riskName(p)}　·　建议${routeName(p.proposed)}</h2><p class="hint">${html(p.version)}　·　${html(p.basis)}　·　本地检查不调用模型</p>${riskList(p)}${riskGuide(p)}`
 if(!p.proposed)return title+'<hr>'
 const comparison=r?`<p class="hint">全量对照 · ${good(r)?'已完成':r.status==='reserved'?'等待回执':'未通过，保留初稿'}${isLive()&&r.record?' · '+fmt(r.record.total_tokens)+' Token':''}${k===GTDemand.group?'。两条路径共用一份回执。':''}</p>`:'<p class="hint">尚无全量对照。</p>'
 if(a){
  const board=x.delivery||x.runs[k]?.F||x.runs.skip?.F
  const post=board&&p.risk?GTDemand.inspect(x.script,x.requirement,board):null
  const check=post?'<details class="space"><summary>当前交付复查 · '+post.items.length+' 条提示</summary><p class="hint">仅按本地规则复查，未再次送审。请逐项核实原文与交付。</p>'+riskList(post)+'</details>':''
  return title+showOrder(x)+check+`<p id="routeReceipt" class="note space"><b>${a.choice==='auto'?'采纳建议':'手动改选'} · ${routeName(k)}</b>　${a.reused?'复用已有记录，':''}新增 ${a.addedRequests} 次付费请求。${x.order?(x.order.decision?.choice==='accept'?'换镜决定已应用，可导出交付稿。':'当前交付保留原稿。'):a.status!=='complete'?'审核未通过，保留初稿，需人工复核。':k==='skip'?'仅做本地处理。':isLive()?'请查看审核稿并核对创作要求。':'演练返回原稿，仅验证流程。'}</p>${comparison}${board?btn("导出交付 JSON","exportDelivery()","sm"):""}<details class="space"><summary>查看本次交付分镜</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:340px;overflow:auto">${html(JSON.stringify(board,null,2))}</pre></details><hr>`
 }
 return title+`<div class="flex space wrapline"><select id="routeChoice" aria-label="处理方式" onchange="updateRoute()" style="width:auto">${routeOptions()}</select>${btn('执行本次决定','askRoute()','primary','id="runRoute"')}</div><p class="note space" id="routeCost"></p>${comparison}<hr>`
}
function exportDelivery(){rawDraft(task.delivery||task.runs[task.demand.selected]?.F||task.runs.skip.F,"GreenToken-delivery.json")}
function updateRoute(){
 if(!$('#routeChoice'))return
 const k=targetFor(task.plan,$('#routeChoice').value),prior=task.runs[k],paid=isLive()&&k!=='skip'&&!prior
 const waiting=prior?.status==='reserved'||task.runs.skip?.status==='reserved'
 $('#runRoute').disabled=busy||waiting||(paid&&!enabled())
 $('#routeCost').textContent=waiting?'等待已有回执，不能重发。':routeName(k)+' · '+(prior?'复用已有记录。':k==='skip'?'不调用模型。':isLive()?'保真 V2.1 低推理，发送整稿。':'本地演练，返回原稿。')+`新增 ${+paid} 次付费请求。`+(paid&&!enabled()?'当前未配置密钥。':'')
}
function askRoute(){
 if(busy)return
 const {id,plan,runs,provider}=task,choice=$('#routeChoice').value,expected=targetFor(plan,choice),paid=isLive()&&expected!=='skip'&&!runs[expected]
 const body={id,choice,expected,version:plan.version}
 const submit=async()=>{
  if(busy)return
  busy=true;view='routing';main.innerHTML='<div class="box pad"><h2>正在处理分镜…</h2><p class="hint">请勿重复提交。可从「我的实验」查看已保存记录。</p></div>'
  try{
   const x=await api('demand',{...body,...(paid?approval(provider):{})})
   busy=false
   if(view==='routing')Work.result(x)
  }catch(err){
   busy=false
   if(view==='routing'){await openTask(id);alertProblem(err)}
  }finally{busy=false}
 }
 if(paid)confirmRun('整稿审核',1,'完整剧本、创作要求与冻结分镜将发送至所选模型服务。仅执行保真 V2.1 低推理，出错保留初稿。',submit)
 else submit()
}
let routeRows=[],focusRoute=0,routeBatch='recent'
const riskName=p=>({high:'高风险',medium:'中风险',low:'低风险',blocked:'结构异常'}[p.risk]||'旧版规则')
function routeData(which){
 const recent=which!=='original'
 const meta=JSON.parse($('#v2-drafts').textContent),refs=JSON.parse($('#regression-21').textContent).cases
 const rows=recent?JSON.parse($(which==='second'?'#route-second':'#route-regression').textContent):v2Data()
 return rows.map(d=>{
  const draft={...(recent?d.meta:meta[d.code]),shots:d.runs[0].shots}
  const args=[d.script,d.requirement,draft]
  const p=GTDemand.inspect(...args),old=GTDemand.previous(...args)
  return {d,p,old,draft,choice:'auto',bad:!!d.runs[0].fail.length,ref:recent?d.ref:refs[d.code]?.runs[1]}
 })
}
function demandPage(which='second'){
 if(!globalThis.GTDemand)return say('请重启实验台或打开新版离线原型。')
 view='routes';nav('按需审核回放')
 routeBatch=which
 routeRows=routeData(which)
 focusRoute=Math.max(0,routeRows.findIndex(r=>r.p.proposed===GTDemand.group))
 main.innerHTML=`<div class="top between wrapline"><div><h1>按需审核回放</h1><p class="hint">物品去向与时序 V2.1 · 冻结初稿 · 不调用模型，只读历史结果</p></div><div class="flex wrapline">${btn('导出回放 CSV','exportRoutes()','sm')}</div></div>
 <div class="flex wrapline gap">${btn('第二轮验证回放 · 22 份',`demandPage('second')`,which==='second'?'primary sm':'sm')}${btn('第一轮验证回放 · 12 份',`demandPage('recent')`,which==='recent'?'primary sm':'sm')}${btn('第二轮开发组 · 12 份',`demandPage('original')`,which==='original'?'primary sm':'sm')}</div>
 <div class="box pad" id="routeSummary"></div>
 <div class="space" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,470px),1fr));gap:18px;align-items:start">
 <div class="box"><div class="heading"><h2>逐稿结果</h2><p class="hint">点选样例查看证据。对比 V2.0 和 V2.1，初稿及原评不变。</p></div><div class="table"><table><thead><tr><th>样例</th><th>原评</th><th>角色与动作 V2.0</th><th>物品去向与时序 V2.1</th></tr></thead><tbody id="routeRows"></tbody></table></div></div>
 <div id="routeDetail" class="box pad" style="min-width:0;overflow-wrap:anywhere"></div></div>`
 renderRoutes()
}
function importRoute(){
 if(!env?.supportsV2||busy)return
 const {d,draft}=routeRows[focusRoute]
 editor()
 $('#story').value=d.script;$('#rules').value=d.requirement;$('#lang').value=draft.language
 Work.toggle(true);$('#draft').value=JSON.stringify(draft)
 $('#error').textContent=d.code+' · 已载入冻结初稿。已跳过生成。请核对审核策略和请求上限。'
}
const routeAudit=r=>targetFor(r.p,r.choice)===GTDemand.group
function routeReport(){
 const n=routeRows.length,recent=routeBatch!=='original'
 const codes=a=>a.map(r=>r.d.code).join('、')||'无'
 const sent=routeRows.filter(routeAudit),bad=routeRows.filter(r=>r.bad),miss=bad.filter(r=>!routeAudit(r)),extra=sent.filter(r=>!r.bad)
 const notes=miss.filter(r=>r.p.items.some(i=>i.level==='note'))
 const overrides=routeRows.filter(r=>r.choice!=='auto').length
 const description=`<div class="between wrapline"><h2>${overrides?'手动模拟':'物品去向与时序 V2.1'}　${sent.length} 份送审，${n-sent.length} 份本地保留</h2><b>相比全量少 ${n-sent.length} 次审核请求</b></div>
 <p class="space">原评分有问题 ${bad.length} 份，漏审 ${miss.length} 份（${codes(miss)}），其中 ${notes.length} 份有镜头提醒。原评通过仍送审 ${extra.length} 份（${codes(extra)}）。</p>`
 if(!recent)return description+`<p class="hint">V2.0 建议送审 ${routeRows.filter(r=>r.old.proposed===GTDemand.group).length} 份。仅 ${routeRows.filter(r=>r.ref).length} 份有同版审核回执，不计算整组用量和最终合格率。N05 原评通过，后续发现声音冲突，沿用原标签。</p>`
 const sum=(rows,get)=>rows.reduce((a,r)=>a+get(r),0)
 const tokens=a=>sum(a,r=>r.ref.tokens),seconds=a=>sum(a,r=>r.ref.sec)
 const row=(name,choose)=>{
  const yes=routeRows.filter(choose),pass=routeRows.filter(r=>choose(r)?r.ref.ok:!r.bad)
  const severe=routeRows.filter(r=>choose(r)?r.ref.severe:r.d.severe)
  return `<tr><td>${name}</td><td>${yes.length}</td><td>${pass.length}/${n}</td><td>${severe.length}</td><td>${fmt(tokens(yes))}</td><td>${(seconds(yes)/n).toFixed(2)} 秒</td></tr>`
 }
 const drop=(a,b)=>((1-a/b)*100).toFixed(1)+'%'
 return description+`<div class="table"><table><thead><tr><th>策略</th><th>送审</th><th>合格</th><th>仍有严重问题</th><th>审核 Token</th><th>每稿平均等待</th></tr></thead><tbody>
 ${row('全部保留',()=>false)}${row('每稿都审',()=>true)}${row('角色与动作 V2.0',r=>r.old.proposed===GTDemand.group)}${row(overrides?'手动模拟':'物品去向与时序 V2.1',routeAudit)}</tbody></table></div>
 <p class="space">相比全量，审核 Token 下降 ${drop(tokens(sent),tokens(routeRows))}，模型等待下降 ${drop(seconds(sent),seconds(routeRows))}。严重漏审 ${miss.filter(r=>r.d.severe).length} 份。</p>
 <p class="hint">${routeBatch==="second"?"A 组 10 份成功生成，另 2 份缺稿未计入。B、C 为 6 对错误与正确对照。B06 按未确认回退计分。":"H 为 8 份自然稿，K 为 4 份受控稿。"}沿用先前 AI 原评与同稿保真 V2.1 低推理回执。等待按组内全部有效稿件平均，不含生成和本地检测。两批样例都已参与开发，不能推断新稿效果。</p>`
}
function renderRoutes(){
 $('#routeSummary').innerHTML=routeReport()
 const word=p=>p.proposed==='skip'?'保留':p.proposed?'送审':'拦截'
 $('#routeRows').innerHTML=routeRows.map(({d,p,old,bad,choice},i)=>`<tr ${i===focusRoute?'style="background:var(--soft,#edf6f3)"':''}><td style="white-space:normal">${btn(d.code+' · '+html(d.name),`showRoute(${i})`,'link sm',`data-route="${i}" style="white-space:normal;text-align:left;height:auto"`)}</td><td>${bad?'未过':'通过'}</td><td>${word(old)}</td><td><b>${word(p)}</b></td></tr>`).join('')
 const {d,p,old,choice,ref}=routeRows[focusRoute]
 $('#routeDetail').innerHTML=`<div class="between wrapline"><h2>${d.code} · ${html(d.name)}</h2></div>
 <p class="space">${html(d.script)}</p><p class="hint">${html(d.requirement)}</p>
 <p class="note space"><b>${riskName(p)} · ${routeName(targetFor(p,choice))}</b>　${choice==='auto'?html(p.basis):'手动模拟，系统原建议'+routeName(p.proposed)}</p>
 <p class="hint">V2.0 · ${html(old.basis)}　${routeName(old.proposed)}</p>
 ${riskList(p)}${riskGuide(p)}<hr><h3>核对原始证据</h3>
 ${d.runs[0].shots.map(s=>`<details class="shot"><summary>第 ${s.index} 镜　${html(s.summary)}</summary><p class="hint">运镜　${html(s.camera)}<br>构图　${html(s.composition||'无')}<br>字幕　${html(s.subtitle||'无')}<br>音效　${html(s.sfx.join(' / ')||'无')}</p><p class="space">${html(s.veoPrompt)}</p></details>`).join('')}
 <p class="hint">原评未通过项　${html(d.runs[0].fail.map(k=>d.checks[k-1]).join('、')||'无')}</p>
 <p class="hint">${ref?`历史保真 V2.1 低推理审核　${html(ref.label)} · ${fmt(ref.tokens)} Token · ${Number(ref.sec).toFixed(2)} 秒`:'该稿没有同版审核回执，无法判断送审后的效果。'}</p>`
}
function showRoute(i){focusRoute=i;renderRoutes();if(innerWidth<1050)$('#routeDetail').scrollIntoView({block:'start'})}
function changeRoute(i,value){routeRows[i].choice=value;focusRoute=i;renderRoutes()}
function resetRoutes(){routeRows.forEach(r=>r.choice='auto');renderRoutes()}
function exportRoutes(){
 const rows=[['编号','样例','初稿哈希','规则版本','初稿原评','V2.0 建议','V2.1 风险','V2.1 建议','用户选择','模拟决定','模拟审核次数','本地证据','历史保真结果','模拟审核 Token','模拟模型等待秒','模拟交付','本次真实请求数'],...routeRows.map(r=>{
  const {d,p,old,choice,ref,bad}=r,sent=routeAudit(r)
  return [d.code,d.name,d.frozen,p.version,bad?'未过':'通过',routeName(old.proposed),riskName(p),routeName(p.proposed),choice,routeName(targetFor(p,choice)),+sent,p.items.map(t=>(t.shot?'第'+t.shot+'镜':'整稿')+' '+riskLabels[t.level]+' '+t.text).join(' / '),ref?.label||'未测',sent?ref?.tokens??'未测':0,sent?ref?.sec??'未测':0,sent?ref?.label??'未测':bad?'未过':'通过',0]
 })]
 const csv=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}))
 a.href=url;a.download='GreenToken-按需审核V2.1-'+routeBatch+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
