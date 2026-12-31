// Experiment UI. The server still owns all model calls and guardrails.
const Work=(()=>{
 const trial=globalThis.GTTrial
  const full=GTDemand.group,demand='onDemand',regular='fidelityV21',standard='onDemandDefault'
 const groupsUI=[['baseline','low'],[regular,full],[standard,demand]]
 const current=groupsUI.flat(),routes={onDemand:'demand',onDemandDefault:'demandDefault',routeOld:'routeOld'}
 const isRoute=k=>Object.hasOwn(routes,k),target=k=>k===standard?regular:isRoute(k)?full:k
 const decisionFor=(x,k)=>x[routes[k]]
 const done=(x,k)=>isRoute(k)?decisionFor(x,k):x.runs[k]
 const planned=(x,k)=>isRoute(k)?x.plan?.proposed==='skip'?'skip':target(k):k
 const label=k=>trial&&k==='skip'&&view==='task'&&task?.trial==='custom'?'拆镜初稿':k==='edited'?'调整稿':Object.hasOwn(names,k)?names[k]:''
 const version=(x,k)=>isRoute(k)?'V'+(decisionFor(x,k)?.plan?.version?.replace('local-','')||'2.1'):k.startsWith('fidelityV21')?'V2.1':k.startsWith('fidelityV2')?'V2.0':k.startsWith('fidelity')?'V1.0':''
 const title=(x,k)=>isRoute(k)&&(x.batch||x.showVersions)?label(k).replace('审核','审核 '+version(x,k)):(x.batch||x.showVersions)&&k.startsWith('fidelityV21')?label(k).replace('审核','审核 V2.1'):label(k)
 const link=(t,a)=>btn(t,a,'link sm'),ico=(i,t)=>ic(i)+t,slot=id=>'gt-workbench-v1:'+id
 function get(id){if(trial)return trial.load(id);try{return JSON.parse(localStorage.getItem(slot(id)))||{}}catch{return {}}}
 function put(id,value){if(trial)return trial.save(id,value);try{localStorage.setItem(slot(id),JSON.stringify(value));return true}catch{$('#storage').textContent='浏览器无法保存记录，请在离开前导出。';return false}}
 let active=null,session,unsent=null,cache=[],screen='',seq=0
 const routeStack=new Map(),filters={q:'',batch:'',strategy:'',status:'',page:0,top:0}
 const arrow=(caption='返回')=>btn(ic('ArrowLeft'),'Work.back()','gt-return',`aria-label="${caption}" title="${caption}"`)
 function navigate(name,render,replace=false){
   if(screen==='list'&&view==='mine')filters.top=scrollY
   if(screen==='editor')remember()
   const key=++seq
   routeStack.set(key,{name,render})
   if(replace||!screen||screen===name&&name!=='detail')history.replaceState({gt:key},'')
   else history.pushState({gt:key},'')
   screen=name
 }
 function back(){
   if(busy&&view==='working')return say('尚在运行，可点「停止后续任务」后再返回。')
   if(history.state?.gt&&routeStack.size>1)history.back()
   else if(screen==='detail'||(standalone&&!trial))mine()
   else restore()
 }
 function installBack(){
   window.addEventListener('popstate',ev=>{
     document.querySelector('dialog[open]')?.close()
     const r=routeStack.get(ev.state?.gt)
     if(view==='editor')remember()
     if(screen==='list')filters.top=scrollY
     screen=r?.name||''
     if(!r)return standalone&&!trial?mine():restore()
     if(busy&&r.name==='editor')return progress()
     r.render()
   })
   history.scrollRestoration='manual'
 }
 function remember(){
   if(standalone||view!=='editor'||!$('#goNew'))return
   unsent={title:$('#expName').value,script:$('#story').value,requirement:$('#rules').value,draft:$('#draft').value,imported:$('#import').open,lang:$('#lang').value,provider:$('#provider')?.value,ks:options(),efforts:$$('[data-effort]').map(e=>e.value),pause:$('#pause').checked,more:$('.gt-more').open}
 }
 function restore(){remember();home()}
 function pendingList(){
   const items=env?.items?.filter(y=>y.resumable)||[]
   return items.length?`<details class="box gt-pad space"><summary>可继续的实验 · ${items.length}</summary>${items.map(y=>`<div class="between gap"><span>${html(y.title)}</span>${btn('查看初稿',`Work.open('${y.id}')`,'sm')}</div>`).join('')}</details>`:''
 }
 function applyOptions(ks,efforts){
   groupsUI.forEach(([a,b],i)=>{
     $('#c'+i).checked=ks.includes(a)||ks.includes(b)
     $('#eff'+i).value=efforts?.[i]||(ks.includes(a)?ks.includes(b)?'both':'default':ks.includes(b)?'low':i?'low':'default')
   })
   count()
 }
 function blank(){unsent=null;home({script:'',requirement:''})}
 function setNav(s){
   const idx=(standalone&&!trial)||(['list','detail'].includes(screen)&&view!=='working')?1:0
   $$('.gt-nav button').forEach((b,i)=>{b.classList.toggle('current',idx===i);if(i===idx)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')})
   $('#env').textContent=trial?'浏览器体验版':standalone?'离线只读':isLive()?'真实调用':env?'本地演练':'正在连接'
 }
 const captions=['默认审核','保真审核','按需审核']
 const explain=['只检查分镜自身的一致性，不传原剧本。','对照剧本和创作要求，保护镜头数量、顺序与时长。使用保真 V2.1。','在本地检查冲突。低风险保留初稿，中高风险整稿送审。筛查 V2.1，送审使用保真 V2.1。低风险也可能漏检。']
 function info(i){modal(captions[i],`<p>${explain[i]}</p><p>默认推理沿用模型设置，低强度指定 low。「两者对比」分别运行这两种配置。相同强度的保真和按需审核复用同一份回执。</p>`)}
 function helpPage(){
   if(trial)return trial.help()
   modal('使用说明',standalone?'<p>选择一行查看历史数据和分镜差异。离线版不会发起请求。要试自己的剧本，请在完整源码目录安装依赖后运行 npm start。</p>':`<p>填写剧本或导入分镜，选择审核方式与推理强度。跳过审核始终保留作基准。只勾选基准时，仅生成或导入初稿。</p>${captions.map((t,i)=>`<p><b>${t}</b>　${explain[i]}</p>`).join('')}<p>先看数据，再选择两个版本对比。「按要求评测」核对成稿是否满足创作要求，「逐镜评测」判断两稿的具体改动。名称只在本机保存。可在首页继续评测已有结果。历史实验只读。实验保存在本机，评测记录在当前浏览器。请勿提交密钥和私密素材。</p>`)
 }
 const options=()=>groupsUI.flatMap(([a,b],i)=>!$('#c'+i).checked?[]:$('#eff'+i).value==='both'?[a,b]:[$('#eff'+i).value==='low'?b:a])
 function maxReviews(ks){return new Set(ks.map(target)).size}
 function count(){
   if(!$('#estimate'))return
   const ks=options(),n=maxReviews(ks),gen=+!$('#import').open,pause=$('#pause').checked
   groupsUI.forEach((_,i)=>$('#eff'+i).disabled=!$('#c'+i).checked)
   $('#estimate').textContent=!isLive()?'本地演练 · 不调用模型':`最多 ${gen+(pause?0:n)} 次模型请求`
   $('#planNote').textContent=(gen?'生成 1 次':'导入初稿')+(pause?'，暂停后再确认审核。':`，审核最多 ${n} 次。`)+(n<ks.length?'相同强度的保真与按需审核共用结果。':'')
   const goal=GTDuration.parse($('#rules').value)
   const invalid=!!goal&&!goal.feasible&&!$('#import').open
   $('#target-note').textContent=invalid?'无法用 4、6、8 秒镜头组成这个总时长，请调整要求。':goal?'全片目标 '+goal.target+' · 单镜可选 4、6、8 秒':/总时长|全片时长/.test($('#rules').value)?'未识别明确时长，请用「总时长 30 至 40 秒」等形式。':''
   $('#target-note').classList.toggle('gt-out',invalid)
   $('#goNew').disabled=busy||!env||invalid
   $('#storyCount').textContent=$('#story').value.length+' / 12000'
   $('#inputTab').classList.toggle('active',!$('#import').open)
   $('#importTab').classList.toggle('active',$('#import').open)
 }
 function toggle(on){$('#import').open=on;count()}
 function fill(x,imported=false){
   $('#expName').value=x.title||'';$('#story').value=x.script;$('#rules').value=x.requirement||'';$('#lang').value=x.constraints?.language||'zh-CN'
   if(imported)$('#draft').value=JSON.stringify(x.generation.draft,null,2)
   toggle(imported)
   if($('#provider')&&env.providers.some(p=>p.id===x.provider)){$('#provider').value=x.provider;providerChanged()}
 }
  function sample(i){fill({...gtExamples[i],provider:$('#provider')?.value});$('#error').textContent=''}
 function home(prefill){
  if(trial)return trial.home()
  if(standalone)return mine()
  if(busy&&active)return progress()
  if(!env)return start()
  if(busy)return say('请等待当前操作完成。')
  navigate('editor',restore)
  nav('');view='editor';task=null;chosen=[]
  main.innerHTML=`<div class="between wrapline top"><h1>新建分镜实验</h1><div class="flex wrapline">${link('评测已有结果','Work.existing()')}${link(ico('Eye','查看示例结果'),'Work.demo(0)')}</div></div>
   <div class="gt-create gt-new"><section class="box gt-pad">
    <div class="between gt-tabs"><div class="tab flex"><button id="inputTab" class="active" onclick="Work.toggle(false)">输入剧本</button><button id="importTab" onclick="Work.toggle(true)">导入分镜</button></div>${link(ico('FileText','填入示例'),'Work.sample(0)')}</div>
    <input class="gt-name" type="text" id="expName" aria-label="实验名称" maxlength="60" placeholder="实验名称（选填，留空使用剧本开头）">
    <details id="import" ontoggle="Work.count()"><summary>导入 JSON</summary><label for="file" class="gt-label">分镜文件</label><input type="file" id="file" accept=".json" onchange="Work.file(this)"><textarea id="draft" rows="3" aria-label="分镜 JSON" placeholder="也可以粘贴分镜 JSON"></textarea><small>请在下方补充对应的原始剧本。</small></details>
    <textarea id="story" aria-label="原始剧本" rows="9" maxlength="12000" oninput="Work.count()" placeholder="输入原始剧本，写清人物、动作和对白…"></textarea>
    <small id="storyCount"></small>
    <label class="gt-label" for="rules">创作要求 <small>选填</small></label><textarea id="rules" oninput="Work.count()" rows="3" maxlength="500" placeholder="例如，先做完动作再说话。总时长 30 至 40 秒。"></textarea><small id="target-note" aria-live="polite"></small>
   </section>
   <section class="box gt-pad config"><h2>实验配置</h2>
   ${isLive()?providerField().split('<p class="hint">此选择')[0]:'<p class="hint">本地模板 · 仅验证操作流程</p>'}
   <div class="between gt-colnames"><span>审核策略</span><span>推理强度</span></div>
   <div class="between gt-opt"><label><input type="checkbox" checked disabled>跳过审核</label><small>固定基准</small></div>
   ${captions.map((t,i)=>`<div class="gt-opt"><label><input id="c${i}" type="checkbox" ${i?'checked':''} onchange="Work.count()">${t}</label>${btn(ic('CircleHelp'),`Work.info(${i})`,'link sm',`aria-label="${t}说明"`)}<select id="eff${i}" data-effort aria-label="${t}推理强度" onchange="Work.count()"><option value="default">默认推理</option><option value="low" ${i?'selected':''}>低强度</option><option value="both">两者对比</option></select></div>`).join('')}
   <details class="gt-more"><summary>高级设置</summary><div class="between gt-lang"><label for="lang">对白与字幕</label><select id="lang"><option value="zh-CN">简体中文</option><option value="en-US">英语</option></select></div>
    <label class="gt-option"><input type="checkbox" id="pause" onchange="Work.count()">生成或导入后暂停，先检查初稿</label></details>
    <div id="error" role="alert" class="status"></div><p id="planNote" class="hint"></p>
    <div class="between gt-go"><span id="estimate"></span>${btn('开始实验'+ic('ArrowRight'),'Work.run()','primary','id="goNew"')}</div>
   </section></div><p class="hint gt-notice">${isLive()?'确认后才会向所选平台发送素材，请勿输入密钥或私密内容。':'演练使用原稿。历史实验可查看真实模型输出。'}</p>${pendingList()}`
  if(prefill){unsent=null;fill(prefill,prefill.generation?.source==='import')}
  else if(unsent){
    const u=unsent
    $('#draft').value=u.draft;$('#pause').checked=u.pause;$('.gt-more').open=u.more
    fill({...u,constraints:{language:u.lang}});toggle(u.imported);applyOptions(u.ks,u.efforts)
  }
  count()
 }
 async function file(el){try{const f=el.files[0];if(!f)return;if(f.size>100000)throw Error('分镜文件过大，请选择小于 100 KB 的文件。');$('#draft').value=await f.text();$('#error').textContent=''}catch(e){alertProblem(e)}}
 function run(){
  if(busy)return
  const ks=options()

  if(standalone)return mine()
  const script=$('#story').value.trim(),requirement=$('#rules').value.trim(),language=$('#lang').value
  if(!script)return alertProblem(Error('请填写原始剧本。'))

  let draft=null
  if($('#import').open){
   try{draft=JSON.parse($('#draft').value);if(!draft?.shots?.length||draft.language!==language)throw Error()}catch{return alertProblem(Error('请检查分镜 JSON、镜头列表和对白语言。'))}
  }
  const pause=$('#pause').checked,provider=service(),max=+!draft+(pause?0:maxReviews(ks))
  if(max&&isLive()&&!provider.configured)return alertProblem(Error('该平台的密钥不可用。请更换模型服务或配置后重启。'))
  const body={id:crypto.randomUUID(),requested:ks,title:$('#expName').value.trim(),script,requirement,language,draft,...(isLive()?{provider:provider.id}:{})}
  if(new TextEncoder().encode(JSON.stringify(body)).length>99500)return alertProblem(Error('剧本与分镜合计过长，请减少后重试。'))
  const submit=()=>{remember();execute(body,ks,pause)}
  if(!isLive()||!max)return submit()
  modal('确认实验计划',`<p>${html(provider.label)} · ${html(provider.model)}</p><p>${draft?'导入已有初稿，不调用生成。':'生成初稿 1 次。'}${pause?'生成后暂停，审核另行确认。':'审核最多 '+maxReviews(ks)+' 次。'}</p><p>${pause?'检查初稿后确认所选策略':ks.map(label).join('、')||'仅保留初稿'}</p><p class="note warn">本轮最多 ${max} 次付费请求。${pause?'发送剧本、创作要求及生成约束。':'所需剧本、创作要求及分镜将发往该平台。'}失败不自动重试。</p><div class="between footer">${btn('取消',`document.querySelector('dialog').close()`)}<button class="primary" id="sendLive">确认并开始</button></div>`)
  $('#sendLive').onclick=()=>{$('dialog').close();submit()}
 }
 function progress(){
  if(!active)return
  view='working';nav('')
  const stages=[active.imported?'校验分镜':'生成初稿','风险检测',...(active.audit?['执行审核']:[]),'数据对比']
  const elapsed=t=>Math.floor((Date.now()-t)/1000)
  main.innerHTML=`<section class="box gt-pad gt-running"><h2 aria-live="polite">${html(active.step)}</h2>
   ${active.title?'<p class="hint">'+html(active.title)+'</p>':''}
   <div class="gt-stages">${stages.map((name,i)=>`<span class="${active.stage===i?'now':active.stage>i?'passed':''}">${i+1}　${name}</span>`).join('')}</div>
   <p class="hint">本步骤 <span id="stepTime">${elapsed(active.since)}</span> 秒 · 累计等待 <span id="elapsed">${elapsed(active.start)}</span> 秒 · ${isLive()?'请勿重复提交。':'仅本地演练。'}</p>${active.log.map(s=>`<div class="gt-done">${ic('Check')}${html(s)}</div>`).join('')}<p class="hint">可以离开本页查看历史记录。关闭窗口会中断尚未发起的步骤。</p><div class="space">${btn(stopLater?'后续任务已停止':'停止后续任务','Work.stop()','sm',stopLater?'disabled':'')}</div></section>`
 }
 function stop(){stopLater=true;progress()}
 const planKey=id=>'plan-'+id
 async function execute(body,ks,pause,resume=null){
  if(busy)return
  busy=true;stopLater=false
  const id=body.id
  let x=resume,err='',step=(s,stage=2)=>{active.step=s;active.stage=stage;active.since=Date.now();if(view==='working')progress()}
  active={start:Date.now(),since:Date.now(),title:body.title||resume?.title,stage:resume?2:0,imported:!!body.draft||resume?.generation.source==='import',audit:!pause&&ks.length>0,step:resume?'继续审核':body.draft?'正在校验分镜':'正在生成初稿',log:[]}
  progress()
  const timer=setInterval(()=>{if($('#stepTime'))$('#stepTime').textContent=Math.floor((Date.now()-active.since)/1000);if($('#elapsed'))$('#elapsed').textContent=Math.floor((Date.now()-active.start)/1000)},1000)
  put(planKey(id),{ks})
  const auth=approval(body.provider)
  try{
    if(!x)x=await api('generate',{...body,...auth})
    if(x.generation?.status==='ready'){
      if(!resume)step('正在锁定初稿并检测风险',1)
      if(!x.frozen)x=await api('freeze',{id})
      if(!x.runs.skip)x=await api('run',{id,group:'skip'})
      if(!good(x.runs.skip))throw Error('本地参照未完成，请核对实验记录。')
      if(x.timing?.initial?.pass===false)active.log.push('初稿 '+x.timing.initial.seconds+' 秒 · '+x.timing.initial.message+'。保真审核不自动改时长。')
      active.log.push('初稿已锁定，共 '+x.generation.draft.shots.length+' 镜','风险检测完成，'+riskName(x.plan))
      if(!pause){
        if(!x.plan?.proposed&&ks.some(isRoute))throw Error('结构异常，已停止审核。请核查初稿。')
        const queue=[standard,demand,regular,full,'baseline','low'].filter(k=>ks.includes(k))
        const remaining=queue.filter(k=>!done(x,k))
        for(const [idx,k] of remaining.entries()){
          const prefix='策略 '+(idx+1)+' / '+remaining.length+'　'+label(k)
          const shared=!!x.runs[planned(x,k)]&&planned(x,k)!=='skip'
          if(stopLater)break
          if(isRoute(k)){
            if(done(x,k))continue
            const p=x.plan
            step(prefix+(p.proposed==='skip'?' · 保留初稿':shared?' · 复用审核结果':' · 送审整稿'))
            x=await api('demand',{id,choice:'auto',expected:planned(x,k),effort:k===standard?'default':'low',version:p.version,...auth})
          }else {
            if(x.runs[k])continue
            step(prefix+' · 正在审核')
            x=await api('run',{id,group:k,...auth})
          }
          const r=x.runs[isRoute(k)?decisionFor(x,k).selected:k]
          if(!good(r)){err='审核未通过，后续调用已暂停。请核对交付稿。';break}
          const sharedWith=queue.find(z=>isRoute(z)&&decisionFor(x,z)?.selected===k)
          active.log.push(label(k)+(shared?' · 复用同档审核结果':sharedWith?' · 与按需审核共用结果':planned(x,k)==='skip'?' · 未送审':' · 已完成'))
        }
      }
    }
  }catch(ex){err=ex.message;try{if(x)x=await api(id)}catch{}}
  finally{
    clearInterval(timer);busy=false;active=null
    if(view==='working'){
      if(!x){restore();alertProblem(Error(err+' 请先查看「历史实验」，核实是否已有记录。'))}
      else if(!x.frozen||!x.generation?.draft)problem(x,err)
      else result(x,err||(stopLater?'已停止后续任务，以下为已完成的结果。':''),ks)
    }else {say('请在「历史实验」中核对结果。');if(view==='mine')mine();if(view==='editor')count()}
  }
 }
  function problem(x,msg='',archive=false){
   navigate(archive?'detail':'result',()=>open(x.id,archive))
   task=x;nav('模型实验');view='task'
   main.innerHTML=`<div class="gt-title top">${arrow()}<h1>尚无可比较的初稿</h1></div><div class="box gt-pad"><p class="note warn">${html(msg)||'本次初稿未完成，没有可比较的分镜。'}</p><div class="flex space">${archive?'':btn('恢复输入，重新检查','Work.restore()')}${btn('查看历史实验','Work.mine()')}</div></div>`
 }
 function demo(i){const index=cache.findIndex(x=>x.batch==='独立验证 H3'&&x.example===gtExamples[i].example);if(index>=0)detail(index)}
 async function open(id,archive=false){
   if(busy&&!archive)return say('请等待当前操作完成。')
   try{
    const previous=screen,x=await api(id)
    if(screen!==previous)return
    if(x.generation?.status!=='ready')return problem(x,'',archive)
    if(!good(x.runs.skip)){
      if(!x.generation.draft?.shots?.length)return problem(x,'',archive)
      x.runs.skip={status:'complete',F:x.generation.draft}
      x.unfinished=true
    }
    result(x,'',x.requested||get(planKey(id)).ks||[],archive)
   }catch(e){say(e.message)}
 }
 const judgments=['正确保留','问题修复','问题遗漏','引入错误','待确认']
 const tableFields={summary:'分镜摘要',veoPrompt:'视频提示词',dialogue:'对白',subtitle:'字幕',camera:'镜头语言',composition:'构图',ambiance:'环境声',sfx:'音效',durationSec:'时长'}
 const entries=Object.keys(tableFields)
 function content(s,k){
   if(!s)return ''
   if(k==='durationSec')return s[k]+' 秒'
   if(k==='dialogue'&&typeof s[k]==='string')return s[k]
   if(k==='dialogue')return (s[k]||[]).map(q=>q.speaker+' · '+q.line).join('\n')
   if(k==='sfx')return (s[k]||[]).join(' / ')
   return String(s[k]??'')
 }
 function differences(a,b){return Array.from({length:Math.max(a.length,b.length)},(_,i)=>entries.filter(k=>content(a[i],k)!==content(b[i],k)))}
 // Bounded word diff. For long prompts retain common prefix and suffix only.
 function markup(left,right,compact=false){
   if(left===right)return [html(left)||'—',html(right)||'—']
   const split=t=>t.match(/[a-zA-Z0-9_]+|\s+|./gu)||[]
   const a=split(left),b=split(right),m=a.length,n=b.length
   let l='',r='',i=0,j=0,equal=''
   // Shorten matching context in tandem. Never truncate a changed phrase.
   const common=()=>{equal+=a[i++];j++}
   function flush(end=false){
     if(!equal)return
     let part=equal
     if(compact){
       const chars=Array.from(equal),before=l||r?46:0,after=end?0:46
       if(chars.length>before+after+24)part=chars.slice(0,before).join('')+' … '+(after?chars.slice(-after).join(''):'')
     }
     l+=html(part);r+=html(part);equal=''
   }
   const old=s=>`<del>${html(s)}</del>`,fresh=s=>`<ins>${html(s)}</ins>`
   if(m*n>800000||n+m>3800){
    while(i<m&&a[i]===b[j])common()
    let z=0;while(m-z>i&&n-z>j&&a[m-1-z]===b[n-1-z])z++
    flush()
    if(i<m-z)l+=old(a.slice(i,m-z).join(''))
    if(j<n-z)r+=fresh(b.slice(j,n-z).join(''))
    equal=a.slice(m-z).join('')
   }else{
    const M=Array.from({length:m+1},()=>new Uint16Array(n+1))
    for(let u=m-1;u>=0;u--)for(let v=n-1;v>=0;v--)M[u][v]=a[u]===b[v]?1+M[u+1][v+1]:Math.max(M[u+1][v],M[u][v+1])
    while(i<m||j<n){
      if(i<m&&a[i]===b[j])common()
      else {
       flush()
       if(j===n||(i<m&&M[i+1][j]>=M[i][j+1]))l+=old(a[i++])
       else r+=fresh(b[j++])
      }
    }
   }
   flush(true)
   return [l||'—',r||'—']
 }
 function variant(x,k){
      const real=isRoute(k)?decisionFor(x,k)?.selected:k,r=x.runs[real],base=x.runs.skip.F.shots
   const board=(isRoute(k)&&real===(x.order?.group||full)&&x.delivery)||r?.F
 const changed=board?differences(base,board.shots):[]
   const ids=changed.flatMap((d,i)=>d.length?[i]:[])
   const free=real==='skip'||x.mode==='offline',rec=r?.record
   const status=k==='edited'?'手动调整':real==='skip'?isRoute(k)?'未送审':'保留初稿':r?.status==='reserved'?'等待回执':!good(r)?isRoute(k)&&real===(x.order?.group||full)&&x.order?.decision?.choice==='accept'?'已确认换镜':board?'已回退初稿':'审核失败':x.mode==='offline'?'模板演练':'审核完成'
   return {k,real,board,changed,ids,status,tokens:free?0:rec?.total_tokens??null,ms:free?0:rec?.latency_ms??null}
 }
 const sec=t=>t==null?'未知':(t/1000).toFixed(2)+' 秒'
  function visibleKeys(x,ks){
   const all=['skip','edited','baseline','low','source','fidelity','fidelityLow','fidelityV2','fidelityV2Low',regular,full,'routeOld',standard,demand]
   return all.filter(k=>done(x,k)&&(x.batch||!ks.length||ks.includes(k)||![regular,full].includes(k)||!ks.some(z=>isRoute(z)&&decisionFor(x,z)?.selected===k)))
 }
 function result(x,msg='',ks=x.requested||get(planKey(x.id)).ks||[],archive=false){
  const readonly=!!x.example||archive
  x.showVersions=readonly
  ks=Array.isArray(ks)?ks.filter(k=>current.includes(k)):[]
  if(!good(x.runs.skip))return problem(x,'初稿参照未就绪，请稍后刷新。',archive)
  if(!readonly)navigate('result',()=>trial?result(x,msg,ks):open(x.id))
  nav(readonly?'历史实验':'实验结果');task=x;view='task';if(readonly)$('#env').textContent='历史结果 · 只读'
  const keys=visibleKeys(x,ks),versions=keys.map(k=>variant(x,k)),usable=versions.filter(v=>v.board),base=usable[0]
  const state=get(x.id),decision=usable.find(y=>y.k===state.decision&&state.order===(x.order?.decision?.choice||''))?.k
  const v=(x.order?.decision?.choice==='accept'&&usable.find(y=>isRoute(y.k)&&y.real===(x.order?.group||full)))||usable.find(y=>y.ids.length&&[full,regular].includes(y.real))||usable.find(y=>y.ids.length)||usable[1]||base
  session={x,ks,versions,usable,base,readonly,archive,marks:x.example?{}:state.marks||{},decision:x.example?null:decision,delivery:null,review:false,left:base}
  const p=x.demand?.plan||x.demandDefault?.plan||x.plan,rr=Object.entries(x.runs).filter(([k])=>k!=='skip').map(([,r])=>r)
  const stats=rr.filter(r=>r.record)
  const goal=x.timing?.goal||GTDuration.parse(x.requirement)
  for(const y of usable)y.timing=GTDuration.audit(y.board,goal)
  if(!x.example)setupQuality(session,get('criteria-'+x.id))
  const usage=usageSummary(x)
  const heading=x.trial?x.title:x.example?x.title:archive?'历史实验详情':rr.some(r=>r.status==='reserved')?'正在等待审核回执':keys.length===1?'初稿已就绪':'实验结果'
  const revision=!x.example&&x.mode==='live'&&x.generation.source!=='import'&&x.requirement?(x.promptRevision==='requirements-1'?' · 生成已使用创作要求':' · 旧版生成未传创作要求'):''
  const info=x.trial?trial.info(x):x.example?x.batch+' · '+x.example+' · '+(x.model||'历史记录'):x.mode==='offline'?'本地演练 · 不调用模型':viewLabel(x)+' · '+x.model
  const total=stats.every(r=>r.record.total_tokens!=null)&&stats.length===rr.length?fmt(stats.reduce((n,r)=>n+r.record.total_tokens,0))+' Token':'用量待核对'
  const shared=versions.some((a,i)=>a.real!=='skip'&&versions.some((b,j)=>i!==j&&a.real===b.real))
  const receipt=x.trial?trial.receipt(x,usage,shared):x.mode==='offline'?'本地演练不调用模型。':`审核请求 ${stats.length<rr.length?'待核对':stats.reduce((n,r)=>n+(r.record.realRequests??1),0)+' 次'}，合计 ${total}。${usage.reviewWaitMs!=null?'审核累计等待 '+sec(usage.reviewWaitMs)+'。':''}${shared?'同档结果只计一次。':''}${x.generation.source==='import'?'初稿由用户导入。':x.generation.source==='archive'?'仅统计审核。':x.generation.record?.total_tokens!=null?'生成另计 '+fmt(x.generation.record.total_tokens)+' Token。':''}`
  const pending=ks.filter(k=>!done(x,k))
  if(!readonly&&env?.items){
    env.items=env.items.filter(y=>y.id!==x.id)
    if(pending.length&&x.requested)env.items.unshift({id:x.id,resumable:true,title:x.title||x.script.slice(0,42)})
  }
  const canResume=!readonly&&pending.length>0&&!rr.some(r=>r.status==='reserved')
  const first='返回上页'
  const fullPair=versions.find(a=>[demand,standard].includes(a.k)&&a.real==='skip'&&versions.find(b=>b.k===target(a.k)&&b.tokens>0))
  const paired=fullPair&&versions.find(b=>b.k===target(fullPair.k))
  main.innerHTML=`<div class="between wrapline top"><div class="gt-title">${arrow(first)}<div><h1>${html(heading)}${!x.example&&!x.trial&&x.title?' · '+html(x.title):''}</h1><p class="hint">${html(info)} · 初稿 ${base.board.shots.length} 镜 · ${base.board.totalDurationSec} 秒${goal?'　目标 '+goal.target:''}${revision}</p></div></div>
   <div class="flex wrapline">${readonly?'':btn(ico('Download','导出对比报告'),'Work.reportFile()','sm')}</div></div>
   <div id="error" role="alert" class="status">${html(msg)}</div>
   ${canResume?`<div class="note between wrapline gap">还有 ${pending.map(label).join('、')} 未执行。${btn('继续审核','Work.resume()','primary sm')}</div>`:''}
   <section class="box gt-compare"><div class="gt-stathead"><h2>数据对比</h2>${readonly?'<small>修改镜头按交付稿与初稿的差异统计</small>':`<div class="gt-qintro"><small id="qualityNote"></small>${btn('按要求评测','Work.assess()','primary sm')}</div>`}</div>
   <div class="table"><table><thead><tr><th>审核策略</th><th>推理强度</th><th class="num">审核 Token</th><th class="num">审核耗时</th><th class="num">修改镜头</th><th class="num">总时长</th>${x.example?'':'<th class="num">要求满足</th>'}<th>执行结果</th></tr></thead><tbody>${versions.map(y=>`<tr data-key="${y.k}"><td><b>${title(x,y.k).split(' · ')[0]}</b></td><td>${label(y.k).split(' · ')[1]||'—'}</td><td class="num">${fmt(y.tokens)}</td><td class="num">${sec(y.ms)}</td><td class="num">${y.board&&y!==base?y.ids.length+' / '+y.changed.length:'—'}</td><td class="num ${y.timing?.pass===false?'gt-out':''}">${y.timing?y.timing.seconds+' 秒':'—'}${y.timing?.pass===false?'<small>'+y.timing.message+'</small>':''}</td>${x.example?'':`<td class="num gt-quality">${readonly||!y.board?html(qualityText(y.sheet)):btn(qualityText(y.sheet),"Work.assess('"+y.k+"')","link sm gt-score")}</td>`}<td>${y.status}</td></tr>`).join('')}</tbody></table></div>
   <div class="gt-receipt">
   ${goal?`<div class="${usable.some(y=>y.timing.pass===false)?'gt-out':'gt-ok'}">全片目标 ${goal.target}　${usable.some(y=>y.timing.pass===false)?'有分镜未满足时长要求。保真审核保留原时长，请在交付前调整。':'当前各稿均符合时长要求。'}</div>`:''}${paired?`<p>${x.batch?title(x,fullPair.k):label(fullPair.k)}保留了初稿。与同强度保真审核单独运行相比，少用 ${fmt(paired.tokens)} Token，减少 ${sec(paired.ms)} 模型等待。</p>`:''}${p&&keys.some(isRoute)?`<span>${riskName(p)} · ${routeName(p.proposed)}　</span>`:''}${receipt}${x.evidence?.[0]?`<div class="gt-note">历史 AI 初评发现的初稿问题　${html(x.evidence[0])}</div>`:""}</div></section>
   ${rr.filter(r=>r.failure).map(r=>`<p class="note warn gap">${label(versions.find(v=>v.real===r.group)?.k||r.group)||'审核'} · ${html(r.review?.issues?.join('。')||({v2_needs_review:'候选稿触发结构保护',http_error:'模型服务返回错误',timeout:'模型响应超时',network_error:'连接中断'})[r.failure]||'审核未通过')}。${r.F?'已保留初稿。':''}未自动重试。</p>`).join('')}
   <section id="compareArea" class="box gt-pad"></section><div id="deliver"></div>
   ${p&&keys.some(isRoute)?`<details class="box gt-risk"><summary>查看风险依据 · ${html(p.basis)}　${p.items.length} 条提示</summary><div>${p.items.map(t=>`<div class="gt-reason">${t.shot?link('第 '+t.shot+' 镜',`Work.jump(${t.shot-1})`):'<b>整稿</b>'}<span>${html(t.kind)}</span><p>${html(t.text)}</p></div>`).join('')||'<p class="hint">未触发风险规则，仍需核对原文。</p>'}${riskGuide(p)}</div></details>`:''}
   ${x.trial?trial.actions(x):readonly?'':showOrder(x)+`<div class="gt-foot">${link('复制实验配置','Work.copy()')}${link('导出原始初稿','rawDraft()')}${link('刷新进度',`openTask('${x.id}')`)}</div>`}`
  compare(v.k)
  if(x.trial&&x.caseCode==='A03'&&session.changed.length>=4&&(!session.only||session.ids.includes(3))){session.i=3;draw()}
  if(x.trial)trial.after(session)
  if(!readonly)refreshQuality()
 }
 function compare(k,side='right'){
   const s=session,v=s.usable.find(y=>y.k===k)
   if(!v)return
   if(side==='left'){if(v===s.v)s.v=s.left;s.left=v}else{if(s.left===v&&s.v)s.left=s.v;s.v=v}
   s.changed=differences(s.left.board.shots,s.v.board.shots)
   s.ids=s.changed.flatMap((a,i)=>a.length?[i]:[])
   s.delivery=s.v.status==='已回退初稿'?'skip':s.v.k;s.i=s.ids[0]??0;s.only=!!s.ids.length;s.review=false
   $$('.gt-compare tr[data-key]').forEach(tr=>tr.classList.toggle('picked',tr.dataset.key===s.v.k))
   draw();delivery()
 }
 function jump(i){if(!session.changed[i])return say('当前对比没有该镜头。');session.i=i;if(!session.ids.includes(i))session.only=false;draw();$('#compareArea').scrollIntoView()}
 function filterChanged(val){session.only=val;if(val&&!session.ids.includes(session.i))session.i=session.ids[0];draw();delivery()}
 const markKey=(s,i)=>(s.left===s.base?'':s.left.k+'~')+s.v.k+'-'+i+'-'+(s.x.order?.decision?.choice||'')
 function reviewNote(s){
   if(s.x.trial==='custom')return ''
   const {x,left,v}=s,seen=new Set(),notes=[]
   for(const y of [left,v]){
     if(y.real==='skip'||seen.has(y.real))continue
     seen.add(y.real)
     const r=x.runs[y.real],reason=r?.review?.reason?.trim()
     const fields=[...new Set(y.changed.flat())].map(k=>tableFields[k])
     const changes=y.ids.length?'第 '+y.ids.map(i=>i+1).join('、')+' 镜 · '+fields.join('、'):'交付字段未变'
     const status=good(r)?'模型说明':'模型提议（未采用）'
     const content=reason?html(reason):y.ids.length?'模型未附修改理由。':good(r)?'模型原样返回，仍需自行核对创作要求。':'候选稿未被采用，已保留初稿。'
     notes.push(`<div><b>${left.real===v.real?'共用审核结果':title(x,y.k)}</b>　${changes}<p>${reason?status+'　':''}${content}</p></div>`)
   }
   if(!notes.length)return ''
   return `<div class="gt-reviewnote"><small>各稿相对初稿的修改</small>${notes.join('')}</div>`
 }
 function draw(){
   const s=session,{x,left:base,v,i}=s,a=base.board.shots,b=v.board.shots,both=v!==base,changed=s.changed[i]
      const picker=(sel,side,t)=>`<select aria-label="${t}" onchange="Work.compare(this.value,'${side}')">${s.usable.map(y=>`<option value="${y.k}" ${y===sel?'selected':''}>${title(x,y.k)}${y.status==='已回退初稿'?'（已回退）':''}</option>`).join('')}</select>`
 const marked=s.marks[markKey(s,i)],all=entries.filter(k=>content(a[i],k)||content(b[i],k))
   const memo=content(b[i]||a[i],'summary')
   const primary=changed.length?changed.filter(k=>x.trial!=='custom'||k!=='veoPrompt').sort((l,r)=>Number(l==='veoPrompt')-Number(r==='veoPrompt')):[]
   function card(k,short=false){
     const raw=[content(a[i],k),content(b[i],k)]
     const [l,r]=markup(...raw)
     const compact=short&&raw.some(t=>t.length>170)
     const excerpts=compact?markup(raw[0],raw[1],true):null
     const parallel=both&&(primary.length||s.changed[i].length)
     const cols=`<div class="gt-cols ${parallel?'':'single'}"><div>${l}</div>${parallel?`<div>${r}</div>`:''}</div>`
     return `<div class="gt-line ${changed.includes(k)?'gt-changed':''}"><div class="gt-key">${tableFields[k]}</div>${compact?`<div class="gt-cols"><div>${excerpts[0]}</div><div>${excerpts[1]}</div></div><details><summary>查看完整${tableFields[k]}</summary>${cols}</details>`:cols}</div>`
   }
      const changedCount=s.ids.length,same=base.board.totalDurationSec===v.board.totalDurationSec
   const facts=both?`${changedCount} 个镜头有变化　·　${same?'总时长不变':`总时长 ${base.board.totalDurationSec} → ${v.board.totalDurationSec} 秒`}`:'当前只有初稿。'
   const fallback=v.status==='已回退初稿'
   $('#compareArea').innerHTML=`<div class="between wrapline gt-choose"><h2>${s.review?'评测分镜':both?'分镜对比':'查看初稿'}</h2>${both?`<div class="gt-pair">${picker(base,'left','左侧策略')}<span>对比</span>${picker(v,'right','右侧策略')}</div>`:''}</div>
   <p class="gt-facts">${facts}${s.review?'　·　请判断右侧相对左侧的表现。':''}</p>
   ${fallback?'<p class="note warn space">右侧审核稿未被采用，显示回退后的初稿。</p>':v.status==='未送审'?'<p class="note space">本地筛查未送审，保留初稿。请核对关键情节。</p>':''}
 ${a.length!==b.length?'<p class="note warn space">镜头数不同，按位置并列，请跨镜核实情节。</p>':''}
   ${reviewNote(s)}
   <div class="gt-ruletext">${x.requirement?`<div class="gt-brief"><b>创作要求</b><div>${html(x.requirement)}</div></div>`:''}<details><summary>原始剧本</summary><p>${html(x.script)}</p></details></div>
   <div class="gt-control"><div class="gt-pills">${s.changed.map((d,j)=>s.only&&!d.length?'':btn('第 '+(j+1)+' 镜',`Work.shot(${j})`,(j===i?'active ':'')+'sm',`aria-pressed="${i===j}"`)).join('')}</div>
   ${both&&changedCount>0&&changedCount<s.changed.length?`<label class="flex"><input type="checkbox" ${s.only?'checked':''} onchange="Work.filter(this.checked)">只看改动</label>`:''}</div>
   ${!changed.includes('summary')?`<p class="gt-scene">${html(memo)}</p>`:''}
   ${primary.length?`<div class="gt-cols gt-vers"><b>${title(x,base.k)}</b><b>${title(x,v.k)}</b></div>${primary.map(k=>card(k,true)).join('')}`:`<p class="hint">${both?'两侧该镜内容一致。':''}</p>`}
   <details class="gt-extra" ${!primary.length&&(!both||s.review||!changedCount)?'open':''}><summary>${!primary.length&&both?'查看两侧相同的分镜':'查看完整分镜'}</summary>${both&&primary.length?`<div class="gt-cols gt-vers"><b>${title(x,base.k)}</b><b>${title(x,v.k)}</b></div>`:''}${all.map(k=>card(k)).join('')}</details>
   ${s.archive&&marked?`<p class="hint">当时的评测 · ${html(marked)}</p>`:''}
   ${s.review?`<div class="gt-judge"><b>第 ${i+1} 镜 · 右侧效果如何？</b>${judgments.map(t=>btn(t,`Work.mark('${t}')`,(marked===t?'active ':'')+'sm',`aria-pressed="${marked===t}"`)).join('')}</div>`:''}`
 }
 function shotAt(i){session.i=i;draw();delivery();$('.gt-pills .active')?.scrollIntoView({block:'nearest',inline:'nearest'})}
 function mark(t){const s=session;if(s.readonly||!s.review)return;const k=markKey(s,s.i);if(s.marks[k]===t)delete s.marks[k];else s.marks[k]=t;saveChoice(false);draw();delivery()}
  function delivery(){
   const s=session,{v,x,decision}=s,el=$('#deliver')
   if(s.readonly){
     el.innerHTML=decision?`<p class="note">当时采用的版本　${label(decision)}</p>`:''
     return
   }
   const values=s.changed.map((_,i)=>s.marks[markKey(s,i)])
   const checked=values.filter(t=>t&&t!=='待确认').length
   const summary=[...new Set(values.filter(Boolean))].map(t=>`${html(t)} ${values.filter(a=>a===t).length}`).join('　')
   const deep=!trial&&Object.values(x.runs).filter(good).length>1
   el.innerHTML=`<div class="gt-actions between wrapline"><div class="flex wrapline">
   ${s.usable.length>1?btn(s.review?'结束评测':'逐镜评测','Work.evaluate()',s.review?'primary':'')+`<small>${values.some(Boolean)?`已评 ${checked} / ${values.length} 镜　${summary}`:'未评测'}</small>`:''}
   ${deep&&s.review?link('匿名逐稿评测','Work.deepReview()'):''}</div>
   <div class="flex wrapline">${decision?`<small>已采用 ${label(decision)}</small>`:''}${btn(ico('Download','导出分镜'),'Work.chooseDelivery()','primary')}</div></div>`
 }
 function deepReview(){
   if(session.readonly)return
   navigate('review',()=>{if(e?.page==='report')report();else if(e)review()})
   openReview(1)
 }
 function evaluate(){
   if(session.readonly)return
   session.review=!session.review
   if(session.review)session.only=false
   draw();delivery()
   if(session.review)$('#compareArea .gt-judge')?.scrollIntoView({block:'nearest'})
 }
 function chooseDelivery(){
   const s=session
   if(s.readonly)return
   const candidates=[...new Set([s.base,s.left,s.v])].filter(y=>y===s.base||y.status!=='已回退初稿'&&y.ids.length)
   s.delivery=candidates.includes(s.v)?s.v.k:'skip'
   modal('导出分镜',`<p class="hint">${candidates.length===1?'当前对比没有可采用的新改动，可导出初稿。':'选择本次对比中的一个版本，或保留初稿。'}</p>
    ${candidates.map(y=>`<label class="gt-option"><input type="radio" name="delivery" ${s.delivery===y.k?'checked':''} value="${y.k}" onchange="Work.select(this.value)"><b>${label(y.k)}</b><small class="right">${y.board.shots.length} 镜 · ${y.board.totalDurationSec} 秒</small></label>`).join('')}
    <div class="gt-preview"></div><div class="flex footer wrapline">${btn('保存选择','Work.save(true)')}${btn('导出分镜 JSON','Work.exportBoard()','primary')}</div>`)
   select(s.delivery)
 }
 function select(k){
   const y=session.usable.find(v=>v.k===k)
   session.delivery=k
   $('.gt-preview').innerHTML=`${y.timing?.pass===false?'<p class="gt-out">该稿 '+y.timing.seconds+' 秒，'+y.timing.message+'。导出不会自动调整时长。</p>':''}<details><summary>预览${label(k)}</summary>${y.board.shots.map(z=>`<div class="shot"><b>${num(z.index)}　${html(z.summary)}</b> · ${z.durationSec} 秒<details><summary>视频提示词</summary><p>${html(z.veoPrompt)}</p></details></div>`).join('')}</details>`
 }

 function saveChoice(confirm){
  if(session.readonly)return
  const s=session,order=s.x.order?.decision?.choice||''
  const ok=put(s.x.id,{marks:s.marks,decision:confirm?s.delivery:s.decision,order})
  if(confirm&&ok){$('dialog').close();s.decision=s.delivery;delivery();say(trial?'已在本页记住选择，刷新前请导出。':'交付选择已保存在当前浏览器。')}
 }
 function exportBoard(){if(session.readonly)return;const v=session.usable.find(y=>y.k===session.delivery);rawDraft(v.board,'GreenToken-'+v.k+'.json');saveChoice(true)}
 // Group by the delivered content, independently of request accounting.
 const ratings=['满足','部分满足','不满足','待确认']
 function splitRules(text=''){
   const lines=text.trim().split(/\r?\n/).map(t=>t.trim()).filter(Boolean)
   const marker=/^(?:[（(]\d{1,3}[）)]|\d{1,3}(?:[、．)）:：]|\.(?!\d)))\s*(?=\S)/
   const first=lines.findIndex(t=>marker.test(t))
   if(first<0)return {context:'',items:lines.map(t=>t.replace(/^[-•*]\s+/,'')).filter(Boolean)}
   const items=[]
   for(const t of lines.slice(first)){
     if(marker.test(t))items.push(t.replace(marker,''))
     else items[items.length-1]+=' '+t
   }
   return {context:lines.slice(0,first).join('\n'),items}
 }
 function setupQuality(s,saved){
   const {context,items}=splitRules(s.x.requirement||'')
   const list=Array.isArray(saved.items)&&saved.items.every(t=>typeof t==='string'&&t.trim())?saved.items:items
   const groups=[],seen=new Map()
   for(const y of s.usable){
     const content=JSON.stringify(y.board)
     let g=seen.get(content)
     if(!g){g={variants:[],rows:[]};seen.set(content,g);groups.push(g)}
     g.variants.push(y);y.sheet=g
   }
   for(const g of groups){
     // Receipts are immutable. A manually accepted order has a separate identity.
     g.ids=g.variants.map(v=>isRoute(v.k)&&s.x.order?.decision?.choice==='accept'&&v.real===s.x.order.group?'ordered-'+v.real:v.real)
     const prior=g.ids.map(k=>saved.entries?.[k]).find(Array.isArray)||[]
     g.rows=list.map((_,i)=>({grade:ratings.includes(prior[i]?.grade)?prior[i].grade:'',note:String(prior[i]?.note||'').slice(0,300)}))
   }
   s.quality={context,items:list,groups,entries:saved.entries||{}}
 }
 function counts(rows){
   const n=t=>rows.filter(r=>r.grade===t).length
   const pending=n('待确认'),blank=n('')
   return {total:rows.length,complete:rows.length>0&&!pending&&!blank,met:n('满足'),partial:n('部分满足'),missed:n('不满足'),pending,blank}
 }
 function qualityText(g){
   if(!g)return '—'
   const c=counts(g.rows)
   if(!c.total)return '未设要求'
   if(c.blank===c.total)return '未评测'
   if(!c.complete)return `已评 ${c.total-c.blank-c.pending}/${c.total}${c.pending?' · 待确认 '+c.pending:''}`
   return `${c.met} / ${c.total}`
 }
 function saveQuality(){
   const q=session.quality
   for(const g of q.groups)for(const k of g.ids)q.entries[k]=g.rows
   const ok=put('criteria-'+session.x.id,{items:q.items,entries:q.entries})
   q.failed=!ok
   refreshQuality()
 }
 function qualityDelta(base,g){
   if(!g||g===base||!counts(base.rows).complete||!counts(g.rows).complete)return null
   const gained=[],lost=[]
   g.rows.forEach((r,i)=>{
     if(r.grade==='满足'&&base.rows[i].grade!=='满足')gained.push(i+1)
     if(r.grade!=='满足'&&base.rows[i].grade==='满足')lost.push(i+1)
   })
   return {gained,lost}
 }
 function refreshQuality(){
   const s=session,q=s.quality
   for(const y of s.usable){
     const el=$(`tr[data-key="${y.k}"] .gt-score`)
     if(el){
       el.textContent=qualityText(y.sheet)
       el.parentElement.querySelector('.gt-delta')?.remove()
       const diff=qualityDelta(s.base.sheet,y.sheet)
       if(diff&&(diff.gained.length||diff.lost.length)){
         const note=document.createElement('small')
         note.className='gt-delta'
         note.textContent='较初稿 +'+diff.gained.length+' / −'+diff.lost.length
         note.title='新增满足的条目 '+(diff.gained.join('、')||'无')+'，不再满足的条目 '+(diff.lost.join('、')||'无')
         el.after(note)
       }
     }
   }
   const footer=$('#qualityNote')
   if(footer){
     const done=q.groups.filter(g=>counts(g.rows).complete)
     const info=q.items.length?`按 ${q.items.length} 条要求人工核对，${done.length}/${q.groups.length} 份稿件评完。`:'可自定逐条评测标准。'
     footer.textContent=info+(q.groups.length<s.usable.length?'相同分镜共用评测。':'')+(done.length?'只统计完全满足的条目。':'')
   }
   const status=$('#qSave')
   if(status){status.textContent=q.failed?'保存失败，请返回导出报告':trial?'仅本页有效，刷新前请导出':'仅存于当前浏览器';status.classList.toggle('gt-out',!!q.failed)}
   if($('#qCounts')){
     const c=counts(q.groups[q.index].rows)
     const next=$('#qNext')
     if(next)next.hidden=q.groups.length<2||$('.gt-qbar select').disabled
     $('#qCounts').textContent=`满足 ${c.met}　部分满足 ${c.partial}　不满足 ${c.missed}　待确认 ${c.pending}　未评 ${c.blank}`
   }
 }
 function grade(i,j){
   const q=session.quality,r=q.groups[q.index].rows[i]
   r.grade=r.grade===ratings[j]?'':ratings[j]
   $$(`#qLine${i} button`).forEach((b,k)=>b.setAttribute('aria-pressed',String(r.grade===ratings[k])))
   saveQuality()
 }
 function evidence(i,t){
   const q=session.quality
   q.groups[q.index].rows[i].note=t.slice(0,300)
   saveQuality()
 }
 function nextSheet(){
   const q=session.quality
   const i=(q.index+1)%q.groups.length
   $('.gt-qbar select').value=i
   sheet(i)
 }
 function editRules(){
   $('.gt-qbar select').disabled=true
   $('#qNext').hidden=true
   const q=session.quality
   $('#qForm').innerHTML=`<h3>每行一条评测标准</h3><p class="hint">所有稿件使用同一份清单。修改后仅保留文字未变的条目及其评测，原始创作要求保持不变。</p><textarea id="qCustom" aria-label="评测清单" maxlength="3000" rows="10" placeholder="例如，最后一镜为无人空镜">${html(q.items.join('\n'))}</textarea><p role="alert" id="qWarning"></p><div class="flex">${btn('应用清单','Work.applyRules()','primary')}${q.items.length?btn('取消','Work.sheet()'):''}</div>`
   $('#qCustom').focus()
 }
 function applyRules(){
   const q=session.quality,items=$('#qCustom').value.split('\n').map(t=>t.trim()).filter(Boolean)
   if(!items.length||new Set(items).size!==items.length)return $('#qWarning').textContent='请输入至少一条标准，并删除重复项。'
   const updated={}
   for(const g of q.groups)for(const id of g.ids)q.entries[id]=g.rows
   for(const [id,rows] of Object.entries(q.entries))updated[id]=items.map(t=>rows[q.items.indexOf(t)]||{grade:'',note:''})
   q.entries=updated;q.items=items
   for(const g of q.groups)g.rows=updated[g.ids[0]]
   saveQuality();sheet()
 }
 function showSource(mode){
   const s=session,q=s.quality,v=q.groups[q.index].variants[0],b=v.board
   $('#qSource').innerHTML=mode==='script'?`<h3>原始剧本</h3><p>${html(s.x.script)}</p><h3>创作要求</h3><p>${html(s.x.requirement||'无')}</p>`:
    `<b>${b.shots.length} 镜 · 共 ${v.timing.seconds} 秒</b>　<span class="${v.timing.pass===false?'gt-out':'gt-ok'}">${html(v.timing.message)}</span><p>各镜秒数　${b.shots.map(z=>z.durationSec).join(' / ')}</p>${b.detectedStyle?`<p>${html(b.detectedStyle)}</p>`:''}`+
    b.shots.map((z,i)=>`<article><b>第 ${i+1} 镜 · ${z.durationSec} 秒　${html(z.summary)}</b>${['dialogue','subtitle','camera','composition','ambiance','sfx','veoPrompt'].filter(k=>content(z,k)).map(k=>`<p><small>${tableFields[k]}　</small>${html(content(z,k))}</p>`).join('')}</article>`).join('')
   $('#qSource').scrollTop=0
   $('#qViews').value=mode
 }
 function sheet(i=session.quality.index){
   const s=session,q=s.quality,g=q.groups[i]
   q.index=i
   $('.gt-qbar select').disabled=false
   $('#qForm').innerHTML=`<div class="between wrapline"><b>逐条核对</b>${link('调整清单','Work.editRules()')}</div>
   ${q.context?`<p class="hint">背景说明（默认不计分）　${html(q.context)}</p>`:''}`+
    q.items.map((t,n)=>`<div class="gt-rule" id="qLine${n}"><b>${n+1}. ${html(t)}</b><div class="flex wrapline">${ratings.map((r,j)=>btn(r,`Work.grade(${n},${j})`,'sm',`aria-pressed="${g.rows[n].grade===r}"`)).join('')}</div><input aria-label="第 ${n+1} 条依据" placeholder="镜号与判断依据（选填）" maxlength="300" value="${html(g.rows[n].note)}" oninput="Work.evidence(${n},this.value)"></div>`).join('')
   $('#qForm').scrollTop=0
   showSource('board');refreshQuality()
   if(!q.items.length)editRules()
 }
 function assess(k){
   const s=session
   if(s.readonly)return
   const q=s.quality,d=$('dialog')
   const idx=k?q.groups.findIndex(g=>g.variants.some(y=>y.k===k)):q.groups.findIndex(g=>!counts(g.rows).complete)
   d.classList.add('gt-assess')
   d.addEventListener('close',()=>{d.classList.remove('gt-assess');d.innerHTML=''}, {once:true})
   modal('按创作要求评测',`<div class="gt-qbar"><label>核对稿件</label><select aria-label="核对稿件" onchange="Work.sheet(+this.value)">${q.groups.map((g,i)=>`<option value="${i}">稿件 ${i+1}　${g.variants.map(y=>html(label(y.k))).join(' / ')}</option>`).join('')}</select><select aria-label="查阅内容" id="qViews" onchange="Work.showSource(this.value)"><option value="board">查看分镜</option><option value="script">查看剧本和要求</option></select></div>
   <div class="gt-qcols"><section id="qForm"></section><section id="qSource" tabindex="0"></section></div>
   <div class="between wrapline gt-qfoot"><div><b id="qCounts"></b><small id="qSave"></small></div><div class="flex">${btn('切换下一稿','Work.nextSheet()','sm','id="qNext"')}${btn(ico('ArrowLeft','返回数据对比'),"document.querySelector('dialog').close()",'primary')}</div></div>`)
   $('.gt-qbar select').value=Math.max(idx,0);sheet(Math.max(idx,0))
 }
 async function existing(){
   if(busy||standalone)return
   try{
     const rows=(await api('list')).items.filter(y=>y.shots&&y.keys.includes('skip'))
     if(view!=='editor')return
     modal('评测已有结果',`<p class="hint">打开本机实验，不重新调用模型。历史实验页仍为只读。</p><div class="gt-reopen">${rows.map((y,i)=>`<button data-row="${i}"><b>${html(y.title)}</b><small>${html(new Date(y.created).toLocaleString('zh-CN'))}　${y.shots} 镜　${html(y.status)}</small></button>`).join('')||'<p>还没有可评测的实验。</p>'}</div>`)
     $$('.gt-reopen button').forEach((b,i)=>b.onclick=()=>{$('dialog').close();open(rows[i].id)})
   }catch(e){say(e.message)}
 }
 function qualityReport(s){
   const q=s.quality
   return {method:'人工逐条核对，仅满足计入，存在未评或待确认时不计算满足率',context:q.context,
     boards:q.groups.map(g=>{
       const c=counts(g.rows)
       return {changesFromInitial:qualityDelta(s.base.sheet,g),strategies:g.variants.map(y=>y.k),...c,metRate:c.complete?c.met/c.total:null,criteria:q.items.map((text,i)=>({text,grade:g.rows[i].grade||'未评',note:g.rows[i].note}))}
     })}
 }

 function usageSummary(x){
    const review=Object.entries(x.runs).filter(([k])=>k!=='skip').map(([,r])=>r.record)
    const sum=key=>x.mode==='offline'?0:review.every(rec=>Number.isFinite(rec?.[key]))?review.reduce((n,r)=>n+r[key],0):null
    const gen=key=>x.mode==='offline'||x.generation.source==='import'?0:x.generation.record?.[key]??null
    return {reviewTokens:sum('total_tokens'),reviewWaitMs:sum('latency_ms'),generationTokens:gen('total_tokens'),generationWaitMs:gen('latency_ms')}
 }
 function reportFile(){
  const {x,versions,marks,delivery}=session
  const rec=x.generation.record
  const relevant=Object.fromEntries(Object.entries(marks).filter(([id])=>versions.some(v=>(id.startsWith(v.k+'-')||id.includes('~'+v.k+'-'))&&id.endsWith('-'+(x.order?.decision?.choice||'')))))
  const report={id:x.id,title:x.title||x.script.slice(0,42),usage:usageSummary(x),quality:qualityReport(session),promptRevision:x.promptRevision||'legacy',durationTarget:GTDuration.parse(x.requirement),source:x.example?'history':x.mode,example:x.example,model:x.model,generatedTokens:rec?.total_tokens??null,
   comparison:[session.left.k,session.v.k],selection:session.decision||null,judgments:relevant,risk:x.plan?.risk,
   strategies:versions.map(v=>({key:v.k,label:label(v.k),version:version(x,v.k),effort:['skip','edited'].includes(v.k)?null:['low',full,demand].includes(v.k)?'low':'default',receipt:v.real,status:v.status,timing:v.timing,changedShots:v.ids.map(i=>i+1),reviewTokens:v.tokens,modelWaitMs:v.ms})),
   receipts:Object.entries(x.runs).filter(([k])=>k!=='skip').map(([key,r])=>({key,status:r.status,requests:r.record?.realRequests??null,reviewTokens:r.record?.total_tokens??null,modelWaitMs:r.record?.latency_ms??null}))}
  if(x.trial)trial.annotate(report,x)
  rawDraft(report,'GreenToken-comparison.json')
 }
 function resume(){
  if(busy)return
  const {x,ks}=session
  const remaining=ks.filter(k=>!done(x,k))
  if(remaining.some(isRoute)&&!x.plan?.proposed)return say('请先修正分镜结构。')
  const paid=new Set(remaining.map(k=>planned(x,k)).filter(k=>k&&k!=='skip'&&!x.runs[k])).size
  const fn=()=>execute({id:x.id,provider:x.provider},ks,false,x)
  if(paid&&isLive()){
   if(!enabled())return say('该平台密钥不可用。')
   confirmRun('继续审核',paid,`发送剧本、要求与分镜。执行 ${remaining.map(label).join('、')}，已有结果只读复用。`,fn)
  }else fn()
 }
  function copy(){if(busy)return;const s=session;home(s.x);applyOptions(s.ks)}
 function oldCase(d,i){
   const runs={}
   for(const [k,r] of Object.entries(d.runs)){
     const shots=r.shots.map((a,j)=>({...a,index:j+1,durationSec:a.duration,veoPrompt:a.prompt||'',ambiance:a.sound||'',dialogue:a.dialogue||''}))
     runs[k]={status:'complete',F:{shots,totalDurationSec:total(r.shots)},record:{total_tokens:r.tokens,latency_ms:r.ms}}
   }
   return {id:d.id||'early-'+i,title:d.name,batch:d.id?'首轮审核':'早期实验',example:'样例 '+(i+1),script:d.script,model:d.model,requirement:d.req,runs,created:d.date,generation:{source:'archive'}}
 }
 function describe(x,i){
   if(x.mine)return {...x,i,batch:'我的实验'}
   const reviews=Object.entries(x.runs).filter(([k])=>k!=='skip').map(([,r])=>r)
   const total=key=>reviews.every(r=>Number.isFinite(r.record?.[key]))?reviews.reduce((n,r)=>n+r.record[key],0):null
   return {i,batch:x.batch,title:x.title,example:x.example,created:x.created,keys:visibleKeys(x,[]),shots:x.runs.skip?.F?.shots?.length,tokens:total('total_tokens'),ms:total('latency_ms'),status:!x.runs.skip?'生成未完成':reviews.some(r=>r.status==='failed')?'需复核':'已完成'}
 }
 function filterRows(key,value){
   filters[key]=value
   if(key!=='page')filters.page=0
   const list=cache.map(describe).filter(r=>(!filters.batch||r.batch===filters.batch)&&(!filters.status||r.status===filters.status)&&(!filters.strategy||r.keys.some(k=>label(k).includes(filters.strategy)))&&[r.title,r.batch,r.example].join(' ').toLowerCase().includes(filters.q.trim().toLowerCase()))
   const n=12,pages=Math.ceil(list.length/n)||1
   filters.page=Math.max(0,Math.min(filters.page,pages-1))
   $('#gt-records').innerHTML=list.length?`<div class="table"><table><thead><tr><th>实验名称</th><th>批次</th><th class="num">镜头</th><th class="num">策略组</th><th class="num">审核 Token</th><th class="num">审核耗时</th><th>状态</th><th></th></tr></thead><tbody>${list.slice(filters.page*n,filters.page*n+n).map(r=>`<tr onclick="Work.detail(${r.i})"><td>${btn(html(r.title),`event.stopPropagation();Work.detail(${r.i})`,'link sm')}</td><td>${html(r.batch)}<small>${html(r.example||(r.created?new Date(r.created).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):''))}</small></td><td class="num">${r.shots??'—'}</td><td class="num">${r.keys.length||'—'}</td><td class="num">${r.shots?fmt(r.tokens):'—'}</td><td class="num">${r.shots?sec(r.ms):'—'}</td><td>${r.status}</td><td>${ic('ChevronRight')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="pad muted">没有符合条件的记录。请更换关键词或清除筛选。</p>'
   $('#paging').innerHTML=`<small>共 ${list.length} 条 · 按实际审核回执去重，不含生成</small><div class="flex">${btn('上一页',`Work.filterRows('page',${filters.page-1})`,'sm',!filters.page?'disabled':'')} ${filters.page+1} / ${pages} ${btn('下一页',`Work.filterRows('page',${filters.page+1})`,'sm',filters.page+1>=pages?'disabled':'')}</div>`
   if(key==='page')window.scrollTo(0,0)
 }
 function detail(i){
   const x=cache[i]
   if(!x)return
   const display=()=>{
     if(x.mine)return open(x.id,true)
     if(!x.runs.skip){
       view='task';nav('历史实验')
       main.innerHTML=`<div class="gt-title top">${arrow()}<h1>${html(x.title)}</h1></div><section class="box gt-pad"><h2>生成未完成</h2><p>本次没有有效初稿，未进入审核。${x.generation.record?.total_tokens?'生成用量 '+fmt(x.generation.record.total_tokens)+' Token。':''}</p><p>${html(x.script)}</p></section>`
       return
     }
     result(x,'',[],true)
   }
   navigate('detail',display);display()
 }
 function clearFilters(){Object.assign(filters,{q:'',page:0,batch:'',strategy:'',status:'',top:0});mine(true)}
 async function mine(reset=false){
   navigate('list',mine)
   nav('历史实验');view='mine'
   if(reset)filters.top=0
   let personal=[],warning=''
   if(!standalone){
    try{const list=await api('list');env=list;personal=list.items.filter(y=>!cache.some(x=>!x.mine&&x.id===y.id)).map(y=>({...y,mine:true}))}
    catch{warning='本机服务未连接，暂时只显示内置实验。'}
   }
   if(screen!=='list')return
   cache=[...personal,...cache.filter(x=>!x.mine)]
   const menu=(key,t,a)=>`<select aria-label="${t}" onchange="Work.filterRows('${key}',this.value)"><option value="">${t}</option>${a.map(k=>`<option ${filters[key]===k?'selected':''}>${html(k)}</option>`).join('')}</select>`
   main.innerHTML=`<div class="between wrapline top"><div class="gt-title">${standalone&&!trial?'':arrow('返回上页')}<h1>历史实验</h1></div>${active?btn('返回运行进度','home()','primary sm'):trial?'<small>真实历史记录 · 只读</small>':standalone?'<small>只读回放。试用自己的剧本请在源码目录运行 npm start。</small>':btn(ico('Plus','新建实验'),'Work.blank()','primary sm')}</div>
   ${warning?`<p class="note">${warning}</p>`:''}
   <div class="gt-filters"><input aria-label="搜索实验" placeholder="搜索实验名称或编号" value="${html(filters.q)}" oninput="Work.filterRows('q',this.value)">${menu('batch','全部批次',[...new Set(cache.map(x=>x.mine?'我的实验':x.batch))])}${menu('strategy','全部策略',['默认审核','保真审核','按需审核','仅附原文'])}${menu('status','全部状态',['已完成','需复核','未完成','生成未完成'])}${link('清除筛选','Work.clearFilters()')}</div>
   <section class="box" id="gt-records"></section><div class="between wrapline" id="paging"></div>
   ${!standalone&&rows.length?`<details class="box gt-pad"><summary>已保存的匿名评测 · ${rows.length}</summary>${rows.map(r=>`<details class="space"><summary>${html(r.name)}　${html(r.when)}</summary>${(r.ks||[]).map(k=>`<p>${label(k)}　${html(ver[r.marks?.[k]?.judge]||'未判')}　${html(r.marks?.[k]?.note||'')}</p>`).join('')}<p>${html(r.reason||'')}</p></details>`).join('')}</details>`:''}`
   const prev=filters.top;filterRows('page',filters.page);window.scrollTo(0,prev)
 }
  async function start(){
  if(!seq)installBack()
  if(standalone&&!trial)document.body.classList.add('gt-static')
  if(!pilotRows)pilotRows=await (await fetch('/pilot-summary.json')).json()
  const batches=['独立验证 H3','独立验证 H2','独立验证 H1','保真 V2.1 回归','保真 V2.0 回归','第二轮审核','首轮审核','早期实验']
  cache=[...JSON.parse($('#past-data').textContent),...pilotRows.map(oldCase),...data.map(oldCase)]
  cache.sort((a,b)=>batches.indexOf(a.batch)-batches.indexOf(b.batch)||a.example.localeCompare(b.example))
  if(trial){trial.init({navigate,render:()=>{nav('');view='trial';task=null},result});return home()}
  if(standalone)return mine()
  try{env=await api('list');if(!env.supportsCriteria||!env.supportsTiming||!env.supportsEfforts)throw Error()}catch{env=null;main.innerHTML=`<div class="box pad">请检查本机服务。在项目目录执行 npm start 启动演练，或用 npm run live 启动真实调用。${btn('重试','Work.start()')}${btn('历史实验','Work.mine()')}</div>`;return}
  home()
 }
 return {home,restore,assess,sheet,nextSheet,grade,evidence,showSource,existing,editRules,applyRules,info,deepReview,evaluate,chooseDelivery,back,blank,setNav,help:helpPage,toggle,sample,file,count,run,stop,mine,filterRows,clearFilters,detail,demo,open,result,compare,jump,filter:filterChanged,shot:shotAt,mark,select,save:saveChoice,exportBoard,reportFile,copy,resume,start}
 })();
Work.start()
