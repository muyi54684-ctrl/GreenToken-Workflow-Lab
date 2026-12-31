globalThis.GTTrial=(()=>{
 const memory=new Map(),full='fidelityV21Low'
 const state={i:0,full:true,demand:true,custom:false,script:'',req:'',draft:null}
 let app,serial=0
 const save=(id,x)=>{memory.set(id,structuredClone(x));return true}
 const load=id=>structuredClone(memory.get(id)||{})
 const sample=()=>gtExamples[state.i]
 const focus=['物品去向','动作顺序','对白时序']
 function help(){
   modal('使用说明',`<div class="tr-help"><h3>实测样例</h3><p>选择剧本和审核策略，读取并行智算云的历史结果。表中的 Token 与耗时来自当时的实验。相同强度的保真与按需送审共用一份回执。</p><h3>自写剧本</h3><p>按行或句末标点拆镜。可以修改内容和时长，再用 V2.1 本地规则筛查风险。不会调用模型或自动改写。</p><h3>评测与导出</h3><p>按要求核对或逐镜评测。编辑与判断仅在本页有效，刷新前请导出。历史实验仅供查看。</p></div>`)
 }
 function home(){
   app.navigate('trial',home);app.render()
   main.innerHTML=`<div class="tr-head"><h1>分镜审核实验台</h1><p>用同一份分镜初稿，比较审核前后的内容、Token 用量和等待时间。</p></div>
    <div class="tr-grid"><section class="tr-paper"><div class="tr-tabs">
    <button id="realTab" aria-pressed="${!state.custom}">实测样例</button><button id="writeTab" aria-pressed="${state.custom}">自写剧本</button></div>
    <div id="tr-content"></div></section><section class="tr-paper tr-config" id="tr-side"></section></div>`
   $('#realTab').onclick=()=>{state.custom=false;home()}
   $('#writeTab').onclick=()=>{state.custom=true;home()}
   state.custom?custom():examples()
 }
 function examples(){
   $('#tr-content').innerHTML=`<div class="tr-gallery">${gtExamples.map((x,i)=>`<button class="tr-scene" aria-pressed="${i===state.i}">${artwork(i)}<span><b>${html(x.title)}</b><small>${x.runs.skip.F.shots.length} 镜</small></span></button>`).join('')}</div>
   <div class="tr-script" aria-live="polite"></div>`
   function display(){
    const x=sample()
    $$('.tr-scene').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===state.i)))
    $('.tr-script').innerHTML=`<div class="tr-row"><h3>原始剧本</h3><span>${focus[state.i]}<i></i>H3-${x.example}</span></div><p>${html(x.script)}</p><h3>创作要求</h3><p>${html(x.requirement)}</p>`
   }
   $$('.tr-scene').forEach((el,i)=>el.onclick=()=>{state.i=i;display()})
   const choices=[['skip','跳过审核','直接保留初稿，作为对照。'],['full','保真审核','对照剧本与创作要求，逐稿审核。'],['demand','按需审核','先筛查风险，仅中高风险稿送审。']]
   $('#tr-side').innerHTML=`<h2>对比策略</h2><div class="tr-choices">${choices.map(([id,name,text])=>`<label><input type="checkbox" id="choose-${id}" ${id==='skip'?'disabled checked':state[id]?'checked':''}><span><b>${name}</b>${id==='skip'?'<small>固定基准</small>':''}<p>${text}</p></span></label>`).join('')}</div>
   <div class="tr-model"><div><span>实测模型</span><b>DeepSeek-V4-Pro-0813</b></div><div><span>推理强度</span><b>低强度</b></div></div>
   <div class="tr-end"><button class="primary tr-run" id="trySample"></button><small>读取实测结果，不发起新请求</small></div>`
   function action(){$('#trySample').innerHTML=(state.full||state.demand?'开始对比':'查看初稿')+ic('ArrowRight')}
   for(const k of ['full','demand'])$('#choose-'+k).onchange=e=>{state[k]=e.target.checked;action()}
   $('#trySample').onclick=runSample
   action();display()
 }
 function runSample(){
   const x=structuredClone(sample())
   x.caseCode=x.example;delete x.example
   x.id='demo-'+x.caseCode+'-'+Number(state.full)+Number(state.demand)
   x.trial='sample';x.mode='replay';x.requested=[]
   if(state.full)x.requested.push(full)
   if(state.demand)x.requested.push('onDemand')
   else delete x.demand
   if(!state.full&&x.demand?.selected!==full)delete x.runs[full]
   app.result(x,'',x.requested)
 }
 function custom(){
  $('#tr-content').innerHTML=`<div class="tr-write">
   <div class="tr-row"><label for="trStory">原始剧本</label><button class="link sm" id="tryFill">填入示例</button></div>
   <textarea id="trStory" maxlength="3000" rows="7" placeholder="每行一镜，或直接粘贴一段故事。"></textarea>
   <div class="tr-row"><label for="trReq">创作要求 <small>选填</small></label><small id="trLimit"></small></div>
   <textarea id="trReq" maxlength="500" rows="3" placeholder="每行一条，例如最后一镜保持固定机位。"></textarea>
   <div class="tr-row"><span id="trError" role="alert"></span><button class="link sm" id="trClear">清空</button></div></div>`
  $('#tr-side').innerHTML=`<h2>本地分镜演练</h2><ol class="tr-steps"><li><b>拆分剧本</b><p>按行或句末标点拆分，最多 30 镜。</p></li><li><b>调整分镜</b><p>修改画面描述和每镜时长。</p></li><li><b>检查分镜</b><p>用按需审核 V2.1 的本地规则筛查风险，再逐条核对创作要求。</p></li></ol><div class="tr-end"><button id="split" class="primary tr-run">生成分镜草稿 ${ic('ArrowRight')}</button><small>剧本不上传，不调用模型，刷新即清除</small></div>`
  const s=$('#trStory'),r=$('#trReq')
  function sync(){if(s.value!==state.script)state.draft=null;state.script=s.value;state.req=r.value;$('#trLimit').textContent='剧本 '+s.value.length+' / 3000';$('#trError').textContent=''}
  function set(script,req){s.value=script;r.value=req;sync()}
  set(state.script,state.req);s.oninput=r.oninput=sync
  $('#tryFill').onclick=()=>set('雨停了，女孩把红伞放在长椅旁。\n女孩轻轻抖落衣角的雨水，转身离开。\n最后一镜是空长椅，固定机位，镜头缓慢推进。','红伞始终留在长椅旁。\n最后一个镜头固定机位，不推拉。\n全片总时长 12 至 16 秒。')
  $('#trClear').onclick=()=>{set('','');s.focus()}
  $('#split').onclick=()=>{
   sync()
   if(!state.script.trim()){s.focus();$('#trError').textContent='请先输入一段剧本。';return}
   const lines=split(state.script)
   if(lines.length>30){$('#trError').textContent='当前拆为 '+lines.length+' 镜，请分批体验，每次最多 30 镜。';return}
   if(!state.draft)state.draft=lines.map(text=>({text,duration:4}))
   edit({...state})
  }
 }
 function split(script){
  const lines=script.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
  if(lines.length!==1)return lines
  const out=[];let quote=false,part=''
  for(const c of lines[0]){
   part+=c
   if('“「『'.includes(c))quote=true
   if('”」』'.includes(c))quote=false
   if(!quote&&/[！？。!?]/.test(c)){out.push(part.trim());part=''}
  }
  if(part.trim())out.push(part.trim())
  return out.filter(Boolean)
 }
 function edit(d){
  app.navigate('trial-edit',()=>edit(d));app.render()
  main.innerHTML=`<div class="tr-head tr-row"><div class="gt-title">${btn(ic('ArrowLeft'),'Work.back()','gt-return','aria-label="返回剧本"')}<h1>调整分镜</h1></div><button id="trReset">恢复初稿</button></div>
  <section class="tr-paper tr-edit"><p>每镜默认 4 秒。可调整文字和时长，也可以直接筛查初稿。</p>${d.req?`<div class="tr-brief"><b>创作要求</b><p>${html(d.req)}</p></div>`:''}
  <div id="trShots"></div><div class="tr-row tr-bottom"><span id="trDuration"></span><button class="primary" id="trCompare">筛查并对比 ${ic('ArrowRight')}</button></div></section>`
  const lines=split(d.script)
  function update(){
   const seconds=d.draft.reduce((s,x)=>s+x.duration,0),target=GTDuration.parse(d.req)
   $('#trDuration').textContent=lines.length+' 镜，合计 '+seconds+' 秒'+(target?'　目标 '+target.target:'')
   $('#trCompare').disabled=d.draft.some(x=>!x.text.trim())
   if($('#trCompare').disabled)$('#trDuration').textContent='请补全空白镜头。'
  }
  function body(){
   $('#trShots').innerHTML=lines.map((line,i)=>`<div class="tr-shot"><div><b>第 ${i+1} 镜</b><p>${html(line)}</p></div><div><textarea rows="2" maxlength="3000" aria-label="第 ${i+1} 镜调整稿"></textarea><select aria-label="第 ${i+1} 镜时长">${[4,6,8].map(n=>`<option value="${n}">${n} 秒</option>`).join('')}</select></div></div>`).join('')
   $$('.tr-shot').forEach((el,i)=>{
    const t=el.querySelector('textarea'),sec=el.querySelector('select')
    t.value=d.draft[i].text;sec.value=d.draft[i].duration
    t.oninput=()=>{d.draft[i].text=t.value;update()}
    sec.onchange=()=>{d.draft[i].duration=Number(sec.value);update()}
   })
   update()
  }
  body()
  $('#trReset').onclick=()=>{lines.forEach((text,i)=>d.draft[i]={text,duration:4});body()}
  $('#trCompare').onclick=()=>runCustom(d,lines)
 }
 function board(rows){
  const shots=rows.map(({text,duration},i)=>({index:i+1,summary:text.trim(),durationSec:duration,veoPrompt:text.trim(),camera:'未指定',composition:'',ambiance:'',dialogue:[],subtitle:'',sfx:[]}))
  return {detectedStyle:'本地文本拆镜',language:'zh-CN',shots,totalDurationSec:shots.reduce((n,z)=>n+z.durationSec,0)}
 }
 function runCustom(d,lines){
  const a=board(lines.map(text=>({text,duration:4}))),b=board(d.draft)
  const changed=JSON.stringify(a)!==JSON.stringify(b)
  const scan=draft=>GTDemand.inspect(d.script,d.req,draft)
  const x={trial:'custom',mode:'offline',model:'本地规则',id:'custom-'+(++serial),title:'分镜筛查结果',script:d.script,requirement:d.req,requested:[],
    generation:{source:'local',draft:a,status:'ready'},runs:{skip:{status:'complete',F:a}},plan:scan(a)}
  if(changed){x.runs.edited={status:'complete',F:b};x.editedPlan=scan(b)}
  app.result(x,'',[])
 }
 const info=x=>x.trial==='sample'?'H3-'+x.caseCode+' 实测回放 · '+x.model:'浏览器本地筛查 · 不调用模型'
 function receipt(x,usage,shared){
   if(x.trial==='custom')return '本地规则只检查文本线索。请人工核对情节与对白。'
   const used=x.runs[full]
   return (used?`本次对比引用 1 次历史审核，共 ${fmt(usage.reviewTokens)} Token，耗时 ${(usage.reviewWaitMs/1000).toFixed(2)} 秒。`:'所选方案未使用模型审核。')+(shared?'两种策略共用同一回执。':'')
 }
 function actions(x){
   return `<div class="tr-footer"><button onclick="Work.back()">${ic('ArrowLeft')}${x.trial==='custom'?'继续调整':'重新配置'}</button><small>评测仅本页有效，刷新前请导出。</small></div>`
 }
 function annotate(r,x){
   r.source=x.trial==='sample'?'H3-recorded':'browser-rules'
   r.caseCode=x.caseCode
   r.risk=x.trial==='sample'&&!x.demand?null:x.plan?.risk
   if(x.trial==='custom'){r.screening={initial:x.plan,edited:x.editedPlan};r.receipts=[];r.strategies[0].label='拆镜初稿'}
 }
 function after(s){
   const x=s.x,bar=$('.gt-receipt')
   if(x.trial==='custom'){
    const tb=$('.gt-compare table')
    tb.classList.add('tr-local')
    tb.querySelector('th').textContent='稿件'
    const labels=['拆镜初稿','调整稿']
    tb.querySelectorAll('tr').forEach((row,i)=>{
     if(i)row.cells[0].querySelector('b').textContent=labels[i-1]
     const plan=i===1?x.plan:x.editedPlan
     row.cells[7].textContent=i?riskName(plan):'本地筛查'
     for(const n of [3,2,1])row.cells[n].remove()
    })
    const panels=[x.plan,x.editedPlan].filter(Boolean).map((p,i)=>`<div class="tr-advice"><b>${labels[i]} · ${riskName(p)}</b>　${html(p.basis.replace('保留初稿','无需送审'))}${p.items.slice(0,8).map(t=>`<p>${t.shot?`<button class="link sm" onclick="Work.jump(${Number(t.shot)-1})">第 ${Number(t.shot)} 镜</button>`:''}${html(t.text)}</p>`).join('')}${p.items.length>8?'<small>仅显示前 8 条，全部提示见对比报告。</small>':''}</div>`).join('')
    bar.insertAdjacentHTML('afterbegin',panels)
    return
   }
   const tips={B02:'第 2 镜的摘要和视频提示词指向同一张卡片吗？',A03:'看第 4 镜，陶工松手时，转盘已经停稳了吗？',B04:'对照第 2、3 镜，开盖闻香在回答之前还是之后？'}
   bar.insertAdjacentHTML('beforeend',`<div class="tr-tip"><b>复核提示</b>${tips[x.caseCode]}</div>`)
 }
 return {init:a=>app=a,home,load,save,info,receipt,after,annotate,actions,help}
})()
 function artwork(i){
  const shades=[['#102d43','#4a8591','#b4d5c6'],['#513527','#d19061','#ffebba'],['#354f43','#91aa78','#fff2c8']][i]
  const [dark,mid,light]=shades
  const repeat=(n,fn)=>Array.from({length:n},(_,j)=>fn(j)).join('')
  const gallery=`<path fill="#0d283b" d="M0 0h360v12H0zM0 12h38v188H0M312 12h48v188h-48z"/>
    ${repeat(9,j=>`<path d="M${j*42} 0v180" stroke="#152f40" opacity=".4" stroke-width="3"/>`)}
    <path fill="#badfdb" opacity=".18" d="M112 8h42l76 162H28zM260 8h24l72 180H190z"/>
    <path d="M0 160L360 121V200H0Z" fill="#132936"/><path d="M0 160L360 121v8L0 179" fill="#bc9764"/>
    <path d="M45 135l115-13 70 15v47l-120 16-65-19z" fill="#0e2936"/><path d="M45 135l64 15v50l-64-19" fill="#3d6069"/>
    <path d="M45 135l116-12 69 13-121 15" fill="#92b4af"/>
    <g stroke="#b4e2de" stroke-width="1.6" stroke-linejoin="round"><path d="M43 133V41l122-7 66 14v89l-121 14z" fill="#abdcd5" fill-opacity=".13"/><path d="M43 41l67 15 121-8M110 56v95" fill="none"/></g>
    <path d="M57 45l34 7-48 65V65M130 56l15-1-35 57V90" fill="white" opacity=".14"/>
    <ellipse cx="161" cy="132" rx="42" ry="5" fill="#0b2535" opacity=".6"/>
    <g transform="translate(130 64) rotate(-4)"><rect width="57" height="71" fill="#e7cf99"/><path fill="#16314c" d="M4 4h49v63H4z"/><circle cx="27" cy="32" r="17" fill="#fff2cb"/><circle cx="34" cy="26" r="16" fill="#16314c"/>
    <path fill="#fff9dd" d="M41 34l1 5 5 1-5 1-1 5-1-5-5-1 5-1zM13 15h2v2h-2zM36 12h2v2h-2zM21 58h16v1H21z"/></g>
    <path fill="#755034" d="M225 154l135-16v62H185v-18z"/><path fill="#cba474" d="M193 158l167-20v28l-175 24z"/>
    <g transform="matrix(.95,-.13,.44,.44,244,149)"><rect width="66" height="70" fill="#fff1c5"/><circle cx="33" cy="35" r="15" fill="#c36533"/>${repeat(12,j=>`<path transform="rotate(${30*j} 33 35)" d="M33 9v8" stroke="#ae5324" stroke-width="2.6"/>`)}</g>
    <path stroke="#f9f1d0" stroke-width="5" d="M104 11h43m109 0h25"/>`
  const vase=`<path fill="#432d27" d="M0 0h96v165H0zm250 0h110v162H250z"/><path d="M17 0h69v119H17z" fill="#ebb178"/>
   <path d="M95 0h162v132H95z" fill="url(#lit1)"/><path d="M100 0v140M215 0v140M19 72h238M62 0v160" stroke="#69432f" stroke-width="7"/>
   <path d="M41 4l107 196h192L122 0z" fill="#ffecb3" opacity=".2"/>
   <g fill="#221a19" opacity=".7"><path d="M260 127h100v16H260zM246 56h114v8H246z"/><path d="M300 126q-21-16-6-31t4-18h18q-10 7 4 21t-3 28M277 56q-19-16-1-38h17q19 23 0 38M326 56q-12-16-6-27h23q6 26-6 27"/></g>
   <path d="M0 135l360 5v60H0z" fill="#8d5539"/><path d="M0 140l360 5-100 9L0 175" fill="#eab269"/>
   <ellipse cx="168" cy="180" rx="138" ry="29" fill="#41251f"/><ellipse cx="168" cy="170" rx="139" ry="28" fill="#e9b377"/>
   ${repeat(7,j=>`<ellipse cx="168" cy="169" rx="${132-j*11}" ry="${26-j*2}" fill="none" stroke="#794332" stroke-width="2"/>`)}
   <ellipse cx="188" cy="165" rx="74" ry="14" fill="#542d22"/>
   <path d="M132 161C77 82 161 97 141 40Q167 32 193 40C173 97 258 82 202 161Q169 176 132 161" fill="url(#pot)"/>
   ${repeat(10,j=>`<path d="M120 ${105+j*5}q47 12 93 0" fill="none" opacity=".28" stroke="#512e21" stroke-width="1.8"/>`)}
   <ellipse cx="167" cy="40" rx="26" ry="6" fill="#efae70"/><ellipse cx="167" cy="40" rx="21" ry="3" fill="#522920"/>
   <path fill="#3e291f" d="M0 125l35 8 7 67H0z"/><path d="M18 131L35 23m-22 128L4 57m21 82l22-67" stroke="#412920" stroke-width="6"/>`
  const tea=`<rect x="62" y="0" width="254" height="142" fill="url(#lit2)"/>
   ${repeat(7,j=>`<path d="M${62+j*42} 0v147" stroke="#564930" stroke-width="${j%3?3:10}"/>`)}
   <path d="M62 52H316M62 104H316" stroke="#786346" stroke-width="5"/>
   <path fill="#132e27" opacity=".65" d="M314 0h46v200h-46zM0 0h61v200H0z"/>
   <path d="M0 131l360-8v77H0z" fill="#97683f"/><path d="M0 148l360-25v22L0 189" fill="#ecca85"/>
   ${repeat(5,j=>`<path d="M0 ${161+j*9}l360 -26" opacity=".3" stroke="#392e25"/>`)}
   <ellipse cx="195" cy="164" rx="115" ry="18" fill="#3c3023"/><ellipse cx="174" cy="159" rx="91" ry="14" fill="#674c2b"/><ellipse cx="174" cy="155" rx="81" ry="11" fill="#cab17a"/>
   <path d="M115 102q13 33 40 43v8q21 6 40-1v-7q27-11 39-43" fill="url(#porcelain)"/>
   <ellipse cx="175" cy="103" rx="60" ry="9" fill="#4e583a"/><path d="M125 103q12-7 32-20l11-2h13q32 14 43 22-51 11-99 0" fill="url(#porcelain)"/><ellipse cx="175" cy="79" rx="10" ry="5" fill="#f8e7b3"/>
   <path d="M151 70q-25-11-1-30t-3-28m29 54q-12-5-1-18" fill="none" stroke="#fff" stroke-width="3" opacity=".63"/>
   <path d="M0 0q91 26 130 77M360 7q-89 18-101 92" stroke="#142e20" fill="none" stroke-width="4"/>
   ${repeat(18,j=>`<path d="M0 0Q8-14 43 0Q15 11 0 0" fill="${['#174332','#3f6638','#7b8035'][j%3]}" transform="translate(${j<9?j*11:343-(j-9)*10} ${j<9?j*6:14+(j-9)*7}) rotate(${j<9?(j%2?65:-22):(j%2?114:196)})"/>`)}`
  return `<svg class="tr-art" aria-hidden="true" viewBox="0 0 360 200" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="sky${i}" x2="0" y2="1"><stop stop-color="${dark}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
    <linearGradient id="lit${i}" x2="1" y2=".5"><stop stop-color="${mid}"/><stop offset="1" stop-color="${light}"/></linearGradient>
    ${i===1?'<linearGradient id="pot"><stop stop-color="#7a3722"/><stop offset=".22" stop-color="#f7ba78"/><stop offset=".64" stop-color="#b15932"/><stop offset="1" stop-color="#57291e"/></linearGradient>':''}
    ${i===2?'<linearGradient id="porcelain"><stop stop-color="#b6b697"/><stop offset=".3" stop-color="#fff4ce"/><stop offset=".7" stop-color="#cad4b9"/><stop offset="1" stop-color="#6e8b76"/></linearGradient>':''}
    <filter id="noise${i}"><feTurbulence type="fractalNoise" baseFrequency=".53" numOctaves="3" stitchTiles="stitch"/></filter></defs>
    <rect width="360" height="200" fill="url(#sky${i})"/>${[gallery,vase,tea][i]}
    <rect filter="url(#noise${i})" width="360" height="200" opacity=".17" style="mix-blend-mode:overlay"/></svg>`
 }
