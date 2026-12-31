// Pure, deterministic preflight. Inputs deliberately exclude case IDs, outcomes and model reviews.
;((root)=>{
function baseRules(upgraded=false){
 const version='local-1.0',group='fidelityV21Low'
 const colors={红:'red',橙:'orange',黄:'yellow',绿:'green',蓝:'blue',紫:'purple',白:'white',黑:'black',灰:'gr[ae]y',银:'silver',粉:'pink'}
 const objects={'信封':'envelope','背包':'backpack|rucksack','行李牌':'luggage tag|baggage tag','箱子':'suitcase','星星':'star','手套':'gloves?','回收箱':'recycling bin','帆船':'sailboat','雨伞':'umbrella','书包':'school bag','杯子':'cup|mug','气球':'balloon','帽子':'hat|cap','围巾':'scarf','汽车':'car','外套':'coat|jacket','书':'book','花瓶':'vase','钥匙':'key','盒子':'box','瓶子':'bottle'}
 const give=/交还给|交给|递给|还给|送给|转交给|传给|交到/g
 const no=(t)=>t.replace(/(?:\b(?:no|without|never|not|avoid)\b|没有|不出现|不准|未出现|不得|禁止|无)[^.;。；\n]{0,110}/gi,' ')
 const time=/[零〇一二三四五六七八九十两\d]{1,3}点(?:半|[零〇一二三四五六七八九十两\d]+分)?|\b\d{1,2}[:：]\d{2}\b/g
 const speech=upgraded?/(?:说出|说道|说|喊道|喊|问道|询问|问(?:[\u4e00-\u9fff]{0,4})?|回答|答道|回应|通知|念道|旁白|台词|画外音|says?|asks?|voice.over)\s*[:：]?\s*[“"「]([^”"」\n]{1,500})[”"」]/gi:/(?:说出|说道|说|喊道|喊|问道|回答|通知|念道|旁白|台词|画外音|says?|asks?|voice.over)\s*[:：]?\s*[“"「]([^”"」\n]{1,500})[”"」]/gi
 const cut=t=>t.length>54?t.slice(0,53)+'…':t
 function inspect(script,requirement,draft){
  const req=script+'\n'+(requirement||''),items=[],shots=draft?.shots
  function add(level,kind,shot,text){
   if(!items.some(x=>x.kind===kind&&x.shot===shot&&x.text===text))items.push({level,kind,shot,text})
  }
  function result(){
   const high=items.some(r=>r.level==='high'),n=new Set(items.filter(r=>r.level==='check').map(r=>r.kind)).size
   const blocked=items.some(r=>r.level==='block'),audit=!blocked&&(high||n>=2)
   return {version,items,proposed:blocked?null:audit?group:'skip',basis:blocked?'请先修正结构':high?'检出明确冲突':n>=2?'多类疑点需要核对':n?'仅一类疑点，建议人工看一眼':'未发现需要送审的冲突'}
  }
  if(!Array.isArray(shots)||!shots.length){add('block','结构',0,'缺少分镜列表');return result()}
  for(const [i,s] of shots.entries()){
   if(s?.index!==i+1||![4,6,8].includes(s?.durationSec)||![s.summary,s.veoPrompt,s.camera].every(x=>typeof x==='string'&&x.trim())||!Array.isArray(s.dialogue)||s.dialogue.some(d=>typeof d?.line!=='string'||!d.line.trim()||typeof d.speaker!=='string'||!d.speaker.trim())||!Array.isArray(s.sfx)||s.sfx.some(x=>typeof x!=='string'))add('block','结构',i+1,'请检查镜号、时长及必填字段')
  }
  if(items.length)return result()
  const sum=shots.reduce((n,s)=>n+s.durationSec,0)
  if(draft.totalDurationSec!==sum)add('block','结构',0,`逐镜合计 ${sum} 秒，请核对总时长`)
  const quotes=[...script.matchAll(speech)].map(m=>m[1].trim())
  const spoken=shots.flatMap(s=>s.dialogue.map(d=>({line:d.line.trim(),shot:s.index})))
  for(const q of new Set(quotes)){
   if(spoken.filter(x=>x.line===q).length<quotes.filter(x=>x===q).length){
    const wrong=spoken.find(x=>!quotes.includes(x.line))
    add('high','原文与对白',wrong?.shot||0,`原句「${cut(q)}」未完整保留`+(wrong?`，对白为「${cut(wrong.line)}」`:''))
   }
  }
  const transfers=script.match(give)||[]
  if(transfers.length>=2)add('check','交接方向',0,`剧本含 ${transfers.length} 次交接，请核对每次交接的双方和物品`)
  const roles=['男生|男孩|男子|男人|小伙','女生|女孩|女子|女人|姑娘','顾客|客人','店员|服务员','老师|教师','学生|同学','旅客','同伴','母亲|妈妈','父亲|爸爸','护士','医生','教练','队员','快递员','收件人','老板','助理','导演','演员']
  // Recognise short names only in grammatical transfer positions.
  for(const m of script.matchAll(/(?:^|[。；，\s])([\u4e00-\u9fa5]{2,3}?)(?:把|将)[^，。；\n]{1,15}?(?:递给|交给|送给|还给|传给)([\u4e00-\u9fa5]{2,3})(?=[。，；！\s]|$)/g)){
   for(const name of m.slice(1))if(!roles.some(r=>new RegExp(r).test(name)))roles.push(name)
  }
  function pairs(text){
   const verbs=/交还给|交给|递给|还给|送给|转交给|传给|交到/g
   const pattern=new RegExp(roles.join('|'),'g')
   return text.split(/[。；，,;\n]/).flatMap(clause=>[...clause.matchAll(verbs)].flatMap(m=>{
    const role=(x)=>roles.findIndex(r=>new RegExp(r).test(x))
    const a=clause.slice(0,m.index).match(pattern)?.at(-1),b=clause.slice(m.index+m[0].length).match(pattern)?.[0]
    return a&&b&&role(a)!==role(b)?[[role(a),role(b),clause]]:[]
   }))
  }
  const src=pairs(script),times=script.match(time)||[]
  const gates=[...new Set(script.match(/[东南西北]门/g)||[])]
  if(transfers.length===1&&!src.length)add('check','交接方向',0,'交接双方无法从原文中完整识别，请人工核对')
  const engRoles=[/\b(?:man|boy|male)\b/i,/\b(?:woman|girl|female)\b/i,/\bcustomer\b/i,/\b(?:barista|clerk)\b/i,/\bteacher\b/i,/\bstudent\b/i,/\btravell?er\b/i,/\bcompanion\b/i]
  // Unresolved subjects in multi-transfer scripts make reverse transfers ambiguous.
  const opposite=(a,b)=>src.length===transfers.length&&src.some(([u,v])=>u===b&&v===a)&&!src.some(([u,v])=>u===a&&v===b)
  const attrs=[]
  for(const [obj,en] of Object.entries(objects)){
   const c=Object.keys(colors).filter(k=>new RegExp(k+'色?(?:的)?'+obj).test(script))
   if(c.length===1)attrs.push([obj,en,c[0]])
  }
  const silent=/全程静音|全片静音|完全无声|无任何声音|全程无声|complete silence throughout/i.test(req)
  const forbidSpeech=/无对白|没有对白|不加对白|禁止对白|全程不说话|no (?:spoken )?dialogue/i.test(req)
  const forbidMusic=/(?:不播放|不加|不得有|没有|无|禁止)[^，。；\n]{0,10}(?:音乐|配乐)/.test(req)||/no (?:background )?music/i.test(req)
  const empty=/不出现人物|无人物|无人出镜|没有人[、，。]|无[人][、，。]|禁止人物|no people/i.test(req)
  const forbidText=/(?:不出现|无|没有|禁止|不新增)[^。；\n]{0,15}(?:文字|字幕以外的字)|no (?:readable )?text/i.test(req)
  for(const s of shots){
   const i=s.index,p=s.veoPrompt,lines=s.dialogue.map(d=>d.line.trim()),content=[s.summary,p,s.composition||''].join('。'),positive=no(content)
   const sound=s.sfx.filter(x=>!(/^(?:无|无音效|静音|none|silent|no (?:sound|sfx|audio|sound effects?))\.?$/i.test(x.trim())))
   if((s.subtitle||'').trim()!==lines.join(' '))add('local','结构',i,'字幕与对白不同，本地交付时按对白同步')
   for(const line of lines)if(!p.includes(line))add('local','结构',i,'提示词缺少对白，本地交付时补齐')
   if(times.length===1&&!items.some(x=>x.kind==='原文与对白'&&x.shot===i)){
    const other=[s.summary,p,s.subtitle,...lines].join('\n').match(time)?.find(t=>t!==times[0])
    if(other)add('check','时间',i,`原文写「${times[0]}」，分镜另有「${other}」，请核对是否为同一时间`)
   }
   if(quotes.length){
    const stale=[...p.matchAll(/[“"「]([^”"」\n]{1,500})[”"」]/g)].find(x=>!quotes.includes(x[1])&&times.length&&x[1].match(time)?.some(t=>!times.includes(t)))
    if(stale&&!items.some(x=>x.kind==='原文与对白'&&x.shot===i))add('high','原文与对白',i,`视频提示词仍有时间不同的引语「${cut(stale[1])}」`)
    if(/(?:只有这一句|不加其他台词|不得添加其他台词|无其他台词)/.test(req)&&lines.some(x=>!quotes.includes(x))&&spoken.length>quotes.length)add('high','创作限制',i,'出现原剧本以外的对白')
   }
   for(const [a,b,part] of pairs(s.summary+'。'+p)){
    if(opposite(a,b))add('high','交接方向',i,`原文「${cut(src.find(([u,v])=>u===b&&v===a)[2])}」，分镜「${cut(part)}」的交接双方相反`)
   }
   if(gates.length===1){
    const other=positive.match(/[东南西北]门/g)?.find(x=>x!==gates[0])
    if(other)add('check','地点',i,'原文提到'+gates[0]+'，分镜另有'+other+'，请核对地点')
   }
   if(src.length)for(const m of positive.matchAll(/(?:^|[.。;])([^.;。]{1,65}?)\b(?:hands?|handing|gives?|giving|passes?|passing)\b[^.。;]{1,45}?\bto\b([^.;。]{1,50})/gi)){
    const id=x=>engRoles.filter(r=>r.test(x)).length===1?engRoles.findIndex(r=>r.test(x)):-1
    if(opposite(id(m[1]),id(m[2]))&&!items.some(x=>x.kind==='交接方向'&&x.shot===i))add('high','交接方向',i,'英文指令与原文的交接方向相反「'+cut(m[0])+'」')
   }
   if(lines.length&&/(?:放下|合上|抬头|转身|走到|起身|站起|拿起|停下|坐下)[^。！？”\n]{0,28}(?:说|喊|开口|念道|问道)/.test(script)&&/(?:放下|合上|抬头|转身|走到|起身|站起|拿起|停下|坐下|puts? down|sets? down|turns? around|closes? the)/i.test(content)&&/(?:talking|speaking|speaks?|speech|dialogue|line starts?)\s+(?:starts? |begins? )?immediately|no opening pause|立即开口|一开始就说/i.test(p))add('high','动作时序',i,'原文要求先做动作再说话，同镜提示词却要求立即开口')
   if(i===shots.length&&/(?:最后|结尾|末尾|片尾|最终)[^。\n]{0,12}(?:定格|停住|静止)|定格在|final (?:freeze|hold)/i.test(req)){
    const moving=/pull[- ]?back|tilt|pan\b|dolly|zoom|push[- ]?in|拉远|后退|推进|上摇|平移/i
    const stop=/freeze(?:s| frame)?\b|holds? (?:still|on|the (?:final |last )?frame)|stops?\b|comes? to (?:a )?rest|锁定|定格|停住|静止/i
    if([s.camera,p].some(x=>moving.test(no(x))&&!stop.test(x)))add('high','动作时序',i,`要求结尾定格，运镜或提示词仍在移动且未明确停止。运镜为「${cut(s.camera)}」`)
   }
   for(const [obj,en,c] of attrs){
    for(const [k,val] of Object.entries(colors)){
     if(k===c)continue
     const hit=positive.match(new RegExp(k+'色?(?:的)?'+obj+'|\\b(?:'+val+')\\s+(?:'+en+')\\b','i'))
     if(hit)add('high','道具属性',i,`原文要求${c}色${obj}，分镜出现「${hit[0]}」`)
    }
   }
   const quiet=/(?:the (?:scene|shot) is (?:completely |totally )?silent(?!\s+(?:before|after|except|until|apart))|^(?:completely silent|no sound|silent)[.;,]?$|全程静音|完全无声)/i
   if((silent||quiet.test(p)||quiet.test(s.ambiance||''))&&sound.length)add('high','声音与限制',i,`要求静音，音效栏却有「${cut(sound.join(' / '))}」`)
   if((silent||forbidSpeech)&&lines.length&&!( !silent&&/旁白|画外音|voice.over/i.test(req)&&s.dialogue.every(x=>/旁白|画外音|voice.over|narrator/i.test(x.speaker))))add('high','声音与限制',i,'要求无对白或静音，分镜却含台词')
   if(forbidMusic&&/背景音乐|配乐响起|\b(?:background music|music plays|musical score|soundtrack)\b/i.test(no([s.ambiance,...sound,p].join('。'))))add('high','声音与限制',i,'明确禁止配乐，声音描述中仍出现音乐指令')
   if(empty&&/出现(?:一名|一个|一位)?(?:人|男|女)|(?:人物|行人|主持人)(?:入镜|出镜|走入)|\b(?:a |one |the )(?:man|woman|person|child|boy|girl) (?:stands|enters|walks|appears|is visible)/i.test(positive))add('high','创作限制',i,'要求无人出镜，画面描述中有人物出现')
   if(forbidText&&/写着|标牌上写|文字出现|(?:sign|screen|label) (?:reads|says|displays)|readable (?:sign|text) (?:is )?(?:appears|visible)/i.test(positive))add('high','创作限制',i,'要求无可读文字，画面描述给出了可见文字')
  }
  return result()
 }
 return {inspect,version,group}
}

// V2 uses only the supplied script, requirements and untouched draft. Keep V1 for paired replay.
function makeRules(v1,upgraded=false){
 const version=upgraded?'local-2.1':'local-2.0',group=v1.group
 const unique=a=>[...new Set(a)]
 const clean=s=>String(s??'').replace(/[“「"][^”」"\n]*[”」"]/g,' ').replace(/(?:\b(?:no|never|without|not|avoid)\b|没有|不得|不要|禁止|并未|未曾|不再)[^，。；,;.\n]{0,90}/gi,' ')
 const split=t=>t.split(/[\n。；，,;.!！?？]+/).map(x=>x.trim()).filter(Boolean)
 const actions={
  打开:/拉开|推开|开启|打开|掀开|揭开|\bopens?\b/i,
  关闭:/合拢|闭合|合上|关上|关闭|关好|\b(?:clos(?:e[sd]?|ing)|shut[s]?)\b/i,
  致意:/鞠躬|行礼|\bbow(?:s|ing|ed)?\b/i,
  挥手:/挥手|招手|\bwav(?:e[sd]?|ing)\b/i,
  举起:/举起|抬起|举手|\brais(?:e[sd]?|ing)\b/i,
  点头:/点头|\bnod(?:s|ding|ded)?\b/i,
  鼓掌:/拍手|鼓掌|\b(?:clap(?:s|ping)?|applauds?)\b/i,
  按下:/按下|按动|按键|按压|\bpress(?:es|ing|ed)?\b/i,
  取出:/拿起|取出|取走|拿走|取下|捡起|拾起|提起|夹走|夹起|\b(?:pick(?:s|ing)? up|grip(?:s|ping)? .{1,56} from|lift(?:s|ing)?|take(?:s)? (?:out|away))\b/i,
  收放:/装进|装入|放入|放进|投入|放回|装袋|塞进|放下|倒扣|\b(?:bags|bagging|sets? .{0,50}(?:back|down)|puts?|putting|plac(?:e[sd]?|ing)|packs?|packing)\b/i,
  留在原处:/原地不动|留在|保持不动|未动|不移动|原封不动|\b(?:remains?|stays?|untouched|unmoved)\b/i,
  签字:/签字|签名|签署|\bsign(?:s|ing|ed)?\b/i,
  盖章:/盖章|盖上印章|加盖|\bstamp(?:s|ing|ed)?\b/i,
  扫描:/扫描|扫码|\bscan(?:s|ning|ned)?\b/i,
  插入:/插入|插上|插进|\binsert(?:s|ed|ing)?\b/i,
  旋转:/转动|旋转|拧动|旋动|拧紧|\b(?:turn(?:s|ing|ed)?(?= (?:the |a |its |her |his )?(?:key|knob|dial|wheel|switch|valve|handle|screw|lever|lock)\b)|rotat(?:e[sd]?|ing)|twist(?:s|ed|ing)?)\b/i,
  锁定:/(?<!柜|门|在|挂)锁上|上锁|锁好|锁住|锁紧|锁柜|锁门|\b(?:locks|locking|locks? (?:the|it|up)|secure[sd]? the)\b/i,
  拔出:/拔出|抽出|拔下|拔掉|\b(?:pulls? .{0,24}out|withdraws?|remov(?:e[sd]?|ing))\b/i,
  离开:/离开|走出|退场|\b(?:leaves?|leaving|walks? (?:away|out)|exits?)\b/i,
  撕开:/撕成|撕开|撕碎|撕票|\b(?:tear(?:s|ing)?|rip(?:s|ping)?)\b/i,
  触摸:/摸了摸|摸到|摸空|触摸|轻拍|\b(?:touch(?:es|ing)?|pats?|patting)\b/i,
  微笑:/笑了|微笑|再笑|\bsmil(?:e[sd]?|ing)\b/i,
  交接:/交还给|交给|递给|还给|送给|转交给|传给|交到|\b(?:hands?|handing|gives?|giving|pass(?:es)?|passing)\b.{0,55}\bto\b/i
 }
 const verbs=t=>Object.keys(actions).filter(k=>actions[k].test(t))
 if(upgraded){
   actions.取出=/拿起|取出|取走|拿走|取下|捡起|拾起|提起|夹走|夹起|\b(?:pick(?:s|ing)? up|grip(?:s|ping)? .{1,56} from|lift(?:s|ing)?(?! (?:her |his |the |their )?(?:head|chin|eyes|gaze|eyebrows))|tak(?:es?|ing) (?:out|away|down|off))\b/i
   actions.收放=/装进|装入|放入|放进|投入|放回|装袋|塞进|放下|倒扣|\b(?:bags|bagging|sets? .{0,50}(?:back|down)|puts?|putting|plac(?:e[sd]?|ing)|packs?|packing|(?:slides?|slips?|tucks?) .{0,48}into)\b/i
   actions.校准=/校准|校正四角|对齐四角|\b(?:calibrat(?:es?|ing|ed)|adjusts? (?:the )?(?:four |all )?corners?)\b/i
   actions.对齐=/对齐|重合|\balign(?:s|ed|ing)?\b/i
   actions.切换=/切换|换成|\b(?:switch(?:es|ing)? to|replaces? .{0,50} with)\b/i
 }
 const labels={红:'red',黄:'yellow',蓝:'blue',绿:'green',黑:'black',白:'white',紫:'purple',橙:'orange',灰:'gr[ae]y',粉:'pink',金:'gold',银:'silver',棕:'brown',条纹:'strip(?:ed|es)',格子:'check(?:ed|ered)?|plaid',圆点:'polka dots?|dotted',长发:'long hair',短发:'short hair'}
 const attr=/条纹|格子|圆点|长发|短发|[红黄蓝绿黑白紫橙灰粉金银棕](?=色|衣|衫|袍|裙|帽|围|绳|带|标签|盒|箱|杯|瓶|包|球|牌|队|方|卡|灯|旗|手套|文件|信封|背心|外套|制服|夹克|西装|围巾|袋)/g
 const tags=t=>unique([...t.matchAll(attr)].map(m=>m[0]))
 const has=(t,k)=>tags(t).includes(k)||new RegExp('\\b(?:'+labels[k]+')\\b','i').test(t)
 const people=/演员|同学|学生|运动员|选手|队员|舞者|工人|男生|女生|男孩|女孩|孩子|顾客|护士|医生|模特|乘客|工作人员|店员|志愿者|球员|师傅|助手|骑手|员工|男子|女子/g
 const objects=/餐盒|盒子|杯子|水杯|信封|箱子|箱包|纸袋|包裹|瓶子|背包|文件夹|文件袋|卡片|行李箱|手提箱|盒|箱|杯|球|瓶|袋|包|钥匙|绳|标签|牌|卡|旗/g
 function relationChecks(script,fields,add){
   const source=split(clean(script))
   for(const [actor,rx,kind] of [[true,people,'角色与动作'],[false,objects,'物品与去向']]){
     // Keep attributes attached to the nearest following noun of the same class.
     // A red jacket and a silver suitcase are not two comparable suitcases.
     const byNoun=new Map()
     for(const clause of source)for(const m of clause.matchAll(attr)){
       const tail=clause.slice(m.index+m[0].length,m.index+m[0].length+10)
       const noun=tail.match(rx)?.[0]
       if(!noun||/将|把|递给|取下|装入|交给|拿起|捡起|放下/.test(tail.slice(0,tail.indexOf(noun))))continue
       if(!byNoun.has(noun))byNoun.set(noun,new Set())
       byNoun.get(noun).add(m[0])
     }
     const marks=unique([...byNoun.values()].filter(a=>a.size>=2).flatMap(a=>[...a]))
     if(marks.length<2)continue
     const pairs=[]
     for(const c of source){
       const ids=marks.filter(k=>tags(c).includes(k))
       if(ids.length!==1||actor&&!c.match(rx))continue
       for(const verb of verbs(c))if(actor||['取出','收放','留在原处','交接','打开','关闭','扫描','盖章','签字'].includes(verb))pairs.push([ids[0],verb,c])
     }
     if(!pairs.length){
       if(actor?/分别|两名|两位/.test(script):/装进|装入|拿走|取走|不互换|放进/.test(script))add('uncertain',kind,0,'出现多种标识，无法分清各自对应的动作。请核对「'+marks.join('、')+'」。')
       continue
     }
     const paired=unique(pairs.map(p=>p[0]))
     if(actor&&paired.length<marks.length&&/两名|两位|分别|各自|区分/.test(script))add('uncertain',kind,0,'部分角色没有可对应的动作，请检查「'+marks.join('、')+'」。')
     const facts=fields.flatMap(f=>split(f.text).flatMap(t=>{
       const ids=marks.filter(k=>has(t,k))
       return ids.length===1?[{...f,id:ids[0],part:t,verbs:verbs(t)}]:[]
     }))
     for(const [id,verb,clause] of pairs){
       if(pairs.some(p=>p[1]===verb&&p[0]!==id))continue
       const evidence=facts.filter(e=>e.verbs.includes(verb))
       const wrong=evidence.find(e=>e.id!==id)
       const target='原文「'+clause.slice(0,44)+'」'
       if(wrong)add('high',kind,wrong.i,target+'，'+wrong.name+'把「'+verb+'」对应到另一标识「'+wrong.id+'」。请核对「'+wrong.part.slice(0,64)+'」。')
       else if(!evidence.some(e=>e.id===id&&e.name==='视频指令'))add('uncertain',kind,0,target+'。视频指令中未能核实「'+id+'」与「'+verb+'」的对应关系。')
     }
   }
 }

 // Match direction and the transferred item in order. When actors or objects cannot
 // be resolved, a count of hand-offs alone never certifies a match.
 const handover=/交还给|交给|递给|还给|送给|转交给|传给|交到/g
 const participants=[/旅客|\btravell?er\b/i,/同伴|\bcompanion\b/i,/画师|画家|\bpainter\b/i,/助手|助理|\bassistant\b/i,/顾客|\bcustomer\b/i,/店员|\b(?:barista|clerk)\b/i,/教师|老师|\bteacher\b/i,/学生|\bstudent\b/i,/男生|\bboy\b/i,/女生|\bgirl\b/i,/医生|\bdoctor\b/i,/护士|\bnurse\b/i,/姐姐|\bsister\b/i,/弟弟|\bbrother\b/i]
 const props=[/行李牌|\b(?:baggage|luggage) tag\b/i,/箱子|行李箱|\bsuitcase\b/i,/版画|\bprint\b/i,/木版|\bwoodblock\b/i,/文件|\bdocument\b/i,/合同|\bcontract\b/i,/信封|\benvelope\b/i,/钥匙|\bkey\b/i,/报告|\breport\b/i,/书本|书籍|\bbook\b/i,/杯子|\bcup\b/i,/画册|\balbum\b/i]

 if(upgraded){
   participants.push(/摄影师|摄像师|\b(?:photographer|cameraman|cinematographer)\b/i,/导演|\bdirector\b/i,/演员|\bactor\b/i,/主管|\bsupervisor\b/i,/同事|\bcolleague\b/i,/教练|\bcoach\b/i,/队员|\b(?:team member|player)\b/i,/主持人|\bhost\b/i,/嘉宾|\bguest\b/i,/裁判|\breferee\b/i,/选手|\bcompetitor\b/i,/主厨|\bchef\b/i,/学徒|\bapprentice\b/i)
   // Clerk is shared by retail and office contexts.
   participants[5]=/店员|文员|\b(?:barista|clerk)\b/i
   props.push(/清单|\bchecklist\b/i,/样图|图纸|\b(?:sample )?drawing\b/i,/表格|\bform\b/i,/票据|\breceipt\b/i)
 }
 // Distinct roles can also be separated without clothing attributes. Only
 // bind an action if exactly one participant is named in that clause.
 function namedRoles(script,fields,add){
   const utterances=t=>split(t).flatMap(c=>{
     const who=participants.map((r,i)=>r.test(c)?i:-1).filter(i=>i!==-1)
     if(who.length!==1)return []
     return verbs(c).filter(k=>!['交接','留在原处'].includes(k)).map(k=>({who:who[0],k,c}))
   })
   const expected=utterances(clean(script))
   if(unique(expected.map(x=>x.who)).length<2)return
   const observed=fields.flatMap(f=>utterances(f.text).map(e=>({...e,f})))
   for(const k of unique(expected.map(e=>e.k))){
     const subject=expected.find(e=>e.k===k)
     if(expected.some(e=>e.k===k&&e.who!==subject.who))continue
     const mismatch=observed.find(e=>e.k===k&&e.who!==subject.who&&expected.some(o=>o.who===e.who))
     if(mismatch)add('high','角色与动作',mismatch.f.i,'原文「'+subject.c.slice(0,46)+'」，'+mismatch.f.name+'中的执行人可能不符「'+mismatch.c.slice(0,66)+'」。')
     else if(!observed.some(e=>e.k===k&&e.who===subject.who&&e.f.name==='视频指令'))add('uncertain','角色与动作',0,'未能在视频指令里核实「'+subject.c.slice(0,48)+'」的执行人。')
   }
 }
 function exchanges(script,fields,add){
   const n=(script.match(handover)||[]).length
   if(n<2)return
   const ids=(list,t)=>list.map((rx,i)=>rx.test(t)?i:-1).filter(i=>i>=0)
   function parse(t){
     let last=-1
     return split(t).flatMap(part=>{
       const m=/交还给|交给|递给|还给|送给|转交给|传给|交到|\b(?:hands|handing|gives?|giving|passes?|passing)\b(?=.{0,55}\bto\b)/i.exec(part)
       const left=part.slice(0,m?m.index:part.length),people=ids(participants,left)
       if(people.length===1)last=people[0]
       if(!m)return []
       const dest=ids(participants,part.slice(m.index)),obj=ids(props,part)
       return [last<0||people.length>1||dest.length!==1||dest[0]===last||obj.length!==1?'?':[last,dest[0],obj[0]].join('/')]
     })
   }
   const src=parse(script)
   for(const name of ['摘要','视频指令']){
     const actual=parse(fields.filter(f=>f.name===name).map(f=>f.text).join('\n'))
     if(src.length!==n||actual.length!==n||src.includes('?')||actual.includes('?')||actual.join('|')!==src.join('|')){
       add('uncertain','多次交接',0,'原文有 '+n+' 次交接，'+name+'未能逐次匹配交接双方、物品和顺序。')
       break
     }
   }
 }
 function sequence(script,req,shots,add){
   const parts=split(clean(script))
   const texts=shots.map(s=>clean(s.veoPrompt))
   const instructions=texts.join('\n')
   // Check mandatory events in the executable text, not merely in a summary.
   const must=split(clean(req+'\n'+script)).flatMap(c=>{
     const m=/(?:必须|务必|一定要|不可省略|不能省略|须明确|须看见|必须要)(.{1,66})/.exec(c)
     if(!m)return []
     if(!verbs(m[1]).length)add('uncertain','关键步骤',0,'无法自动确认强制要求「'+m[1].slice(0,40)+'」，建议核对原文。')
     return verbs(m[1])
   })
   const chain=parts.flatMap(c=>verbs(c).sort((a,b)=>c.search(actions[a])-c.search(actions[b])))
   const ordered=/依次|再.{0,14}然后|才能|随后|先.{1,22}再|之后才|后才|完成后|先后顺序|按顺序|顺序不可/.test(script+'\n'+req)
   if(must.length||ordered&&chain.length>=3){
     const keys=unique(chain).filter(k=>must.includes(k)||chain.filter(y=>y===k).length===1)
     for(const k of unique(must))if(!chain.includes(k)&&!actions[k].test(instructions))add('uncertain','关键步骤',0,'创作要求中的「'+k+'」没有找到对应的视频指令。')
     let cursor=0
     for(const k of keys){
       const rx=actions[k],first=instructions.search(rx)
       const at=instructions.slice(cursor).search(rx)
       if(first<0){
         const s=shots.find(s=>rx.test(s.summary))
         add('uncertain','关键步骤',s?.index||0,'视频指令未能核实「'+k+'」'+(s?'，摘要中有提及。':'。请核实是否省略或换用了其他表达。'))
       }else if(at<0){
         add('uncertain','动作先后',instructions.slice(0,first).split('\n').length,'未能按原文顺序定位「'+k+'」。请检查步骤是否颠倒。')
       }else cursor+=at+1
     }
   }
   if(/两句之间|两句台词中间/.test(req)||upgraded&&/两句(?:话|台词|对白)?(?:之)?间|两段对白之间/.test(req)){
     const speech=shots.flatMap(s=>s.dialogue.map(()=>s.index))
     const middle=script.split(/“[^”]*”/)[1]||''
     const tests=verbs(middle)
     if(upgraded&&speech.length===2){
       let misplaced=false
       for(const k of tests){
         const matches=texts.flatMap((t,i)=>actions[k].test(t)?[i+1]:[])
         if(matches.length===1&&(matches[0]<speech[0]||matches[0]>speech[1])){
           misplaced=true
           add('high','对白间动作',matches[0],'原文要求两句之间「'+k+'」，对白在第 '+speech.join('、')+' 镜，动作却在第 '+matches[0]+' 镜。')
         }
       }
       if(misplaced)return remaining(script,shots,add)
     }
     if(speech.length!==2||!tests.length||tests.some(k=>!texts.slice(speech[0],speech[1]-1).some(t=>actions[k].test(t))))add('uncertain','对白间动作',0,'需要核对两句对白之间的动作，分镜无法独立证明先后。')
   }
   if(upgraded)return remaining(script,shots,add)
   const count=/(?:剩下|剩余|只剩|还剩)(?:的)?([一二两三四五六七八九1-9])(?:只|个|枚|件|张|杯|份|本)/
   const rem=count.exec(script)
   if(rem){
     const num=t=>Number(t)||'零一二三四五六七八九'.indexOf(t.replace('两','二'))
     const k=num(rem[1]),word='zero one two three four five six seven eight nine'.split(' ')[k]
     const last=texts.at(-1)
     const match=new RegExp('\\b(?:'+word+'|'+k+')\\b|'+(k===2?'[二两]':rem[1])+'(?:只|个|枚|件|张|杯|份|本)','i')
     const end=count.exec(last)
     if(!match.test(last)||end&&num(end[1])!==k)add('uncertain','数量变化',texts.length,'原文要求剩下 '+k+'，末镜数量未能核对。')
   }
 }

 // V2.1. Keep local evidence separate from historical outcomes and model output.
 function remaining(script,shots,add){
   const units='只个枚件张杯份本颗粒块支根条瓶袋盒台双朵把辆盏片套'
   const num='[零〇一二两三四五六七八九十百\\d]{1,5}'
   const cn=new RegExp('(?:剩下|剩余|只剩|还剩|余下|余有|留下|仅剩|剩)\\s*('+num+')\\s*(['+units+'])','g')
   const parse=n=>{
     if(/^\d+$/.test(n))return Number(n)
     const v=t=>'零一二三四五六七八九'.indexOf(t.replace('两','二').replace('〇','零'))
     const m=/^([一二两三四五六七八九]?)十([一二三四五六七八九]?)$/.exec(n)
     return m?10*(m[1]?v(m[1]):1)+(m[2]?v(m[2]):0):v(n)
   }
   const plain=clean(script),expected=[...plain.matchAll(cn)]
   // Only infer a single subtraction for explicitly requested final inventory.
   // Do not infer when the story adds, replaces or transfers more items.
   if(!expected.length&&/剩余|余量|还剩|剩下/.test(script)&&!/(?:添|加|补|放回|归还|倒入|再放|送来)/.test(script)){
     const amounts=[...plain.matchAll(new RegExp('('+num+')\\s*(['+units+'])','g'))]
     if(amounts.length===2&&amounts[0][2]===amounts[1][2]){
       const [left,right]=amounts, middle=plain.slice(left.index+left[0].length,right.index)
       const a=parse(left[1]),b=parse(right[1])
       if(a>=b&&b>=0&&/(?:取走|拿走|移走|取出|用掉|拿出|吃掉)\s*$/.test(middle)){
         expected.push([left[0]+'减去'+right[0]+'，余'+(a-b)+right[2],String(a-b),right[2]])
       }
     }
   }
   if(!expected.length)return
   const [src,n,u]=expected.at(-1),wanted=parse(n),s=shots.at(-1)
   if(wanted<0||expected.length>1)return add('uncertain','数量变化',s.index,'存在多次余量或复杂数词，请核对最终数量「'+src+'」。')
   const words='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
   const en=new RegExp('\\b('+words.join('|')+'|\\d+)\\b','ig')
   for(const [name,raw] of [['摘要',s.summary],['视频指令',s.veoPrompt]]){
     const t=clean(raw)
     let hits=[...t.matchAll(cn)].filter(x=>x[2]===u).map(m=>parse(m[1]))
     if(!hits.length){
       hits=[...t.matchAll(new RegExp('('+num+')\\s*'+u,'g'))].map(m=>parse(m[1]))
       for(const part of split(t)){
         const matches=[...part.matchAll(en)].filter(m=>!/^(\s*(?:seconds?|mm|degrees?|fps|:|x\d))\b/i.test(part.slice(m.index+m[0].length)))
         const scoped=matches.filter(m=>/^\s+(?:remaining|left\b)|^\s+(?:[a-z-]+\s+){1,4}(?:remain\b|are left|are still)/i.test(part.slice(m.index+m[0].length)))
         for(const m of scoped.length?scoped:matches)hits.push(/^\d+$/.test(m[1])?Number(m[1]):words.indexOf(m[1].toLowerCase()))
         if(scoped.length){hits=hits.slice(-scoped.length);break}
       }
     }
     const vals=unique(hits)
     if(vals.length===1&&vals[0]>=0&&vals[0]!==wanted){
       const explicit=[...t.matchAll(cn)].some(x=>x[2]===u)||/\b(?:remaining|remain|are left)\b/.test(t)
       add(explicit?'high':'uncertain','数量变化',s.index,'原文「'+src+'」，末镜'+name+'出现 '+vals[0]+'，请核对余量。')
     }else if(name==='视频指令'&&(vals.length!==1||vals[0]!==wanted))add('uncertain','数量变化',s.index,'末镜指令未能唯一核实「'+src+'」。')
   }
 }
 // Distinguish two similarly shaped props by a repeated modifier, not by presence alone.
 function destinations(script,fields,add){
   const move=/移到|移上|移至|搬到|搬上|挪到|送到|放到|放上|放入|装入|装进|拿走|取走|带走|推到|\b(?:moves?|takes?|puts?|places?|loads?|carries|transfers?)\b/i
   const stay=/留在|留下|不动|原地|保持不变|\b(?:remains?|stays?|untouched|unmoved|left behind)\b/i
   const classify=t=>move.test(t)===stay.test(t)?null:move.test(t)?'移动':'保留'
   const aliases={松树:'pine(?: tree)?',海螺:'(?:sea)?shell|conch',星星:'star',月亮:'moon',月牙:'crescent',太阳:'sun',花朵:'flower',树叶:'leaf',星形:'star',圆形:'circle|round',方形:'square',三角形:'triangle|triangular',爱心:'heart',玫瑰:'rose',雪花:'snowflake',蝴蝶:'butterfly',云朵:'cloud'}
   const byType=new Map()
   for(const t of split(script)){
     const op=classify(t)
     if(!op)continue
     const m=/(?:绣有|绣着|绣|印有|印着|带有|画有|标有|贴有|写着|把|将|^)(?:了)?[“「"]?([A-Za-z0-9]{1,8}|[\u4e00-\u9fff]{1,6}?)[”」"]?(?:图案|标识|标记|标签|字样|号)?(?:的)?(?:麻布|帆布|布|纸)?(包裹|袋子|杯子|箱子|盒子|文件夹|文件袋|包|袋|杯|箱|盒|卡片|卡|瓶子|瓶)/.exec(t)
     if(!m)continue
     const tag=m[1].replace(/^(?:绣有|绣着|绣|印有|印着|带有|标有|贴有|写着)/,'')
     if(!tag||/^(?:红|蓝|黄|绿|黑|白|紫|橙|银|金)色?$/.test(tag))continue
     if(!byType.has(m[2]))byType.set(m[2],[])
     byType.get(m[2]).push({tag,op,t})
   }
   for(const facts of byType.values()){
     if(facts.length!==2||facts[0].op===facts[1].op||facts[0].tag===facts[1].tag)continue
     const match=(part,k)=>/^[a-z0-9]+$/i.test(k)?new RegExp('(?:^|[^A-Za-z0-9])'+k+'(?:$|[^A-Za-z0-9])').test(part):
       part.includes(k)||!!aliases[k]&&new RegExp('\\b(?:'+aliases[k]+')\\b','i').test(part)
     const found=fields.flatMap(f=>split(f.text).flatMap(part=>{
       const ids=facts.filter(a=>match(part,a.tag)),op=classify(part)
       return ids.length===1&&op?[{...f,part,op,tag:ids[0].tag}]:[]
     }))
     for(const fact of facts){
       const same=found.filter(e=>e.tag===fact.tag),wrong=same.find(e=>e.op!==fact.op)
       if(wrong)add('high','物品与去向',wrong.i,'原文「'+fact.t.slice(0,48)+'」，'+wrong.name+'却为「'+wrong.part.slice(0,72)+'」。')
       else if(!same.some(e=>e.name==='视频指令'))add('uncertain','物品与去向',0,'视频指令未能核实「'+fact.t.slice(0,48)+'」。')
     }
   }
 }
 function timing(script,shots,add){
   for(const s of shots){
     if(!s.dialogue.length)continue
     const immediate=/\b(?:talking|speaking|speaks?|speech|dialogue|line starts?)\s+(?:starts? |begins? )?immediately|no opening pause|立即开口|一开始就说/i
     for(const d of s.dialogue){
       const pos=script.indexOf(d.line.trim())
       if(pos<0)continue
       const clause=script.slice(0,pos).split(/[。！？；\n”」]/).at(-1).slice(-80)
       const before=/(?:举到|举起|出示|展示|亮出|递出|按下|按动|放下|关好|关上|拉好|收好|亮起|点头|转身|站起|抬头|盖章|签字|打开|合上|拿起|取出|摘下|挥手|完成)[^。]{0,32}(?:才|再|然后|随后|之后|后)[^，。]{0,10}(?:回答|开口|说|喊|回应|问)/.exec(clause)
       if(!before)continue
       const action=before[0].slice(0,2)
       const occurs=t=>t.includes(action)||verbs(action).some(k=>actions[k].test(t))
       const prior=shots.slice(0,s.index-1).some(z=>occurs(z.summary)||occurs(clean(z.veoPrompt)))
       const p=s.veoPrompt.replace(/(?:does not|never|not|do not) (?:start|begin|speak|talk)[^.;]{0,40}immediately/gi,'')
       if(!prior&&immediate.test(p))add(occurs(s.summary)?'high':'uncertain','动作时序',s.index,'原文「'+before[0]+'」，前镜未确认已完成该动作，本镜却要求立即开口。')
     }
   }
 }
 function audioNote(s,add){
   const silent=/(?:\b(?:audio|soundtrack|shot|scene) (?:is |remains )?(?:completely |totally )?silent\b|全程静音|完全无声|全片无声|全程无声|全程无音效)(?!\s*(?:before|after|except|until|apart|during|仅|除))/i
   const fx=s.sfx.filter(t=>t.trim()&&!/^(?:无|无音效|none|silent|n\/a|no sound(?: effects)?|silence)[。.]?$/i.test(t.trim()))
   if((silent.test(s.veoPrompt)||silent.test(s.ambiance||''))&&fx.length)
     add('note','声画一致性',s.index,'整镜静音与音效「'+fx.join(' / ').slice(0,64)+'」冲突，请确认是否保留动作声。')
 }


 function cameraNotes(s,req,add){
   const t=clean(s.camera+'\n'+s.veoPrompt)
   const motionText=split(t).filter(x=>/camera|shot|push[- ]?in|pull[- ]?back|static|track[- ]|dolly|机位|镜头|拉远|推进/i.test(x)).join(' ')
   const staticShot=upgraded&&/camera (?:is |remains )?locked\b(?! on\b)|locked camera|机位锁定|锁定机位/i.test(t)||/\bstatic\b|固定机位|静止机位|locked[- ]off/i.test(t)
   const moves=upgraded&&/缓慢后拉|镜头后拉|镜头前推|pull(?:s|ing) back/i.test(t)||/push[- ]?in|pull[- ]?back|\bdolly\b|track(?:ing)?[- ](?:left|right)|推进|拉远|推镜|向前移动/i.test(t)
   const changes=/\bthen\b.{0,16}(?:mov|push|pull|hold|stop|static|dolly|zoom|track)|followed by|transitions? (?:to|from)|from .{0,32} to (?:a )?(?:static|deep|shallow)|随后.{0,8}(?:推|拉|移|停止)|先.{0,15}再|转为|最后定格/i.test(s.camera+' '+motionText)
   if(staticShot&&moves&&!changes)add(/固定.{0,6}机位|不推拉/.test(req)?'high':'note','运镜冲突',s.index,'固定机位和移动运镜同时出现，请明确是否分阶段拍摄。')
   if(/shallow (?:depth of field|dof)|浅景深/i.test(t)&&/deep (?:focus|depth of field|dof)|深焦|大景深/i.test(t)&&!changes)add('note','景深冲突',s.index,'同镜出现浅景深与深焦要求，请统一或写清变化顺序。')
   if(/middle[- ](?:left|right)|偏左|偏右/i.test(s.composition||'')&&/centered in the frame|位于画面正中/i.test(s.veoPrompt))add('note','构图位置',s.index,'构图栏要求偏左或偏右，视频指令提到居中，请确认是否为同一主体。')
 }
 function inspect(script,requirement,draft){
   const base=v1.inspect(script,requirement,draft)
   if(!base.proposed)return {...base,version,risk:'blocked'}
   const items=base.items.slice()
   const add=(level,kind,shot,text)=>{
     if(!items.some(x=>x.kind===kind&&x.shot===shot&&x.text===text))items.push({level,kind,shot,text})
   }
   const fields=draft.shots.flatMap(s=>[s.summary,s.veoPrompt].map((x,j)=>({name:j?'视频指令':'摘要',i:s.index,text:clean(x)})))
   const req=requirement||''
   relationChecks(script,fields,add)
   namedRoles(script,fields,add)
   exchanges(script,fields,add)
   sequence(script,req,draft.shots,add)
   for(const s of draft.shots)cameraNotes(s,script+'\n'+req,add)
   if(upgraded){
     destinations(script,fields,add)
     timing(script,draft.shots,add)
     for(const s of draft.shots)if(!items.some(i=>i.kind==='声音与限制'&&i.shot===s.index))audioNote(s,add)
     if(!items.some(i=>i.kind==='多次交接')&&(script.match(handover)||[]).length>=2){
       const i=items.findIndex(x=>x.kind==='交接方向'&&x.level==='check'&&!x.shot)
       if(i>=0)items.splice(i,1)
     }
   }
   const high=items.some(i=>i.level==='high'),unclear=items.some(i=>i.level==='uncertain')
   const medium=unclear||(upgraded?new Set(items.filter(x=>x.level==='check').map(x=>x.kind)).size>=2:base.proposed===group)
   const note=items.some(i=>['check','note'].includes(i.level))
   const risk=high?'high':medium?'medium':'low'
   const basis=high?'发现具体冲突，建议整稿审核':unclear?'关键关系未能核实，建议整稿审核':medium?'存在多类疑点，建议整稿审核':note?'保留初稿，请人工核对提示':'本地检查未触发送审条件'
   return {version,items,risk,basis,proposed:high||medium?group:'skip'}
 }
 return {version,group,inspect,legacy:v1.inspect}
}
// V1 / V2.0 remain callable for same-draft comparisons.
const v1=baseRules(),previous=makeRules(v1),current=makeRules(baseRules(true),true)
root.GTDemand={...current,legacy:v1.inspect,previous:previous.inspect}
})(globalThis)
