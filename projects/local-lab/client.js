const $=s=>document.querySelector(s),main=$('main'),html=s=>String(s??'').replace(/[&<>"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c])),ic=id=>`<svg class="ic" aria-hidden="true"><use href="#${id}"/></svg>`,btn=(t,f,c='',x='')=>`<button class="${c}" onclick="${f}" ${x}>${t}</button>`,keys=['skip','baseline','low'],names={"skip":"跳过审核","baseline":"默认审核 · 默认推理","low":"默认审核 · 低强度","fidelity":"保真审核 V1.0 · 默认推理","source":"仅附原文 · 默认推理","fidelityLow":"保真审核 V1.0 · 低强度","fidelityV2":"保真审核 V2.0 · 默认推理","fidelityV2Low":"保真审核 V2.0 · 低强度","fidelityV21":"保真审核 · 默认推理","fidelityV21Low":"保真审核 · 低强度","onDemand":"按需审核 · 低强度","onDemandDefault":"按需审核 · 默认推理","routeOld":"按需审核 · 低强度"},field={summary:'镜头摘要',duration:'时长',dialogue:'对白',subtitle:'字幕',camera:'镜头语言',sound:'环境与音效',prompt:'视频提示词'},dims=['剧情与对白','人物与动作','镜头表达','场景连续性','时长与结构','提示词可执行性','无依据新增'],ver=['未判','满足','违反','证据不足'],D=e=>e.record||data[e.i],shot=(e,k)=>D(e).runs[k].shots,total=ss=>ss.reduce((a,x)=>a+x.duration,0),fmt=n=>n==null?'未知':n.toLocaleString('en-US'),money=n=>n==null?'未知':'$'+n.toFixed(5),num=n=>String(n).padStart(2,'0'),mode=e=>e.mode?'深度评测':'快速评测',key='gt_review_integrated_v1';
let rows=[],e,config,view,selected,cur=0,filter='all',flash,saveOK=true
if(!globalThis.GTTrial)try{rows=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(rows))rows=[]}catch{saveOK=false}
function save(){try{localStorage.setItem(key,JSON.stringify(rows));saveOK=true}catch{saveOK=false}$('#storage').textContent=saveOK?'':'当前环境无法写入浏览器，刷新前请导出报告。'}
function say(t){clearTimeout(flash);$('#toast').textContent=t;flash=setTimeout(()=>$('#toast').textContent='',2600)}
function modal(t,s){$('dialog').innerHTML=`<div class="between"><h2>${t}</h2>${btn(ic('X'),"document.querySelector('dialog').close()",'link','aria-label="关闭"')}</div>${s}`;$('dialog').showModal()}
function art(i){
const many=(n,f)=>Array.from({length:n},(_,j)=>f(j)).join(''),c=i?'#eab67d':'#7fa5ad',g=i?'#926254':'#263f5d',n=i?'#2b3039':'#112d40',x=i?488:464
return `<div class="cover"><svg role="img" aria-label="${data[i].name}场景插画" viewBox="0 0 720 192" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s${i}" x2="0" y2="1"><stop stop-color="${g}"/><stop offset="1" stop-color="${c}"/></linearGradient><radialGradient id="l${i}"><stop stop-color="#ffeab4" stop-opacity=".75"/><stop offset="1" stop-color="#fcd895" stop-opacity="0"/></radialGradient></defs><rect width="720" height="192" fill="url(#s${i})"/><circle cx="${x}" cy="98" r="118" fill="url(#l${i})"/>
${many(21,j=>`<rect x="${j*38}" y="${72+(j*37%44)}" width="39" height="76" fill="${n}" opacity=".36"/>`)}
${i?`<path fill="#454553" d="M0 69L720 112V155H0Z"/>${many(14,j=>`<path d="M${j*51} ${84+j*2.7}l39 2v${33-j*1.5}l-39 -1Z" fill="${j%5?'#efc493':'#5d5753'}"/>`)}<path d="M0 145L720 137V192H0Z" fill="#403b40"/><path d="M0 180L702 137L0 163Z" fill="#d2a579"/><path d="M0 0H720V48L602 105Z" fill="#292d35"/><path d="M0 3L603 105L621 96L105 0Z" fill="#604948"/>${many(7,j=>`<path d="M${45+j*88} ${6+j*15}l57 9" stroke="#ffdc9b" stroke-width="${8-j}"/>`)}
<path d="M100 0v153h19V0M381 49v94h10V49M551 88v51h5V88M672 28v134h23V28" fill="#252930"/><path d="M416 52v30h71V52" fill="#1a232a"/><text x="427" y="73" fill="#f8d295" font-size="15" font-family="monospace">PL. 02</text>
<g fill="#1c242c"><path d="M214 90h131l6 40H218Z"/><path d="M202 126h161v10H202zm12 8h10v28h-10zm131 0h9v26h-9z"/></g><path d="M217 105h130M218 116h130" stroke="#855e48" stroke-width="2"/>
<g fill="#f5533c" transform="translate(279 157) rotate(-12)"><path d="M0 1l12 0 4-5 8-2q4 2-2 5l11 2q3 3-2 3h-5q7 4 1 4l-10 1L0 7Z"/></g><path d="M281 158l7-1" stroke="#ffb79b" stroke-width="2"/>
<path d="M0 186l695-48M326 192l358-54" stroke="#fbcb8e" opacity=".32" stroke-width="2"/>`:
`<path d="M0 129H720V192H0Z" fill="#254252"/><path d="M360 128L627 192H132L344 128" fill="#567480"/>
<path d="M0 57H260V135H0Z" fill="#1a344a"/><path d="M0 55L102 18L276 57Z" fill="#102a40"/>${many(18,j=>`<rect x="${j%6*40+11}" y="${Math.floor(j/6)*24+65}" width="21" height="12" fill="${j%4?'#ebc694':'#627787'}" opacity="${j%3?.57:.8}"/>`)}
${many(10,j=>`<g fill="#102c3a"><path d="M${j<5?j*60:170+j*60} 147l8 -131 6 131Z"/><circle cx="${j<5?j*60:170+j*60}" cy="${j%3*15}" r="50"/></g>`)}
${[245,508,601,311].map((w,j)=>`<rect x="${w}" y="${j%2?52:71}" width="4" height="${j%2?100:70}" fill="#102f3b"/><circle cx="${w+2}" cy="${j%2?52:71}" r="7" fill="#ffe3a0"/><circle cx="${w+2}" cy="${j%2?52:71}" r="40" fill="url(#l0)"/>`).join('')}
${many(76,j=>`<path d="M${j*113%710} ${138+j*31%55}h${j%33}" stroke="${j%3?'#99c3ce':'#f7ce87'}" opacity=".4"/>`)}
<path d="M417 169l-4-32-4 2-7 30h-5l4-35-10-2 9-33q12-27 23 0l6 36-9-1 3 35z" fill="#0c2033"/><ellipse cx="411" cy="86" rx="10" ry="13" fill="#122436"/><path d="M418 109L406 56" stroke="#0a2334" stroke-width="2"/><path d="M357 84Q398 18 459 69Q443 66 426 76Q408 70 390 82Q375 76 357 84" fill="#e6c487"/><path d="M390 82Q391 62 405 55Q421 60 426 76" stroke="#c4955e" fill="none"/>
${many(125,j=>`<path d="M${j*71%738} ${j*29%209-22}l-6 16" stroke="#d8eeff" opacity=".3"/>`)}`}
<path d="M0 0H720V192H0Z" fill="none" stroke="#131c29" stroke-width="2" opacity=".2"/></svg></div>`}
function nav(s){Work.setNav(s);clearTimeout(flash);$('#toast').textContent='';$('#crumb').innerHTML=s?btn('实验首页','home()','link sm')+ic('ChevronRight')+s:'分镜审核实验台';window.scrollTo(0,0)}
function home(){Work.restore()}
function base(i,m){return {i,mode:m,name:data[i].name+' · 审核对照',req:data[i].req,ks:keys.slice()}}
function direct(i){config=base(i,1-i);begin(true)}
function create(i,m){config=base(i,m);setup()}
function copyRow(j){let a=rows[j];if(a.record)return useRecord(a.record,a.mode,a.req);config={...base(a.i,a.mode),ks:a.ks.slice(),req:a.req,name:a.name.slice(0,34)+' 副本'};setup()}
function setup(){
view='setup';nav('新建实验');let c=config,a=D(c)
main.innerHTML=`<div class="top"><h1>新建实验</h1><p class="hint">选择一份历史初稿，指定要对比的审核方式。</p></div><div class="split"><div class="box pad">
<label class="field" for="title">实验名称</label><input maxlength="40" id="title" value="${html(c.name)}" oninput="config.name=this.value">
<span class="field">分镜样例</span><div class="grid">${data.map((d,i)=>`<label class="choice"><input type="radio" name="case" ${c.i==i?'checked':''} onchange="switchCase(${i})"><div>${d.name}<small>${d.date} · ${d.runs.skip.shots.length} 镜</small></div></label>`).join('')}</div><p class="note space">${html(a.script)}</p>
<span class="field">评测模式</span><div class="grid">${['快速评测','深度评测'].map((n,i)=>`<label class="choice"><input type="radio" name="mode" ${c.mode==i?'checked':''} onchange="config.mode=${i};setup()"><div>${n}<small>${i?'匿名逐稿判断，记录证据':'定位字段变化，比较用量'}</small></div></label>`).join('')}</div>
${c.mode?`<label class="field" for="requirement">本次检查的创作要求</label><textarea maxlength="180" rows="2" id="requirement" oninput="config.req=this.value">${html(c.req)}</textarea><small>预填内容是演示条件，可编辑。只影响人工判断，不会改变历史输出。</small>`:`<p class="hint space">仅显示变化与风险，不据此判定内容合格。</p>`}</div>
<div class="box pad"><h2>审核策略</h2><p class="hint">共用同一初稿，至少选择一项候选策略。</p>${keys.map((k,i)=>`<label class="row"><input type="checkbox" ${c.ks.includes(k)?'checked':''} ${i?'':'disabled'} onchange="pick('${k}',this.checked)">${names[k]}${!i?'<span class="mark right">基准</span>':''}</label>`).join('')}<div class="hint">保真提示词尚无真实输出，暂不参与回放。</div><hr><div class="between gap"><span class="muted">历史模型</span>${a.model}</div><div class="between gap"><span class="muted">本次新调用</span>0 次</div><div class="between gap"><span class="muted">新增费用</span>$0.00</div>
${btn(ic('Play')+'创建并回放','begin(false)','primary','style="width:100%"')}<div id="error" class="status" role="alert"></div></div></div>`
}
function switchCase(i){let x=config;if(x.name===base(x.i,x.mode).name)x.name=base(i,x.mode).name;x.i=i;x.req=data[i].req;setup()}
function pick(k,flag){config.ks=keys.filter(x=>x==k?flag:config.ks.includes(x))}
function begin(fast){
 const c=config;if(!c.name.trim()||c.ks.length<2||c.mode&&!c.req.trim()){return $('#error').textContent=!c.name.trim()?'请填写实验名称。':c.ks.length<2?'请至少选择一项候选策略。':'请填写一条创作要求。'}
 let order=c.ks.slice();for(let i=order.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 e={...c,name:c.name.trim(),order,marks:{},when:new Date().toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}),page:'run',active:0}
 rows.unshift(e);save();selected=e.ks[1];filter='all';focusShot=e.i===1?5:0;if(fast)review();else run()
}
function openRow(i){e=rows[i];selected=e.ks[1];filter='all';focusShot=e.i===1?5:0;if(e.page==='report')report();else if(e.page==='run')run();else review()}
function enter(p,t){view=p;e.page=p;save();nav(t)}
function run(){enter('run','实验运行');let a=D(e)
main.innerHTML=`<div class="center"><div class="top"><h1>${html(e.name)}</h1><p class="hint">本地回放 · ${a.date} · ${a.model}</p></div><div class="box pad"><div class="between"><h2>历史记录已载入</h2><span class="pill">${ic('CheckCircle2')} ${e.ks.length} / ${e.ks.length}</span></div><div class="track"><i style="width:100%"></i></div>
${['核对剧本和初稿','读取所选策略的历史输出','检查镜头数量、时长及字段'].map((s,i)=>`<div class="row"><span class="ok flex">${ic('Check')}</span>${s}<span class="right quiet">${[a.name,e.ks.length+' 份分镜',a.runs.skip.shots[0].prompt===null?'未收录视频提示词':'已读取视频提示词'][i]}</span></div>`).join('')}
<p class="note space">${e.mode?'复核时隐藏策略和用量，提交全部版本后揭示对应关系。':'快速评测只核对文本和结构变化，无法据此证明质量改善。'} 本次没有发送模型请求。</p><div class="between footer">${btn('返回实验首页','home()','link')}${btn((e.mode?'进入匿名复核':'查看字段变化')+ic('ArrowRight'),'review()','primary')}</div></div></div>`}
function review(){enter("review",e.mode?'匿名复核':'字段对比');if(!e.mode)focusShot=e.i===1?5:0;if(e.mode){cur=e.active||0;deep()}else quick()}
const fields=Object.keys(field)
function dif(k,f,ref='skip'){
 const l=shot(e,ref),r=shot(e,k)
 if([...l,...r].some(x=>x[f]==null))return null
 if(l.length!==r.length)return '重排'
 return l.reduce((n,z,j)=>n+(z[f]!==r[j][f]),0)
}
const show=(v,f)=>v==null?'未收录':v===''?'无':html(v)+(f=='duration'?' 秒':'')
function high(v,f){return show(v,f).replace(/(midnight|wedding band|rushes away|she is not seen|hurried footsteps)/ig,'<mark>$1</mark>')}
let focusShot=5
function quick(){
 const ref=e.quickRef||'skip';if(selected===ref||!e.ks.includes(selected))selected=e.ks.find(x=>x!==ref&&x!=='skip')||'skip';const k=selected,a=D(e),l=shot(e,ref),r=shot(e,k),same=l.length==r.length
 let can=fields.filter(f=>dif(k,f,ref)!==null),fs=filter=='all'?can:[filter]
 let t='',links=[],activeIndex=-1
 for(let j=0;j<Math.max(l.length,r.length);j++){
 const changes=fs.filter(f=>!same||l[j][f]!==r[j][f])
 if(!changes.length)continue
 links.push(j)
 if(activeIndex<0||j===focusShot)activeIndex=j
 if(activeIndex!==j)continue
 t=''
 t+=`<div class="shot"><div class="between"><h3>镜头 ${num(j+1)}</h3><span class="quiet">${same?changes.map(f=>field[f]).join('、'):'按顺序展示'}</span></div>${changes.map(f=>`<div class="cols space">${[l[j],r[j]].map((x,o)=>`<div><small>${o?names[k]:names[ref]} · ${field[f]}</small><p class="prompt">${x?high(x[f],f):'没有相同序号的镜头'}</p></div>`).join('')}</div>`).join('')}</div>`
 }
 main.innerHTML=`<div class="between top"><div><h1>${html(a.name)} · 字段对比</h1><div class="hint">快速评测只定位改动。浅黄标记为案例阅读提示，不代表错误。</div></div>${btn('查看实验报告'+ic('ArrowRight'),'report()','primary')}</div>
 ${quickSelector(ref)}<div class="flex tab wrapline">${e.ks.filter(x=>x!==ref&&x!=='skip').map(x=>btn(names[x]+' 与'+names[ref],`selected='${x}';filter='all';quick()`,x===k?'active':'')).join('')}</div>
 <div class="box pad gap"><div class="between wrapline"><h2>${l.length} 镜 · ${total(l)} 秒　→　${r.length} 镜 · ${total(r)} 秒</h2>${btn('另建深度评测','upgrade()','link')}</div><p class="hint">${html(a.script)}</p>
 <p class="note space">${!same?'镜头数量不同，可能有合并或拆分。以下按序展示，不能将缺少相同编号视为内容遗漏。':can.every(f=>!dif(k,f,ref))?'已收录的镜头字段逐项相同。':`共 ${l.length} 镜。${can.map(f=>field[f]+'变化 '+dif(k,f,ref)+' 处').join('，')}。`}${!a.runs.skip.shots[0].prompt?' 该快照未收录视频提示词。':''}</p></div>
 <div class="box pad"><div class="flex buttonrow">${['all',...can].map(f=>btn((field[f]||'全部')+(f!=='all'&&same?' '+dif(k,f,ref):''),`filter='${f}';quick()`,filter===f?'active':'')).join('')}</div>${links.length?`<div class="flex buttonrow space"><small>定位镜头</small>${links.map(j=>btn(num(j+1),`focusShot=${j};quick()`,activeIndex===j?'active':'')).join('')}${e.i===1&&k==='baseline'?'<span class="quiet">案例提示：06 婚戒，07 午夜</span>':''}</div>`:''}${t||'<p class="note space">所选字段没有发生变化。</p>'}</div>`
}
function upgrade(){if(e.record)return useRecord(e.record,1,e.req);config={...base(e.i,1),ks:e.ks.slice(),req:e.req||D(e).req};setup()}
function get(){return e.marks[e.order[cur]]??={idx:[],judge:0,note:'',scores:Array(7).fill(''),severe:false,none:false,done:false}}
function storeMark(a,v){let m=get();m[a]=v;save()}
function selectShot(j,on){let m=get();m.idx=on?[...m.idx,j].sort((a,b)=>a-b):m.idx.filter(i=>i!==j);m.none=false;$('#none').checked=false;save()}
function missing(on){if(on){storeMark('idx',[]);document.querySelectorAll('.shot input').forEach(x=>x.checked=false)}storeMark('none',on)}
function judge(j){storeMark('judge',j);document.querySelectorAll('[data-j]').forEach(b=>b.classList.toggle('active',+b.dataset.j==j));if(j!==2){storeMark('severe',false);$('#severe').checked=false}$('#severe').disabled=j!==2}
function deep(){
 const m=get(),s=shot(e,e.order[cur]),a=D(e),final=cur===e.order.length-1
 main.innerHTML=`<div class="between top"><div class="gt-title">${btn(ic("ArrowLeft"),"Work.back()","gt-return",'aria-label="返回上页"')}<div><h1>${html(a.name)} · 匿名复核</h1><p class="hint">逐稿判断一条要求。所有版本提交后显示策略及用量。</p></div></div><span class="quiet">第 ${cur+1} 份，共 ${e.order.length} 份</span></div>
 <div class="split"><div><section class="box pad gap"><h3>原始剧本</h3><p class="space">${html(a.script)}</p></section>
 <div class="box"><div class="between heading"><h2>稿件 ${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[cur]}</h2><span class="quiet">${s.length} 镜 · ${total(s)} 秒</span></div><div style="padding:2px 20px 12px">
 ${s.map((x,j)=>`<div class="shot"><label class="flex" style="align-items:baseline"><input type="checkbox" aria-label="选择镜头 ${j+1}" onchange="selectShot(${j+1},this.checked)" ${m.idx.includes(j+1)?'checked':''}><span class="no">${num(j+1)} · ${x.duration}s</span><span class="break">${html(x.summary)}</span></label><details><summary>查看对白与提示词</summary>${['camera','dialogue','subtitle','prompt'].map(f=>`<p><b>${field[f]}</b>　${show(x[f],f)}</p>`).join('')}</details></div>`).join('')}</div></div></div>
 <div class="box pad sticky"><h2>本次检查要求</h2><p class="note space break">${html(e.req)}</p><p class="hint">勾选支持判断的镜头，可多选。源文件缺失相关字段时请选“证据不足”。</p>
 <label class="flex space sm"><input type="checkbox" id="none" ${m.none?'checked':''} onchange="missing(this.checked)">已查全稿，未找到对应镜头</label>
 <div class="flex buttonrow space">${ver.slice(1).map((n,i)=>btn(n,`judge(${i+1})`,m.judge==i+1?'active':'',`data-j="${i+1}"`)).join('')}</div>
 <label class="flex space sm"><input type="checkbox" id="severe" ${m.severe?'checked':''} ${m.judge==2?'':'disabled'} onchange="storeMark('severe',this.checked)">标为严重违反</label>
 <textarea class="space" id="rationale" maxlength="360" rows="2" aria-label="判断依据" placeholder="写明依据，例：第 3 镜里女孩转身跑开。" oninput="storeMark('note',this.value)">${html(m.note)}</textarea>
 <details class="space"><summary>补充七维评分（可选）</summary><p class="hint">0 缺失或相反，1 重大缺陷，2 需改动，3 轻微问题，4 可用。仅作复核笔记，不计算整稿合格率。</p>${dims.map((d,j)=>`<label class="fieldrow sm">${d}<select aria-label="${d}" onchange="get().scores[${j}]=this.value;save()">${(j===5&&!e.i?['未收录']:['','0','1','2','3','4','不足']).map(v=>`<option value="${v}" ${m.scores[j]===v?'selected':''}>${v||'未评'}</option>`).join('')}</select></label>`).join('')}</details>
 <div id="error" class="status" role="alert"></div><div class="between footer">${btn(ic('ArrowLeft')+' 返回实验结果','save();Work.back()','link sm')}${btn((final?'提交并看报告':'提交，下一份')+ic('ArrowRight'),'submitReview()','primary')}</div></div></div>`
}
function submitReview(){
 const m=get(),msg=!m.judge?'请先选择判断结论。':m.judge===1&&m.none?'满足要求时请选中支持判断的镜头。':!m.idx.length&&!m.none&&m.judge!==3?'请关联镜头，或确认已查遍全稿。':!m.note.trim()?'请写明判断依据。':''
 if(msg){$('#error').textContent=msg;return}
 m.done=true;m.time=new Date().toISOString();save()
 if(cur+1===e.order.length)report();else{cur++;e.active=cur;save();deep();scrollTo(0,0)}
}
function pair(k,ref='skip'){
 if(!e.mode)return '未人工复核'
 const x=e.marks[ref].judge,y=e.marks[k].judge
 if(k===ref)return '参照'
 return x===3||y===3?'无法配对':x===1?y===1?'保持满足':'误改':y===1?'修复':'仍违反'
}
function stats(k){
 const x=D(e).runs[k],m=e.marks[k],s=shot(e,k)
 return {strategy:k,shots:s.length,seconds:total(s),tokens:x.tokens,costUSD:x.cost,latencyMs:x.ms,judgment:e.mode?ver[m.judge]:null,paired:pair(k),evidence:m?.idx??[],searchedAll:m?.none??false,severe:m?.severe??null,scores:e.mode?Object.fromEntries(dims.map((d,j)=>[d,!e.i&&j===5?'未收录':m.scores[j]||null])):null}
}
function report(){
 if(e.mode&&e.order.some(k=>!e.marks[k]?.done))return review()
 enter('report','实验报告')
 const all=e.ks.map(stats),a=D(e),n=all.filter(s=>['修复','误改','仍违反','保持满足'].includes(s.paired)).length,critical=all.some(x=>x.severe&&x.strategy!='skip'&&x.paired==='误改'),can=e.mode&&!a.problems?.length&&n===all.length-1&&!all.some(x=>x.severe&&x.strategy!='skip'),hint=!e.mode?'快速评测只比较记录中的字段变化，不计算修复率、误改率或整稿通过率。':critical?'发现新增严重违反。请先查看相关镜头，建议退回修改。':`本次只检查一条创作要求。${n} / ${all.length-1} 组可配对。${!can?'存在缺项、失败或严重违反，暂缓扩大验证。':'结果只适用于本样例，不能推断整稿质量或策略总体优劣。'}`
 main.innerHTML=`<div class="between top"><div><h1>${html(e.name)}</h1><p class="hint">${mode(e)}报告　·　${a.date} ${a.source||'历史输出'}　·　${a.model}</p></div><div class="flex">${btn(ic('Download')+'导出报告','downloadBox()')}${btn(ic('ArrowLeft')+' 返回实验结果','Work.back()','primary')}</div></div>
 <div class="box"><div class="heading between"><h2>1　相对跳过审核的增量</h2><span class="quiet">共用同一初稿，仅统计审核用量</span></div><div class="table"><table><thead><tr><th>策略</th><th>交付分镜</th><th class="num">总 Token</th><th class="num">模型耗时</th><th>${e.mode?'对照结果':'摘要 / 提示词变更'}</th></tr></thead>
 <tbody>${all.map(x=>`<tr><td class="strong">${names[x.strategy]}</td><td>${x.shots} 镜 · ${x.seconds} 秒</td><td class="num">${fmt(x.tokens)}</td><td class="num">${x.strategy==='skip'?'无调用':x.latencyMs==null?'未知':(x.latencyMs/1000).toFixed(1)+' 秒'}</td><td class="${x.severe||x.paired==='误改'?'bad':'ok'}">${e.mode?x.paired+(x.severe?' · 严重':''):x.strategy==='skip'?'初稿参照':x.shots!==all[0].shots?'镜头数不同':dif(x.strategy,'summary')+' / '+(dif(x.strategy,'prompt')??'未收录')}</td></tr>`).join('')}</tbody></table></div></div>
 ${account(a)}<div id="strategy" class="box pad space">${strategyTable()}</div><div class="split space"><div class="box pad"><h2>${e.mode?'逐稿判定与证据':'改动明细'}</h2><p class="note space ${critical?'warn':''}">${hint}</p>${e.mode?`<p class="space break">检查要求　${html(e.req)}</p>`:''}
 ${all.map(x=>{
 const k=x.strategy,m=e.marks[k],s=shot(e,k),ref='skip'
 if(!e.mode)return k==='skip'?'':`<div class="shot"><div class="between"><b>${names[k]}</b>${btn('查看改动'+ic('ChevronRight'),`e.quickRef='skip';selected='${k}';filter='all';review()`,'link sm')}</div><p class="hint">${s.length!==all[0].shots?'镜头数有变化，无法按同序号判断改动。':fields.map(f=>field[f]+' '+(dif(k,f,ref)??'未收录')).join('　')}</p></div>`
 return `<details class="shot"><summary>稿件 ${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[e.order.indexOf(k)]}　${names[k]}　·　${x.judgment}　${m.idx.length?'镜头 '+m.idx.join('、'):m.none?'全稿查找':'未关联镜头'}</summary><p class="space">${html(m.note)}</p>${m.idx.map(j=>`<p class="more">${num(j)}　${html(s[j-1].summary)}</p>${s[j-1].prompt?`<p>${html(s[j-1].prompt)}</p>`:''}`).join('')}<p class="hint">${dims.map(d=>d+' '+(x.scores[d]??'未评')).join('　')}</p></details>`
 }).join('')}${!e.mode?`<div class="space">${btn('另建深度评测'+ic('ArrowRight'),'upgrade()','link')}</div>`:''}</div>
 <div class="box pad"><h2>记录下一步</h2><p class="hint">决定仅在本地保存，不更改工作流配置。</p>${['暂缓，补充证据','退回修改','扩大验证'].map((d,i)=>`<label class="row"><input type="radio" name="decision" value="${d}" ${(e.decision||(critical?'退回修改':'暂缓，补充证据'))===d?'checked':''} ${!can&&i===2?'disabled':''}>${d}</label>`).join('')}
 <textarea id="reason" class="space" rows="2" aria-label="决策理由" placeholder="记录原因和下一步验证计划" maxlength="300">${html(e.reason||'')}</textarea><div role="alert" class="status" id="error"></div><div class="between space">${btn('返回首页','home()','link')}${btn(e.decision?'更新决定':'保存决定','decision()','primary')}</div></div></div>
 <p class="hint space">跳过审核不调用模型。两层比较共用原始结果，切换参照不增加调用。</p>`
}
function decision(){let t=$('#reason').value.trim();if(!t)return $('#error').textContent='请填写决策理由。';e.decision=$('input[name=decision]:checked').value;e.reason=t;save();report();say(saveOK?'决定已保存':'仅本次有效，请导出报告')}
function downloadBox(){modal('导出脱敏报告',`<p>包含案例代号、策略、历史用量、判定及已保存的决策分类。实验名称、原剧本、镜头文本、备注和自填条件均不导出。结果需结合本地记录解读。</p><div class="flex footer">${btn('CSV 明细',"download('csv')")}${btn('JSON 报告',"download('json')",'primary')}</div>`)}
function download(type){
 const o={source:D(e).source||'historical-replay',sample:e.record?e.record.id:e.i?'station':'campus',problems:D(e).problems||[],generation:D(e).gen||null,reference:reference(),date:D(e).date,model:D(e).model,mode:mode(e),rule:e.mode?(!e.record&&e.req===D(e).req?'demo-condition':'custom-redacted'):null,decision:e.decision||null,rows:e.ks.map(k=>({...stats(k),...changes(k)}))}
 const ks=Object.keys(o.rows[0]).filter(k=>k!='scores'),csv=['sample,mode,decision,'+ks.join(','),...o.rows.map(r=>[o.sample,o.mode,o.decision,...ks.map(k=>Array.isArray(r[k])?r[k].join('|'):r[k])].join(','))].join('\r\n')
 const url=URL.createObjectURL(new Blob([type==='csv'?'\ufeff'+csv:JSON.stringify(o,null,2)],{type:type==='csv'?'text/csv;charset=utf-8':'application/json'})),a=document.createElement('a');a.href=url;a.download='GreenToken_'+o.sample+'.'+type;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);$('dialog').close()
}
